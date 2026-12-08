export {
  getRoomOrThrow,
  authenticatePlayer,
  assertOwner,
  markPlayerDisconnected
} from '../store/roomStore.js';

export { serializeRoomForPlayer } from '../engine/roomSerializer.js';

export {
  createRoom,
  joinRoom,
  leaveRoom,
  ownerKickPlayer
} from './roomLifecycleService.js';

export {
  playCard,
  recordRoundOutcome,
  ownerSetRound
} from './gameplayService.js';

export {
  ownerUpdateSettings,
  ownerSetPlayerMarks,
  ownerSetPlayerStats,
  ownerUpdateDeckConfig,
  ownerExecuteCommand
} from './ownerAdminService.js';