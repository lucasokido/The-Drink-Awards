import { CARDS_BY_ID } from '../data/cardsCatalog.js';
import { dealCardsToPlayer } from './deckEngine.js';

export function pushShotAlert(room, player, alert) {
  room.shotAlerts = room.shotAlerts || [];
  room.shotAlerts.push({
    alertId: `shot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playerId: player.id,
    playerName: player.name,
    ...alert
  });
}

export function grantPlayerBuff(player, buff) {
  player.buffs = player.buffs || [];
  // Evita duplicar exatamente o mesmo tipo de buff da mesma carta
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
    // Modificadores armados para a próxima rodada passam a valer nesta rodada
    if (mod.armOnNextRound) {
      mod.armOnNextRound = false;
      return true;
    }
    const nextRemaining = (mod.remainingRounds ?? 1) - 1;
    return nextRemaining > 0;
  });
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
    room.logs.unshift({
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: `🧽 ${player.name} ativou "${bobBuff.cardName}" e anulou o estouro (marcas seguradas em ${player.marks}/${room.maxMarks}).`,
      time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    });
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
          room.logs.unshift({
            id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            text: `📶 ${p.name} usou "${lagouBuff.cardName}": shot da rodada importante convertido em ${lagouBuff.marks ?? 2} marcas.`,
            time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
          });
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
  if (room.cycleEndPenalty) {
    for (const p of room.players) {
      const remaining = p.hand.length;
      if (remaining > 0) {
        p.shots += remaining;
        pushShotAlert(room, p, {
          shots: remaining,
          reason,
          title: `FIM DO CICLO ${room.cycle}!`,
          subtitle: `${p.name} terminou o ciclo com ${remaining} carta(s) na mão: beba ${remaining} shot(s).`
        });
      }
    }
  }

  for (const p of room.players) {
    room.discardPile.push(...p.hand);
    p.hand = [];
    p.playedThisRound = false;
    p.roundVote = null;
  }

  room.revealHands = false;
  room.roundModifiers = [];

  if (room.cycle >= room.maxCycles) {
    room.status = 'finished';
    return;
  }

  room.cycle += 1;
  room.round = (room.cycle - 1) * room.roundsPerCycle + 1;
  room.roundCategory = room.defaultRoundCategory || 'important';

  for (const p of room.players) {
    dealCardsToPlayer(room, p, room.cardsPerCycle, () => onDeckReshuffled(room));
  }
}

export function onDeckReshuffled(room) {
  room.logs.unshift({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text: 'Monte vazio: pilha de descarte reembaralhada automaticamente.',
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  });
}

export function computeRanking(players) {
  return [...players]
    .sort((a, b) => {
      if (b.correctPicks !== a.correctPicks) return b.correctPicks - a.correctPicks;
      if (a.marks !== b.marks) return a.marks - b.marks;
      if (a.shots !== b.shots) return a.shots - b.shots;
      return a.name.localeCompare(b.name);
    })
    .map((p, idx) => ({
      position: idx + 1,
      id: p.id,
      name: p.name,
      correctPicks: p.correctPicks,
      marks: p.marks,
      shots: p.shots
    }));
}

export function buildPublicState(room, viewerPlayerId) {
  const isCycleEndRound = room.round % room.roundsPerCycle === 0;
  const activeModifiers = (room.roundModifiers || []).filter((m) => !m.armOnNextRound);

  return {
    code: room.code,
    status: room.status,
    ownerId: room.ownerId,
    round: room.round,
    maxRounds: room.maxRounds,
    cycle: room.cycle,
    maxCycles: room.maxCycles,
    roundsPerCycle: room.roundsPerCycle,
    isCycleEndRound,
    roundCategory: room.roundCategory,
    defaultRoundCategory: room.defaultRoundCategory,
    autoResolveCycle: room.autoResolveCycle,
    maxMarks: room.maxMarks,
    cardsPerCycle: room.cardsPerCycle,
    cycleEndPenalty: room.cycleEndPenalty,
    revealHands: room.revealHands,
    roundModifiers: activeModifiers,
    deckCount: room.deck.length,
    discardCount: room.discardPile.length,
    totalConfiguredCards: Object.values(room.deckConfig).reduce((sum, n) => sum + n, 0),
    catalog: Object.values(CARDS_BY_ID),
    deckConfig: room.deckConfig,
    players: room.players.map((p) => {
      const canSeeHand = p.id === viewerPlayerId || room.revealHands;
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isOwner: p.id === room.ownerId,
        marks: p.marks,
        shots: p.shots,
        correctPicks: p.correctPicks,
        playedThisRound: p.playedThisRound,
        roundVote: p.roundVote,
        handCount: p.hand.length,
        hand: canSeeHand ? p.hand : null,
        buffs: p.buffs || []
      };
    }),
    recentPlays: room.recentPlays.slice(0, 12),
    shotAlerts: (room.shotAlerts || []).filter((a) => a.playerId === viewerPlayerId),
    logs: room.logs.slice(0, 30),
    ranking: room.status === 'finished' ? computeRanking(room.players) : []
  };
}