import { touchRoom, addEvent } from '../engine/rulesEngine.js';
import { serverLog } from '../utils/logger.js';

export function createHttpError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function assertMatchNotFinished(room) {
  if (room.status === 'finished') {
    throw createHttpError('A partida já foi encerrada.', 400);
  }
}

export function parseBoundedInt(rawValue, { min, max, label }) {
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw createHttpError(`${label} deve ser um inteiro entre ${min} e ${max}.`, 400);
  }
  return parsed;
}

export function commitRoomMutation(
  room,
  { eventType = null, eventText = null, log = null, touch = true } = {}
) {
  if (eventType && eventText) {
    addEvent(room, eventType, eventText);
  }
  if (touch) {
    touchRoom(room);
  }
  if (log) {
    serverLog({
      room,
      ...log
    });
  }
}