import type { ActiveTaskNumber, Card, TaskMeta } from '../types';
import task4Raw from './task4.json';
import task7Raw from './task7.json';
import task9Raw from './task9.json';
import task10Raw from './task10.json';
import task11Raw from './task11.json';
import task12Raw from './task12.json';

/**
 * Metadata for all active tasks.
 * To add Tasks 5, 13, 14, 15 later:
 * 1. Add taskN.json following src/types.ts
 * 2. Add N to ActiveTaskNumber in src/types.ts
 * 3. Import it here and append its entry to TASK_META and CARDS_BY_TASK.
 */
export const TASK_META: TaskMeta[] = [
  {
    task: 4,
    title: 'Ударения',
    shortTitle: '№4',
    subtitle: 'Орфоэпия ФИПИ',
    kind: 'stress',
  },
  {
    task: 7,
    title: 'Формы слов',
    shortTitle: '№7',
    subtitle: 'Морфологические нормы',
    kind: 'choice',
  },
  {
    task: 9,
    title: 'Корни',
    shortTitle: '№9',
    subtitle: 'Чередующиеся, провер., словар.',
    kind: 'gap',
  },
  {
    task: 10,
    title: 'Приставки',
    shortTitle: '№10',
    subtitle: 'З/С, ПРЕ/ПРИ, Ы/И, Ъ/Ь',
    kind: 'gap',
  },
  {
    task: 11,
    title: 'Суффиксы',
    shortTitle: '№11',
    subtitle: 'Все части речи (кроме -Н-/-НН-)',
    kind: 'gap',
  },
  {
    task: 12,
    title: 'Окончания',
    shortTitle: '№12',
    subtitle: 'Спряжения и причастия',
    kind: 'gap',
  },
];

export const CARDS_BY_TASK: Record<ActiveTaskNumber, Card[]> = {
  4: task4Raw as Card[],
  7: task7Raw as Card[],
  9: task9Raw as Card[],
  10: task10Raw as Card[],
  11: task11Raw as Card[],
  12: task12Raw as Card[],
};

export const ALL_CARDS: Card[] = TASK_META.flatMap((m) => CARDS_BY_TASK[m.task]);

export const CARD_BY_ID: Record<string, Card> = Object.fromEntries(
  ALL_CARDS.map((card) => [card.id, card])
);

export const TASK_META_MAP: Record<ActiveTaskNumber, TaskMeta> = Object.fromEntries(
  TASK_META.map((m) => [m.task, m])
) as Record<ActiveTaskNumber, TaskMeta>;
