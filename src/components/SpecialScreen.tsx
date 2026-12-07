import type { Puzzle } from '../types';
import { getEventProgressId, getEventPuzzleAvailability, type EventPuzzle } from '../lib/specialPuzzles';
import { loadPuzzleProgress } from '../lib/storageAdapter';
import PageContainer from './layout/PageContainer';
import MenuHeader from './MenuHeader';
import GameMark from './icons/GameMark';
import { useLanguage } from '../contexts/useLanguage';
import { MenuIllustration } from './MenuIllustration';
import HalloweenArtwork from './HalloweenArtwork';

interface SpecialScreenProps {
  event?: EventPuzzle;
  puzzle: Puzzle | null;
  onBack: () => void;
  onPlay: () => void;
}

export default function SpecialScreen({ event, puzzle, onBack, onPlay }: SpecialScreenProps) {
  const { t } = useLanguage();
  const title = event?.title ?? puzzle?.title ?? 'Especial';
  const description = event?.description ?? '';
  const availability = event
    ? getEventPuzzleAvailability(event, loadPuzzleProgress(getEventProgressId(event)))
    : null;
  const playLabel = availability?.canContinue
    ? t('daily.continue')
    : event?.theme === 'halloween' ? 'Entrar en Halloween' : t('events.play');
  const themeClass = event?.theme && event.theme !== 'default' ? `special-detail-${event.theme}` : '';
  const scene = event?.theme === 'summer' ? 'coast' : event?.theme === 'mothers-day' ? 'garden' : null;
  const isHalloween = event?.theme === 'halloween';
  const isChristmas = event?.theme === 'christmas';
  const seasonalPage = isHalloween || isChristmas ? 'special-page-theme' : '';

  return (
    <PageContainer className={`menu-page ${seasonalPage} ${themeClass}`.trim()}>
      <MenuHeader mode="events" title={isHalloween ? 'Halloween' : t('events.title')} onBack={onBack}
        ornament={event && event.theme !== 'default' ? <GameMark kind={event.theme} /> : undefined} />

      <div className={`special-content ${themeClass}`}>
        <section className="special-card">
          {scene && <MenuIllustration scene={scene} />}
          {isHalloween && <><span className="halloween-detail-eyebrow">26 OCTUBRE — 26 NOVIEMBRE · CADA AÑO</span><HalloweenArtwork /></>}
          {isChristmas && <><span className="winter-landscape" aria-hidden="true" /><p className="winter-dates">15 diciembre — 15 enero</p></>}
          <div className="special-card-header">
            <div>
              <h2>{title}</h2>
              <p>{isChristmas ? `Encuentra ${event.unlockAtWordCount} palabras para abrir el regalo del árbol y descubrir una letra más.` : description}</p>
            </div>
          </div>

          {puzzle ? (
            <>
              <div className="special-puzzle-preview">
                <span className="center-letter-big">{puzzle.center.toUpperCase()}</span>
                <span className="outer-letters-big">{puzzle.outer.map((letter) => letter.toUpperCase()).join(' ')}</span>
              </div>

              <button className="btn-play-today" onClick={onPlay}>
                {playLabel}
              </button>
              {isHalloween && <p className="halloween-detail-hint">Encuentra 50 palabras para abrir un regalo y descubrir una nueva letra.</p>}
            </>
          ) : (
            <p className="special-pending">{t('special.pending')}</p>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
