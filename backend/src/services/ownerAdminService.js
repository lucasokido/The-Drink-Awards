import { getPlayerOrThrow } from '../store/roomStore.js';
import { shuffleArray, buildDeckFromConfig, dealCardsToPlayer, reconcileDeckConfig } from '../engine/deckEngine.js';
import {
  onDeckReshuffled,
  pushShotAlert,
  applyMarksWithOverflow,
  resolveCycleEnd
} from '../engine/rulesEngine.js';
import { createHttpError, parseBoundedInt, commitRoomMutation } from './domainHelpers.js';

function validateRoundCategory(value, label) {
  if (value !== 'important' && value !== 'quick') {
    throw createHttpError(`${label} inválida (use "important" ou "quick").`, 400);
  }
}

function resetMatchState(room) {
  room.status = 'playing';
  room.round = 1;
  room.cycle = 1;
  room.roundCategory = room.defaultRoundCategory || 'important';
  room.revealHands = false;
  room.roundModifiers = [];
  room.discard = [];
  room.recentPlays = [];
  room.deck = buildDeckFromConfig(room.deckConfig);

  for (const player of room.players) {
    player.marks = 0;
    player.shots = 0;
    player.correctPicks = 0;
    player.hand = [];
    player.buffs = [];
    player.shotAlerts = [];
    player.playedThisRound = false;
    player.roundVote = null;
    dealCardsToPlayer(room, player, room.defaultHandSize, () => onDeckReshuffled(room));
  }
}

const COMMAND_HANDLERS = {
  shuffle_hands_to_deck: (room) => {
    let totalReturned = 0;
    for (const player of room.players) {
      totalReturned += player.hand.length;
      room.deck.push(...player.hand);
      player.hand = [];
    }
    room.deck = shuffleArray(room.deck);
    room.revealHands = false;
    return {
      eventType: 'owner',
      eventText: `Dono embaralhou todas as mãos no baralho (${totalReturned} carta(s)).`
    };
  },

  deal_to_all: (room, payload) => {
    const count = parseBoundedInt(payload.count ?? room.defaultHandSize, {
      min: 1,
      max: 10,
      label: 'A quantia de cartas'
    });
    room.revealHands = false;
    for (const player of room.players) {
      dealCardsToPlayer(room, player, count, () => onDeckReshuffled(room));
    }
    return {
      eventType: 'owner',
      eventText: `Dono distribuiu ${count} carta(s) para cada jogador.`
    };
  },

  reshuffle_discard: (room) => {
    room.discard = room.discard || [];
    const count = room.discard.length;
    if (count > 0) {
      room.deck.push(...room.discard);
      room.discard = [];
      room.deck = shuffleArray(room.deck);
    }
    return {
      eventType: 'deck',
      eventText: `Dono reembaralhou o descarte (${count} carta(s)) no monte.`
    };
  },

  reset_round_plays: (room) => {
    for (const p of room.players) {
      p.playedThisRound = false;
    }
    return {
      eventType: 'owner',
      eventText: `Dono liberou o uso de cartas na Rodada ${room.round}.`
    };
  },

  resolve_end_of_cycle: (room) => {
    const finishedCycle = room.cycle;
    resolveCycleEnd(room, 'manual_cycle_end');
    return {
      eventType: 'cycle',
      eventText: `Dono encerrou e resolveu o Ciclo ${finishedCycle}.`
    };
  },

  toggle_reveal_hands: (room) => {
    room.revealHands = !room.revealHands;
    return {
      eventType: 'owner',
      eventText: room.revealHands
        ? 'Dono revelou as mãos de todos na mesa.'
        : 'Dono ocultou as mãos.'
    };
  },

  restart_match: (room) => {
    resetMatchState(room);
    return {
      eventType: 'system',
      eventText: `Dono reiniciou a partida! (${room.defaultHandSize} cartas distribuídas por jogador).`
    };
  }
};

