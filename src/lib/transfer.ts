import type { CardProgress, PersistedState, ThemePreference } from '../types';
import { getLocalDateKey, normalizeDailyForToday, sanitizeState } from './storage';

export interface TransferSummary {
  cardsCount: number;
  mistakesCount: number;
  flaggedCount: number;
  totalAnswered: number;
}

export function getStateSummary(state: PersistedState): TransferSummary {
  let mistakesCount = 0;
  let cardsCount = 0;
  for (const entry of Object.values(state.progress)) {
    if (entry.seen > 0) cardsCount++;
    if (entry.inMistakes) mistakesCount++;
  }
  return {
    cardsCount,
    mistakesCount,
    flaggedCount: state.flaggedIds.length,
    totalAnswered: state.daily.totalAnswered,
  };
}

type CompactProgressEntry = [
  string, // id
  number, // seen
  number, // correct
  number, // wrong
  number, // streak
  number, // box
  number, // lastSeen (minutes)
  number, // nextDue (minutes)
  0 | 1,  // inMistakes
];

type CompactPayload = [
  1,
  string[], // flaggedIds
  [ThemePreference, 15 | 20, 0 | 1, 0 | 1], // settings
  [number, string, number, number], // daily
  CompactProgressEntry[],
];

function stateToCompact(state: PersistedState): CompactPayload {
  const entries: CompactProgressEntry[] = Object.entries(state.progress).map(([id, p]) => [
    id,
    p.seen,
    p.correct,
    p.wrong,
    p.streak,
    p.box,
    Math.floor(p.lastSeen / 60000),
    Math.floor(p.nextDue / 60000),
    p.inMistakes ? 1 : 0,
  ]);
  return [
    1,
    state.flaggedIds,
    [
      state.settings.theme,
      state.settings.roundSize,
      state.settings.endless ? 1 : 0,
      state.settings.haptics ? 1 : 0,
    ],
    [
      state.daily.streakDays,
      state.daily.lastActiveDate,
      state.daily.todayCount,
      state.daily.totalAnswered,
    ],
    entries,
  ];
}

function compactToState(raw: unknown): PersistedState {
  if (!Array.isArray(raw) || raw.length < 5 || raw[0] !== 1) {
    throw new Error('Неверный формат кода переноса');
  }
  const flaggedRaw = raw[1];
  const settingsRaw = raw[2];
  const dailyRaw = raw[3];
  const entriesRaw = raw[4];

  if (!Array.isArray(entriesRaw)) {
    throw new Error('Повреждён список прогресса');
  }

  const progress: Record<string, CardProgress> = {};
  for (const row of entriesRaw) {
    if (!Array.isArray(row) || row.length < 9 || typeof row[0] !== 'string') continue;
    const id = row[0];
    const box = Math.max(0, Math.min(5, Math.round(Number(row[5]) || 0)));
    progress[id] = {
      seen: Math.max(0, Math.round(Number(row[1]) || 0)),
      correct: Math.max(0, Math.round(Number(row[2]) || 0)),
      wrong: Math.max(0, Math.round(Number(row[3]) || 0)),
      streak: Math.max(0, Math.round(Number(row[4]) || 0)),
      box,
      lastSeen: Math.max(0, (Number(row[6]) || 0) * 60000),
      nextDue: Math.max(0, (Number(row[7]) || 0) * 60000),
      inMistakes: row[8] === 1 || row[8] === true,
    };
  }

  const theme =
    Array.isArray(settingsRaw) &&
    (settingsRaw[0] === 'system' || settingsRaw[0] === 'light' || settingsRaw[0] === 'dark')
      ? settingsRaw[0]
      : 'system';
  const roundSize = Array.isArray(settingsRaw) && settingsRaw[1] === 15 ? 15 : 20;
  const endless = Array.isArray(settingsRaw) && settingsRaw[2] === 1;
  const haptics = Array.isArray(settingsRaw) ? settingsRaw[3] !== 0 : true;

  const daily = Array.isArray(dailyRaw)
    ? {
        streakDays: Math.max(0, Math.round(Number(dailyRaw[0]) || 0)),
        lastActiveDate: typeof dailyRaw[1] === 'string' ? dailyRaw[1] : '',
        todayCount: Math.max(0, Math.round(Number(dailyRaw[2]) || 0)),
        totalAnswered: Math.max(0, Math.round(Number(dailyRaw[3]) || 0)),
      }
    : { streakDays: 0, lastActiveDate: '', todayCount: 0, totalAnswered: 0 };

  return sanitizeState({
    version: 1,
    progress,
    flaggedIds: Array.isArray(flaggedRaw) ? flaggedRaw : [],
    settings: { theme, roundSize, endless, haptics },
    daily: normalizeDailyForToday(daily),
  });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const clean = str.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4;
  const padded = pad ? clean + '='.repeat(4 - pad) : clean;
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressDeflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  await writer.write(copy);
  await writer.close();
  const buffer = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buffer);
}

async function decompressDeflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  await writer.write(copy);
  await writer.close();
  const buffer = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buffer);
}

export async function encodeTransferCode(state: PersistedState): Promise<string> {
  const json = JSON.stringify(stateToCompact(state));
  const rawBytes = new TextEncoder().encode(json);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressed = await compressDeflateRaw(rawBytes);
      return `EGE1Z:${bytesToBase64Url(compressed)}`;
    } catch {
      // Fall back to uncompressed code
    }
  }
  return `EGE1R:${bytesToBase64Url(rawBytes)}`;
}

export async function decodeTransferCode(
  input: string
): Promise<{ state: PersistedState; summary: TransferSummary }> {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Вставьте код переноса');
  }

  let jsonBytes: Uint8Array;
  if (trimmed.startsWith('EGE1Z:')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Этот браузер не поддерживает сжатые коды — используйте файл .json');
    }
    const payload = trimmed.slice('EGE1Z:'.length);
    const compressed = base64UrlToBytes(payload);
    jsonBytes = await decompressDeflateRaw(compressed);
  } else if (trimmed.startsWith('EGE1R:')) {
    const payload = trimmed.slice('EGE1R:'.length);
    jsonBytes = base64UrlToBytes(payload);
  } else {
    throw new Error('Код должен начинаться с EGE1Z: или EGE1R:');
  }

  const text = new TextDecoder().decode(jsonBytes);
  const parsed = JSON.parse(text);
  const state = compactToState(parsed);
  return { state, summary: getStateSummary(state) };
}

export function exportProgressJson(state: PersistedState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ege-ru-progress-${getLocalDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseProgressJson(text: string): { state: PersistedState; summary: TransferSummary } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Файл не является корректным JSON');
  }
  if (!parsed || typeof parsed !== 'object' || !('progress' in parsed)) {
    throw new Error('В файле не найден прогресс ЕГЭ');
  }
  const state = sanitizeState(parsed);
  return {
    state: {
      ...state,
      daily: normalizeDailyForToday(state.daily),
    },
    summary: getStateSummary(state),
  };
}
