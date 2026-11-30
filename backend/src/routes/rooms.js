import express from 'express';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  markPlayerDisconnected,
  getRoomOrThrow,
  authenticatePlayer,
  assertOwner,
  playCard,
  recordRoundOutcome,
  ownerKickPlayer,
  ownerSetRound,
  ownerUpdateSettings,
  ownerSetPlayerMarks,
  ownerSetPlayerStats,
  ownerUpdateDeckConfig,
  ownerExecuteCommand,
  serializeRoomForPlayer
} from '../services/roomManager.js';

const router = express.Router();

function extractCredentials(req) {
  return {
    playerId: req.header('x-player-id') || req.body?.playerId,
    playerToken: req.header('x-player-token') || req.body?.playerToken
  };
}

function withRoomAuth(req, res, next) {
  try {
    const room = getRoomOrThrow(req.params.code);
    const { playerId, playerToken } = extractCredentials(req);
    const player = authenticatePlayer(room, playerId, playerToken, { touchPresence: true });
    req.room = room;
    req.player = player;
    next();
  } catch (err) {
    next(err);
  }
}

function withOwnerAuth(req, res, next) {
  try {
    assertOwner(req.room, req.player);
    next();
  } catch (err) {
    next(err);
  }
}

router.post('/', (req, res, next) => {
  try {
    const { playerName, avatar } = req.body || {};
    const { room, session } = createRoom(playerName, avatar);
    res.status(201).json({
      session,
      state: serializeRoomForPlayer(room, session.playerId)
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/join', (req, res, next) => {
  try {
    const { playerName, avatar } = req.body || {};
    const { room, session } = joinRoom(req.params.code, playerName, avatar);
    res.status(200).json({
      session,
      state: serializeRoomForPlayer(room, session.playerId)
    });
  } catch (err) {
    next(err);
  }
});

// Saída explícita (botão ✕)
router.post('/:code/leave', withRoomAuth, (req, res, next) => {
  try {
    const result = leaveRoom(req.room, req.player);
    res.json({ ok: true, closed: result.closed });
  } catch (err) {
    next(err);
  }
});

// Soft disconnect ao fechar aba/janela (permite sobreviver a F5 por 4s antes de remover)
router.post('/:code/disconnect', (req, res) => {
  try {
    const room = getRoomOrThrow(req.params.code);
    const { playerId, playerToken } = extractCredentials(req);
    const player = authenticatePlayer(room, playerId, playerToken, { touchPresence: false });
    markPlayerDisconnected(room, player);
  } catch {
    // Silencioso no fechamento da aba
  }
  res.json({ ok: true });
});

router.get('/:code/state', withRoomAuth, (req, res) => {
  const clientVersion = Number(req.query.version || 0);
  if (clientVersion && clientVersion === req.room.version) {
    return res.json({ unchanged: true, version: req.room.version });
  }
  return res.json({
    unchanged: false,
    state: serializeRoomForPlayer(req.room, req.player.id)
  });
});

router.post('/:code/play-card', withRoomAuth, (req, res, next) => {
  try {
    const { instanceId, targetPlayerId } = req.body || {};
    const result = playCard(req.room, req.player, instanceId, targetPlayerId);
    res.json({
      result,
      state: serializeRoomForPlayer(req.room, req.player.id)
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/outcome', withRoomAuth, (req, res, next) => {
  try {
    const { targetPlayerId, outcomeType } = req.body || {};
    recordRoundOutcome(req.room, req.player, targetPlayerId, outcomeType);
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

// --- Rotas do Dono ---

router.patch('/:code/owner/round', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    const { round, resetPlayedFlags = true } = req.body || {};
    ownerSetRound(req.room, round, resetPlayedFlags);
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:code/owner/settings', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    const {
      maxMarks,
      defaultHandSize,
      autoResolveCycle,
      roundCategory,
      defaultRoundCategory
    } = req.body || {};
    ownerUpdateSettings(req.room, {
      maxMarks,
      defaultHandSize,
      autoResolveCycle,
      roundCategory,
      defaultRoundCategory
    });
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});
router.patch('/:code/owner/max-marks', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    ownerUpdateSettings(req.room, { maxMarks: req.body?.maxMarks });
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

// Expulsar jogador
router.delete('/:code/owner/players/:playerId', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    ownerKickPlayer(req.room, req.player, req.params.playerId);
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:code/owner/players/:playerId/marks', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    const { delta, value, applyOverflow = true } = req.body || {};
    ownerSetPlayerMarks(req.room, req.params.playerId, { delta, value, applyOverflow });
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:code/owner/players/:playerId/stats', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    const { shotsDelta, correctDelta } = req.body || {};
    ownerSetPlayerStats(req.room, req.params.playerId, { shotsDelta, correctDelta });
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:code/owner/deck-config', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    const { updates } = req.body || {};
    ownerUpdateDeckConfig(req.room, updates);
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

router.post('/:code/owner/commands', withRoomAuth, withOwnerAuth, (req, res, next) => {
  try {
    const { command, payload } = req.body || {};
    ownerExecuteCommand(req.room, command, payload);
    res.json({ state: serializeRoomForPlayer(req.room, req.player.id) });
  } catch (err) {
    next(err);
  }
});

export default router;