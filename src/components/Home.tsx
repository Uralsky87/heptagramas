import { loadPlayerState } from '../lib/storageAdapter';
import { getLevelProgress } from '../lib/xpSystem';
import PageContainer from './layout/PageContainer';
import TopBar from './TopBar';
import { useLanguage } from '../contexts/useLanguage';
import { APP_VERSION } from '../lib/appInfo';
import { getActiveEventPuzzles } from '../lib/specialPuzzles';
import HalloweenArtwork from './HalloweenArtwork';
import { EventIllustration } from './MenuIllustration';
import HomeModeArtwork from './icons/HomeModeArtwork';
import HeptagramMiniature from './HeptagramMiniature';
import EditionSwitch from './EditionSwitch';
import type { Puzzle } from '../types';
import { getDailyKey, getTodayDailyPuzzle } from '../lib/dailySession';

interface HomeProps {
  puzzles?: Puzzle[];
  onNavigate: (screen: 'daily' | 'classic' | 'exotic' | 'events' | 'special') => void;
  onNavigateToEvent?: (eventId: string) => void;
  onNavigateToSettings?: () => void;
}

export default function Home({ puzzles = [], onNavigate, onNavigateToEvent, onNavigateToSettings }: HomeProps) {
  const { t, language } = useLanguage();
  const playerState = loadPlayerState();
  const progress = getLevelProgress(playerState.xpTotal);
  const activeEvents = getActiveEventPuzzles();
  const todayKey = getDailyKey();
  const todayPuzzle = puzzles.length ? getTodayDailyPuzzle(puzzles) : null;
  const todayLabel = new Intl.DateTimeFormat(language, {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date(`${todayKey}T12:00:00`));

  return (
    <PageContainer className="home-page">
      <div className="home-screen">
        <TopBar 
          onSettingsClick={onNavigateToSettings || (() => {})}
          showSettingsButton={false}
        />

        <header className="home-header">
          <div className="level-display">
            <div className="level-header">
              <span className="level-text">{t('home.level')} {progress.currentLevel}</span>
              <span className="level-xp">
                {progress.xpInCurrentLevel} / {progress.xpNeededForNext} XP
              </span>
            </div>
            <div className="level-bar-container">
              <div 
                className="level-bar-fill" 
                style={{ width: `${progress.progressPercentage}%` }}
              />
            </div>
          </div>
        </header>

        <div className="home-menu">
          {activeEvents.map((event) => {
            if (event.theme === 'halloween') {
              return (
                <button key={event.id} className="menu-btn menu-btn-special menu-btn-special-halloween" onClick={() => onNavigateToEvent?.(event.id)}>
                  <span className="halloween-card-meta"><span>{t('home.halloween_edition')}</span><span className="halloween-active">{t('home.halloween_active')}</span></span>
                  <HalloweenArtwork />
                  <span className="halloween-little-star" aria-hidden="true">✧</span>
                  <span className="menu-btn-title">{event.title}</span>
                  <span className="menu-btn-desc">{t('home.halloween_hint')}</span>
                  <span className="halloween-enter">{t('home.halloween_enter')} <span aria-hidden="true">→</span></span>
                  <span className="halloween-dates">26 OCT — 26 NOV</span>
                </button>
              );
            }
            if (event.theme === 'christmas') {
              return (
                <button key={event.id} className="menu-btn menu-btn-special menu-btn-special-christmas winter-invitation" onClick={() => onNavigateToEvent?.(event.id)}>
                  <span className="winter-landscape" aria-hidden="true" />
                  <span className="winter-invitation-copy">
                    <span className="winter-dates">{t('home.winter_dates')}</span>
                    <span className="winter-title">{event.title}</span>
                    <span className="winter-enter">{t('home.special_link')} <span aria-hidden="true">→</span></span>
                  </span>
                </button>
              );
            }
            return (
              <button
                key={event.id}
                className={`menu-btn menu-btn-special menu-btn-special-${event.theme} seasonal-invitation`}
                onClick={() => onNavigateToEvent?.(event.id)}
              >
                <EventIllustration theme={event.theme} />
                <span className="seasonal-invitation-copy">
                  <span className="seasonal-invitation-title">{event.title}</span>
                  <span className="seasonal-invitation-desc">{event.description}</span>
                </span>
                <span className="daily-invitation-action">{t('home.special_link')} <span aria-hidden="true">→</span></span>
              </button>
            );
          })}

          <button className="menu-btn menu-btn-daily" onClick={() => onNavigate('daily')}>
            <span className="reading-room" aria-hidden="true">
              <img src={`${import.meta.env.BASE_URL}reading-room.jpg`} width="1280" height="600" alt="" />
            </span>
            <span className="daily-invitation-body">
              <span className="daily-invitation-text">
                <time dateTime={todayKey} className="daily-invitation-date">{todayLabel}</time>
                <span className="daily-invitation-title">{t('daily.today_title')}</span>
                {todayPuzzle?.solutionCount !== undefined && <span className="daily-invitation-count">{todayPuzzle.solutionCount} {t('daily.words')}</span>}
              </span>
              {todayPuzzle && <HeptagramMiniature center={todayPuzzle.center} outer={todayPuzzle.outer} />}
            </span>
            <span className="daily-invitation-action">{t('home.diary_link')} <span aria-hidden="true">→</span></span>
          </button>

          <h2 className="home-section-label">{t('home.modes')}</h2>
          {(['classic', 'exotic', 'events'] as const).map(mode => (
            <button key={mode} className={`menu-btn menu-btn-${mode} home-mode-link`} onClick={() => onNavigate(mode)}>
              <HomeModeArtwork mode={mode} />
              <span className="home-mode-copy">
                <span className="menu-btn-title">{t(`home.${mode}_title`)}</span>
                <span className="menu-btn-desc">{t(`home.${mode}_desc`)}</span>
              </span>
              <span className="home-mode-arrow" aria-hidden="true">›</span>
            </button>
          ))}
        </div>

        <footer className="home-footer">
          <EditionSwitch />
          <span className="app-version">{t('home.version')} v{APP_VERSION}</span>
          <button className="menu-btn-settings" onClick={() => onNavigateToSettings?.()}>{t('common.settings')}</button>
        </footer>
      </div>
    </PageContainer>
  );
}
