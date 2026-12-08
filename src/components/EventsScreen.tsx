import { useEffect, useState } from 'react';
import type { PuzzleProgress } from '../types';
import { EVENT_PUZZLES, getActiveEventPuzzles, getEventProgressId, getEventPuzzleAvailability, getEventSolutionCount, getNextEvent, type EventPuzzle, type EventPuzzleAvailability } from '../lib/specialPuzzles';
import { loadPuzzleProgress, preloadPuzzleProgress } from '../lib/storageAdapter';
import MenuHeader from './MenuHeader';
import { EventIllustration } from './MenuIllustration';
import PageContainer from './layout/PageContainer';
import { useLanguage } from '../contexts/useLanguage';

interface EventsScreenProps {
  onBack: () => void;
  onSelectEvent: (eventId: string) => void;
}

interface EventWithProgress extends EventPuzzle {
  progress: PuzzleProgress | null;
  availability: EventPuzzleAvailability;
}

export default function EventsScreen({ onBack, onSelectEvent }: EventsScreenProps) {
  const { t, language } = useLanguage();
  const [events, setEvents] = useState<EventWithProgress[]>([]);
  const upcoming = getActiveEventPuzzles().length === 0 ? getNextEvent() : undefined;

  useEffect(() => {
    let isCancelled = false;

    async function loadEventsProgress() {
      await Promise.all(EVENT_PUZZLES.map((event) => preloadPuzzleProgress(getEventProgressId(event))));
      if (isCancelled) {
        return;
      }

      setEvents(EVENT_PUZZLES
        .map((event) => {
          const progress = loadPuzzleProgress(getEventProgressId(event));
          return {
            ...event,
            progress,
            availability: getEventPuzzleAvailability(event, progress),
          };
        })
        .filter((event) => event.availability.visibleInEvents)
        .sort((a, b) => Number(b.availability.active) - Number(a.availability.active)));
    }

    loadEventsProgress().catch((error) => {
      console.error('[EventsScreen] Error cargando progreso de eventos:', error);
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <PageContainer className="menu-page events-menu">
      <MenuHeader mode="events" title={t('events.title')} onBack={onBack} />

      <div className="events-content">
        {upcoming && (
          <section className={`upcoming-event upcoming-${upcoming.event.theme}`}>
            <EventIllustration theme={upcoming.event.theme} />
            <div className="upcoming-copy">
              <span>{t('events.next')}</span>
              <h2>{upcoming.event.title}</h2>
              <p>{t('events.from')} <time dateTime={upcoming.start}>{new Date(`${upcoming.start}T12:00:00`).toLocaleDateString(language, { day: 'numeric', month: 'long' })}</time></p>
            </div>
          </section>
        )}
        {events.length === 0 ? (
          !upcoming && <p className="events-empty">{t('events.empty')}</p>
        ) : (
          <div className="events-list">
            {events.map((event) => {
              const { availability } = event;
              const foundCount = event.progress?.foundWords.length ?? 0;
              const solutionCount = getEventSolutionCount(event, event.progress);
              const progressPercent = solutionCount
                ? Math.round((foundCount / solutionCount) * 100)
                : 0;

              return (
                <button
                  key={event.id}
                  className={`event-card event-card-${event.theme} ${availability.active ? 'event-card-active' : ''}`}
                  onClick={() => onSelectEvent(event.id)}
                >
                  <EventIllustration theme={event.theme} />
                  <div className="event-card-header">
                    <div>
                      <h2>{event.title}</h2>
                      <p>{event.description}</p>
                    </div>
                    {availability.active && <span className="event-active-badge">{t('events.active_badge')}</span>}
                    {!availability.active && availability.canContinue && (
                      <span className="event-active-badge event-continue-badge">{t('daily.continue')}</span>
                    )}
                  </div>

                  <div className="event-card-preview">
                    <span className="center-letter-big">{event.puzzle.center.toUpperCase()}</span>
                    <span className="outer-letters-big">{event.puzzle.outer.map((letter) => letter.toUpperCase()).join(' ')}</span>
                  </div>

                  {foundCount > 0 && (
                    <div className="event-progress">
                      <div className="progress-bar-big">
                        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                      </div>
                      <span className="progress-text-big">
                        {foundCount} / {solutionCount ?? '?'} {t('daily.words')}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
