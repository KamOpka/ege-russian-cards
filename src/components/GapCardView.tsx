import type { GapCard } from '../types';

const TASK_SHORT_LABELS: Record<number, string> = {
  9: '№9 · Корни',
  10: '№10 · Приставки',
  11: '№11 · Суффиксы',
  12: '№12 · Окончания',
};

interface GapCardViewProps {
  card: GapCard;
  answered: boolean;
  selectedAnswer: string | null;
  onSelect: (option: string) => void;
}

export function GapCardView({ card, answered, selectedAnswer, onSelect }: GapCardViewProps) {
  const parts = card.template.split('..');
  const before = parts[0] ?? '';
  const after = parts.slice(1).join('..');

  const isCorrect = selectedAnswer === card.answer;
  const stateClass = answered ? (isCorrect ? 'state-correct' : 'state-wrong') : '';

  let slotText = ' ';
  let slotClass = 'gap-slot';
  if (answered) {
    slotText = card.answer === '—' ? '∅' : card.answer;
    slotClass += isCorrect ? ' correct' : ' wrong';
  }

  return (
    <>
      <div className={`card-surface ${stateClass}`}>
        <div className="card-category">
          <span>{TASK_SHORT_LABELS[card.task] ?? `№${card.task}`}</span>
          <span>{card.category ?? ''}</span>
        </div>

        <div className="gap-word">
          <span>{before}</span>
          <span className={slotClass}>{slotText}</span>
          <span>{after}</span>
        </div>

        {card.context && <div className="card-context">({card.context})</div>}

        {answered && !isCorrect && (
          <div className="answer-reveal-word">Правильно: {card.fullWord}</div>
        )}
      </div>

      <div className="options-area">
        <div className="gap-options-grid">
          {card.options.map((opt) => {
            let cls = 'option-btn letter';
            if (answered) {
              if (opt === card.answer) {
                cls += ' correct';
              } else if (opt === selectedAnswer && !isCorrect) {
                cls += ' wrong';
              } else {
                cls += ' muted';
              }
            }
            return (
              <button
                key={opt}
                type="button"
                className={cls}
                disabled={answered}
                onClick={() => onSelect(opt)}
              >
                {opt === '—' ? 'без буквы' : opt}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
