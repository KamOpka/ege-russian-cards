import type { Card } from '../types';

export interface RoundSummary {
  title: string;
  answered: number;
  correct: number;
  bestStreak: number;
  mistakeCards: Card[];
}

interface SummaryViewProps {
  summary: RoundSummary;
  onReviewMistakes: () => void;
  onRepeat: () => void;
  onHome: () => void;
}

export function SummaryView({
  summary,
  onReviewMistakes,
  onRepeat,
  onHome,
}: SummaryViewProps) {
  const accuracy =
    summary.answered > 0 ? Math.round((summary.correct / summary.answered) * 100) : 0;
  const wrongCount = summary.answered - summary.correct;

  const heading =
    accuracy >= 90
      ? 'Отличный темп!'
      : accuracy >= 70
      ? 'Хороший результат'
      : 'Нужно ещё повторить';

  return (
    <div className="summary-shell">
      <div className="summary-card">
        <div className="summary-accuracy">{accuracy}%</div>
        <h2 className="summary-title">{heading}</h2>
        <p className="summary-sub">{summary.title}</p>

        <div className="summary-stats">
          <div className="summary-stat">
            <div className="summary-stat-val ok">{summary.correct}</div>
            <div className="summary-stat-lbl">Верно</div>
          </div>
          <div className="summary-stat">
            <div className="summary-stat-val err">{wrongCount}</div>
            <div className="summary-stat-lbl">Ошибок</div>
          </div>
          <div className="summary-stat">
            <div className="summary-stat-val">{summary.bestStreak}</div>
            <div className="summary-stat-lbl">Лучшая серия</div>
          </div>
        </div>
      </div>

      <div className="summary-actions">
        {summary.mistakeCards.length > 0 && (
          <button type="button" className="next-btn" onClick={onReviewMistakes}>
            Разобрать ошибки ({summary.mistakeCards.length})
          </button>
        )}
        <button
          type="button"
          className={summary.mistakeCards.length > 0 ? 'secondary-btn' : 'next-btn'}
          onClick={onRepeat}
        >
          Ещё раунд
        </button>
        <button type="button" className="secondary-btn" onClick={onHome}>
          На главную
        </button>
      </div>
    </div>
  );
}