export function ownerUpdateSettings(
  room,
  { maxMarks, defaultHandSize, autoResolveCycle, roundCategory, defaultRoundCategory } = {}
) {
  const changes = [];

  if (defaultRoundCategory !== undefined) {
    validateRoundCategory(defaultRoundCategory, 'Categoria padrão');
    if (room.defaultRoundCategory !== defaultRoundCategory) {
      room.defaultRoundCategory = defaultRoundCategory;
      changes.push(
        `padrão das rodadas: ${defaultRoundCategory === 'important' ? '‼️ Importante' : '⭕ Rápida'}`
      );
    }
  }

  if (roundCategory !== undefined) {
    validateRoundCategory(roundCategory, 'Categoria da rodada');
    if (room.roundCategory !== roundCategory) {
      room.roundCategory = roundCategory;
      changes.push(
        `rodada atual: ${roundCategory === 'important' ? '‼️ Importante (1 shot)' : '⭕ Rápida (+1 marca)'}`
      );
    }
  }

  if (maxMarks !== undefined) {
    const parsed = parseBoundedInt(maxMarks, {
      min: 1,
      max: 20,
      label: 'O limite máximo de marcas'
    });
    const prev = room.maxMarks;
    room.maxMarks = parsed;
    for (const p of room.players) {
      if (p.marks >= room.maxMarks) {
        p.shots += 1;
        p.marks = 0;
        pushShotAlert(room, p, {
          shots: 1,
          reason: 'overflow',
          title: 'LIMITE REDUZIDO — ESTOUROU!',
          subtitle: `O limite caiu para ${room.maxMarks} marcas. Beba 1 shot e suas marcas zeraram.`
        });
      }
    }
    changes.push(`limite marcas: ${prev}→${parsed}`);
  }

  if (defaultHandSize !== undefined) {
    const parsed = parseBoundedInt(defaultHandSize, {
      min: 1,
      max: 10,
      label: 'A quantia padrão de cartas por mão'
    });
    const prev = room.defaultHandSize;
    room.defaultHandSize = parsed;
    changes.push(`cartas/mão padrão: ${prev}→${parsed}`);
  }

  if (typeof autoResolveCycle === 'boolean') {
    room.autoResolveCycle = autoResolveCycle;
    changes.push(`resolver ciclo auto: ${autoResolveCycle ? 'ATIVADO' : 'DESATIVADO'}`);
  }

  if (changes.length > 0) {
    commitRoomMutation(room, {
      eventType: 'owner',
      eventText: `Dono atualizou a sala (${changes.join(' | ')}).`,
      log: {
        tag: 'OWNER',
        source: 'ownerAdminService.js:ownerUpdateSettings',
        action: 'Configurações atualizadas',
        details: { changes }
      }
    });
  }
}

export function ownerSetPlayerMarks(room, targetPlayerId, { delta, value, applyOverflow = true }) {
  const target = getPlayerOrThrow(room, targetPlayerId);
  const prevMarks = target.marks;
  let exploded = false;

  if (typeof value === 'number' && Number.isFinite(value)) {
    target.marks = Math.max(0, Math.floor(value));
    if (applyOverflow && target.marks >= room.maxMarks) {
      target.shots += 1;
      target.marks = 0;
      exploded = true;
      pushShotAlert(room, target, {
        shots: 1,
        reason: 'overflow',
        title: 'VOCÊ ESTOUROU!',
        subtitle: `Suas marcas atingiram o limite (${room.maxMarks}). Beba 1 shot!`
      });
    }
  } else if (typeof delta === 'number' && Number.isFinite(delta)) {
    exploded = applyMarksWithOverflow(room, target, Math.trunc(delta), { applyOverflow });
  } else {
    throw createHttpError('Informe "delta" ou "value" numérico.', 400);
  }

  commitRoomMutation(room, {
    eventType: exploded ? 'shot' : 'owner',
    eventText: exploded
      ? `Dono ajustou marcas de ${target.name}: ESTOUROU (+1 shot e marcas zeradas)!`
      : `Dono ajustou marcas de ${target.name}: ${prevMarks} → ${target.marks}/${room.maxMarks}.`
  });
}

export function ownerSetPlayerStats(room, targetPlayerId, { shotsDelta, correctDelta }) {
  const target = getPlayerOrThrow(room, targetPlayerId);

  if (typeof shotsDelta === 'number') {
    const delta = Math.trunc(shotsDelta);
    target.shots = Math.max(0, target.shots + delta);
    if (delta > 0) {
      pushShotAlert(room, target, {
        shots: delta,
        reason: 'owner',
        title: 'HORA DO SHOT!',
        subtitle: `O Dono da Sala aplicou +${delta} shot(s) para você.`
      });
    }
  }

  if (typeof correctDelta === 'number') {
    target.correctPicks = Math.max(0, target.correctPicks + Math.trunc(correctDelta));
  }

  commitRoomMutation(room, {
    eventType: 'owner',
    eventText: `Estatísticas de ${target.name} atualizadas (${target.correctPicks} acertos • ${target.shots} shots).`
  });
}

export function ownerUpdateDeckConfig(room, updates) {
  const changedSummary = reconcileDeckConfig(room, updates);
  if (changedSummary.length > 0) {
    commitRoomMutation(room, {
      eventType: 'deck',
      eventText: `Dono atualizou o baralho (${changedSummary.join(', ')}).`,
      log: {
        tag: 'DECK',
        source: 'ownerAdminService.js:ownerUpdateDeckConfig',
        action: 'Baralho modificado',
        details: { changedSummary, deckCount: room.deck.length }
      }
    });
  }
}

export function ownerExecuteCommand(room, command, payload = {}) {
  const handler = COMMAND_HANDLERS[command];
  if (!handler) {
    throw createHttpError(`Comando desconhecido: ${command}`, 400);
  }

  const outcome = handler(room, payload) || {};

  commitRoomMutation(room, {
    eventType: outcome.eventType || null,
    eventText: outcome.eventText || null,
    log: {
      tag: 'OWNER',
      source: 'ownerAdminService.js:ownerExecuteCommand',
      action: `Comando executado: ${command}`,
      details: payload
    }
  });
}