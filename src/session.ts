import { LETTERS } from './letters.ts';

export interface Session {
  deck: string[];
  index: number;
  answer: boolean; // showing the word instead of the letter
  done: boolean;
  count: number; // letters seen, for endless mode
}

export interface Options {
  random: boolean;
  endless: boolean;
  skipLearned: boolean;
  learned: string[];
}

function shuffle(letters: string[]): string[] {
  const deck = [...letters];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function eligible({ skipLearned, learned }: Options): string[] {
  return skipLearned ? LETTERS.filter((letter) => !learned.includes(letter)) : LETTERS;
}

function newDeck(options: Options, last?: string): string[] {
  const letters = eligible(options);
  if (!options.random) return [...letters];
  const deck = shuffle(letters);
  if (deck.length > 1 && deck[0] === last) deck.push(deck.shift()!); // not the same letter twice in a row
  return deck;
}

export function start(options: Options): Session {
  return { deck: newDeck(options), index: 0, answer: false, done: false, count: 0 };
}

export function next(session: Session, options: Options): Session {
  const { deck, index, count } = session;
  if (index + 1 < deck.length) return { ...session, index: index + 1, answer: false, count: count + 1 };
  if (!options.endless) return { ...session, answer: false, done: true };
  return { deck: newDeck(options, deck[index]), index: 0, answer: false, done: false, count: count + 1 };
}

// Learned letters disappear from what's still to come, without restarting the round
export function learnedChanged(session: Session, options: Options): Session {
  if (!options.skipLearned || session.done) return session;
  if (!session.deck.length) return start(options);
  const seen = session.deck.slice(0, session.index + 1);
  const letters = eligible(options).filter((letter) => !seen.includes(letter));
  const planned = session.deck.slice(session.index + 1).filter((letter) => letters.includes(letter));
  const added = letters.filter((letter) => !planned.includes(letter));
  const rest = [...planned, ...added];
  return { ...session, deck: [...seen, ...(options.random ? rest : rest.sort())] };
}
