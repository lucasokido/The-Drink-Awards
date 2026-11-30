import crypto from 'crypto';
import { CARDS_CATALOG, CARDS_BY_ID, getDefaultDeckConfig } from '../data/cardsCatalog.js';
import { serverLog } from '../utils/logger.js';

const MAX_ROUNDS = 30;
const ROUNDS_PER_CYCLE = 5;
const MAX_EVENTS = 120;
const MAX_RECENT_PLAYS = 12;
const MAX_SHOT_ALERTS = 12;
const ROOM_TTL_MS = 1000 * 60 * 60 * 6;

// Detecção automática de jogadores que fecharam a aba ou ficaram offline
const SOFT_DISCONNECT_GRACE_MS = 4000; // 4s (permite F5 sem sair da sala)
const INACTIVITY_TIMEOUT_MS = 20000;   // 20s sem polling -> remove automaticamente
const PRESENCE_SWEEP_MS = 2500;

const rooms = new Map();

function randomId(bytes = 6) {
  return crypto.randomBytes(bytes).toString('hex');
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 6; i += 1) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getCycleFromRound(round) {
  return Math.ceil(round / ROUNDS_PER_CYCLE);
}

function normalizeAvatar(avatar) {
  return {
    iconId: String(avatar?.iconId || 'controller').slice(0, 32),
    bg: String(avatar?.bg || '#2563eb').slice(0, 16)
  };
}

function createCardInstance(cardId) {
  return { instanceId: randomId(6), cardId };
}

function buildDeckFromConfig(deckConfig) {
  const deck = [];
  for (const card of CARDS_CATALOG) {
    const copies = Math.max(0, Math.min(20, Number(deckConfig[card.id] ?? card.defaultCopies)));
    for (let i = 0; i < copies; i += 1) {
      deck.push(createCardInstance(card.id));
    }
  }
  return shuffleArray(deck);
}

function addEvent(room, type, message, meta = {}) {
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

function pushShotAlert(room, player, { shots, reason, title, subtitle, leftoverCards = [] }) {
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
    source: 'roomManager.js:pushShotAlert',
    room,
    player,
    action: `Popup de shot enfileirado (${shots} shot(s))`,
    details: { alertId: alert.alertId, reason, totalShots: player.shots }
  });
}

function touchRoom(room) {
  room.version += 1;
  room.updatedAt = Date.now();
}

function drawOneCard(room) {
  if (room.deck.length === 0 && room.discard.length > 0) {
    room.deck = shuffleArray(room.discard);
    room.discard = [];
    addEvent(room, 'deck', 'O monte acabou! O descarte foi reembaralhado no monte.');
    serverLog({
      tag: 'DECK',
      source: 'roomManager.js:drawOneCard',
      room,
      action: 'Descarte reembaralhado automaticamente no monte',
      details: { deckCount: room.deck.length }
    });
  }
  return room.deck.pop() || null;
}

function dealCardsToPlayer(room, player, count) {
  let dealt = 0;
  for (let i = 0; i < count; i += 1) {
    const card = drawOneCard(room);
    if (!card) break;
    player.hand.push(card);
    dealt += 1;
  }
  return dealt;
}

function applyMarksWithOverflow(room, player, delta, { applyOverflow = true } = {}) {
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

function getPlayerOrThrow(room, playerId) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) {
    const err = new Error('Jogador não encontrado na sala.');
    err.status = 404;
    throw err;
  }
  return player;
}

