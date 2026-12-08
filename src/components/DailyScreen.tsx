import { useState, useEffect } from 'react';
import type { Puzzle, PuzzleProgress } from '../types';
import {
  getDailyKey,
  getDailySession,
  getPuzzleForDailySession,
  getLastNDays,
  formatDateKey,
} from '../lib/dailySession';
import { loadPuzzleProgress, preloadPuzzleProgress } from '../lib/storageAdapter';
import MenuHeader from './MenuHeader';
import { MenuIllustration } from './MenuIllustration';
import PageContainer from './layout/PageContainer';
import { useLanguage } from '../contexts/useLanguage';

interface DailyScreenProps {
  puzzles: Puzzle[];
  onPlayDaily: (dateKey: string) => void;
  onBack: () => void;
}

interface DayInfo {
  dateKey: string;
  puzzleId: string;
  progressId: string;
  progress: PuzzleProgress | null;
  solutionCount: number | null;
  puzzle: Puzzle;
}

export default function DailyScreen({ puzzles, onPlayDaily, onBack }: DailyScreenProps) {
  const { t, language } = useLanguage();
  const [daysInfo, setDaysInfo] = useState<DayInfo[]>([]);
  const todayKey = getDailyKey();

  useEffect(() => {
    let isCancelled = false;

    async function loadDaysInfo() {
      const dates = getLastNDays(language === 'ca' ? 14 : 7);
      const sessions = dates.map((dateKey) => getDailySession(dateKey, puzzles));

      await Promise.all(sessions.map((session) => preloadPuzzleProgress(session.progressId)));
      if (isCancelled) {
        return;
      }

      const initialInfo: DayInfo[] = dates.map((dateKey, index) => {
        const session = sessions[index];
        const puzzle = getPuzzleForDailySession(session, puzzles);
        const progress = loadPuzzleProgress(session.progressId);

        return {
          dateKey,
          puzzleId: session.puzzleId,
          progressId: session.progressId,
          progress,
          solutionCount: puzzle.solutionCount ?? null,
          puzzle,
        };
      });

      setDaysInfo(initialInfo);
    }

    loadDaysInfo().catch((error) => {
      console.error('[DailyScreen] Error cargando sesiones diarias:', error);
    });

    return () => {
      isCancelled = true;
    };
  }, [puzzles, language]);

  const handlePlayDaily = (dateKey: string) => {
    onPlayDaily(dateKey);
  };

  return (
    <PageContainer className="menu-page daily-menu">
      <MenuHeader mode="daily" title={t('common.daily')} onBack={onBack} />

      <div className="daily-content">
        {daysInfo.length > 0 && (
          <div className="today-card">
            <MenuIllustration scene="desk" />
            <div className="today-card-header">
              <h2>{t('daily.today_title')}</h2>
              <time className="today-date" dateTime={todayKey}>
                {new Date(`${todayKey}T12:00:00`).toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long' })}
              </time>
            </div>

            <div className="today-card-body">
              <div className="puzzle-preview">
                <div className="puzzle-letters">
                  <span className="center-letter-big">
                    {daysInfo[0].puzzle.center.toUpperCase()}
                  </span>
                  <span className="outer-letters-big">
                    {daysInfo[0].puzzle.outer.map((letter) => letter.toUpperCase()).join(' ')}
                  </span>
                </div>

                {daysInfo[0].solutionCount !== null && (
                  <p className="solution-count-big">
                    {daysInfo[0].solutionCount} {t('daily.words')}
                  </p>
                )}
              </div>

              {daysInfo[0].progress && daysInfo[0].progress.foundWords.length > 0 && (
                <div className="today-progress">
                  <p className="progress-label">{t('daily.your_progress')}</p>
                  <div className="progress-bar-big">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.round((daysInfo[0].progress.foundWords.length / (daysInfo[0].solutionCount || 1)) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="progress-text-big">
                    {daysInfo[0].progress.foundWords.length} / {daysInfo[0].solutionCount || '?'} {t('daily.words')}
                  </p>
                </div>
              )}

              <button
                className="btn-play-today"
                onClick={() => handlePlayDaily(todayKey)}
              >
                {daysInfo[0].progress && daysInfo[0].progress.foundWords.length > 0
                  ? t('daily.continue')
                  : t('daily.play_now')}
              </button>
            </div>
          </div>
        )}

        <div className="previous-days">
          <h3 className="section-title">{t('daily.previous_days')}</h3>
          <p className="section-hint">{t('daily.check_results')}</p>
          <div className="days-list">
            {daysInfo.slice(1).map((dayInfo) => {
              const hasProgress = dayInfo.progress && dayInfo.progress.foundWords.length > 0;
              const progressPercent = dayInfo.solutionCount
                ? Math.round(((dayInfo.progress?.foundWords.length || 0) / dayInfo.solutionCount) * 100)
                : 0;

              return (
                <button
                  key={dayInfo.dateKey}
                  className="day-card"
                  onClick={() => handlePlayDaily(dayInfo.dateKey)}
                >
                  <span className="day-card-header">
                    <span className="day-date">{formatDateKey(dayInfo.dateKey)}</span>
                    <span className="day-letters">
                      <span className="center-letter-small">
                        {dayInfo.puzzle.center.toUpperCase()}
                      </span>
                      <span className="outer-letters-small">
                        {dayInfo.puzzle.outer.map((letter) => letter.toUpperCase()).join(' ')}
                      </span>
                    </span>
                  </span>

                  <span className="day-card-body">
                    {dayInfo.solutionCount === null ? (
                      <span className="calculating">{t('daily.calculating')}</span>
                    ) : (
                      <>
                        {hasProgress ? (
                          <span className="day-progress">
                            <span className="progress-bar-small">
                              <span
                                className="progress-fill"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </span>
                            <span className="progress-text-small">
                              {dayInfo.progress!.foundWords.length} / {dayInfo.solutionCount} ({progressPercent}%)
                            </span>
                          </span>
                        ) : (
                          <span className="no-progress">{t('daily.not_played')}</span>
                        )}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
