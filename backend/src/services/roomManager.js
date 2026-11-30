import { CARDS_BY_ID, getDefaultDeckConfig } from '../data/cardsCatalog.js';
import { serverLog } from '../utils/logger.js';
import {
  generateRoomCode,
  saveRoom,
  getRoomOrThrow,
  getPlayerOrThrow,
  authenticatePlayer,
  assertOwner,
  markPlayerDisconnected,
  removePlayerFromRoom
} from '../store/roomStore.js';
import {
  randomId,
  shuffleArray,
  buildDeckFromConfig,
  dealCardsToPlayer,
  reconcileDeckConfig
} from '../engine/deckEngine.js';
import {
  MAX_ROUNDS,
  MAX_RECENT_PLAYS,
  getCycleFromRound,
  touchRoom,
  addEvent,
  onDeckReshuffled,
  pushShotAlert,
  applyMarksWithOverflow,
  applyPendingRoundVotes,
  resolveCycleInternal
} from '../engine/rulesEngine.js';
import { resolveCardEffect } from '../engine/cardEffects.js';
import { serializeRoomForPlayer } from '../engine/roomSerializer.js';

export {
  getRoomOrThrow,
  authenticatePlayer,
  assertOwner,
  markPlayerDisconnected,
  serializeRoomForPlayer
};

function normalizeAvatar(avatar) {
  return {
    iconId: String(avatar?.iconId || 'controller').slice(0, 32),
    bg: String(avatar?.bg || '#2563eb').slice(0, 16)
  };
}

function createPlayerModel(name, avatar) {
  const now = Date.now();
  return {
    id: randomId(6),
    token: randomId(12),
    name,
    avatar: normalizeAvatar(avatar),
    marks: 0,
    shots: 0,
    correctPicks: 0,
    hand: [],
    shotAlerts: [],
    playedThisRound: false,
    roundVote: null,
    joinedAt: now,
    lastSeenAt: now,
    disconnectedAt: null
  };
}

export function createRoom(ownerName, avatar = null) {
  const cleanName = String(ownerName || 'Anfitrião').trim().slice(0, 24) || 'Anfitrião';
  const code = generateRoomCode();
  const deckConfig = getDefaultDeckConfig();
  const owner = createPlayerModel(cleanName, avatar);
  const now = Date.now();

  const room = {
    code,
    ownerId: owner.id,
    status: 'playing',
    round: 1,
    cycle: 1,
    defaultRoundCategory: 'quick',
    roundCategory: 'quick',
    maxMarks: 5,
    defaultHandSize: 2,
    autoResolveCycle: true,
    revealHands: false,
    recentPlays: [],
    kickedPlayers: new Map(),
    deckConfig,
    deck: buildDeckFromConfig(deckConfig),
    discard: [],
    players: [owner],
    events: [],
    version: 1,
    createdAt: now,
    updatedAt: now
  };

  dealCardsToPlayer(room, owner, room.defaultHandSize, () => onDeckReshuffled(room));
  addEvent(room, 'system', `${owner.name} criou a sala ${code}.`);
  saveRoom(room);

  serverLog({
    tag: 'ROOM',
    source: 'roomManager.js:createRoom',
    room,
    player: owner,
    action: 'Nova sala criada',
    details: { deckCount: room.deck.length, defaultHandSize: room.defaultHandSize, roundCategory: room.roundCategory }
  });

  return {
    room,
    session: { playerId: owner.id, playerToken: owner.token, isOwner: true, roomCode: code }
  };
}

export function joinRoom(code, playerName, avatar = null) {
  const room = getRoomOrThrow(code);
  const fallbackName = `Jogador ${room.players.length + 1}`;
  const cleanName = String(playerName || fallbackName).trim().slice(0, 24) || fallbackName;
  const player = createPlayerModel(cleanName, avatar);

  if (room.status !== 'finished') {
    dealCardsToPlayer(room, player, room.defaultHandSize, () => onDeckReshuffled(room));
  }

  room.players.push(player);
  addEvent(room, 'join', `${player.name} entrou na sala (${player.hand.length} carta(s)).`);
  touchRoom(room);

  serverLog({
    tag: 'JOIN',
    source: 'roomManager.js:joinRoom',
    room,
    player,
    action: 'Jogador entrou na sala',
    details: { dealtCards: player.hand.length, totalPlayers: room.players.length }
  });

  return {
    room,
    session: { playerId: player.id, playerToken: player.token, isOwner: false, roomCode: room.code }
  };
}