function removePlayerFromRoom(room, playerId, { reason = 'leave', eventMessage = null } = {}) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { removed: null, closed: false };

  const [removed] = room.players.splice(idx, 1);

  // Devolve as cartas da mão ao monte e embaralha
  if (removed.hand.length > 0) {
    room.deck.push(...removed.hand);
    room.deck = shuffleArray(room.deck);
  }

  // Se ninguém restou, encerra a sala automaticamente
  if (room.players.length === 0) {
    rooms.delete(room.code);
    serverLog({
      tag: 'CLOSE',
      source: 'roomManager.js:removePlayerFromRoom',
      room,
      player: removed,
      action: `Último jogador saiu (${reason}) — sala encerrada e removida da memória`
    });
    return { removed, closed: true };
  }

  const defaultMsg =
    reason === 'kick'
      ? `${removed.name} foi expulso da sala pelo Dono.`
      : reason === 'inactivity'
        ? `${removed.name} desconectou-se e saiu automaticamente da sala.`
        : `${removed.name} saiu da sala.`;

  addEvent(room, reason === 'kick' ? 'owner' : 'join', eventMessage || defaultMsg);

  // Transfere posse se o Dono saiu/desconectou
  if (room.ownerId === removed.id) {
    const newOwner = room.players[0];
    room.ownerId = newOwner.id;
    addEvent(room, 'owner', `${newOwner.name} agora é o Dono da Sala.`);
    serverLog({
      tag: 'OWNER',
      source: 'roomManager.js:removePlayerFromRoom',
      room,
      player: newOwner,
      action: 'Posse da sala transferida após saída do dono anterior',
      details: { previousOwner: removed.name, reason }
    });
  }

  touchRoom(room);
  serverLog({
    tag: 'LEAVE',
    source: 'roomManager.js:removePlayerFromRoom',
    room,
    player: removed,
    action: `Jogador removido da sala (${reason})`,
    details: { returnedCards: removed.hand.length, remainingPlayers: room.players.length }
  });

  return { removed, closed: false };
}

function resolveCycleInternal(room, { finishedCycle, targetRound, finishMatch = false, triggerLabel = 'Dono' }) {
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
    ? `Punições: ${penalties.join(' | ')}.`
    : 'Ninguém ficou com cartas na mão!';

  if (finishMatch) {
    room.status = 'finished';
    room.revealHands = true;
    addEvent(room, 'cycle', `${triggerLabel}: Fim do Ciclo ${finishedCycle}! ${penaltyText} Partida encerrada!`);
  } else {
    for (const player of room.players) {
      dealCardsToPlayer(room, player, room.defaultHandSize);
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
    source: 'roomManager.js:resolveCycleInternal',
    room,
    action: `Ciclo ${finishedCycle} resolvido (${triggerLabel})`,
    details: { finishMatch, targetRound, defaultHandSize: room.defaultHandSize, penaltiesCount: penalties.length }
  });
}

export function getRoomOrThrow(code) {
  const normalized = String(code || '').trim().toUpperCase();
  const room = rooms.get(normalized);
  if (!room) {
    const err = new Error('Sala não encontrada ou já foi encerrada.');
    err.status = 404;
    throw err;
  }
  return room;
}

export function authenticatePlayer(room, playerId, playerToken, { touchPresence = true } = {}) {
  if (playerId && room.kickedPlayers.has(playerId)) {
    const err = new Error('Você foi expulso da sala pelo Dono.');
    err.status = 403;
    err.code = 'KICKED';
    throw err;
  }

  const player = room.players.find((p) => p.id === playerId && p.token === playerToken);
  if (!player) {
    const err = new Error('Sessão inválida ou desconectada desta sala.');
    err.status = 401;
    throw err;
  }

  if (touchPresence) {
    player.lastSeenAt = Date.now();
    player.disconnectedAt = null;
  }

  return player;
}

export function assertOwner(room, player) {
  if (room.ownerId !== player.id) {
    const err = new Error('Apenas o Dono da Sala pode executar esta ação.');
    err.status = 403;
    throw err;
  }
}

