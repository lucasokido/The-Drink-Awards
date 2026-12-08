import { getDefaultDeckConfig } from '../data/cardsCatalog.js';
import {
  generateRoomCode,
  saveRoom,
  getRoomOrThrow,
  getPlayerOrThrow,
  removePlayerFromRoom
} from '../store/roomStore.js';
import { randomId, buildDeckFromConfig, dealCardsToPlayer } from '../engine/deckEngine.js';
import { onDeckReshuffled } from '../engine/rulesEngine.js';
import { createHttpError, commitRoomMutation } from './domainHelpers.js';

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
    buffs: [],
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
    defaultRoundCategory: 'important',
    roundCategory: 'important',
    maxMarks: 5,
    defaultHandSize: 2,
    autoResolveCycle: true,
    revealHands: false,
    roundModifiers: [],
    recentPlays: [],
    shotAlerts: [],
    kickedPlayers: new Map(),
    deckConfig,
    deck: buildDeckFromConfig(deckConfig),
    discard: [],
    events: [],
    players: [owner],
    logs: [],
    version: 1,
    createdAt: now,
    updatedAt: now
  };

  dealCardsToPlayer(room, owner, room.defaultHandSize, () => onDeckReshuffled(room));
  saveRoom(room);

  commitRoomMutation(room, {
    eventType: 'system',
    eventText: `${owner.name} criou a sala ${code}.`,
    touch: false,
    log: {
      tag: 'ROOM',
      source: 'roomLifecycleService.js:createRoom',
      player: owner,
      action: 'Nova sala criada',
      details: {
        deckCount: room.deck.length,
        defaultHandSize: room.defaultHandSize,
        roundCategory: room.roundCategory
      }
    }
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

  commitRoomMutation(room, {
    eventType: 'join',
    eventText: `${player.name} entrou na sala (${player.hand.length} carta(s)).`,
    log: {
      tag: 'JOIN',
      source: 'roomLifecycleService.js:joinRoom',
      player,
      action: 'Jogador entrou na sala',
      details: { dealtCards: player.hand.length, totalPlayers: room.players.length }
    }
  });

  return {
    room,
    session: { playerId: player.id, playerToken: player.token, isOwner: false, roomCode: room.code }
  };
}

export function leaveRoom(room, player) {
  return removePlayerFromRoom(room, player.id, { reason: 'leave' });
}

export function ownerKickPlayer(room, owner, targetPlayerId) {
  if (targetPlayerId === owner.id) {
    throw createHttpError('Você não pode expulsar a si mesmo.', 400);
  }
  const target = getPlayerOrThrow(room, targetPlayerId);
  room.kickedPlayers.set(target.id, Date.now());
  removePlayerFromRoom(room, target.id, { reason: 'kick' });
}