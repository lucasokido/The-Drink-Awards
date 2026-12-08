import { CARDS_CATALOG, CARDS_BY_ID } from '../data/cardsCatalog.js';
import { MAX_ROUNDS, ROUNDS_PER_CYCLE } from './rulesEngine.js';

export function serializeRoomForPlayer(room, requesterPlayerId) {
  const isCycleEndRound = room.round % ROUNDS_PER_CYCLE === 0;
  const requester = room.players.find((p) => p.id === requesterPlayerId);
  const discardList = room.discard || [];
  const activeModifiers = (room.roundModifiers || []).filter((m) => !m.armOnNextRound);

  const ranking = [...room.players]
    .sort((a, b) => {
      if (b.correctPicks !== a.correctPicks) return b.correctPicks - a.correctPicks;
      if (a.marks !== b.marks) return a.marks - b.marks;
      return a.shots - b.shots;
    })
    .map((p, idx) => ({
      position: idx + 1,
      id: p.id,
      name: p.name,
      correctPicks: p.correctPicks,
      marks: p.marks,
      shots: p.shots
    }));

  const players = room.players.map((p) => {
    const canSeeHand = p.id === requesterPlayerId || room.revealHands;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isOwner: p.id === room.ownerId,
      marks: p.marks,
      shots: p.shots,
      correctPicks: p.correctPicks,
      playedThisRound: p.playedThisRound,
      roundVote: p.roundVote,
      buffs: p.buffs || [],
      handCount: p.hand.length,
      hand: canSeeHand
        ? p.hand.map((inst) => ({
            instanceId: inst.instanceId,
            ...CARDS_BY_ID[inst.cardId]
          }))
        : null
    };
  });

  const recentDiscard = discardList
    .slice(-10)
    .reverse()
    .map((inst) => ({
      instanceId: inst.instanceId,
      ...CARDS_BY_ID[inst.cardId]
    }));

  const totalConfiguredCards = Object.values(room.deckConfig).reduce((acc, n) => acc + n, 0);

  return {
    code: room.code,
    version: room.version,
    status: room.status,
    ownerId: room.ownerId,
    round: room.round,
    maxRounds: MAX_ROUNDS,
    cycle: room.cycle,
    maxCycles: MAX_ROUNDS / ROUNDS_PER_CYCLE,
    isCycleEndRound,
    defaultRoundCategory: room.defaultRoundCategory,
    roundCategory: room.roundCategory,
    roundModifiers: activeModifiers,
    maxMarks: room.maxMarks,
    defaultHandSize: room.defaultHandSize,
    autoResolveCycle: room.autoResolveCycle,
    revealHands: room.revealHands,
    deckCount: room.deck.length,
    discardCount: discardList.length,
    totalConfiguredCards,
    recentPlays: room.recentPlays,
    myShotAlerts: requester ? requester.shotAlerts || [] : [],
    recentDiscard,
    deckConfig: room.deckConfig,
    catalog: CARDS_CATALOG,
    players,
    ranking,
    events: room.events || []
  };
}