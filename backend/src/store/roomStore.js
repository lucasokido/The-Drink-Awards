import { serverLog } from '../utils/logger.js';
import { shuffleArray } from '../engine/deckEngine.js';
import { addEvent, touchRoom } from '../engine/rulesEngine.js';

const ROOM_TTL_MS = 1000 * 60 * 60 * 6;
const SOFT_DISCONNECT_GRACE_MS = 4000; // Permite F5 sem sair da sala
const INACTIVITY_TIMEOUT_MS = 20000;   // Remove automaticamente após 20s sem polling
const PRESENCE_SWEEP_MS = 2500;

const rooms = new Map();

export function generateRoomCode() {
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

export function saveRoom(room) {
  rooms.set(room.code, room);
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

export function getPlayerOrThrow(room, playerId) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) {
    const err = new Error('Jogador não encontrado na sala.');
    err.status = 404;
    throw err;
  }
  return player;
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

export function markPlayerDisconnected(room, player) {
  player.disconnectedAt = Date.now();
  serverLog({
    tag: 'LEAVE',
    source: 'roomStore.js:markPlayerDisconnected',
    room,
    player,
    action: `Janela fechada detectada (remoção automática em ${SOFT_DISCONNECT_GRACE_MS / 1000}s se não reconectar)`
  });
}

export function removePlayerFromRoom(room, playerId, { reason = 'leave', eventMessage = null } = {}) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { removed: null, closed: false };

  const [removed] = room.players.splice(idx, 1);

  if (removed.hand.length > 0) {
    room.deck.push(...removed.hand);
    room.deck = shuffleArray(room.deck);
  }

  if (room.players.length === 0) {
    rooms.delete(room.code);
    serverLog({
      tag: 'CLOSE',
      source: 'roomStore.js:removePlayerFromRoom',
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

  if (room.ownerId === removed.id) {
    const newOwner = room.players[0];
    room.ownerId = newOwner.id;
    addEvent(room, 'owner', `${newOwner.name} agora é o Dono da Sala.`);
    serverLog({
      tag: 'OWNER',
      source: 'roomStore.js:removePlayerFromRoom',
      room,
      player: newOwner,
      action: 'Posse da sala transferida após saída do dono anterior',
      details: { previousOwner: removed.name, reason }
    });
  }

  touchRoom(room);
  serverLog({
    tag: 'LEAVE',
    source: 'roomStore.js:removePlayerFromRoom',
    room,
    player: removed,
    action: `Jogador removido da sala (${reason})`,
    details: { returnedCards: removed.hand.length, remainingPlayers: room.players.length }
  });

  return { removed, closed: false };
}

// Varredor de presença e expiração de salas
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

    if (rooms.has(room.code) && now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(room.code);
      serverLog({
        tag: 'CLOSE',
        source: 'roomStore.js:TTL',
        room,
        action: 'Sala expirada por inatividade'
      });
    }
  }
}, PRESENCE_SWEEP_MS).unref();