export function leaveRoom(room, player) {
  return removePlayerFromRoom(room, player.id, { reason: 'leave' });
}

export function playCard(room, player, instanceId, targetPlayerId = null) {
  if (room.status === 'finished') {
    const err = new Error('A partida já foi encerrada.');
    err.status = 400;
    throw err;
  }
  if (player.playedThisRound) {
    const err = new Error('Você já jogou 1 carta nesta rodada (máximo 1 por rodada).');
    err.status = 400;
    throw err;
  }

  const cardIdx = player.hand.findIndex((c) => c.instanceId === instanceId);
  if (cardIdx === -1) {
    const err = new Error('Esta carta não está na sua mão.');
    err.status = 400;
    throw err;
  }

  const [playedInstance] = player.hand.splice(cardIdx, 1);
  const cardDef = CARDS_BY_ID[playedInstance.cardId];
  const target = targetPlayerId ? room.players.find((p) => p.id === targetPlayerId) : null;

  const exploded = applyMarksWithOverflow(room, player, cardDef.cost, { applyOverflow: true });
  const effectNote = resolveCardEffect({ room, player, cardDef, target });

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
  if (room.recentPlays.length > MAX_RECENT_PLAYS) room.recentPlays.shift();

  const costText = cardDef.cost > 0 ? `pagou ${cardDef.cost} marca(s)` : 'custo 0';
  const explodeText = exploded ? ` — ESTOUROU (${room.maxMarks} marcas): +1 shot!` : '';
  addEvent(room, 'card', `${player.name} jogou "${cardDef.name}" (${costText})${explodeText}${effectNote}`);
  touchRoom(room);

  serverLog({
    tag: 'CARD',
    source: 'roomManager.js:playCard',
    room,
    player,
    action: `Carta "${cardDef.name}" jogada`,
    details: { playId: playEntry.playId, cost: cardDef.cost, exploded, target: target?.name || null }
  });

  return { exploded, card: cardDef, playEntry };
}

export function recordRoundOutcome(room, actor, targetPlayerId, outcomeType) {
  if (room.status === 'finished') {
    const err = new Error('A partida já foi encerrada.');
    err.status = 400;
    throw err;
  }

  const target = getPlayerOrThrow(room, targetPlayerId || actor.id);
  if (target.id !== actor.id && room.ownerId !== actor.id) {
    const err = new Error('Você só pode selecionar o resultado para si mesmo (ou ser o Dono).');
    err.status = 403;
    throw err;
  }

  let nextVote = null;
  if (outcomeType === 'correct') {
    nextVote = 'correct';
  } else if (outcomeType === 'miss' || outcomeType === 'quick_miss' || outcomeType === 'important_miss') {
    nextVote = 'miss';
  } else if (outcomeType !== null && outcomeType !== '' && outcomeType !== 'none') {
    const err = new Error('Escolha inválida (use "correct", "miss" ou null).');
    err.status = 400;
    throw err;
  }

  target.roundVote = nextVote;
  touchRoom(room);

  serverLog({
    tag: 'ROOM',
    source: 'roomManager.js:recordRoundOutcome',
    room,
    player: target,
    action: `Seleção pendente da Rodada ${room.round}: ${nextVote || 'nenhuma'}`
  });
}

export function ownerKickPlayer(room, owner, targetPlayerId) {
  if (targetPlayerId === owner.id) {
    const err = new Error('Você não pode expulsar a si mesmo.');
    err.status = 400;
    throw err;
  }
  const target = getPlayerOrThrow(room, targetPlayerId);
  room.kickedPlayers.set(target.id, Date.now());
  removePlayerFromRoom(room, target.id, { reason: 'kick' });
}

