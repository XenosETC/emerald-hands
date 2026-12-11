import { evaluate, ranks, suits } from './holdem.mjs';
import { headsUpCallOdds } from './bet-sizing.mjs';

// Practice has one opponent. Enumerate every unseen holding, without reading
// the human's cards or the deck. This assumes an unknown, uniformly random range.
export function riverShare(cards, board) {
  const known = new Set([...cards, ...board]);
  const unseen = [...ranks].flatMap(rank => [...suits].map(suit => rank + suit)).filter(card => !known.has(card));
  const score = evaluate([...board, ...cards]);
  let share = 0, holdings = 0;
  for (let a = 0; a < unseen.length; a++) {
    for (let b = a + 1; b < unseen.length; b++) {
      const other = evaluate([...board, unseen[a], unseen[b]]);
      share += score > other ? 1 : score === other ? .5 : 0;
      holdings++;
    }
  }
  return share / holdings;
}

export function riverDecision(cards, board, allowed, pot, bet, opponentBet, blind) {
  const share = riverShare(cards, board);
  const required = allowed.call ? headsUpCallOdds(pot, bet, opponentBet, allowed.call).breakEvenShare : 0;
  if (share + 1e-12 < required) return 'fold';
  if (share >= .65 && allowed.canRaise && allowed.min - bet <= 4 * blind) return 'raise';
  return 'call';
}
