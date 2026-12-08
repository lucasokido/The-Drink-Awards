import { dealCardsToPlayer } from './deckEngine.js';
import {
  addRoomModifier,
  applyMarksWithOverflow,
  grantPlayerBuff,
  onDeckReshuffled,
  pushShotAlert
} from './rulesEngine.js';

const EFFECT_HANDLERS = {
  ajuda_do_dono: ({ target }) => {
    if (!target) return ' (escolha um jogador para remover 1 marca).';
    target.marks = Math.max(0, target.marks - 1);
    return ` (-1 marca de ${target.name}).`;
  },

  lagou: ({ player, cardDef }) => {
    grantPlayerBuff(player, {
      type: 'convert_important_miss_to_marks',
      cardId: cardDef.id,
      cardName: cardDef.name,
      slug: cardDef.slug,
      label: 'Shot importante → +2 marcas',
      description: 'Se errar uma categoria importante, recebe +2 marcas em vez de 1 shot.',
      marks: 2,
      remaining: 1
    });
    return ' (próximo erro em categoria importante vira +2 marcas).';
  },

  bob: ({ player, cardDef }) => {
    grantPlayerBuff(player, {
      type: 'prevent_next_overflow',
      cardId: cardDef.id,
      cardName: cardDef.name,
      slug: cardDef.slug,
      label: 'Estouro anulado',
      description: 'Anula o próximo estouro ao atingir o limite de marcas.',
      remaining: 1
    });
    return ' (próximo estouro por limite de marcas será anulado).';
  },

  herois_nunca_morrem: ({ room, player }) => {
    player.marks = 0;
    for (const p of room.players) {
      p.marks = Math.max(0, p.marks - 2);
    }
    return ` (marcas de ${player.name} zeradas e -2 marcas em todos).`;
  },

  calado: ({ room, target }) => {
    if (!target) return '';
    const exploded = applyMarksWithOverflow(room, target, 1, { applyOverflow: true });
    return ` (+1 marca em ${target.name}${exploded ? ' — ESTOUROU!' : ''}).`;
  },

  perdeu_no_argumento: ({ room, target }) => {
    if (!target) return '';
    const exploded = applyMarksWithOverflow(room, target, 1, { applyOverflow: true });
    return ` (+1 marca em ${target.name}${exploded ? ' — ESTOUROU!' : ''}).`;
  },

  me_tira_da_boca: ({ room, target }) => {
    if (!target) return '';
    const exploded = applyMarksWithOverflow(room, target, 2, { applyOverflow: true });
    return ` (+2 marcas em ${target.name}${exploded ? ' — ESTOUROU!' : ''}).`;
  },

  juiz_ladrao: ({ room, target }) => {
    if (!target) return '';
    const dealt = dealCardsToPlayer(room, target, 1, () => onDeckReshuffled(room));
    return ` (${target.name} comprou ${dealt} carta).`;
  },

  soberba_precede_a_queda: ({ player, target }) => {
    if (!target || target.id === player.id) return '';
    const temp = player.marks;
    player.marks = target.marks;
    target.marks = temp;
    return ` (trocou marcas com ${target.name}: ${player.name} agora tem ${player.marks}♥ e ${target.name} tem ${target.marks}♥).`;
  },

  cair_atirando: ({ room, player, target }) => {
    if (!target || target.id === player.id) return '';
    target.shots += 1;
    target.marks = 0;
    pushShotAlert(room, target, {
      shots: 1,
      reason: 'card_effect',
      title: 'CAIR ATIRANDO!',
      subtitle: `${player.name} puxou você junto para estourar: beba 1 shot e suas marcas foram zeradas.`
    });
    return ` (${target.name} estourou junto: +1 shot e marcas zeradas).`;
  },

  lingua_presa: ({ room, cardDef }) => {
    addRoomModifier(room, {
      type: 'word_ban_s_r',
      cardId: cardDef.id,
      cardName: cardDef.name,
      slug: cardDef.slug,
      label: 'Sem palavras com S ou R (+1 marca)',
      description: 'Durante a rodada, quem falar palavras com S ou R recebe 1 marca.',
      armOnNextRound: true,
      remainingRounds: 1
    });
    return ' (regra ativada para a próxima rodada: palavras com S ou R = +1 marca).';
  },

  amplificador: ({ room, cardDef }) => {
    addRoomModifier(room, {
      type: 'double_quick_miss',
      cardId: cardDef.id,
      cardName: cardDef.name,
      slug: cardDef.slug,
      label: 'Rápida vale 2 marcas',
      description: 'Na próxima categoria rápida, erros valem 2 marcas para todos.',
      marksPerMiss: 2,
      remainingRounds: 2
    });
    return ' (na próxima categoria rápida, erros valem 2 marcas para todos).';
  },

  pego_no_flagra: ({ room }) => {
    room.revealHands = true;
    return ' (mãos de todos reveladas até o fim do ciclo).';
  },

  dublagem: ({ room, cardDef }) => {
    addRoomModifier(room, {
      type: 'character_voice',
      cardId: cardDef.id,
      cardName: cardDef.name,
      slug: cardDef.slug,
      label: 'Dublagem ativa (+2 marcas se falhar)',
      description: 'Todos devem falar como um personagem característico; quem não fizer recebe 2 marcas.',
      armOnNextRound: true,
      remainingRounds: 1
    });
    return ' (regra ativada para a próxima rodada: falar como personagem ou +2 marcas).';
  },

  ainda_nao_acabou: ({ room }) => {
    for (const p of room.players) {
      dealCardsToPlayer(room, p, 1, () => onDeckReshuffled(room));
    }
    return ' (todos compraram 1 carta).';
  }
};

export function resolveCardEffect({ room, player, cardDef, target }) {
  const handler = EFFECT_HANDLERS[cardDef.id];
  if (handler) {
    return handler({ room, player, cardDef, target });
  }
  return target ? ` (alvo: ${target.name}).` : '';
}