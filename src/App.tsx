import { useEffect, useState } from 'react';
import type { ActiveTaskNumber, Card, PersistedState, ThemePreference } from './types';
import { ALL_CARDS, CARDS_BY_TASK, TASK_META_MAP } from './data';
import {
  createDefaultState,
  loadState,
  mergeStates,
  saveState,
  toggleFlagId,
} from './lib/storage';
import { recordAnswer, selectSessionCards, type SessionMode } from './lib/scheduler';
import { HomeView } from './components/HomeView';
import { StudyView } from './components/StudyView';
import { SummaryView, type RoundSummary } from './components/SummaryView';
import { SettingsModal } from './components/SettingsModal';
import { FlaggedModal } from './components/FlaggedModal';

interface ActiveSession {
  key: number;
  title: string;
  pool: Card[];
  mode: SessionMode;
  endless: boolean;
  initialQueue: Card[];
}

type Screen = 'home' | 'study' | 'summary';

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    resolveTheme(state.settings.theme)
  );
  const [screen, setScreen] = useState<Screen>('home');
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [summary, setSummary] = useState<RoundSummary | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [flaggedOpen, setFlaggedOpen] = useState(false);

  // Persist state on change
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Apply theme and listen to system preference changes
  useEffect(() => {
    const update = () => {
      const next = resolveTheme(state.settings.theme);
      setResolvedTheme(next);
      document.documentElement.setAttribute('data-theme', next);
    };
    update();

    if (state.settings.theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [state.settings.theme]);

  const startSession = (
    title: string,
    pool: Card[],
    mode: SessionMode,
    forceFinite?: boolean,
    explicitQueue?: Card[]
  ) => {
    const endless = forceFinite ? false : state.settings.endless && mode !== 'mistakes';
    const count = endless ? 20 : state.settings.roundSize;
    const initialQueue =
      explicitQueue ?? selectSessionCards(pool, state.progress, count, mode);

    setSession({
      key: Date.now(),
      title,
      pool,
      mode,
      endless,
      initialQueue,
    });
    setSummary(null);
    setScreen('study');
  };

  const handleStartTask = (task: ActiveTaskNumber) => {
    const meta = TASK_META_MAP[task];
    startSession(`${meta.shortTitle} · ${meta.title}`, CARDS_BY_TASK[task], 'normal');
  };

  const handleStartMix = () => {
    startSession('Микс заданий', ALL_CARDS, 'normal');
  };

  const handleStartMistakes = () => {
    startSession('Мои ошибки', ALL_CARDS, 'mistakes', true);
  };

  const handleUpdateSettings = (patch: Partial<PersistedState['settings']>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleCycleTheme = () => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    handleUpdateSettings({ theme: next });
  };

  const handleRecordAnswer = (cardId: string, isCorrect: boolean) => {
    setState((prev) => recordAnswer(prev, cardId, isCorrect));
  };

  const handleToggleFlag = (cardId: string) => {
    setState((prev) => toggleFlagId(prev, cardId));
  };

  const handleApplyImport = (incoming: PersistedState, mode: 'merge' | 'replace') => {
    setState((prev) => (mode === 'merge' ? mergeStates(prev, incoming) : incoming));
  };

  const handleResetProgress = () => {
    setState((prev) => ({
      ...createDefaultState(),
      settings: prev.settings,
    }));
  };

  return (
    <div className="app-shell">
      {screen === 'home' && (
        <HomeView
          state={state}
          resolvedTheme={resolvedTheme}
          onStartTask={handleStartTask}
          onStartMix={handleStartMix}
          onStartMistakes={handleStartMistakes}
          onUpdateSettings={handleUpdateSettings}
          onCycleTheme={handleCycleTheme}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenFlagged={() => setFlaggedOpen(true)}
        />
      )}

      {screen === 'study' && session && (
        <StudyView
          key={session.key}
          title={session.title}
          initialQueue={session.initialQueue}
          endless={session.endless}
          roundSize={state.settings.roundSize}
          flaggedIds={state.flaggedIds}
          hapticsEnabled={state.settings.haptics}
          onLoadMore={(excludeLastId) =>
            selectSessionCards(session.pool, state.progress, 15, 'endless', excludeLastId)
          }
          onRecordAnswer={handleRecordAnswer}
          onToggleFlag={handleToggleFlag}
          onFinish={(roundSummary) => {
            setSummary(roundSummary);
            setScreen('summary');
          }}
          onExit={() => setScreen('home')}
        />
      )}

      {screen === 'summary' && summary && (
        <SummaryView
          summary={summary}
          onReviewMistakes={() =>
            startSession('Разбор ошибок', summary.mistakeCards, 'normal', true, summary.mistakeCards)
          }
          onRepeat={() => {
            if (!session) {
              setScreen('home');
              return;
            }
            startSession(session.title, session.pool, session.mode);
          }}
          onHome={() => setScreen('home')}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          state={state}
          onUpdateSettings={handleUpdateSettings}
          onApplyImport={handleApplyImport}
          onResetProgress={handleResetProgress}
          onOpenFlagged={() => {
            setSettingsOpen(false);
            setFlaggedOpen(true);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {flaggedOpen && (
        <FlaggedModal
          flaggedIds={state.flaggedIds}
          onUnflag={handleToggleFlag}
          onClearAll={() => setState((prev) => ({ ...prev, flaggedIds: [] }))}
          onClose={() => setFlaggedOpen(false)}
        />
      )}
    </div>
  );
}
