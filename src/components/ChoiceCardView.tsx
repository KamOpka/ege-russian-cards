import { useMemo } from 'react';
import type { ChoiceCard } from '../types';
import { shuffleArray } from '../lib/scheduler';

interface ChoiceCardViewProps {
  card: ChoiceCard;
  answered: boolean;
  selectedOptionIndex: number | null; // original index in card.options
  onSelect: (originalIndex: number) => void;
}

export function ChoiceCardView({
  card,
  answered,
  selectedOptionIndex,
  onSelect,
}: ChoiceCardViewProps) {
  const shuffledIndices = useMemo(
    () => shuffleArray(card.options.map((_, i) => i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card.id]
  );

  const isCorrect = selectedOptionIndex === card.correctIndex;
  const stateClass = answered ? (isCorrect ? 'state-correct' : 'state-wrong') : '';

  return (
    <>
      <div className={`card-surface ${stateClass}`}>
        <div className="card-category">
          <span>№{card.task} · Формы слов</span>
          <span>{card.category ?? ''}</span>
        </div>

        <div className={card.prompt ? 'choice-prompt' : 'choice-prompt is-fallback'}>
          {card.prompt ?? 'Выберите правильный вариант'}
        </div>

        {answered && (
          <div className="answer-reveal-word" style={{ fontSize: '1.25rem', marginTop: 14 }}>
            {card.options[card.correctIndex]}
          </div>
        )}
      </div>

      <div className="options-area">
        {shuffledIndices.map((origIdx) => {
          const text = card.options[origIdx];
          let cls = 'option-btn';
          if (answered) {
            if (origIdx === card.correctIndex) {
              cls += ' correct';
            } else if (origIdx === selectedOptionIndex && !isCorrect) {
              cls += ' wrong';
            } else {
              cls += ' muted';
            }
          }
          return (
            <button
              key={origIdx}
              type="button"
              className={cls}
              disabled={answered}
              onClick={() => onSelect(origIdx)}
            >
              {text}
            </button>
          );
        })}
      </div>
    </>
  );
}
