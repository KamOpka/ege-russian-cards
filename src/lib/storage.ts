import type { CardProgress, DailyStats, PersistedState, UserSettings } from '../types';

export const STORAGE_KEY = 'ege_ru_state_v1';

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export function createDefaultSettings(): UserSettings {
  return {
    theme: 'system',
    roundSize: 20,
    endless: false,
    haptics: true,
  };
}

export function createDefaultDaily(): DailyStats {
  return {
    streakDays: 0,
    lastActiveDate: '',
    todayCount: 0,
    totalAnswered: 0,
  };
}

export function createDefaultState(): PersistedState {
  return {
    version: 1,
    progress: {},
    flaggedIds: [],
    settings: createDefaultSettings(),
    daily: createDefaultDaily(),
  };
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function num(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function sanitizeProgressEntry(raw: unknown): CardProgress | null {
  if (!isRecord(raw)) return null;
  const box = Math.max(0, Math.min(5, Math.round(num(raw.box, 0))));
  return {
    seen: Math.max(0, Math.round(num(raw.seen, 0))),
    correct: Math.max(0, Math.round(num(raw.correct, 0))),
    wrong: Math.max(0, Math.round(num(raw.wrong, 0))),
    streak: Math.max(0, Math.round(num(raw.streak, 0))),
    box,
    lastSeen: Math.max(0, num(raw.lastSeen, 0)),
    nextDue: Math.max(0, num(raw.nextDue, 0)),
    inMistakes: Boolean(raw.inMistakes),
  };
}

export function sanitizeState(raw: unknown): PersistedState {
  const def = createDefaultState();
  if (!isRecord(raw)) return def;

  const progress: Record<string, CardProgress> = {};
  if (isRecord(raw.progress)) {
    for (const [id, entry] of Object.entries(raw.progress)) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 64) {
        const clean = sanitizeProgressEntry(entry);
        if (clean) progress[id] = clean;
      }
    }
  }

  const flaggedSet = new Set<string>();
  if (Array.isArray(raw.flaggedIds)) {
    for (const id of raw.flaggedIds) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 64) {
        flaggedSet.add(id);
      }
    }
  }

  const settings = createDefaultSettings();
  if (isRecord(raw.settings)) {
    if (raw.settings.theme === 'system' || raw.settings.theme === 'light' || raw.settings.theme === 'dark') {
      settings.theme = raw.settings.theme;
    }
    if (raw.settings.roundSize === 15 || raw.settings.roundSize === 20) {
      settings.roundSize = raw.settings.roundSize;
    }
    if (typeof raw.settings.endless === 'boolean') {
      settings.endless = raw.settings.endless;
    }
    if (typeof raw.settings.haptics === 'boolean') {
      settings.haptics = raw.settings.haptics;
    }
  }

  const daily = createDefaultDaily();
  if (isRecord(raw.daily)) {
    daily.streakDays = Math.max(0, Math.round(num(raw.daily.streakDays, 0)));
    daily.lastActiveDate = typeof raw.daily.lastActiveDate === 'string' ? raw.daily.lastActiveDate : '';
    daily.todayCount = Math.max(0, Math.round(num(raw.daily.todayCount, 0)));
    daily.totalAnswered = Math.max(0, Math.round(num(raw.daily.totalAnswered, 0)));
  }

  return {
    version: 1,
    progress,
    flaggedIds: Array.from(flaggedSet),
    settings,
    daily,
  };
}

export function normalizeDailyForToday(daily: DailyStats): DailyStats {
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();
  if (daily.lastActiveDate === today) {
    return daily;
  }
  if (daily.lastActiveDate === yesterday) {
    return {
      ...daily,
      todayCount: 0,
    };
  }
  return {
    ...daily,
    streakDays: 0,
    todayCount: 0,
  };
}

export function incrementDaily(daily: DailyStats): DailyStats {
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();
  if (daily.lastActiveDate === today) {
    return {
      ...daily,
      todayCount: daily.todayCount + 1,
      totalAnswered: daily.totalAnswered + 1,
    };
  }
  const streakDays = daily.lastActiveDate === yesterday ? Math.max(1, daily.streakDays + 1) : 1;
  return {
    streakDays,
    lastActiveDate: today,
    todayCount: 1,
    totalAnswered: daily.totalAnswered + 1,
  };
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const clean = sanitizeState(parsed);
    return {
      ...clean,
      daily: normalizeDailyForToday(clean.daily),
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function toggleFlagId(state: PersistedState, cardId: string): PersistedState {
  const exists = state.flaggedIds.includes(cardId);
  const flaggedIds = exists
    ? state.flaggedIds.filter((id) => id !== cardId)
    : [...state.flaggedIds, cardId];
  return { ...state, flaggedIds };
}

export function mergeStates(current: PersistedState, incoming: PersistedState): PersistedState {
  const progress: Record<string, CardProgress> = { ...current.progress };
  for (const [id, inc] of Object.entries(incoming.progress)) {
    const cur = progress[id];
    if (!cur || inc.lastSeen >= cur.lastSeen) {
      progress[id] = inc;
    }
  }
  const flaggedIds = Array.from(new Set([...current.flaggedIds, ...incoming.flaggedIds]));
  const daily: DailyStats =
    incoming.daily.totalAnswered >= current.daily.totalAnswered ? incoming.daily : current.daily;
  return {
    version: 1,
    progress,
    flaggedIds,
    settings: current.settings,
    daily: normalizeDailyForToday(daily),
  };
}
