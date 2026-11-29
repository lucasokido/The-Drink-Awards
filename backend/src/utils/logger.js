const COLORS = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  blue: '\x1b[34m',
  gray: '\x1b[90m'
};

const TAG_STYLE = {
  SERVER: COLORS.cyan,
  ROOM: COLORS.green,
  JOIN: COLORS.green,
  LEAVE: COLORS.yellow,
  CLOSE: COLORS.red,
  CARD: COLORS.magenta,
  SHOT: COLORS.red,
  OWNER: COLORS.blue,
  CYCLE: COLORS.yellow,
  DECK: COLORS.cyan,
  ERROR: COLORS.red
};

function formatTime() {
  const now = new Date();
  return now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
}

export function serverLog({
  tag = 'SERVER',
  source = 'unknown',
  room = null,
  player = null,
  action = '',
  details = null
}) {
  const color = TAG_STYLE[tag] || COLORS.cyan;
  const time = `${COLORS.gray}${formatTime()}${COLORS.reset}`;
  const badge = `${color}${COLORS.bold}[${tag.padEnd(6)}]${COLORS.reset}`;
  const roomPart = room
    ? ` ${COLORS.cyan}[SALA:${room.code} | v${room.version} | R${room.round}/C${room.cycle} | ${room.players.length}p]${COLORS.reset}`
    : '';
  const playerPart = player
    ? ` ${COLORS.yellow}Jogador:${player.name}(${player.id})${COLORS.reset}`
    : '';
  const srcPart = `${COLORS.dim}@ ${source}${COLORS.reset}`;

  let detailStr = '';
  if (details && Object.keys(details).length > 0) {
    detailStr = ` ${COLORS.gray}| ${JSON.stringify(details)}${COLORS.reset}`;
  }

  console.log(`${time} ${badge}${roomPart}${playerPart} ${action} ${srcPart}${detailStr}`);
}