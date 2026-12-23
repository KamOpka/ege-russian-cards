import { useState } from 'react';
import type { Card } from '../types';
import { CARD_BY_ID } from '../data';
import { IconClose, IconCopy } from './Icons';

interface FlaggedModalProps {
  flaggedIds: string[];
  onUnflag: (cardId: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

function formatCardTitle(card: Card): string {
  if (card.kind === 'stress') {
    const w = card.revealWord ?? card.word;
    const stressed = Array.from(w)
      .map((c, i) => (i === card.stressIndex ? c.toUpperCase() : c))
      .join('');
    return card.context ? `${stressed} (${card.context})` : stressed;
  }
  if (card.kind === 'choice') {
    return `${card.options[card.correctIndex]} / ${card.options[card.correctIndex === 0 ? 1 : 0] ?? ''}`;
  }
  return card.context ? `${card.template} → ${card.fullWord} (${card.context})` : `${card.template} → ${card.fullWord}`;
}

export function FlaggedModal({ flaggedIds, onUnflag, onClearAll, onClose }: FlaggedModalProps) {
  const [copied, setCopied] = useState(false);
  const cards = flaggedIds.map((id) => CARD_BY_ID[id]).filter((c): c is Card => Boolean(c));

  const handleCopy = async () => {
    const lines = cards.map(
      (c) => `[№${c.task} ${c.id}] ${formatCardTitle(c)} — ${c.rule}`
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Отмеченные карточки">
        <div className="modal-header">
          <h2 className="modal-title">На проверке ({cards.length})</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <IconClose />
          </button>
        </div>

        {cards.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', margin: '18px 0' }}>
            Здесь появятся карточки, которые вы отметите кнопкой «Сомневаюсь».
          </p>
        ) : (
          <>
            <div className="btn-row">
              <button type="button" className="secondary-btn" onClick={handleCopy}>
                <IconCopy />
                <span>{copied ? 'Скопировано!' : 'Скопировать список'}</span>
              </button>
              <button type="button" className="danger-btn" onClick={onClearAll}>
                Очистить
              </button>
            </div>

            <div className="flagged-list">
              {cards.map((card) => (
                <div key={card.id} className="flagged-item">
                  <div className="flagged-item-top">
                    <span className="task-pill">№{card.task}</span>
                    <button
                      type="button"
                      className="text-action-btn"
                      onClick={() => onUnflag(card.id)}
                    >
                      Снять
                    </button>
                  </div>
                  <div className="flagged-item-word">{formatCardTitle(card)}</div>
                  <div className="flagged-item-rule">{card.rule}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
