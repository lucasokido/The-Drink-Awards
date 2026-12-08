import { CARDS_BY_ID } from '../data/cardsCatalog.js';
import { dealCardsToPlayer } from './deckEngine.js';

export const MAX_ROUNDS = 30;
export const ROUNDS_PER_CYCLE = 5;
export const MAX_RECENT_PLAYS = 15;
export const MAX_EVENTS = 60;

export function getCycleFromRound(round) {
  return Math.max(1, Math.ceil(Number(round || 1) / ROUNDS_PER_CYCLE));
}

export function touchRoom(room) {
  room.version = (room.version || 0) + 1;
  room.updatedAt = Date.now();
}

export function addEvent(room, type, text) {
  room.events = room.events || [];
  room.events.unshift({
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    text,
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  });
  if (room.events.length > MAX_EVENTS) {
    room.events.length = MAX_EVENTS;
  }
}

export function pushShotAlert(room, player, alert) {
  const payload = {
    alertId: `shot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playerId: player.id,
    playerName: player.name,
    ...alert
  };
  player.shotAlerts = player.shotAlerts || [];
  player.shotAlerts.push(payload);
}

export function grantPlayerBuff(player, buff) {
  player.buffs = player.buffs || [];
  const existingIdx = player.buffs.findIndex(
    (b) => b.type === buff.type && b.cardId === buff.cardId
  );
  if (existingIdx !== -1) {
    player.buffs[existingIdx] = {
      ...player.buffs[existingIdx],
      ...buff,
      remaining: Math.max(player.buffs[existingIdx].remaining || 1, buff.remaining || 1)
    };
  } else {
    player.buffs.push({
      id: `buff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      remaining: 1,
      ...buff
    });
  }
}

export function consumePlayerBuff(player, type) {
  player.buffs = player.buffs || [];
  const idx = player.buffs.findIndex((b) => b.type === type && (b.remaining ?? 1) > 0);
  if (idx === -1) return null;
  const buff = player.buffs[idx];
  const nextRemaining = (buff.remaining ?? 1) - 1;
  if (nextRemaining <= 0) {
    player.buffs.splice(idx, 1);
  } else {
    player.buffs[idx] = { ...buff, remaining: nextRemaining };
  }
  return buff;
}

export function addRoomModifier(room, modifier) {
  room.roundModifiers = room.roundModifiers || [];
  room.roundModifiers.push({
    id: `mod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    remainingRounds: 1,
    ...modifier
  });
}

export function consumeRoomModifier(room, predicate) {
  room.roundModifiers = room.roundModifiers || [];
  const idx = room.roundModifiers.findIndex(predicate);
  if (idx === -1) return null;
  const [mod] = room.roundModifiers.splice(idx, 1);
  return mod;
}

export function tickRoundModifiersOnAdvance(room) {
  room.roundModifiers = (room.roundModifiers || []).filter((mod) => {
    if (mod.armOnNextRound) {
      mod.armOnNextRound = false;
      return true;
    }
    const nextRemaining = (mod.remainingRounds ?? 1) - 1;
    return nextRemaining > 0;
  });
}

export function onDeckReshuffled(room) {
  addEvent(room, 'deck', 'Monte vazio: pilha de descarte reembaralhada automaticamente.');
}

export function applyMarksWithOverflow(room, player, delta, { applyOverflow = true } = {}) {
  if (!delta) return false;
  player.marks = Math.max(0, player.marks + delta);

  if (!applyOverflow || player.marks < room.maxMarks) {
    return false;
  }

  // Buff do "Bob": anula o próximo estouro ao atingir o limite de marcas
  const bobBuff = consumePlayerBuff(player, 'prevent_next_overflow');
  if (bobBuff) {
    player.marks = Math.max(0, room.maxMarks - 1);
    addEvent(
      room,
      'card',
      `🧽 ${player.name} ativou "${bobBuff.cardName}" e anulou o estouro (marcas seguradas em ${player.marks}/${room.maxMarks}).`
    );
    return false;
  }

  player.shots += 1;
  player.marks = 0;

  pushShotAlert(room, player, {
    shots: 1,
    reason: 'marks_overflow',
    title: 'LIMITE DE MARCAS ATINGIDO!',
    subtitle: `${player.name} atingiu ${room.maxMarks} marcas: beba 1 shot e o contador foi zerado.`
  });

  return true;
}

export function applyPendingRoundVotes(room) {
  const isImportant = room.roundCategory === 'important';
  const doubleQuickMod = !isImportant
    ? consumeRoomModifier(room, (m) => m.type === 'double_quick_miss' && !m.armOnNextRound)
    : null;

  for (const p of room.players) {
    if (!p.roundVote) continue;
    if (p.roundVote === 'correct') {
      p.correctPicks += 1;
    } else if (p.roundVote === 'miss') {
      if (isImportant) {
        // Buff do "Lagou": converte o shot da categoria importante em 2 marcas
        const lagouBuff = consumePlayerBuff(p, 'convert_important_miss_to_marks');
        if (lagouBuff) {
          applyMarksWithOverflow(room, p, lagouBuff.marks ?? 2, { applyOverflow: true });
          addEvent(
            room,
            'card',
            `📶 ${p.name} usou "${lagouBuff.cardName}": shot da rodada importante convertido em ${lagouBuff.marks ?? 2} marcas.`
          );
        } else {
          p.shots += 1;
          pushShotAlert(room, p, {
            shots: 1,
            reason: 'important_round_miss',
            title: 'ERROU CATEGORIA IMPORTANTE (‼️)!',
            subtitle: `${p.name} errou uma categoria importante: beba 1 shot.`
          });
        }
      } else {
        const marksPerMiss = doubleQuickMod ? doubleQuickMod.marksPerMiss ?? 2 : 1;
        applyMarksWithOverflow(room, p, marksPerMiss, { applyOverflow: true });
      }
    }
    p.roundVote = null;
  }
}

export function resolveCycleEnd(room, reason = 'cycle_end') {
  room.discard = room.discard || [];

  for (const p of room.players) {
    const remaining = p.hand.length;
    if (remaining > 0) {
      p.shots += remaining;
      const cardNames = p.hand.map((c) => CARDS_BY_ID[c.cardId]?.name || c.cardId);
      pushShotAlert(room, p, {
        shots: remaining,
        reason,
        title: `FIM DO CICLO ${room.cycle}!`,
        subtitle: `${p.name} terminou o ciclo com ${remaining} carta(s) na mão: beba ${remaining} shot(s).`,
        leftoverCards: cardNames
      });
    }
    room.discard.push(...p.hand);
    p.hand = [];
    p.playedThisRound = false;
    p.roundVote = null;
  }

  room.revealHands = false;
  room.roundModifiers = [];

  const maxCycles = MAX_ROUNDS / ROUNDS_PER_CYCLE;
  if (room.cycle >= maxCycles) {
    room.status = 'finished';
    room.revealHands = true;
    return;
  }

  room.cycle += 1;
  room.round = (room.cycle - 1) * ROUNDS_PER_CYCLE + 1;
  room.roundCategory = room.defaultRoundCategory || 'important';

  const handSize = room.defaultHandSize || 2;
  for (const p of room.players) {
    dealCardsToPlayer(room, p, handSize, () => onDeckReshuffled(room));
  }
}