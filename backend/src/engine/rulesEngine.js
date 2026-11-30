import { CARDS_BY_ID } from '../data/cardsCatalog.js';
import { serverLog } from '../utils/logger.js';
import { dealCardsToPlayer, randomId } from './deckEngine.js';

export const MAX_ROUNDS = 30;
export const ROUNDS_PER_CYCLE = 5;
export const MAX_EVENTS = 120;
export const MAX_RECENT_PLAYS = 12;
const MAX_SHOT_ALERTS = 12;

export function getCycleFromRound(round) {
  return Math.ceil(round / ROUNDS_PER_CYCLE);
}

export function touchRoom(room) {
  room.version += 1;
  room.updatedAt = Date.now();
}

export function addEvent(room, type, message, meta = {}) {
  room.events.unshift({
    id: randomId(5),
    type,
    message,
    meta,
    round: room.round,
    cycle: room.cycle,
    timestamp: new Date().toISOString()
  });
  if (room.events.length > MAX_EVENTS) {
    room.events.length = MAX_EVENTS;
  }
}

export function onDeckReshuffled(room) {
  addEvent(room, 'deck', 'O monte acabou! O descarte foi reembaralhado no monte.');
}

export function pushShotAlert(room, player, { shots, reason, title, subtitle, leftoverCards = [] }) {
  const alert = {
    alertId: randomId(6),
    shots,
    reason,
    title,
    subtitle,
    leftoverCards,
    round: room.round,
    cycle: room.cycle,
    timestamp: Date.now()
  };
  player.shotAlerts.push(alert);
  if (player.shotAlerts.length > MAX_SHOT_ALERTS) {
    player.shotAlerts.shift();
  }

  serverLog({
    tag: 'SHOT',
    source: 'rulesEngine.js:pushShotAlert',
    room,
    player,
    action: `Popup de shot enfileirado (${shots} shot(s))`,
    details: { alertId: alert.alertId, reason, totalShots: player.shots }
  });
}

export function applyMarksWithOverflow(room, player, delta, { applyOverflow = true } = {}) {
  player.marks = Math.max(0, player.marks + delta);
  let exploded = false;

  if (applyOverflow && player.marks >= room.maxMarks) {
    player.shots += 1;
    player.marks = 0;
    exploded = true;
    pushShotAlert(room, player, {
      shots: 1,
      reason: 'overflow',
      title: 'VOCÊ ESTOUROU!',
      subtitle: `Você atingiu ${room.maxMarks} marcas. Beba 1 shot e suas marcas foram zeradas.`
    });
  }
  return exploded;
}

export function applyPendingRoundVotes(room) {
  const hits = [];
  const misses = [];
  const isImportant = room.roundCategory === 'important';

  for (const player of room.players) {
    if (player.roundVote === 'correct') {
      player.correctPicks += 1;
      hits.push(player.name);
    } else if (player.roundVote === 'miss') {
      if (isImportant) {
        player.shots += 1;
        pushShotAlert(room, player, {
          shots: 1,
          reason: 'important_miss',
          title: 'CATEGORIA IMPORTANTE (‼️)',
          subtitle: `Rodada ${room.round} encerrada! Você errou e deve beber 1 shot.`
        });
        misses.push(`${player.name} (1 shot)`);
      } else {
        const exploded = applyMarksWithOverflow(room, player, 1, { applyOverflow: true });
        misses.push(
          exploded
            ? `${player.name} (ESTOUROU! +1 shot)`
            : `${player.name} (${player.marks}/${room.maxMarks}♥)`
        );
      }
    }
    player.roundVote = null;
  }

  if (hits.length === 0 && misses.length === 0) return false;

  const catLabel = isImportant ? '‼️ Importante' : '⭕ Rápida';
  const parts = [];
  if (hits.length > 0) parts.push(`✓ Acertaram: ${hits.join(', ')}`);
  if (misses.length > 0) parts.push(`✕ Erraram: ${misses.join(', ')}`);

  addEvent(
    room,
    misses.length > 0 ? (isImportant ? 'shot' : 'marks') : 'score',
    `Rodada ${room.round} (${catLabel}) resolvida — ${parts.join(' | ')}.`
  );

  serverLog({
    tag: 'ROOM',
    source: 'rulesEngine.js:applyPendingRoundVotes',
    room,
    action: `Votos coletivos da Rodada ${room.round} aplicados (${room.roundCategory})`,
    details: { hits, misses }
  });

  return true;
}

export function resolveCycleInternal(room, { finishedCycle, targetRound, finishMatch = false, triggerLabel = 'Dono' }) {
  applyPendingRoundVotes(room);

  const penalties = [];
  for (const player of room.players) {
    const leftover = player.hand.length;
    if (leftover > 0) {
      player.shots += leftover;
      const cardNames = player.hand.map((c) => CARDS_BY_ID[c.cardId]?.name || c.cardId);
      penalties.push(`${player.name}: ${leftover} shot(s) [${cardNames.join(', ')}]`);

      pushShotAlert(room, player, {
        shots: leftover,
        reason: 'cycle_end',
        title: `FIM DO CICLO ${finishedCycle}!`,
        subtitle: `Sobraram ${leftover} carta(s) na sua mão. Beba ${leftover} shot(s)!`,
        leftoverCards: cardNames
      });

      room.discard.push(...player.hand);
      player.hand = [];
    }
    player.playedThisRound = false;
    player.roundVote = null;
  }

  const penaltyText = penalties.length > 0
    ? `Punições de mão: ${penalties.join(' | ')}.`
    : 'Ninguém ficou com cartas na mão!';

  if (finishMatch) {
    room.status = 'finished';
    room.revealHands = true;
    addEvent(room, 'cycle', `${triggerLabel}: Fim do Ciclo ${finishedCycle}! ${penaltyText} Partida encerrada!`);
  } else {
    for (const player of room.players) {
      dealCardsToPlayer(room, player, room.defaultHandSize, () => onDeckReshuffled(room));
    }
    room.round = targetRound;
    room.cycle = getCycleFromRound(targetRound);
    room.roundCategory = room.defaultRoundCategory;
    room.revealHands = false;
    addEvent(
      room,
      'cycle',
      `${triggerLabel}: Ciclo ${finishedCycle} resolvido! ${penaltyText} Todos compraram ${room.defaultHandSize} carta(s) para o Ciclo ${room.cycle}.`
    );
  }

  serverLog({
    tag: 'CYCLE',
    source: 'rulesEngine.js:resolveCycleInternal',
    room,
    action: `Ciclo ${finishedCycle} resolvido (${triggerLabel})`,
    details: { finishMatch, targetRound, defaultHandSize: room.defaultHandSize, penaltiesCount: penalties.length }
  });
}