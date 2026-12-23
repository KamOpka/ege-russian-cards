import { useRef, useState } from 'react';
import type { PersistedState, ThemePreference } from '../types';
import {
  decodeTransferCode,
  encodeTransferCode,
  exportProgressJson,
  parseProgressJson,
  type TransferSummary,
} from '../lib/transfer';
import { IconChevronRight, IconClose, IconCopy } from './Icons';

interface SettingsModalProps {
  state: PersistedState;
  onUpdateSettings: (patch: Partial<PersistedState['settings']>) => void;
  onApplyImport: (incoming: PersistedState, mode: 'merge' | 'replace') => void;
  onResetProgress: () => void;
  onOpenFlagged: () => void;
  onClose: () => void;
}

export function SettingsModal({
  state,
  onUpdateSettings,
  onApplyImport,
  onResetProgress,
  onOpenFlagged,
  onClose,
}: SettingsModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    state: PersistedState;
    summary: TransferSummary;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleCopyCode = async () => {
    try {
      const code = await encodeTransferCode(state);
      await navigator.clipboard.writeText(code);
      setStatus({ kind: 'ok', text: `Код скопирован (${code.length} симв.) — можно вставить в Telegram.` });
    } catch {
      try {
        const code = await encodeTransferCode(state);
        setCodeInput(code);
        setStatus({ kind: 'ok', text: 'Код сгенерирован в поле ниже — выделите и скопируйте его.' });
      } catch (e) {
        setStatus({ kind: 'err', text: e instanceof Error ? e.message : 'Ошибка создания кода' });
      }
    }
  };

  const handleDecodeCode = async () => {
    setStatus(null);
    try {
      const res = await decodeTransferCode(codeInput);
      setPendingImport(res);
    } catch (e) {
      setStatus({ kind: 'err', text: e instanceof Error ? e.message : 'Не удалось прочитать код' });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatus(null);
    try {
      const text = await file.text();
      const res = parseProgressJson(text);
      setPendingImport(res);
    } catch (err) {
      setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Ошибка чтения JSON' });
    }
  };

  const confirmImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    onApplyImport(pendingImport.state, mode);
    setPendingImport(null);
    setCodeInput('');
    setStatus({
      kind: 'ok',
      text: mode === 'merge' ? 'Прогресс объединён!' : 'Прогресс заменён!',
    });
  };

  const themeOptions: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: 'Авто' },
    { value: 'light', label: 'Светлая' },
    { value: 'dark', label: 'Тёмная' },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Настройки">
        <div className="modal-header">
          <h2 className="modal-title">Настройки</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <IconClose />
          </button>
        </div>

        <div className="setting-group" style={{ borderTop: 'none', paddingTop: 0 }}>
          <div className="setting-label">Тема оформления</div>
          <div className="segment-row" style={{ marginBottom: 0 }}>
            {themeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`segment-btn ${state.settings.theme === opt.value ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ theme: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <div className="setting-label">Размер раунда</div>
          <div className="btn-row">
            <button
              type="button"
              className={state.settings.roundSize === 15 ? 'next-btn' : 'secondary-btn'}
              style={{ minHeight: 42 }}
              onClick={() => onUpdateSettings({ roundSize: 15, endless: false })}
            >
              15 карточек
            </button>
            <button
              type="button"
              className={state.settings.roundSize === 20 ? 'next-btn' : 'secondary-btn'}
              style={{ minHeight: 42 }}
              onClick={() => onUpdateSettings({ roundSize: 20, endless: false })}
            >
              20 карточек
            </button>
          </div>

          <div className="setting-row" style={{ marginTop: 6 }}>
            <span style={{ fontSize: '0.92rem', fontWeight: 600 }}>Виброотклик (Android)</span>
            <button
              type="button"
              className={`toggle-btn ${state.settings.haptics ? 'on' : ''}`}
              onClick={() => onUpdateSettings({ haptics: !state.settings.haptics })}
              role="switch"
              aria-checked={state.settings.haptics}
            >
              <span className="toggle-knob" />
            </button>
          </div>
        </div>

        <div className="setting-group">
          <button type="button" className="secondary-btn" onClick={onOpenFlagged} style={{ justifyContent: 'space-between', padding: '0 14px' }}>
            <span>Отмеченные карточки («Сомневаюсь»)</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <strong>{state.flaggedIds.length}</strong>
              <IconChevronRight />
            </span>
          </button>
        </div>

        <div className="setting-group">
          <div className="setting-label">Перенос прогресса · Код для Telegram</div>
          <button type="button" className="secondary-btn" onClick={handleCopyCode}>
            <IconCopy />
            <span>Скопировать короткий код</span>
          </button>
          <textarea
            className="transfer-textarea"
            placeholder="Вставьте сюда код EGE1Z:... или EGE1R:..."
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
          />
          <button type="button" className="secondary-btn" onClick={handleDecodeCode} disabled={!codeInput.trim()}>
            Проверить и загрузить по коду
          </button>

          <div className="setting-label" style={{ marginTop: 6 }}>Резервная копия · Файл .json</div>
          <div className="btn-row">
            <button type="button" className="secondary-btn" onClick={() => exportProgressJson(state)}>
              Скачать .json
            </button>
            <button type="button" className="secondary-btn" onClick={() => fileRef.current?.click()}>
              Загрузить .json
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>

          {status && <div className={`status-msg ${status.kind}`}>{status.text}</div>}

          {pendingImport && (
            <div className="import-preview">
              <div>
                Найдено: <strong>{pendingImport.summary.cardsCount}</strong> изуч. карточек,{' '}
                <strong>{pendingImport.summary.mistakesCount}</strong> в ошибках,{' '}
                <strong>{pendingImport.summary.flaggedCount}</strong> отмечено.
              </div>
              <div className="btn-row">
                <button type="button" className="next-btn" style={{ minHeight: 40, fontSize: '0.86rem' }} onClick={() => confirmImport('merge')}>
                  Объединить
                </button>
                <button type="button" className="secondary-btn" style={{ minHeight: 40, fontSize: '0.86rem' }} onClick={() => confirmImport('replace')}>
                  Заменить
                </button>
              </div>
              <button type="button" className="text-action-btn" onClick={() => setPendingImport(null)}>
                Отмена
              </button>
            </div>
          )}
        </div>

        <div className="setting-group">
          <details className="install-details">
            <summary>
              <span>Как добавить иконку на телефон</span>
              <IconChevronRight />
            </summary>
            <p>
              <strong>iPhone (Safari):</strong> нажмите «Поделиться» (квадрат со стрелкой вверх) → «На экран „Домой“» → «Добавить».
            </p>
            <p>
              <strong>Android (Chrome):</strong> нажмите меню ⋮ → «Установить приложение» или «Добавить на гл. экран».
            </p>
          </details>
        </div>

        <div className="setting-group">
          {!confirmReset ? (
            <button type="button" className="danger-btn" onClick={() => setConfirmReset(true)}>
              Сбросить весь прогресс
            </button>
          ) : (
            <div className="btn-row">
              <button
                type="button"
                className="danger-btn"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                  setStatus({ kind: 'ok', text: 'Прогресс сброшен.' });
                }}
              >
                Точно сбросить
              </button>
              <button type="button" className="secondary-btn" onClick={() => setConfirmReset(false)}>
                Отмена
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
