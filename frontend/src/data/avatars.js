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
  { id: 'unicorn', emoji: '🦄', label: 'Lendário' }
];

export const AVATAR_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#059669',
  '#0891b2',
  '#ca8a04',
  '#dc2626'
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