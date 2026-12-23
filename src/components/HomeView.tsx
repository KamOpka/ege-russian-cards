import type { ActiveTaskNumber, Card, PersistedState, ThemePreference } from '../types';
import { CARDS_BY_TASK, TASK_META, ALL_CARDS } from '../data';
import { getTaskStats } from '../lib/scheduler';
import { IconMoon, IconSettings, IconSun } from './Icons';

interface HomeViewProps {
  state: PersistedState;
  resolvedTheme: 'light' | 'dark';
  onStartTask: (task: ActiveTaskNumber) => void;
  onStartMix: () => void;
  onStartMistakes: () => void;
  onUpdateSettings: (patch: Partial<PersistedState['settings']>) => void;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
  onOpenFlagged: () => void;
}

function getThemeTitle(pref: ThemePreference): string {
  if (pref === 'system') return 'Тема: авто';
  if (pref === 'light') return 'Тема: светлая';
  return 'Тема: тёмная';
}

export function HomeView({
  state,
  resolvedTheme,
  onStartTask,
  onStartMix,
  onStartMistakes,
  onUpdateSettings,
  onCycleTheme,
  onOpenSettings,
  onOpenFlagged,
}: HomeViewProps) {
  const globalStats = getTaskStats(ALL_CARDS, state.progress);
  const flaggedCount = state.flaggedIds.length;

  const modeKey = state.settings.endless ? 'endless' : String(state.settings.roundSize);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <header className="home-header">
        <div>
          <h1 className="brand-title">ЕГЭ Русский</h1>
          <div className="brand-subtitle">
            <span className="stat-chip">Сегодня: {state.daily.todayCount}</span>
            <span>•</span>
            <span className="stat-chip">
              Серия: {state.daily.streakDays} {state.daily.streakDays === 1 ? 'день' : state.daily.streakDays >= 2 && state.daily.streakDays <= 4 ? 'дня' : 'дней'}
            </span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onCycleTheme}
            title={getThemeTitle(state.settings.theme)}
            aria-label={getThemeTitle(state.settings.theme)}
          >
            {resolvedTheme === 'dark' ? <IconSun /> : <IconMoon />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenSettings}
            title="Настройки и перенос"
            aria-label="Настройки и перенос"
          >
            <IconSettings />
          </button>
        </div>
      </header>

      <div className="quick-grid">
        <button
          type="button"
          className="quick-card primary"
          onClick={onStartMix}
          disabled={ALL_CARDS.length === 0}
        >
          <div className="quick-title">Микс заданий</div>
          <div className="quick-meta">
            {ALL_CARDS.length} карточек • №4, 7, 9–12
          </div>
        </button>

        <button
          type="button"
          className={`quick-card mistakes ${globalStats.mistakes > 0 ? 'has-items' : ''}`}
          onClick={onStartMistakes}
          disabled={globalStats.mistakes === 0}
        >
          <div className="quick-title">
            <span>Ошибки</span>
            <span className="badge-count">{globalStats.mistakes}</span>
          </div>
          <div className="quick-meta">
            {globalStats.mistakes > 0 ? 'Разобрать сейчас' : 'Пока пусто'}
          </div>
        </button>
      </div>

      <div className="segment-row" role="group" aria-label="Режим тренировки">
        <button
          type="button"
          className={`segment-btn ${modeKey === '15' ? 'active' : ''}`}
          onClick={() => onUpdateSettings({ roundSize: 15, endless: false })}
        >
          Раунд 15
        </button>
        <button
          type="button"
          className={`segment-btn ${modeKey === '20' ? 'active' : ''}`}
          onClick={() => onUpdateSettings({ roundSize: 20, endless: false })}
        >
          Раунд 20
        </button>
        <button
          type="button"
          className={`segment-btn ${modeKey === 'endless' ? 'active' : ''}`}
          onClick={() => onUpdateSettings({ endless: true })}
        >
          Бесконечно
        </button>
      </div>

      <div className="section-label">Разделы ФИПИ</div>

      <div className="task-grid">
        {TASK_META.map((meta) => {
          const cards: Card[] = CARDS_BY_TASK[meta.task] ?? [];
          const stats = getTaskStats(cards, state.progress);
          const pct = stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0;

          return (
            <button
              key={meta.task}
              type="button"
              className="task-card"
              onClick={() => onStartTask(meta.task)}
              disabled={cards.length === 0}
            >
              <div className="task-card-top">
                <span className="task-pill">{meta.shortTitle}</span>
                <span className="task-count">{stats.total}</span>
              </div>
              <div>
                <div className="task-title">{meta.title}</div>
                <div className="task-subtitle">{meta.subtitle}</div>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="task-foot">
                <span>Выучено {pct}%</span>
                {stats.mistakes > 0 && (
                  <span className="task-mistakes-dot">• {stats.mistakes} ош.</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <footer className="home-footer">
        {flaggedCount > 0 && (
          <button type="button" className="flagged-bar-btn" onClick={onOpenFlagged}>
            <span>Отмечено для проверки</span>
            <span>{flaggedCount}</span>
          </button>
        )}
        <div className="home-hint">
          Работает офлайн • Выучено {globalStats.mastered} из {globalStats.total}
        </div>
      </footer>
    </div>
  );
}
