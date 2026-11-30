import { dealCardsToPlayer, shuffleArray } from './deckEngine.js';
import { onDeckReshuffled, pushShotAlert } from './rulesEngine.js';

const EFFECT_HANDLERS = {
  aplauso: ({ player }) => {
    if (player.marks <= 0) return '';
    player.marks = Math.max(0, player.marks - 1);
    return ' (-1 marca aplicada).';
  },

  hotfix: ({ player }) => {
    player.marks = 0;
    return ' (marcas zeradas sem shot).';
  },

  troca: ({ player, target }) => {
    if (!target || target.id === player.id) return '';
    const temp = player.marks;
    player.marks = target.marks;
    target.marks = temp;
    return ` (trocou marcas com ${target.name}).`;
  },

  crash: ({ room, player, target }) => {
    if (!target) return '';
    target.shots += 1;
    target.marks = 0;
    pushShotAlert(room, target, {
      shots: 1,
      reason: 'card_effect',
      title: 'CRASH!',
      subtitle: `${player.name} usou Crash em você: beba 1 shot e suas marcas foram zeradas.`
    });
    return ` (${target.name} estourou: +1 shot e marcas zeradas).`;
  },

  roubo: ({ room, player, target }) => {
    if (!target) return '';
    target.shots += 1;
    pushShotAlert(room, target, {
      shots: 1,
      reason: 'card_effect',
      title: 'ROUBO!',
      subtitle: `${player.name} usou Roubo! em você: beba 1 shot imediato.`
    });
    return ` (${target.name} tomou 1 shot).`;
  },

  reset: ({ room }) => {
    for (const p of room.players) {
      room.deck.push(...p.hand);
      p.hand = [];
    }
    room.deck = shuffleArray(room.deck);
    for (const p of room.players) {
      dealCardsToPlayer(room, p, room.defaultHandSize, () => onDeckReshuffled(room));
    }
    return ` (mãos reembaralhadas e todos compraram ${room.defaultHandSize} cartas).`;
  }
};

export function resolveCardEffect({ room, player, cardDef, target }) {
  const handler = EFFECT_HANDLERS[cardDef.id];
  if (handler) {
    return handler({ room, player, cardDef, target });
  }
  return target ? ` (alvo: ${target.name}).` : '';
}