export function ownerSetRound(room, newRound, resetPlayedFlags = true) {
  const parsed = Number(newRound);

  if (parsed > MAX_ROUNDS && room.round === MAX_ROUNDS && room.autoResolveCycle && room.status !== 'finished') {
    resolveCycleInternal(room, {
      finishedCycle: room.cycle,
      targetRound: MAX_ROUNDS,
      finishMatch: true,
      triggerLabel: 'Ciclo automático'
    });
    touchRoom(room);
    return;
  }

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_ROUNDS) {
    const err = new Error(`A rodada deve estar entre 1 e ${MAX_ROUNDS}.`);
    err.status = 400;
    throw err;
  }

  const prevRound = room.round;
  const prevCycle = room.cycle;
  const nextCycle = getCycleFromRound(parsed);
  const isAdvancing = parsed > prevRound;

  if (room.autoResolveCycle && nextCycle > prevCycle) {
    resolveCycleInternal(room, {
      finishedCycle: prevCycle,
      targetRound: parsed,
      finishMatch: false,
      triggerLabel: 'Ciclo automático'
    });
    touchRoom(room);
    return;
  }

  if (isAdvancing) applyPendingRoundVotes(room);

  room.round = parsed;
  room.cycle = nextCycle;
  room.roundCategory = room.defaultRoundCategory;
  room.revealHands = false;
  if (room.status === 'finished' && parsed < MAX_ROUNDS) room.status = 'playing';

  if (resetPlayedFlags) {
    room.players.forEach((p) => {
      p.playedThisRound = false;
      p.roundVote = null;
    });
  }

  const catLabel = room.roundCategory === 'important' ? '‼️ Importante' : '⭕ Rápida';
  addEvent(room, 'owner', `Rodada ${prevRound} → ${room.round} (Ciclo ${room.cycle}/6 • ${catLabel}).`);
  touchRoom(room);
}

export function ownerUpdateSettings(
  room,
  { maxMarks, defaultHandSize, autoResolveCycle, roundCategory, defaultRoundCategory } = {}
) {
  const changes = [];

  if (defaultRoundCategory !== undefined) {
    if (defaultRoundCategory !== 'important' && defaultRoundCategory !== 'quick') {
      const err = new Error('Categoria padrão inválida (use "quick" ou "important").');
      err.status = 400;
      throw err;
    }
    if (room.defaultRoundCategory !== defaultRoundCategory) {
      room.defaultRoundCategory = defaultRoundCategory;
      changes.push(`padrão das rodadas: ${defaultRoundCategory === 'important' ? '‼️ Importante' : '⭕ Rápida'}`);
    }
  }

  if (roundCategory !== undefined) {
    if (roundCategory !== 'important' && roundCategory !== 'quick') {
      const err = new Error('Categoria da rodada inválida (use "important" ou "quick").');
      err.status = 400;
      throw err;
    }
    if (room.roundCategory !== roundCategory) {
      room.roundCategory = roundCategory;
      changes.push(`rodada atual: ${roundCategory === 'important' ? '‼️ Importante (1 shot)' : '⭕ Rápida (+1 marca)'}`);
    }
  }

  if (maxMarks !== undefined) {
    const parsed = Number(maxMarks);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
      const err = new Error('O limite máximo de marcas deve ser entre 1 e 20.');
      err.status = 400;
      throw err;
    }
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
    const parsed = Number(defaultHandSize);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
      const err = new Error('A quantia padrão de cartas por mão deve ser entre 1 e 10.');
      err.status = 400;
      throw err;
    }
    const prev = room.defaultHandSize;
    room.defaultHandSize = parsed;
    changes.push(`cartas/mão padrão: ${prev}→${parsed}`);
  }

  if (typeof autoResolveCycle === 'boolean') {
    room.autoResolveCycle = autoResolveCycle;
    changes.push(`resolver ciclo auto: ${autoResolveCycle ? 'ATIVADO' : 'DESATIVADO'}`);
  }

  if (changes.length > 0) {
    addEvent(room, 'owner', `Dono atualizou a sala (${changes.join(' | ')}).`);
    touchRoom(room);
    serverLog({
      tag: 'OWNER',
      source: 'roomManager.js:ownerUpdateSettings',
      room,
      action: 'Configurações atualizadas',
      details: { changes }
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
    const err = new Error('Informe "delta" ou "value" numérico.');
    err.status = 400;
    throw err;
  }

  addEvent(
    room,
    exploded ? 'shot' : 'owner',
    exploded
      ? `Dono ajustou marcas de ${target.name}: ESTOUROU (+1 shot e marcas zeradas)!`
      : `Dono ajustou marcas de ${target.name}: ${prevMarks} → ${target.marks}/${room.maxMarks}.`
  );
  touchRoom(room);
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
    addEvent(room, 'owner', `Dono ajustou shots de ${target.name} para ${target.shots}.`);
  }
  if (typeof correctDelta === 'number') {
    target.correctPicks = Math.max(0, target.correctPicks + Math.trunc(correctDelta));
    addEvent(room, 'owner', `Dono ajustou bolão de ${target.name} para ${target.correctPicks}.`);
  }
  touchRoom(room);
}

