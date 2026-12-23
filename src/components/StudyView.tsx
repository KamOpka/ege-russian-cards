import { useEffect, useMemo, useRef, useState } from 'react';
import type { Card, ChoiceCard, GapCard, StressCard } from '../types';
import { StressCardView } from './StressCardView';
import { ChoiceCardView } from './ChoiceCardView';
import { GapCardView } from './GapCardView';
import { IconBack, IconFlag } from './Icons';
import { hapticCorrect, hapticTap, hapticWrong } from '../lib/haptics';
import type { RoundSummary } from './SummaryView';

interface StudyViewProps {
  title: string;
  initialQueue: Card[];
  endless: boolean;
  roundSize: number;
  flaggedIds: string[];
  hapticsEnabled: boolean;
  onLoadMore: (excludeLastId?: string) => Card[];
  onRecordAnswer: (cardId: string, isCorrect: boolean) => void;
  onToggleFlag: (cardId: string) => void;
  onFinish: (summary: RoundSummary) => void;
  onExit: () => void;
}

export function StudyView({
  title,
  initialQueue,
  endless,
  roundSize,
  flaggedIds,
  hapticsEnabled,
  onLoadMore,
  onRecordAnswer,
  onToggleFlag,
  onFinish,
  onExit,
}: StudyViewProps) {
  const [queue, setQueue] = useState<Card[]>(initialQueue);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [selectedStressIdx, setSelectedStressIdx] = useState<number | null>(null);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [selectedGapOpt, setSelectedGapOpt] = useState<string | null>(null);

  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [mistakeCards, setMistakeCards] = useState<Card[]>([]);

  const autoAdvanceRef = useRef<number | null>(null);

  const clearAutoAdvance = () => {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearAutoAdvance();
  }, []);

  const currentCard = queue[index];
  const isFlagged = useMemo(
    () => (currentCard ? flaggedIds.includes(currentCard.id) : false),
    [currentCard, flaggedIds]
  );

  const advance = () => {
    clearAutoAdvance();

    const nextIdx = index + 1;
    if (!endless && nextIdx >= queue.length) {
      onFinish({
        title,
        answered: answeredCount,
        correct: correctCount,
        bestStreak,
        mistakeCards,
      });
      return;
    }

    if (endless && nextIdx >= queue.length - 2) {
      const more = onLoadMore(currentCard?.id);
      if (more.length > 0) {
        setQueue((prev) => [...prev, ...more]);
      }
    }

    setIndex(nextIdx);
    setAnswered(false);
    setIsCorrect(false);
    setSelectedStressIdx(null);
    setSelectedChoiceIdx(null);
    setSelectedGapOpt(null);
  };

  // Keyboard support for desktop testing (Enter / Space to proceed on wrong answer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (answered && !isCorrect && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleAnswerResult = (correct: boolean) => {
    if (!currentCard || answered) return;

    setAnswered(true);
    setIsCorrect(correct);
    onRecordAnswer(currentCard.id, correct);

    const nextAnswered = answeredCount + 1;
    const nextCorrect = correct ? correctCount + 1 : correctCount;
    const nextStreak = correct ? currentStreak + 1 : 0;
    const nextBest = Math.max(bestStreak, nextStreak);
    const nextMistakes = correct
      ? mistakeCards
      : mistakeCards.some((c) => c.id === currentCard.id)
      ? mistakeCards
      : [...mistakeCards, currentCard];

    setAnsweredCount(nextAnswered);
    setCorrectCount(nextCorrect);
    setCurrentStreak(nextStreak);
    setBestStreak(nextBest);
    setMistakeCards(nextMistakes);

    if (correct) {
      hapticCorrect(hapticsEnabled);
      autoAdvanceRef.current = window.setTimeout(() => {
        if (!endless && index + 1 >= queue.length) {
          onFinish({
            title,
            answered: nextAnswered,
            correct: nextCorrect,
            bestStreak: nextBest,
            mistakeCards: nextMistakes,
          });
          return;
        }
        if (endless && index + 1 >= queue.length - 2) {
          const more = onLoadMore(currentCard.id);
          if (more.length > 0) {
            setQueue((prev) => [...prev, ...more]);
          }
        }
        setIndex((i) => i + 1);
        setAnswered(false);
        setIsCorrect(false);
        setSelectedStressIdx(null);
        setSelectedChoiceIdx(null);
        setSelectedGapOpt(null);
      }, 500);
    } else {
      hapticWrong(hapticsEnabled);
    }
  };

  const handleBackClick = () => {
    clearAutoAdvance();
    if (endless && answeredCount > 0) {
      onFinish({
        title,
        answered: answeredCount,
        correct: correctCount,
        bestStreak,
        mistakeCards,
      });
      return;
    }
    onExit();
  };

  if (!currentCard) {
    return (
      <div className="empty-state">
        <p style={{ color: 'var(--text-muted)' }}>В этом разделе пока нет карточек.</p>
        <button type="button" className="secondary-btn" onClick={onExit} style={{ maxWidth: 220 }}>
          На главную
        </button>
      </div>
    );
  }

  const totalLabel = endless ? `∞ · ${answeredCount}` : `${Math.min(index + 1, queue.length || roundSize)} / ${queue.length}`;
  const progressPct = endless
    ? 100
    : Math.min(100, Math.round(((answered ? index + 1 : index) / Math.max(1, queue.length)) * 100));

  return (
    <div className="study-shell">
      <div className="study-top">
        <button type="button" className="icon-btn" onClick={handleBackClick} aria-label="Назад">
          <IconBack />
        </button>

        <div className="study-top-center">
          <span className="study-counter">{totalLabel}</span>
        </div>

        <button
          type="button"
          className={`flag-btn ${isFlagged ? 'flagged' : ''}`}
          onClick={() => {
            hapticTap(hapticsEnabled);
            onToggleFlag(currentCard.id);
          }}
          aria-pressed={isFlagged}
          title="Отметить для проверки"
        >
          <IconFlag filled={isFlagged} />
          <span>{isFlagged ? 'Отмечено' : 'Сомневаюсь'}</span>
        </button>
      </div>

      {!endless && (
        <div className="study-progress-bar">
          <div className="study-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      )}

      <div
        className={`card-stage kind-${currentCard.kind} ${answered && !isCorrect ? 'has-mistake' : ''}`}
        key={`${currentCard.id}-${index}`}
      >
        {currentCard.kind === 'stress' && (
          <StressCardView
            card={currentCard as StressCard}
            answered={answered}
            selectedIndex={selectedStressIdx}
            onSelect={(charIdx) => {
              setSelectedStressIdx(charIdx);
              handleAnswerResult(charIdx === (currentCard as StressCard).stressIndex);
            }}
          />
        )}

        {currentCard.kind === 'choice' && (
          <ChoiceCardView
            card={currentCard as ChoiceCard}
            answered={answered}
            selectedOptionIndex={selectedChoiceIdx}
            onSelect={(origIdx) => {
              setSelectedChoiceIdx(origIdx);
              handleAnswerResult(origIdx === (currentCard as ChoiceCard).correctIndex);
            }}
          />
        )}

        {currentCard.kind === 'gap' && (
          <GapCardView
            card={currentCard as GapCard}
            answered={answered}
            selectedAnswer={selectedGapOpt}
            onSelect={(opt) => {
              setSelectedGapOpt(opt);
              handleAnswerResult(opt === (currentCard as GapCard).answer);
            }}
          />
        )}

        {answered && !isCorrect && (
          <div className="options-area">
            <div className="rule-box">
              <div className="rule-box-label">Правило</div>
              <div>{currentCard.rule}</div>
            </div>
            <button type="button" className="next-btn" onClick={advance}>
              Дальше
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
