export const CARDS_CATALOG = [
  // =========================================================
  // SALVA GUARDA
  // =========================================================
  {
    id: 'nuh_uh',
    name: 'Nuh uh',
    slug: 'nuh-uh',
    cost: 0,
    category: 'Salva Guarda',
    condition: 'Alguém usar uma carta que afete você.',
    effect: 'Reverte as marcas que seriam aplicadas a você; o efeito em si não é anulado.',
    defaultCopies: 4
  },
  {
    id: 'ajuda_do_dono',
    name: 'Ajuda do Dono',
    slug: 'ajuda-do-dono',
    cost: 0,
    category: 'Salva Guarda',
    condition: 'A logo do The Game Awards aparecer na transmissão.',
    effect: 'Remove 1 marca de um jogador à escolha.',
    defaultCopies: 4
  },
  {
    id: 'tribunal',
    name: 'Tribunal',
    slug: 'tribunal',
    cost: 1,
    category: 'Salva Guarda',
    condition: 'Alguém acertou na categoria atual.',
    effect: 'Essa pessoa escolhe entre remover 2 marcas suas ou receber 1 marca.',
    defaultCopies: 3
  },
  {
    id: 'lagou',
    name: 'Lagou',
    slug: 'lagou',
    cost: 1,
    category: 'Salva Guarda',
    condition: 'Você errou uma categoria importante.',
    effect: 'Converte o shot da categoria importante em 2 marcas.',
    defaultCopies: 3
  },
  {
    id: 'bob',
    name: 'Bob',
    slug: 'bob',
    cost: 2,
    category: 'Salva Guarda',
    condition: 'Você imitou o Bob Esponja durante toda a rodada anterior.',
    effect: 'Anula o seu próximo estouro ao atingir o limite de marcas.',
    defaultCopies: 2
  },
  {
    id: 'herois_nunca_morrem',
    name: 'Heróis nunca morrem',
    slug: 'herois-nunca-morrem',
    cost: 2,
    category: 'Salva Guarda',
    condition: 'A maioria errou na categoria atual.',
    effect: 'Remove todas as suas marcas e 2 marcas de cada jogador.',
    defaultCopies: 2
  },

  // =========================================================
  // PROVOCAR
  // =========================================================
  {
    id: 'calado',
    name: 'Calado',
    slug: 'calado',
    cost: 0,
    category: 'Provocar',
    condition: 'Alguém acertou na categoria atual e comemorou.',
    effect: 'Aplica 1 marca a essa pessoa.',
    defaultCopies: 4
  },
  {
    id: 'perdeu_no_argumento',
    name: 'Perdeu no argumento',
    slug: 'perdeu-no-argumento',
    cost: 0,
    category: 'Provocar',
    condition: 'Alguém gaguejou ao falar algo.',
    effect: 'Aplica 1 marca a essa pessoa.',
    defaultCopies: 4
  },
  {
    id: 'me_tira_da_boca',
    name: 'Me tira da boca',
    slug: 'me-tira-da-boca',
    cost: 1,
    category: 'Provocar',
    condition: 'Alguém falou o seu nome.',
    effect: 'Aplica 2 marcas a essa pessoa.',
    defaultCopies: 3
  },
  {
    id: 'juiz_ladrao',
    name: 'Juiz ladrão',
    slug: 'juiz-ladrao',
    cost: 1,
    category: 'Provocar',
    condition: 'Alguém acertou na categoria atual e você errou.',
    effect: 'Essa pessoa compra 1 carta.',
    defaultCopies: 3
  },
  {
    id: 'soberba_precede_a_queda',
    name: 'Soberba precede a queda',
    slug: 'soberba-precede-a-queda',
    cost: 2,
    category: 'Provocar',
    condition: 'Alguém acertou na categoria atual.',
    effect: 'Troca a sua quantidade de marcas com a dessa pessoa (após pagar o custo desta carta).',
    defaultCopies: 2
  },
  {
    id: 'cair_atirando',
    name: 'Cair atirando',
    slug: 'cair-atirando',
    cost: 3,
    category: 'Provocar',
    condition: 'Pagar o custo desta carta deve fazer você estourar.',
    effect: 'Escolha outro jogador para estourar junto com você.',
    defaultCopies: 2
  },

  // =========================================================
  // BOMBARDEIO
  // =========================================================
  {
    id: 'lingua_presa',
    name: 'Língua presa',
    slug: 'lingua-presa',
    cost: 0,
    category: 'Bombardeio',
    condition: 'Livre.',
    effect: 'Durante a próxima rodada, todos que falarem palavras com S ou R recebem 1 marca.',
    defaultCopies: 4
  },
  {
    id: 'amplificador',
    name: 'Amplificador',
    slug: 'amplificador',
    cost: 1,
    category: 'Bombardeio',
    condition: 'Você acertou 2 rodadas seguidas.',
    effect: 'Na próxima categoria rápida, erros valem 2 marcas para todos.',
    defaultCopies: 3
  },
  {
    id: 'tavola_redonda',
    name: 'Távola redonda',
    slug: 'tavola-redonda',
    cost: 2,
    category: 'Bombardeio',
    condition: 'Alguém reclamou sobre bebida.',
    effect: 'Todos elegem um jogador como o mais sóbrio; essa pessoa toma 1 shot.',
    defaultCopies: 2
  },
  {
    id: 'pego_no_flagra',
    name: 'Pego no flagra',
    slug: 'pego-no-flagra',
    cost: 2,
    category: 'Bombardeio',
    condition: 'Alguém falou sobre uma carta.',
    effect: 'Revela a mão de todos até o fim do ciclo.',
    defaultCopies: 2
  },
  {
    id: 'dublagem',
    name: 'Dublagem',
    slug: 'dublagem',
    cost: 3,
    category: 'Bombardeio',
    condition: 'Livre.',
    effect: 'Todos devem falar como um personagem característico na próxima rodada; quem não fizer recebe 2 marcas.',
    defaultCopies: 2
  },
  {
    id: 'ainda_nao_acabou',
    name: 'Ainda não acabou',
    slug: 'ainda-nao-acabou',
    cost: 3,
    category: 'Bombardeio',
    condition: 'Esta é a sua última carta na mão.',
    effect: 'Todos compram 1 carta.',
    defaultCopies: 2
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