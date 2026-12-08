import { CARDS_BY_ID } from '../data/cardsCatalog.js';
import { getPlayerOrThrow } from '../store/roomStore.js';
import { randomId } from '../engine/deckEngine.js';
import {
  MAX_ROUNDS,
  ROUNDS_PER_CYCLE,
  MAX_RECENT_PLAYS,
  getCycleFromRound,
  applyMarksWithOverflow,
  applyPendingRoundVotes,
  tickRoundModifiersOnAdvance,
  resolveCycleEnd
} from '../engine/rulesEngine.js';
import { resolveCardEffect } from '../engine/cardEffects.js';
import {
  assertMatchNotFinished,
  createHttpError,
  parseBoundedInt,
  commitRoomMutation
} from './domainHelpers.js';

function normalizeRoundVote(outcomeType) {
  if (outcomeType === 'correct') return 'correct';
  if (outcomeType === 'miss' || outcomeType === 'quick_miss' || outcomeType === 'important_miss') {
    return 'miss';
  }
  if (outcomeType === null || outcomeType === '' || outcomeType === 'none') {
    return null;
  }
  throw createHttpError('Escolha inválida (use "correct", "miss" ou null).', 400);
}

export function playCard(room, player, instanceId, targetPlayerId = null) {
  assertMatchNotFinished(room);

  if (player.playedThisRound) {
    throw createHttpError('Você já jogou 1 carta nesta rodada (máximo 1 por rodada).', 400);
  }

  const cardIdx = player.hand.findIndex((c) => c.instanceId === instanceId);
  if (cardIdx === -1) {
    throw createHttpError('Esta carta não está na sua mão.', 400);
  }

  const [playedInstance] = player.hand.splice(cardIdx, 1);
  const cardDef = CARDS_BY_ID[playedInstance.cardId];
  const target = targetPlayerId ? room.players.find((p) => p.id === targetPlayerId) : null;

  const exploded = applyMarksWithOverflow(room, player, cardDef.cost, { applyOverflow: true });
  const effectNote = resolveCardEffect({ room, player, cardDef, target });

  room.discard = room.discard || [];
  room.discard.push(playedInstance);
  player.playedThisRound = true;

  const playEntry = {
    playId: randomId(6),
    playerId: player.id,
    playerName: player.name,
    playerAvatar: player.avatar,
    targetName: target?.name || null,
    cost: cardDef.cost,
    exploded,
    round: room.round,
    timestamp: Date.now(),
    card: { instanceId: playedInstance.instanceId, ...cardDef }
  };

  room.recentPlays.push(playEntry);
  if (room.recentPlays.length > MAX_RECENT_PLAYS) {
    room.recentPlays.shift();
  }

  const costText = cardDef.cost > 0 ? `pagou ${cardDef.cost} marca(s)` : 'custo 0';
  const explodeText = exploded ? ` — ESTOUROU (${room.maxMarks} marcas): +1 shot!` : '';

  commitRoomMutation(room, {
    eventType: 'card',
    eventText: `${player.name} jogou "${cardDef.name}" (${costText})${explodeText}${effectNote}`,
    log: {
      tag: 'CARD',
      source: 'gameplayService.js:playCard',
      player,
      action: `Carta "${cardDef.name}" jogada`,
      details: { playId: playEntry.playId, cost: cardDef.cost, exploded, target: target?.name || null }
    }
  });

  return { exploded, card: cardDef, playEntry };
}

export function recordRoundOutcome(room, actor, targetPlayerId, outcomeType) {
  assertMatchNotFinished(room);

  const target = getPlayerOrThrow(room, targetPlayerId || actor.id);
  if (target.id !== actor.id && room.ownerId !== actor.id) {
    throw createHttpError('Você só pode selecionar o resultado para si mesmo (ou ser o Dono).', 403);
  }

  const nextVote = normalizeRoundVote(outcomeType);
  target.roundVote = nextVote;

  commitRoomMutation(room, {
    log: {
      tag: 'ROOM',
      source: 'gameplayService.js:recordRoundOutcome',
      player: target,
      action: `Seleção pendente da Rodada ${room.round}: ${nextVote || 'nenhuma'}`
    }
  });
}

export function ownerSetRound(room, newRound, resetPlayedFlags = true) {
  const parsed = Number(newRound);
  const maxCycles = MAX_ROUNDS / ROUNDS_PER_CYCLE;

  if (parsed > MAX_ROUNDS && room.round === MAX_ROUNDS && room.autoResolveCycle && room.status !== 'finished') {
    resolveCycleEnd(room, 'auto_match_end');
    commitRoomMutation(room, {
      eventType: 'cycle',
      eventText: `Ciclo ${room.cycle} resolvido automaticamente e partida encerrada.`
    });
    return;
  }

  parseBoundedInt(parsed, { min: 1, max: MAX_ROUNDS, label: 'A rodada' });

  const prevRound = room.round;
  const prevCycle = room.cycle;
  const nextCycle = getCycleFromRound(parsed);
  const isAdvancing = parsed > prevRound;

  if (isAdvancing) {
    applyPendingRoundVotes(room);
    tickRoundModifiersOnAdvance(room);
  }

  if (room.autoResolveCycle && nextCycle > prevCycle) {
    resolveCycleEnd(room, 'auto_cycle_advance');
    commitRoomMutation(room, {
      eventType: 'cycle',
      eventText: `Ciclo ${prevCycle} encerrado automaticamente; avançou para o Ciclo ${room.cycle} (Rodada ${room.round}).`
    });
    return;
  }

  room.round = parsed;
  room.cycle = nextCycle;
  room.roundCategory = room.defaultRoundCategory || 'important';
  room.revealHands = false;

  if (room.status === 'finished' && parsed < MAX_ROUNDS) {
    room.status = 'playing';
  }

  if (resetPlayedFlags) {
    for (const p of room.players) {
      p.playedThisRound = false;
      p.roundVote = null;
    }
  }

  const catLabel = room.roundCategory === 'important' ? '‼️ Importante' : '⭕ Rápida';

  commitRoomMutation(room, {
    eventType: 'owner',
    eventText: `Rodada ${prevRound} → ${room.round} (Ciclo ${room.cycle}/${maxCycles} • ${catLabel}).`,
    log: {
      tag: 'OWNER',
      source: 'gameplayService.js:ownerSetRound',
      action: `Rodada alterada: ${prevRound} -> ${room.round} (votos aplicados: ${isAdvancing})`,
      details: { prevCycle, nextCycle, roundCategory: room.roundCategory }
    }
  });
}