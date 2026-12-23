import type { Card, CardProgress, PersistedState } from '../types';
import { incrementDaily } from './storage';

// Leitner intervals by mastery box (0..5)
const BOX_INTERVALS_MS: readonly number[] = [
  0,                         // 0: immediate / mistake
  10 * 60 * 1000,            // 1: 10 minutes
  12 * 60 * 60 * 1000,       // 2: 12 hours
  2 * 24 * 60 * 60 * 1000,   // 3: 2 days
  6 * 24 * 60 * 60 * 1000,   // 4: 6 days
  18 * 24 * 60 * 60 * 1000,  // 5: 18 days
];

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function recordAnswer(
  state: PersistedState,
  cardId: string,
  isCorrect: boolean,
  now: number = Date.now()
): PersistedState {
  const prev = state.progress[cardId];
  const base: CardProgress = prev ?? {
    seen: 0,
    correct: 0,
    wrong: 0,
    streak: 0,
    box: 0,
    lastSeen: 0,
    nextDue: 0,
    inMistakes: false,
  };

  let next: CardProgress;
  if (isCorrect) {
    const streak = base.streak + 1;
    const box = Math.min(5, base.box + 1);
    const inMistakes = base.inMistakes ? streak < 2 : false;
    next = {
      seen: base.seen + 1,
      correct: base.correct + 1,
      wrong: base.wrong,
      streak,
      box,
      lastSeen: now,
      nextDue: now + BOX_INTERVALS_MS[box],
      inMistakes,
    };
  } else {
    next = {
      seen: base.seen + 1,
      correct: base.correct,
      wrong: base.wrong + 1,
      streak: 0,
      box: 0,
      lastSeen: now,
      nextDue: now,
      inMistakes: true,
    };
  }

  return {
    ...state,
    progress: {
      ...state.progress,
      [cardId]: next,
    },
    daily: incrementDaily(state.daily),
  };
}

export type SessionMode = 'normal' | 'mistakes' | 'endless';

/**
 * Prioritizes cards using Leitner spaced repetition:
 * 1) Due mistakes / box 0
 * 2) Overdue cards ordered by lowest box then oldest nextDue
 * 3) Unseen cards (shuffled for variety)
 * 4) Remaining cards ordered by lowest box then oldest lastSeen
 */
export function selectSessionCards(
  pool: Card[],
  progress: Record<string, CardProgress>,
  count: number,
  mode: SessionMode = 'normal',
  excludeLastId?: string
): Card[] {
  const now = Date.now();
  const basePool =
    mode === 'mistakes'
      ? pool.filter((c) => progress[c.id]?.inMistakes)
      : pool;

  if (basePool.length === 0) return [];

  const mistakeDue: Card[] = [];
  const overdue: Card[] = [];
  const unseen: Card[] = [];
  const upcoming: Card[] = [];

  for (const card of basePool) {
    const p = progress[card.id];
    if (!p || p.seen === 0) {
      unseen.push(card);
    } else if (p.inMistakes || p.box === 0) {
      mistakeDue.push(card);
    } else if (p.nextDue <= now) {
      overdue.push(card);
    } else {
      upcoming.push(card);
    }
  }

  const orderedMistakes = shuffleArray(mistakeDue).sort(
    (a, b) => (progress[a.id]?.lastSeen ?? 0) - (progress[b.id]?.lastSeen ?? 0)
  );
  const orderedOverdue = shuffleArray(overdue).sort((a, b) => {
    const pa = progress[a.id];
    const pb = progress[b.id];
    if (pa.box !== pb.box) return pa.box - pb.box;
    return pa.nextDue - pb.nextDue;
  });
  const orderedUnseen = shuffleArray(unseen);
  const orderedUpcoming = shuffleArray(upcoming).sort((a, b) => {
    const pa = progress[a.id];
    const pb = progress[b.id];
    if (pa.box !== pb.box) return pa.box - pb.box;
    return pa.lastSeen - pb.lastSeen;
  });

  const combined = [
    ...orderedMistakes,
    ...orderedOverdue,
    ...orderedUnseen,
    ...orderedUpcoming,
  ];

  // For variety inside a single round, shuffle the selected slice slightly
  // while keeping mistakes/unseen prioritized ahead of mastered cards.
  const limit = mode === 'endless' ? Math.min(count, combined.length) : Math.min(count, combined.length);
  const selected = combined.slice(0, limit);

  const mixed = selected.length > 2 ? shuffleArray(selected) : selected;
  if (excludeLastId && mixed.length > 1 && mixed[0].id === excludeLastId) {
    const swapIdx = 1 + Math.floor(Math.random() * (mixed.length - 1));
    [mixed[0], mixed[swapIdx]] = [mixed[swapIdx], mixed[0]];
  }
  return mixed;
}

export interface TaskStats {
  total: number;
  seen: number;
  mastered: number;
  mistakes: number;
}

export function getTaskStats(cards: Card[], progress: Record<string, CardProgress>): TaskStats {
  let seen = 0;
  let mastered = 0;
  let mistakes = 0;
  for (const card of cards) {
    const p = progress[card.id];
    if (!p || p.seen === 0) continue;
    seen++;
    if (p.inMistakes) {
      mistakes++;
    } else if (p.box >= 2) {
      mastered++;
    }
  }
  return {
    total: cards.length,
    seen,
    mastered,
    mistakes,
  };
}
