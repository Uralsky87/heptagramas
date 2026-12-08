import type { KeyboardEvent, RefObject } from 'react';
import type { FeedbackTone } from '../lib/feedback';
import { useLanguage } from '../contexts/useLanguage';
import WordToolIcon from './icons/WordToolIcon';

interface WordInputProps {
  inputRef: RefObject<HTMLInputElement | null>;
  onSubmit: (word: string) => void;
  message: string;
  messageTone?: FeedbackTone;
  clickedWord?: string;
  onBackspace?: () => void;
  onShuffle?: () => void;
  onDeleteLetter?: () => void;
  successAnimation?: boolean;
  errorAnimation?: boolean;
  submitPulseTone?: 'success' | 'error' | null;
}

export default function WordInput({
  inputRef,
  onSubmit,
  message,
  messageTone = 'neutral',
  clickedWord = '',
  onBackspace,
  onShuffle,
  onDeleteLetter,
  successAnimation,
  errorAnimation,
  submitPulseTone,
}: WordInputProps) {
  const { t } = useLanguage();
  const inputValue = clickedWord;

  const handleSubmit = () => {
    const wordToSubmit = inputValue.trim();
    if (wordToSubmit) {
      onSubmit(wordToSubmit);
    }
  };

  const handleDeleteLetter = () => {
    if (inputValue.length > 0) {
      onDeleteLetter?.();
    } else if (clickedWord.length > 0) {
      onBackspace?.();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmit();
    } else if (e.key === 'Backspace' && inputValue.length === 0 && clickedWord.length > 0) {
      e.preventDefault();
      onBackspace?.();
    }
  };

  const containerClassName = [
    'input-container',
    successAnimation ? 'success-pulse' : '',
    errorAnimation ? 'error-pulse' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const inputClassName = [
    'word-input',
    successAnimation ? 'success-flash' : '',
    errorAnimation ? 'error-flash' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const submitClassName = [
    'btn-action',
    'btn-submit',
    submitPulseTone === 'success' ? 'submit-success-pop' : '',
    submitPulseTone === 'error' ? 'submit-error-pop' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className="input-section">
      <div className={containerClassName}>
        <div className="input-with-delete">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onKeyDown={handleKeyDown}
            placeholder={t('game.input_placeholder')}
            aria-label={t('game.formed_word')}
            className={inputClassName}
            readOnly
          />
          <button
            onClick={handleDeleteLetter}
            className="btn-delete-letter"
            title={t('common.clear')}
            aria-label={t('common.clear')}
          >
            <WordToolIcon tool="erase" />
          </button>
        </div>
        <div className="button-row">
          {onShuffle && (
            <button onClick={onShuffle} className="btn-action btn-shuffle-inline" title={t('common.shuffle')} aria-label={t('common.shuffle')}>
              <WordToolIcon tool="shuffle" />
            </button>
          )}
          <button onClick={handleSubmit} className={submitClassName}>
            {t('common.submit')}
          </button>
        </div>
      </div>

      {message && <p className={`message message-${messageTone}`}>{message}</p>}
    </section>
  );
}
