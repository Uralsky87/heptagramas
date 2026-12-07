import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { Puzzle, PuzzleProgress } from '../types';
import { loadPuzzleProgress, preloadPuzzleProgress, saveActivePuzzleId } from '../lib/storageAdapter';
import { chooseClassicBoards } from '../lib/spanishCatalog';
import MenuHeader from './MenuHeader';
import { MenuIllustration } from './MenuIllustration';
import PageContainer from './layout/PageContainer';
import { useLanguage } from '../contexts/useLanguage';
import { CLASSIC_LONG_MIN_SOLUTIONS } from '../lib/puzzleRanges';

interface ClassicListProps {
  puzzles: Puzzle[];
  onSelectPuzzle: (puzzle: Puzzle) => void;
  onBack: () => void;
}

interface PuzzleWithMeta extends Omit<Puzzle, 'solutionCount'> {
  solutionCount: number | null;
  progress: PuzzleProgress | null;
}

type ClassicMenu = 'sections' | 'long';

interface ClassicPosition {
  menu: ClassicMenu;
  section: number;
  puzzleId: string;
  top: number;
}

export default function ClassicList({ puzzles, onSelectPuzzle, onBack }: ClassicListProps) {
  const { t } = useLanguage();
  const [puzzlesWithMeta, setPuzzlesWithMeta] = useState<PuzzleWithMeta[]>([]);
  const positionOnEntry: ClassicPosition | undefined = window.history.state?.classicPosition;
  const savedPosition = useRef(positionOnEntry);
  const [activeMenu, setActiveMenu] = useState<ClassicMenu>(positionOnEntry?.menu ?? 'sections');
  const [selectedSectionIndex, setSelectedSectionIndex] = useState<number | null>(positionOnEntry?.section ?? null);
  const PUZZLES_PER_SECTION = 20;

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [activeMenu, selectedSectionIndex]);

  useLayoutEffect(() => {
    const position = savedPosition.current;
    if (!position || !puzzlesWithMeta.length) return;
    const card = document.getElementById(`card-${position.puzzleId}`);
    if (card) window.scrollBy({ top: card.getBoundingClientRect().top - position.top, behavior: 'instant' });
    savedPosition.current = undefined;
    window.history.replaceState({ ...window.history.state, classicPosition: undefined }, '');
  }, [puzzlesWithMeta]);

  const classicPuzzles = useMemo(() => puzzles.filter((puzzle) => puzzle.mode === 'classic'), [puzzles]);

  useEffect(() => {
    let isCancelled = false;

    async function loadClassicPuzzles() {
      await Promise.all(classicPuzzles.map((puzzle) => preloadPuzzleProgress(puzzle.id)));
      if (isCancelled) {
        return;
      }

      const initial: PuzzleWithMeta[] = classicPuzzles.map((puzzle) => ({
        ...puzzle,
        solutionCount: puzzle.solutionCount ?? null,
        progress: loadPuzzleProgress(puzzle.id),
      }));
      setPuzzlesWithMeta(chooseClassicBoards(initial, puzzle => Boolean(puzzle.progress)));
    }

    loadClassicPuzzles().catch((error) => {
      console.error('[ClassicList] Error cargando progreso:', error);
    });

    return () => {
      isCancelled = true;
    };
  }, [classicPuzzles]);

  const handleSelectPuzzle = (puzzle: Puzzle) => {
    const card = document.getElementById(`card-${puzzle.id}`);
    if (card && selectedSectionIndex !== null) {
      const classicPosition: ClassicPosition = { menu: activeMenu, section: selectedSectionIndex, puzzleId: puzzle.id, top: card.getBoundingClientRect().top };
      window.history.replaceState({ ...window.history.state, classicPosition }, '');
    }
    saveActivePuzzleId(puzzle.id);
    onSelectPuzzle(puzzle);
  };

  const longPuzzles = useMemo(
    () => puzzlesWithMeta.filter((puzzle) => (puzzle.solutionCount ?? 0) >= CLASSIC_LONG_MIN_SOLUTIONS),
    [puzzlesWithMeta]
  );

  const buildSections = (pool: PuzzleWithMeta[]) => {
    const grouped: PuzzleWithMeta[][] = [];
    for (let i = 0; i < pool.length; i += PUZZLES_PER_SECTION) {
      grouped.push(pool.slice(i, i + PUZZLES_PER_SECTION));
    }
    return grouped;
  };

  const activePool = activeMenu === 'sections' ? puzzlesWithMeta : longPuzzles;
  const sections = buildSections(activePool);

  const selectedSection = selectedSectionIndex !== null ? sections[selectedSectionIndex] || [] : [];
  const totalSections = sections.length;

  const sectionLabel = t('classic.section_label');
  const sectionRangeLabel = (index: number, poolSize: number) => {
    const start = index * PUZZLES_PER_SECTION + 1;
    const end = Math.min((index + 1) * PUZZLES_PER_SECTION, poolSize);
    return `${start}-${end}`;
  };

  const handleBack = () => {
    if (selectedSectionIndex !== null) {
      setSelectedSectionIndex(null);
      return;
    }
    onBack();
  };

  const topBarTitle = selectedSectionIndex !== null
    ? `${sectionLabel} ${selectedSectionIndex + 1}`
    : t('home.classic_title');

  return (
    <PageContainer className="menu-page classic-menu">
      <MenuHeader mode="classic" title={topBarTitle} onBack={handleBack} />

      {selectedSectionIndex === null && <MenuIllustration scene="library" />}

      {selectedSectionIndex === null && (
        <div className="classic-menu-tabs" role="tablist" aria-label={t('home.classic_title')}>
          <button
            type="button"
            role="tab"
            aria-selected={activeMenu === 'sections'}
            className={`classic-menu-tab ${activeMenu === 'sections' ? 'active' : ''}`}
            onClick={() => {
              setActiveMenu('sections');
              setSelectedSectionIndex(null);
            }}
          >
            {t('classic.tab_sections')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMenu === 'long'}
            className={`classic-menu-tab ${activeMenu === 'long' ? 'active' : ''}`}
            onClick={() => {
              setActiveMenu('long');
              setSelectedSectionIndex(null);
            }}
          >
            {t('classic.tab_long')}
          </button>
        </div>
      )}

      {selectedSectionIndex === null ? (
        <div className="classic-sections-grid">
          {sections.length === 0 && activeMenu === 'long' && (
            <div className="classic-empty-state">
              <p>{t('classic.no_long_puzzles')}</p>
            </div>
          )}
          {sections.map((sectionPuzzles, sectionIndex) => {
            const completedCount = sectionPuzzles.filter(
              (puzzle) => (puzzle.progress?.foundWords.length || 0) > 0
            ).length;

            return (
              <button
                key={`section-card-${sectionIndex + 1}`}
                className="classic-section-card"
                onClick={() => setSelectedSectionIndex(sectionIndex)}
              >
                <span className="classic-section-number" aria-hidden="true">{String(sectionIndex + 1).padStart(2, '0')}</span>
                <h2 className="classic-section-title">{sectionLabel} {sectionIndex + 1}</h2>
                <p className="classic-section-info">
                  {t('classic.heptagrams_label')} {sectionRangeLabel(sectionIndex, activePool.length)}
                </p>
                <p className="classic-section-info">{sectionPuzzles.length} {t('classic.puzzles_label')}</p>
                {activeMenu === 'long' && (
                  <p className="classic-section-info">{t('classic.long_hint')}</p>
                )}
                <p className="classic-section-progress">
                  {completedCount} / {sectionPuzzles.length} {t('classic.started_label')}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="classic-sections">
          <section className="classic-section" key={`section-${selectedSectionIndex + 1}`}>
            <h2 className="classic-section-title">
              {sectionLabel} {selectedSectionIndex + 1} / {totalSections}
            </h2>
            <div className="puzzles-grid-classic">
              {selectedSection.map((puzzle) => {
                const hasProgress = puzzle.progress && puzzle.progress.foundWords.length > 0;
                const progressPercent = puzzle.solutionCount
                  ? Math.round(((puzzle.progress?.foundWords.length || 0) / puzzle.solutionCount) * 100)
                  : 0;

                return (
                  <div
                    key={puzzle.id}
                    id={`card-${puzzle.id}`}
                    className="puzzle-card"
                    onClick={() => handleSelectPuzzle(puzzle as Puzzle)}
                  >
                    <div className="puzzle-card-header">
                      <h3 className="puzzle-card-title">{puzzle.solutionCount != null ? puzzle.title?.replace(/:\s*\d+ palabras$/i, '') : puzzle.title}</h3>
                      <div className="puzzle-card-letters">
                        <span className="center-letter">{puzzle.center.toUpperCase()}</span>
                        <span className="outer-letters">
                          {puzzle.outer.map((letter) => letter.toUpperCase()).join(' ')}
                        </span>
                      </div>
                    </div>

                    <div className="puzzle-card-meta">
                      <div className="solution-count">
                        {puzzle.solutionCount === null ? (
                          <span className="calculating">{t('classic.calculating')}</span>
                        ) : (
                          <span>{puzzle.solutionCount} {t('classic.words')}</span>
                        )}
                      </div>

                      {hasProgress && (
                        <div className="puzzle-progress">
                          <div className="progress-bar">
                            <div
                              className="progress-fill"
                              style={{ width: `${progressPercent}%` }}
                            />
                          </div>
                          <span className="progress-text">
                            {puzzle.progress!.foundWords.length} / {puzzle.solutionCount || '?'} ({progressPercent}%)
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      className={`btn-play ${hasProgress ? 'has-progress' : ''}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSelectPuzzle(puzzle as Puzzle);
                      }}
                    >
                      {hasProgress ? t('classic.continue') : t('classic.play')}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </PageContainer>
  );
}
