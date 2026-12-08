import { getCatalanSpellings } from '../lib/catalanDictionary';
import { useState } from 'react';
import DefinitionModal from './DefinitionModal';
import { useLanguage } from '../contexts/useLanguage';
import { normalizeString } from '../lib/normalizeChar';

interface FoundWordsListProps {
  words: string[];
  total: number;
  superHeptaWords: string[];
  invalidWords?: string[];
  customDefinitions?: Record<string, string>;
  highlightedWords?: string[];
}

function getProgressLevel(percentage: number): string {
  if (percentage < 10) return 'game.beginner';
  if (percentage < 30) return 'game.apprentice';
  if (percentage < 60) return 'game.advanced';
  return 'game.expert';
}

export default function FoundWordsList({
  words,
  total,
  superHeptaWords,
  invalidWords = [],
  customDefinitions = {},
  highlightedWords = [],
}: FoundWordsListProps) {
  const { t, language } = useLanguage();
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const percentage = total > 0 ? Math.round((words.length / total) * 100) : 0;
  const level = t(getProgressLevel(percentage));
  const superHeptaSet = new Set(superHeptaWords);
  const invalidSet = new Set(invalidWords);
  const highlightedSet = new Set(highlightedWords.map((word) => normalizeString(word, true)));

  return (
    <section className="found-section">
      <div className="found-header">
        <h2>{t('game.words_found')}</h2>
        <div className="counter-group">
          <span className="counter">
            {words.length} / {total}
          </span>
          <span className="level-badge">{level}</span>
          {superHeptaWords.length > 0 && (
            <span className="superhepta-counter">
              {t('game.super_hepta')}: {superHeptaWords.length}
            </span>
          )}
        </div>
      </div>
      <div className="found-progress" role="progressbar" aria-label={t('game.words_found')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percentage)} aria-valuetext={`${words.length} de ${total} ${t('daily.words')}`}><span style={{ width: `${Math.min(100, percentage)}%` }} /></div>
      {words.length > 0 && <p className="found-hint">{t('game.hint_click_definition')}</p>}

      {words.length === 0 ? (
        <p className="empty-message">{t('game.no_words_found')}</p>
      ) : (
        <ul className="found-list">
          {words.map((word) => {
            const isInvalid = invalidSet.has(word);
            const isSuper = superHeptaSet.has(word);
            const isHighlighted = highlightedSet.has(normalizeString(word, true));
            let className = '';
            if (isSuper) className = 'superhepta';
            if (isHighlighted) className += ' special-word';
            if (isInvalid) className += ' invalid-word';
            className += ' has-definition';

            return (
              <li
                key={word}
                className={className.trim()}
                title={t('game.hint_click_definition')}
              >
                <button className="found-word-button" onClick={() => setSelectedWord(word)}>{language === 'ca' ? getCatalanSpellings(word).join(' / ') : word}</button>
                {isSuper && <span className="star-icon" aria-label="SuperHepta">✦</span>}
                {isInvalid && <span className="invalid-tag"> ({t('game.no_longer_valid')})</span>}
              </li>
            );
          })}
        </ul>
      )}

      {selectedWord && (
        <DefinitionModal
          word={selectedWord}
          definition={Object.hasOwn(customDefinitions, normalizeString(selectedWord, true))
            ? customDefinitions[normalizeString(selectedWord, true)] : undefined}
          isOpen={true}
          onClose={() => setSelectedWord(null)}
        />
      )}
    </section>
  );
}
