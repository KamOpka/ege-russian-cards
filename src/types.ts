export type TaskNumber = 4 | 7 | 9 | 10 | 11 | 12 | 5 | 13 | 14 | 15;
export type ActiveTaskNumber = 4 | 7 | 9 | 10 | 11 | 12;
export type CardKind = 'stress' | 'choice' | 'gap';

export interface BaseCard {
  /** Globally unique stable ID: "t4_001", "t7_001", "t9_001", "t10_001", "t11_001", "t12_001" */
  id: string;
  task: TaskNumber;
  kind: CardKind;
  /** Concise Russian rule/explanation shown on mistake (1-2 short sentences) */
  rule: string;
  /** Optional subcategory label, e.g. "существительные", "чередующиеся корни", "ПРЕ/ПРИ" */
  category?: string;
}

/**
 * Task 4: Stress (орфоэпия)
 * IMPORTANT: `word` MUST NOT contain 'ё' (use 'е') so the dots do not spoil the stress before answering!
 * When the stressed vowel is 'ё', set `revealWord` (e.g. word="свекла", stressIndex=2, revealWord="свёкла").
 */
export interface StressCard extends BaseCard {
  task: 4;
  kind: 'stress';
  /** Lowercase word without 'ё' and without stress marks */
  word: string;
  /** 0-based character index in `word` of the stressed vowel (must be in "аеиоуыэюя") */
  stressIndex: number;
  /** Optional word with 'ё' restored for post-answer display (same length as `word`) */
  revealWord?: string;
  /** Optional context shown in parentheses, e.g. "о книге" / "посла" / "сущ." / "прич." */
  context?: string;
}

/**
 * Task 7 (and future Tasks 5, 13, 14, 15): Binary/multi choice
 * UI shuffles option order on each presentation.
 */
export interface ChoiceCard extends BaseCard {
  task: 7 | 5 | 13 | 14 | 15;
  kind: 'choice';
  /** Optional short prompt above options */
  prompt?: string;
  /** Exactly 2 options for Task 7 (1 strictly normative FIPI form, 1 common error) */
  options: string[];
  /** 0-based index of the correct option in `options` */
  correctIndex: number;
}

/**
 * Tasks 9–12: Letter insertion (орфография)
 * `template` MUST contain exactly one `..` placeholder.
 * Replacing `..` with (answer === '—' ? '' : answer.toLowerCase()) MUST equal fullWord.toLowerCase().
 */
export interface GapCard extends BaseCard {
  task: 9 | 10 | 11 | 12;
  kind: 'gap';
  /** Word with exact `..` placeholder, e.g. "з..ря", "пр..брежный", "об..ём", "с..экономить" */
  template: string;
  /** Complete correct word in lowercase (with proper 'ё' if applicable), e.g. "заря", "объём", "сэкономить" */
  fullWord: string;
  /** REQUIRED for homophones (e.g. "от старости", "на вокзал", "бельё"), optional otherwise */
  context?: string;
  /** 2 to 4 uppercase letter candidates, e.g. ["А", "О"], ["Е", "И"], ["Ъ", "Ь", "—"] */
  options: string[];
  /** Exact correct option string (must exist in `options`; use "—" for no inserted letter) */
  answer: string;
}

export type Card = StressCard | ChoiceCard | GapCard;

export interface TaskMeta {
  task: ActiveTaskNumber;
  title: string;
  shortTitle: string;
  subtitle: string;
  kind: CardKind;
}

export interface CardProgress {
  seen: number;
  correct: number;
  wrong: number;
  streak: number;
  box: number;         // 0..5 Leitner mastery level
  lastSeen: number;    // epoch ms
  nextDue: number;     // epoch ms
  inMistakes: boolean; // true on mistake, cleared after 2 consecutive correct answers
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserSettings {
  theme: ThemePreference;
  roundSize: 15 | 20;
  endless: boolean;
  haptics: boolean;
}

export interface DailyStats {
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD local date
  todayCount: number;
  totalAnswered: number;
}

export interface PersistedState {
  version: 1;
  progress: Record<string, CardProgress>;
  flaggedIds: string[];
  settings: UserSettings;
  daily: DailyStats;
}