export function ownerUpdateDeckConfig(room, updates) {
  const changedSummary = reconcileDeckConfig(room, updates);
  if (changedSummary.length > 0) {
    addEvent(room, 'deck', `Dono atualizou o baralho (${changedSummary.join(', ')}).`);
    touchRoom(room);
    serverLog({
      tag: 'DECK',
      source: 'roomManager.js:ownerUpdateDeckConfig',
      room,
      action: 'Baralho modificado',
      details: { changedSummary, deckCount: room.deck.length }
    });
  }
}

export function ownerExecuteCommand(room, command, payload = {}) {
  switch (command) {
    case 'shuffle_hands_to_deck': {
      let totalReturned = 0;
      for (const player of room.players) {
        totalReturned += player.hand.length;
        room.deck.push(...player.hand);
        player.hand = [];
      }
      room.deck = shuffleArray(room.deck);
      room.revealHands = false;
      addEvent(room, 'owner', `Dono embaralhou todas as mãos no baralho (${totalReturned} carta(s)).`);
      break;
    }

    case 'deal_to_all': {
      const count = Math.max(1, Math.min(10, Number(payload.count || room.defaultHandSize)));
      room.revealHands = false;
      for (const player of room.players) {
        dealCardsToPlayer(room, player, count, () => onDeckReshuffled(room));
      }
      addEvent(room, 'owner', `Dono distribuiu ${count} carta(s) para cada jogador.`);
      break;
    }

    case 'reshuffle_discard': {
      const count = room.discard.length;
      if (count > 0) {
        room.deck.push(...room.discard);
        room.discard = [];
        room.deck = shuffleArray(room.deck);
      }
      addEvent(room, 'deck', `Dono reembaralhou o descarte (${count} carta(s)) no monte.`);
      break;
    }

    case 'reset_round_plays': {
      room.players.forEach((p) => {
        p.playedThisRound = false;
      });
      addEvent(room, 'owner', `Dono liberou o uso de cartas na Rodada ${room.round}.`);
      break;
    }

    case 'resolve_end_of_cycle': {
      resolveCycleInternal(room, {
        finishedCycle: room.cycle,
        targetRound: Math.min(MAX_ROUNDS, room.round + 1),
        finishMatch: room.round >= MAX_ROUNDS,
        triggerLabel: 'Dono'
      });
      break;
    }

    case 'toggle_reveal_hands': {
      room.revealHands = !room.revealHands;
      addEvent(room, 'owner', room.revealHands ? 'Dono revelou as mãos de todos na mesa.' : 'Dono ocultou as mãos.');
      break;
    }

    case 'restart_match': {
      room.status = 'playing';
      room.round = 1;
      room.cycle = 1;
      room.roundCategory = room.defaultRoundCategory;
      room.revealHands = false;
      room.discard = [];
      room.recentPlays = [];
      room.deck = buildDeckFromConfig(room.deckConfig);
      for (const player of room.players) {
        player.marks = 0;
        player.shots = 0;
        player.correctPicks = 0;
        player.hand = [];
        player.shotAlerts = [];
        player.playedThisRound = false;
        player.roundVote = null;
        dealCardsToPlayer(room, player, room.defaultHandSize, () => onDeckReshuffled(room));
      }
      addEvent(room, 'system', `Dono reiniciou a partida! (${room.defaultHandSize} cartas distribuídas por jogador).`);
      break;
    }

    default: {
      const err = new Error(`Comando desconhecido: ${command}`);
      err.status = 400;
      throw err;
    }
  }

  touchRoom(room);
  serverLog({
    tag: 'OWNER',
    source: 'roomManager.js:ownerExecuteCommand',
    room,
    action: `Comando executado: ${command}`,
    details: payload
  });
}