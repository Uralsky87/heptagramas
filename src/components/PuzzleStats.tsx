import { useLanguage } from '../contexts/useLanguage';
import {
  getStartLetterCounts,
  getLen7PlusCount,
  getStartLetterCountsFound,
  getLen7PlusCountFound,
} from '../lib/stats';

interface PuzzleStatsProps {
  letters: string[];
  solutions: string[];
  foundWords: string[];
  specialMissingCenterWord?: string;
  showTitle?: boolean;
}

export default function PuzzleStats({
  letters,
  solutions,
  foundWords,
  specialMissingCenterWord,
  showTitle = true,
}: PuzzleStatsProps) {
  const { t } = useLanguage();
  const solutionsSet = new Set(solutions);
  const foundWordsSet = new Set(foundWords);

  const startLetterCountsTotal = getStartLetterCounts(solutions, letters);
  const startLetterCountsFound = getStartLetterCountsFound(foundWords, solutionsSet, letters);

  const len7PlusTotal = getLen7PlusCount(solutions);
  const len7PlusFound = getLen7PlusCountFound(foundWords, solutionsSet);

  return (
    <section className="stats-section">
      {showTitle && <h3 className="stats-title">{t('game.stats')}</h3>}

      <div className="stats-block">
        <h4 className="stats-subtitle">{t('game.initial')}</h4>
        <div className="stats-chips">
          {letters.map((letter) => {
            const letterLower = letter.toLowerCase();
            const found = startLetterCountsFound[letterLower] || 0;
            const total = startLetterCountsTotal[letterLower] || 0;

            return (
              <div key={letter} className="stats-chip">
                <span className="stats-chip-letter">{letter.toUpperCase()}</span>
                <span className="stats-chip-count">{found}/{total}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="stats-block stats-total">
        <h4 className="stats-subtitle">{t('game.long_words')}</h4>
        <p className="stats-value">{len7PlusFound}/{len7PlusTotal}</p>
      </div>

      {specialMissingCenterWord && (
        <div className="stats-block stats-total stats-special-block">
          <h4 className="stats-subtitle">{t('game.no_center_word')}</h4>
          <p className="stats-value stats-special-value">
            {foundWordsSet.has(specialMissingCenterWord) ? 1 : 0}/1
          </p>
        </div>
      )}
    </section>
  );
}
