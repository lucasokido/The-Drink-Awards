import crypto from 'crypto';
import { CARDS_CATALOG, CARDS_BY_ID } from '../data/cardsCatalog.js';
import { serverLog } from '../utils/logger.js';

export function randomId(bytes = 6) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createCardInstance(cardId) {
  return { instanceId: randomId(6), cardId };
}

export function buildDeckFromConfig(deckConfig) {
  const deck = [];
  for (const card of CARDS_CATALOG) {
    const copies = Math.max(0, Math.min(20, Number(deckConfig[card.id] ?? card.defaultCopies)));
    for (let i = 0; i < copies; i += 1) {
      deck.push(createCardInstance(card.id));
    }
  }
  return shuffleArray(deck);
}

export function drawOneCard(room, onReshuffle = null) {
  if (room.deck.length === 0 && room.discard.length > 0) {
    room.deck = shuffleArray(room.discard);
    room.discard = [];
    onReshuffle?.();
    serverLog({
      tag: 'DECK',
      source: 'deckEngine.js:drawOneCard',
      room,
      action: 'Descarte reembaralhado automaticamente no monte',
      details: { deckCount: room.deck.length }
    });
  }
  return room.deck.pop() || null;
}

export function dealCardsToPlayer(room, player, count, onReshuffle = null) {
  let dealt = 0;
  for (let i = 0; i < count; i += 1) {
    const card = drawOneCard(room, onReshuffle);
    if (!card) break;
    player.hand.push(card);
    dealt += 1;
  }
  return dealt;
}

export function reconcileDeckConfig(room, updates) {
  if (!updates || typeof updates !== 'object') {
    const err = new Error('Payload de configuração de baralho inválido.');
    err.status = 400;
    throw err;
  }

  const changedSummary = [];

  for (const [cardId, rawCopies] of Object.entries(updates)) {
    const cardDef = CARDS_BY_ID[cardId];
    if (!cardDef) continue;

    const targetCopies = Math.max(0, Math.min(20, Math.floor(Number(rawCopies))));
    if (Number.isNaN(targetCopies)) continue;

    const prevCopies = room.deckConfig[cardId] ?? cardDef.defaultCopies;
    if (targetCopies === prevCopies) continue;

    room.deckConfig[cardId] = targetCopies;

    const countInDeck = room.deck.filter((c) => c.cardId === cardId).length;
    const countInDiscard = room.discard.filter((c) => c.cardId === cardId).length;
    const countInHands = room.players.reduce(
      (sum, p) => sum + p.hand.filter((c) => c.cardId === cardId).length,
      0
    );
    const diff = targetCopies - (countInDeck + countInDiscard + countInHands);

    if (diff > 0) {
      for (let i = 0; i < diff; i += 1) {
        room.deck.push(createCardInstance(cardId));
      }
      room.deck = shuffleArray(room.deck);
    } else if (diff < 0) {
      let toRemove = Math.abs(diff);
      const removeFrom = (list) =>
        list.filter((c) => {
          if (toRemove > 0 && c.cardId === cardId) {
            toRemove -= 1;
            return false;
          }
          return true;
        });

      room.deck = removeFrom(room.deck);
      if (toRemove > 0) room.discard = removeFrom(room.discard);
      if (toRemove > 0) {
        for (const p of room.players) {
          p.hand = removeFrom(p.hand);
          if (toRemove === 0) break;
        }
      }
    }

    changedSummary.push(`${cardDef.name}: ${prevCopies}→${targetCopies}`);
  }

  return changedSummary;
}