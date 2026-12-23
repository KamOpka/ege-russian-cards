import type { StressCard } from '../types';

const VOWELS = new Set(['а', 'е', 'и', 'о', 'у', 'ы', 'э', 'ю', 'я', 'ё']);

interface StressCardViewProps {
  card: StressCard;
  answered: boolean;
  selectedIndex: number | null;
  onSelect: (charIndex: number) => void;
}

export function StressCardView({ card, answered, selectedIndex, onSelect }: StressCardViewProps) {
  const displayWord = answered && card.revealWord ? card.revealWord : card.word;
  const chars = Array.from(displayWord);
  const isCorrect = selectedIndex === card.stressIndex;
  const isLong = chars.length >= 13;

  const stateClass = answered ? (isCorrect ? 'state-correct' : 'state-wrong') : '';

  return (
    <div className={`card-surface ${stateClass}`}>
      <div className="card-category">
        <span>№4 · Ударения</span>
        <span>{card.category ?? ''}</span>
      </div>

      <div className="card-prompt">Нажмите на ударную гласную</div>

      <div className={`stress-word ${isLong ? 'is-long' : ''}`} role="group" aria-label="Выберите ударную гласную">
        {chars.map((ch, idx) => {
          const isVowel = VOWELS.has(ch.toLowerCase());
          if (!isVowel) {
            return (
              <span key={idx} className="stress-consonant" aria-hidden="true">
                {ch}
              </span>
            );
          }

          let vowelClass = 'stress-vowel';
          let shownChar = ch;
          if (answered) {
            if (idx === card.stressIndex) {
              vowelClass += ' correct';
              shownChar = ch.toUpperCase();
            } else if (idx === selectedIndex && !isCorrect) {
              vowelClass += ' wrong';
            } else {
              vowelClass += ' dimmed';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              className={vowelClass}
              disabled={answered}
              onClick={() => onSelect(idx)}
              aria-label={`Буква ${ch}, позиция ${idx + 1}`}
            >
              {shownChar}
            </button>
          );
        })}
      </div>

      {card.context && <div className="card-context">({card.context})</div>}

      {answered && !isCorrect && (
        <div className="answer-reveal-word">
          Правильно:{' '}
          {chars.map((c, i) => (i === card.stressIndex ? c.toUpperCase() : c)).join('')}
        </div>
      )}
    </div>
  );
}