export function createRoom(ownerName, avatar = null) {
  const cleanName = String(ownerName || 'Anfitrião').trim().slice(0, 24) || 'Anfitrião';
  const code = generateRoomCode();
  const ownerId = randomId(6);
  const ownerToken = randomId(12);
  const deckConfig = getDefaultDeckConfig();
  const now = Date.now();

  const owner = {
    id: ownerId,
    token: ownerToken,
    name: cleanName,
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

  const room = {
    code,
    ownerId,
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

  dealCardsToPlayer(room, owner, room.defaultHandSize);
  addEvent(room, 'system', `${owner.name} criou a sala ${code}.`);
  rooms.set(code, room);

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
    session: { playerId: ownerId, playerToken: ownerToken, isOwner: true, roomCode: code }
  };
}

export function joinRoom(code, playerName, avatar = null) {
  const room = getRoomOrThrow(code);
  const cleanName = String(playerName || `Jogador ${room.players.length + 1}`).trim().slice(0, 24)
    || `Jogador ${room.players.length + 1}`;

  const playerId = randomId(6);
  const playerToken = randomId(12);
  const now = Date.now();

  const player = {
    id: playerId,
    token: playerToken,
    name: cleanName,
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

  if (room.status !== 'finished') {
    dealCardsToPlayer(room, player, room.defaultHandSize);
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
    session: { playerId, playerToken, isOwner: false, roomCode: room.code }
  };
}

export function leaveRoom(room, player) {
  return removePlayerFromRoom(room, player.id, { reason: 'leave' });
}

export function markPlayerDisconnected(room, player) {
  player.disconnectedAt = Date.now();
  serverLog({
    tag: 'LEAVE',
    source: 'roomManager.js:markPlayerDisconnected',
    room,
    player,
    action: `Janela fechada detectada (remoção automática em ${SOFT_DISCONNECT_GRACE_MS / 1000}s se não reconectar)`
  });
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

  let effectNote = '';
  if (cardDef.id === 'aplauso' && player.marks > 0) {
    player.marks = Math.max(0, player.marks - 1);
    effectNote = ' (-1 marca aplicada).';
  } else if (cardDef.id === 'hotfix') {
    player.marks = 0;
    effectNote = ' (marcas zeradas sem shot).';
  } else if (cardDef.id === 'troca' && target && target.id !== player.id) {
    const temp = player.marks;
    player.marks = target.marks;
    target.marks = temp;
    effectNote = ` (trocou marcas com ${target.name}).`;
  } else if (cardDef.id === 'crash' && target) {
    target.shots += 1;
    target.marks = 0;
    pushShotAlert(room, target, {
      shots: 1,
      reason: 'card_effect',
      title: 'CRASH!',
      subtitle: `${player.name} usou Crash em você: beba 1 shot e suas marcas foram zeradas.`
    });
    effectNote = ` (${target.name} estourou: +1 shot e marcas zeradas).`;
  } else if (cardDef.id === 'roubo' && target) {
    target.shots += 1;
    pushShotAlert(room, target, {
      shots: 1,
      reason: 'card_effect',
      title: 'ROUBO!',
      subtitle: `${player.name} usou Roubo! em você: beba 1 shot imediato.`
    });
    effectNote = ` (${target.name} tomou 1 shot).`;
  } else if (cardDef.id === 'reset') {
    for (const p of room.players) {
      room.deck.push(...p.hand);
      p.hand = [];
    }
    room.deck = shuffleArray(room.deck);
    for (const p of room.players) {
      dealCardsToPlayer(room, p, room.defaultHandSize);
    }
    effectNote = ` (mãos reembaralhadas e todos compraram ${room.defaultHandSize} cartas).`;
  } else if (target) {
    effectNote = ` (alvo: ${target.name}).`;
  }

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
    card: {
      instanceId: playedInstance.instanceId,
      ...cardDef
    }
  };
  room.recentPlays.push(playEntry);
  if (room.recentPlays.length > MAX_RECENT_PLAYS) {
    room.recentPlays.shift();
  }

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
    details: {
      playId: playEntry.playId,
      cost: cardDef.cost,
      marksAfter: `${player.marks}/${room.maxMarks}`,
      exploded,
      target: target?.name || null
    }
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
    const err = new Error('Você só pode registrar resultado para si mesmo (ou ser o Dono).');
    err.status = 403;
    throw err;
  }

  // Impede alterar ou votar mais de uma vez na mesma rodada
  if (target.roundVote !== null) {
    const err = new Error('Você já confirmou sua escolha nesta rodada.');
    err.status = 400;
    throw err;
  }

  let resolvedType = outcomeType;
  if (outcomeType === 'miss') {
    resolvedType = room.roundCategory === 'important' ? 'important_miss' : 'quick_miss';
  }

  if (resolvedType === 'correct') {
    target.correctPicks += 1;
    target.roundVote = 'correct';
    addEvent(room, 'score', `${target.name} confirmou ACERTO no bolão (Rodada ${room.round})!`);
  } else if (resolvedType === 'quick_miss') {
    target.roundVote = 'miss';
    const exploded = applyMarksWithOverflow(room, target, 1, { applyOverflow: true });
    addEvent(
      room,
      exploded ? 'shot' : 'marks',
      exploded
        ? `${target.name} confirmou ERRO (⭕ Rápida) e ESTOUROU! +1 shot e marcas zeradas.`
        : `${target.name} confirmou ERRO (⭕ Rápida): +1 marca → ${target.marks}/${room.maxMarks}.`
    );
  } else if (resolvedType === 'important_miss') {
    target.roundVote = 'miss';
    target.shots += 1;
    pushShotAlert(room, target, {
      shots: 1,
      reason: 'important_miss',
      title: 'CATEGORIA IMPORTANTE (‼️)',
      subtitle: 'Você errou uma Categoria Importante. Beba 1 shot imediato!'
    });
    addEvent(room, 'shot', `${target.name} confirmou ERRO (‼️ Importante): 1 shot imediato!`);
  } else {
    const err = new Error('Tipo de resultado inválido.');
    err.status = 400;
    throw err;
  }

  touchRoom(room);
  serverLog({
    tag: 'ROOM',
    source: 'roomManager.js:recordRoundOutcome',
    room,
    player: target,
    action: `Voto da rodada confirmado: ${target.roundVote} (${resolvedType})`,
    details: { marks: target.marks, shots: target.shots, correctPicks: target.correctPicks }
  });
}

