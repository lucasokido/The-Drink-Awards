export const AVATAR_ICONS = [
  { id: 'controller', emoji: '🎮', label: 'Controle' },
  { id: 'trophy', emoji: '🏆', label: 'Troféu' },
  { id: 'crown', emoji: '👑', label: 'Coroa' },
  { id: 'alien', emoji: '👾', label: 'Arcade' },
  { id: 'dragon', emoji: '🐉', label: 'Dragão' },
  { id: 'fox', emoji: '🦊', label: 'Raposa' },
  { id: 'cat', emoji: '🐱', label: 'Gato' },
  { id: 'skull', emoji: '💀', label: 'Boss' },
  { id: 'wizard', emoji: '🧙', label: 'Mago' },
  { id: 'robot', emoji: '🤖', label: 'Mecha' },
  { id: 'fire', emoji: '🔥', label: 'Hype' },
  { id: 'sword', emoji: '⚔️', label: 'Guerreiro' },
  { id: 'ghost', emoji: '👻', label: 'Fantasma' },
  { id: 'octopus', emoji: '🐙', label: 'Polvo' },
  { id: 'owl', emoji: '🦉', label: 'Coruja' },
  { id: 'unicorn', emoji: '🦄', label: 'Unicórnio' },

  { id: 'pregnant_man', emoji: '🫃', label: 'Homem grávido' },
  { id: 'nerd', emoji: '🤓', label: 'Nerd' },
  { id: 'duck', emoji: '🪿', label: 'Pato' },
  { id: 'mage', emoji: '🧙‍♂️', label: 'Mago' },
  { id: 'dice', emoji: '🎲', label: 'Guerreiro' }
];

export const AVATAR_COLORS = [
  '#728fcc',
  '#9981c4',
  '#cf769e',
  '#475c47',
  '#8b778b',
  '#d39b7c',
  '#7caf9f',
  '#6f9199',
  '#b4a480',
  '#a57e7e'
];

const NAME_PREFIXES = [
  'Mago', 'Ninja', 'Chefão', 'Noob', 'Speedrunner', 'Goblin',
  'Paladino', 'Sniper', 'Bardo', 'Streamer', 'Crítico', 'Lenda',
  'NPC', 'ProPlayer', 'Indie', 'Zelda', 'Kratos', 'Goty'
];

const NAME_SUFFIXES = [
  'Lagado', 'Pixelado', 'Careca', 'Tóxico', 'Dourado', 'Insano',
  'Adiado', 'Nerfado', 'Buffado', 'Cansado', 'Brabo', 'Bugado',
  'Sombrio', 'Turbo', 'Mítico', 'Furtivo', 'Caótico', 'Supremo'
];

export function getAvatarEmoji(iconId) {
  return AVATAR_ICONS.find((a) => a.id === iconId)?.emoji || '🎮';
}

export function getRandomAvatar() {
  const icon = AVATAR_ICONS[Math.floor(Math.random() * AVATAR_ICONS.length)];
  const bg = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  return { iconId: icon.id, bg };
}

export function generateRandomGamerName() {
  const p = NAME_PREFIXES[Math.floor(Math.random() * NAME_PREFIXES.length)];
  const s = NAME_SUFFIXES[Math.floor(Math.random() * NAME_SUFFIXES.length)];
  return `${p}${s}`;
}