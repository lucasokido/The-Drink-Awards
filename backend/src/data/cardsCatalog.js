export const CARDS_CATALOG = [
  // Custo 0 (16 cartas — 4x cada)
  {
    id: 'premiere',
    slug: 'premiere',
    name: 'Premiere!',
    cost: 0,
    defaultCopies: 4,
    condition: 'Quando um World Premiere ou trailer inédito for exibido.',
    effect: 'Escolha um jogador: ele recebe +1 marca.'
  },
  {
    id: 'aplauso',
    slug: 'aplauso',
    name: 'Aplauso',
    cost: 0,
    defaultCopies: 4,
    condition: 'Quando o apresentador ou vencedor pedir aplausos ou fizer discurso longo.',
    effect: 'Remova 1 marca do seu próprio contador.'
  },
  {
    id: 'comercial',
    slug: 'comercial',
    name: 'Comercial',
    cost: 0,
    defaultCopies: 4,
    condition: 'Quando passar um comercial ou propaganda patrocinada no evento.',
    effect: 'Descarte esta carta sem custo para esvaziar sua mão e evitar punição de ciclo.'
  },
  {
    id: 'hype',
    slug: 'hype',
    name: 'Hype',
    cost: 0,
    defaultCopies: 4,
    condition: 'Quando anunciarem uma sequência ou franquia muito aguardada.',
    effect: 'Compre 1 carta do monte imediatamente ou dê +1 marca a quem errou a rodada.'
  },

  // Custo 1 (18 cartas — 3x cada)
  {
    id: 'fogo-amigo',
    slug: 'fogo-amigo',
    name: 'Fogo Amigo',
    cost: 1,
    defaultCopies: 3,
    condition: 'Quando você e outro jogador errarem a mesma categoria.',
    effect: 'Transfira 1 marca do seu contador para o jogador alvo.'
  },
  {
    id: 'glitch',
    slug: 'glitch',
    name: 'Glitch',
    cost: 1,
    defaultCopies: 3,
    condition: 'Quando ocorrer falha técnica, corte brusco ou erro de microfone/teleprompter.',
    effect: 'Anule a penalidade de marca que você receberia nesta rodada.'
  },
  {
    id: 'paywall',
    slug: 'paywall',
    name: 'Paywall',
    cost: 1,
    defaultCopies: 3,
    condition: 'Quando anunciarem DLC, passe de batalha ou jogo mobile/free-to-play.',
    effect: 'Escolha um jogador: ele recebe +1 marca (ou toma 1 shot se já estiver a 1 marca de estourar).'
  },
  {
    id: 'nerf',
    slug: 'nerf',
    name: 'Nerf',
    cost: 1,
    defaultCopies: 3,
    condition: 'Quando o líder do bolão acertar uma categoria.',
    effect: 'O líder do bolão recebe +2 marcas no contador.'
  },
  {
    id: 'orquestra',
    slug: 'orquestra',
    name: 'Orquestra',
    cost: 1,
    defaultCopies: 3,
    condition: 'Quando a orquestra tocar música ao vivo ou apressar um discurso ("Wrap It Up").',
    effect: 'Todos os outros jogadores recebem +1 marca.'
  },
  {
    id: 'zebra',
    slug: 'zebra',
    name: 'Zebra',
    cost: 1,
    defaultCopies: 3,
    condition: 'Quando o vencedor da categoria for uma surpresa que quase ninguém apostou.',
    effect: 'Quem acertou remove 2 marcas; se você errou, ignore sua punição nesta rodada.'
  },

  // Custo 2 (14 cartas — 3x Hotfix, 3x Troca, 3x Adiado, 3x Combo; 2x Cameo)
  {
    id: 'hotfix',
    slug: 'hotfix',
    name: 'Hotfix',
    cost: 2,
    defaultCopies: 3,
    condition: 'A qualquer momento após o anúncio de uma categoria.',
    effect: 'Zere suas marcas atuais sem tomar shot (aplicado após pagar o custo desta carta).'
  },
  {
    id: 'troca',
    slug: 'troca',
    name: 'Troca',
    cost: 2,
    defaultCopies: 3,
    condition: 'Durante o intervalo ou antes da revelação do vencedor.',
    effect: 'Troque sua contagem de marcas atual com a de outro jogador escolhido.'
  },
  {
    id: 'adiado',
    slug: 'adiado',
    name: 'Adiado',
    cost: 2,
    defaultCopies: 3,
    condition: 'Quando um trailer mostrar janela de lançamento distante ou sem data.',
    effect: 'Pule sua punição de shot em Categoria Importante nesta rodada.'
  },
  {
    id: 'combo',
    slug: 'combo',
    name: 'Combo',
    cost: 2,
    defaultCopies: 3,
    condition: 'Quando o mesmo jogo vencer duas ou mais categorias no evento.',
    effect: 'Escolha dois jogadores (ou um jogador duas vezes): aplique +2 marcas no total.'
  },
  {
    id: 'cameo',
    slug: 'cameo',
    name: 'Cameo',
    cost: 2,
    defaultCopies: 2,
    condition: 'Quando uma celebridade de cinema, TV ou indústria aparecer no palco.',
    effect: 'Escolha um jogador para descartar 1 carta aleatória ou receber +2 marcas.'
  },

  // Custo 3 (6 cartas — 2x cada)
  {
    id: 'crash',
    slug: 'crash',
    name: 'Crash',
    cost: 3,
    defaultCopies: 2,
    condition: 'A qualquer momento de uma categoria.',
    effect: 'Escolha um jogador: ele estoura imediatamente (toma 1 shot e zera as marcas).'
  },
  {
    id: 'reset',
    slug: 'reset',
    name: 'Reset',
    cost: 3,
    defaultCopies: 2,
    condition: 'Ao final de qualquer rodada antes do fechamento do ciclo.',
    effect: 'Todos os jogadores embaralham suas mãos de volta no monte e compram 2 novas cartas.'
  },
  {
    id: 'roubo',
    slug: 'roubo',
    name: 'Roubo!',
    cost: 3,
    defaultCopies: 2,
    condition: 'Quando a mesa considerar o prêmio injusto ("roubado").',
    effect: 'Transfira o peso da rodada: escolha um jogador para tomar 1 shot imediato.'
  }
];

export const CARDS_BY_ID = Object.fromEntries(
  CARDS_CATALOG.map((card) => [card.id, card])
);

export function getDefaultDeckConfig() {
  return Object.fromEntries(
    CARDS_CATALOG.map((card) => [card.id, card.defaultCopies])
  );
}