// =========================
// CONTROLES DO DONO DA SALA
// =========================

export function ownerKickPlayer(room, owner, targetPlayerId) {
  if (targetPlayerId === owner.id) {
    const err = new Error('Você não pode expulsar a si mesmo.');
    err.status = 400;
    throw err;
  }

  const target = getPlayerOrThrow(room, targetPlayerId);
  room.kickedPlayers.set(target.id, Date.now());
  removePlayerFromRoom(room, target.id, { reason: 'kick' });

  serverLog({
    tag: 'OWNER',
    source: 'roomManager.js:ownerKickPlayer',
    room,
    player: owner,
    action: `Dono expulsou o jogador ${target.name} (${target.id})`
  });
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

  room.round = parsed;
  room.cycle = nextCycle;
  room.roundCategory = room.defaultRoundCategory; // Reseta para o padrão configurado da sala
  room.revealHands = false;
  if (room.status === 'finished' && parsed < MAX_ROUNDS) {
    room.status = 'playing';
  }
  if (resetPlayedFlags) {
    room.players.forEach((p) => {
      p.playedThisRound = false;
      p.roundVote = null; // Libera nova escolha de Acertei/Errei na nova rodada
    });
  }

  const catLabel = room.roundCategory === 'important' ? '‼️ Importante' : '⭕ Rápida';
  addEvent(room, 'owner', `Dono alterou a rodada: ${prevRound} → ${room.round} (Ciclo ${room.cycle}/6 • ${catLabel}).`);
  touchRoom(room);

  serverLog({
    tag: 'OWNER',
    source: 'roomManager.js:ownerSetRound',
    room,
    action: `Rodada alterada: ${prevRound} -> ${room.round} (resetado para ${room.roundCategory})`,
    details: { prevCycle, nextCycle, defaultRoundCategory: room.defaultRoundCategory }
  });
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
      const label = defaultRoundCategory === 'important' ? '‼️ Importante' : '⭕ Rápida';
      changes.push(`padrão das rodadas: ${label}`);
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
      const label = roundCategory === 'important' ? '‼️ Importante (1 shot)' : '⭕ Rápida (+1 marca)';
      changes.push(`rodada atual: ${label}`);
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
      action: 'Configurações da sala atualizadas',
      details: {
        defaultRoundCategory: room.defaultRoundCategory,
        roundCategory: room.roundCategory,
        maxMarks: room.maxMarks,
        defaultHandSize: room.defaultHandSize,
        autoResolveCycle: room.autoResolveCycle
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

  serverLog({
    tag: 'OWNER',
    source: 'roomManager.js:ownerSetPlayerMarks',
    room,
    player: target,
    action: 'Marcas ajustadas pelo dono',
    details: { prevMarks, newMarks: target.marks, exploded }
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
    addEvent(room, 'owner', `Dono ajustou shots de ${target.name} para ${target.shots}.`);
  }
  if (typeof correctDelta === 'number') {
    target.correctPicks = Math.max(0, target.correctPicks + Math.trunc(correctDelta));
    addEvent(room, 'owner', `Dono ajustou bolão de ${target.name} para ${target.correctPicks}.`);
  }
  touchRoom(room);
  serverLog({
    tag: 'OWNER',
    source: 'roomManager.js:ownerSetPlayerStats',
    room,
    player: target,
    action: 'Estatísticas ajustadas pelo dono',
    details: { shots: target.shots, correctPicks: target.correctPicks }
  });
}

export function ownerUpdateDeckConfig(room, updates) {
  if (!updates || typeof updates !== 'object') {
    const err = new Error('Payload de configuração de baralho inválido.');
    err.status = 400;
    throw err;
  }

  const changedSummary = [];
  for (const [cardId, rawCopies] of Object.entries(updates)) {
    const cardDef = CARDS_BY_ID[cardId];
    if (!cardDef) continue;

    const targetCopies = Math.max(0, Math.min(20, Math.floor(Number(rawCopies))));
    if (Number.isNaN(targetCopies)) continue;

    const prevCopies = room.deckConfig[cardId] ?? cardDef.defaultCopies;
    if (targetCopies === prevCopies) continue;

    room.deckConfig[cardId] = targetCopies;

    const countInDeck = room.deck.filter((c) => c.cardId === cardId).length;
    const countInDiscard = room.discard.filter((c) => c.cardId === cardId).length;
    const countInHands = room.players.reduce(
      (sum, p) => sum + p.hand.filter((c) => c.cardId === cardId).length,
      0
    );
    let diff = targetCopies - (countInDeck + countInDiscard + countInHands);

    if (diff > 0) {
      for (let i = 0; i < diff; i += 1) {
        room.deck.push(createCardInstance(cardId));
      }
      room.deck = shuffleArray(room.deck);
    } else if (diff < 0) {
      let toRemove = Math.abs(diff);
      room.deck = room.deck.filter((c) => !(toRemove > 0 && c.cardId === cardId && toRemove--));
      if (toRemove > 0) {
        room.discard = room.discard.filter((c) => !(toRemove > 0 && c.cardId === cardId && toRemove--));
      }
      if (toRemove > 0) {
        for (const p of room.players) {
          p.hand = p.hand.filter((c) => !(toRemove > 0 && c.cardId === cardId && toRemove--));
        }
      }
    }

    changedSummary.push(`${cardDef.name}: ${prevCopies}→${targetCopies}`);
  }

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
        dealCardsToPlayer(room, player, count);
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
      const isFinal = room.round >= MAX_ROUNDS;
      resolveCycleInternal(room, {
        finishedCycle: room.cycle,
        targetRound: Math.min(MAX_ROUNDS, room.round + 1),
        finishMatch: isFinal,
        triggerLabel: 'Dono'
      });
      break;
    }

    case 'toggle_reveal_hands': {
      room.revealHands = !room.revealHands;
      addEvent(
        room,
        'owner',
        room.revealHands ? 'Dono revelou as mãos de todos na mesa.' : 'Dono ocultou as mãos.'
      );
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
        dealCardsToPlayer(room, player, room.defaultHandSize);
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

export function serializeRoomForPlayer(room, requesterPlayerId) {
  const isCycleEndRound = room.round % ROUNDS_PER_CYCLE === 0;
  const requester = room.players.find((p) => p.id === requesterPlayerId);

  const ranking = [...room.players]
    .sort((a, b) => {
      if (b.correctPicks !== a.correctPicks) return b.correctPicks - a.correctPicks;
      if (a.marks !== b.marks) return a.marks - b.marks;
      return a.shots - b.shots;
    })
    .map((p, idx) => ({
      position: idx + 1,
      id: p.id,
      name: p.name,
      correctPicks: p.correctPicks,
      marks: p.marks,
      shots: p.shots
    }));

  const players = room.players.map((p) => {
    const canSeeHand = p.id === requesterPlayerId || room.revealHands;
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
      hand: canSeeHand
        ? p.hand.map((inst) => ({
            instanceId: inst.instanceId,
            ...CARDS_BY_ID[inst.cardId]
          }))
        : null
    };
  });

  const recentDiscard = room.discard
    .slice(-10)
    .reverse()
    .map((inst) => ({
      instanceId: inst.instanceId,
      ...CARDS_BY_ID[inst.cardId]
    }));

  const totalConfiguredCards = Object.values(room.deckConfig).reduce((acc, n) => acc + n, 0);

  return {
    code: room.code,
    version: room.version,
    status: room.status,
    ownerId: room.ownerId,
    round: room.round,
    maxRounds: MAX_ROUNDS,
    cycle: room.cycle,
    maxCycles: MAX_ROUNDS / ROUNDS_PER_CYCLE,
    isCycleEndRound,
    defaultRoundCategory: room.defaultRoundCategory,
    roundCategory: room.roundCategory,
    maxMarks: room.maxMarks,
    defaultHandSize: room.defaultHandSize,
    autoResolveCycle: room.autoResolveCycle,
    revealHands: room.revealHands,
    deckCount: room.deck.length,
    discardCount: room.discard.length,
    totalConfiguredCards,
    recentPlays: room.recentPlays,
    myShotAlerts: requester ? requester.shotAlerts : [],
    recentDiscard,
    deckConfig: room.deckConfig,
    catalog: CARDS_CATALOG,
    players,
    ranking,
    events: room.events
  };
}

// Varredor automático de presença (remove quem fechou a janela ou ficou inativo)
setInterval(() => {
  const now = Date.now();
  for (const [, room] of rooms.entries()) {
    const stalePlayerIds = [];

    for (const player of room.players) {
      const softExpired =
        player.disconnectedAt !== null && now - player.disconnectedAt >= SOFT_DISCONNECT_GRACE_MS;
      const heartbeatExpired = now - player.lastSeenAt >= INACTIVITY_TIMEOUT_MS;

      if (softExpired || heartbeatExpired) {
        stalePlayerIds.push(player.id);
      }
    }

    for (const pid of stalePlayerIds) {
      const { closed } = removePlayerFromRoom(room, pid, { reason: 'inactivity' });
      if (closed) break;
    }

    // Limpeza de salas muito antigas caso sobrem órfãs
    if (rooms.has(room.code) && now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(room.code);
      serverLog({
        tag: 'CLOSE',
        source: 'roomManager.js:TTL',
        room,
        action: 'Sala expirada por inatividade'
      });
    }
  }
}, PRESENCE_SWEEP_MS).unref();