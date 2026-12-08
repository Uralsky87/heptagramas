import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './App.css';
import './styles/halloween.css';
import './styles/baseStyle.css';
import './styles/christmas.css';
import './styles/menus.css';
import './styles/mobilePlay.css';
import './styles/personalStudy.css';
import PersonalStudy from './components/PersonalStudy';
import Home from './components/Home';
import Game from './components/Game';
import DailyScreen from './components/DailyScreen';
import ClassicList from './components/ClassicList';
import ExoticsHome from './components/ExoticsHome';
import ExoticsPlay from './components/ExoticsPlay';
import EventsScreen from './components/EventsScreen';
import SpecialScreen from './components/SpecialScreen';
import Settings from './components/Settings';
import UpdateBanner from './components/UpdateBanner';
import InitialLoadingScreen from './components/InitialLoadingScreen';
import { useUpdateChecker } from './lib/useUpdateChecker';
import { useLanguage } from './contexts/useLanguage';
import type { Puzzle } from './types';
import { edition, isCatalan } from './lib/edition';
import { getCatalanDictionary } from './lib/catalanDictionary';
import { getSpanishDictionary, type SpanishVersion } from './lib/spanishLexicon';
import { spanishClassicBoards } from './lib/spanishCatalog';
import type { DictionaryData } from './lib/dictionary';
import { getDailyKey, getDailySession, getPuzzleForDailySession, preloadDailySessions } from './lib/dailySession';
import { applyTheme, getThemeById } from './lib/themes';
import { applyFont } from './lib/fonts';
import { runAppVersionMigrations } from './lib/appVersionMigrations';
import { migrateDiscoveries } from './storage/discoveries';
import { migrateFromLocalStorage, getPlayerState, openDatabase, setPlayerState } from './storage';
import { loadExoticsRun, preloadExoticsRun } from './lib/exoticsStorage';
import { readStudyBookmark, forgetStudyRoute, type GameRoute } from './lib/studyVisit';
import { loadPuzzleProgress, preloadPuzzleProgress } from './lib/storageAdapter';
import { prepareEventEntry } from './lib/eventEntry';
import { getEventProgressId, getEventPuzzleAvailability, getEventPuzzleById, MOTHERS_DAY_PROGRESS_ID } from './lib/specialPuzzles';

// Importar tests solo en desarrollo (disponibles en consola)
if (import.meta.env.DEV) {
  import('./lib/testPuzzle');
  import('./lib/testExoticsStorage');
  import('./lib/testExoticsScoring');
}

type Screen = 'home' | 'study' | 'daily' | 'daily-game' | 'classic' | 'classic-game' | 'exotic' | 'exotic-play' | 'events' | 'event-detail' | 'event-game' | 'special' | 'special-game' | 'settings';

interface AppHistoryState {
  edition?: 'ca' | 'es';
  screen: Screen;
  dailyDateKey?: string;
  classicPuzzleId?: string;
  eventId?: string;
  eventProgressId?: string;
}

const HOME_HISTORY_STATE: AppHistoryState = { screen: 'home' };

export default function App() {
  const [coldVisit] = useState(() => history.state === null && (matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone) ? readStudyBookmark() : null);
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [selectedClassicPuzzle, setSelectedClassicPuzzle] = useState<Puzzle | null>(null);
  const [selectedDailyDateKey, setSelectedDailyDateKey] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loadedDictionary, setDictionary] = useState<{version: SpanishVersion | 'ca1'; data: DictionaryData} | null>(null);
  const [dictionaryLoadError, setDictionaryLoadError] = useState<string | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [puzzles, setPuzzles] = useState<Puzzle[] | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [navigationStack, setNavigationStack] = useState<Screen[]>(['home']);
  const [eventEntry, setEventEntry] = useState<{ eventId: string; play: boolean; error: string | null } | null>(null);
  const eventEntryController = useRef<AbortController | null>(null);
  const { updateAvailable, isUpdating, handleUpdate, showPersistentMessage } = useUpdateChecker();
  const { t, onEditionReady } = useLanguage();

  // Screen changes share one document, so the browser must not restore an old offset.
  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [currentScreen, selectedClassicPuzzle?.id, selectedDailyDateKey, selectedEventId]);

  const screenNeedsDictionary =
    currentScreen === 'daily-game' ||
    currentScreen === 'classic-game' ||
    currentScreen === 'event-game' ||
    currentScreen === 'special-game' ||
    currentScreen === 'exotic' ||
    currentScreen === 'exotic-play';

  const dailySession = isHydrated && puzzles && selectedDailyDateKey && currentScreen === 'daily-game'
    ? getDailySession(selectedDailyDateKey, puzzles) : null;
  const puzzleId = dailySession?.puzzleId ?? selectedClassicPuzzle?.id;
  const modernBoard = (currentScreen === 'daily-game' || currentScreen === 'classic-game') && puzzleId?.startsWith('es1-');
  const modernExotic = currentScreen === 'exotic' || (currentScreen === 'exotic-play' && loadExoticsRun()?.lexicon === 'es1');
  const version = isCatalan ? 'ca1' : modernBoard || modernExotic ? 'es1' : 'legacy';
  const dictionary = loadedDictionary?.version === version ? loadedDictionary.data : null;

  const cleanupLocalDevCaches = async () => {
    if (!import.meta.env.DEV) {
      return;
    }

    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((registration) => registration.unregister()));
      }

      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((key) => caches.delete(key)));
      }
    } catch (error) {
      console.warn('[App] No se pudieron limpiar caches locales de desarrollo:', error);
    }
  };

  const cancelEventEntry = useCallback(() => {
    eventEntryController.current?.abort();
    eventEntryController.current = null;
    setEventEntry(null);
  }, []);

  useEffect(() => () => { eventEntryController.current?.abort(); }, []);

  const updateScreenFromHistory = useCallback((historyState: AppHistoryState | null) => {
    cancelEventEntry();
    const nextScreen = historyState?.edition && historyState.edition !== edition ? 'home' : historyState?.screen ?? 'home';

    setCurrentScreen(nextScreen);

    if (nextScreen === 'classic-game') {
      const puzzle = puzzles?.find((item) => item.id === historyState?.classicPuzzleId) ?? null;
      setSelectedClassicPuzzle(puzzle);
      setSelectedDailyDateKey(null);
      setNavigationStack(['home', 'classic', 'classic-game']);
      return;
    }

    if (nextScreen === 'daily-game') {
      setSelectedDailyDateKey(historyState?.dailyDateKey ?? null);
      setSelectedClassicPuzzle(null);
      setNavigationStack(['home', 'daily', 'daily-game']);
      return;
    }

    setSelectedClassicPuzzle(null);
    setSelectedDailyDateKey(null);
    setSelectedEventId(null);

    if (nextScreen === 'classic') {
      setNavigationStack(['home', 'classic']);
      return;
    }

    if (nextScreen === 'daily') {
      setNavigationStack(['home', 'daily']);
      return;
    }

    if (nextScreen === 'exotic-play') {
      setNavigationStack(['home', 'exotic', 'exotic-play']);
      return;
    }

    if (nextScreen === 'special-game') {
      setSelectedEventId(MOTHERS_DAY_PROGRESS_ID);
      setNavigationStack(['home', 'special', 'special-game']);
      return;
    }

    if (nextScreen === 'special') {
      setSelectedEventId(MOTHERS_DAY_PROGRESS_ID);
      setNavigationStack(['home', 'special']);
      return;
    }

    if (nextScreen === 'event-game') {
      setSelectedEventId(historyState?.eventId ?? null);
      setNavigationStack(['home', 'events', 'event-detail', 'event-game']);
      return;
    }

    if (nextScreen === 'event-detail') {
      setSelectedEventId(historyState?.eventId ?? null);
      setNavigationStack(['home', 'events', 'event-detail']);
      return;
    }

    if (nextScreen === 'events') {
      setNavigationStack(['home', 'events']);
      return;
    }

    if (nextScreen === 'exotic') {
      setNavigationStack(['home', 'exotic']);
      return;
    }

    if (nextScreen === 'settings' || nextScreen === 'study') {
      setNavigationStack(['home', nextScreen]);
      return;
    }

    setNavigationStack(['home']);
  }, [cancelEventEntry, puzzles]);

  const pushHistoryState = (state: AppHistoryState) => {
    window.history.pushState({ ...state, edition }, '');
  };

  const goBackOrFallback = (fallbackState: AppHistoryState) => {
    if (window.history.state?.screen && navigationStack.length > 1) {
      window.history.back();
      return;
    }

    window.history.replaceState(fallbackState, '');
    updateScreenFromHistory(fallbackState);
  };

  // Inicializar IndexedDB y migrar datos
  useEffect(() => {
    async function initialize() {
      try {
        console.log('[App] Inicializando almacenamiento...');

        // Abrir base de datos
        await openDatabase();

        // Migrar datos de localStorage si es necesario
        if (!isCatalan) await migrateFromLocalStorage();

        // Cargar playerState
        const storedPlayerState = await getPlayerState();
        const migrationResult = await runAppVersionMigrations(storedPlayerState);
        const playerState = migrationResult.playerState;

        if (playerState) {
          await cleanupLocalDevCaches();

          if (migrationResult.didUpdatePlayerState) {
            await setPlayerState(playerState);
          }

          // Guardar en cache para acceso síncrono
          (window as { __playerStateCache?: unknown }).__playerStateCache = playerState;
          // Aplicar tema
          const theme = getThemeById(playerState.settings.activeTheme);
          applyTheme(theme);
          applyFont(playerState.settings.activeFont || 'classic');
        }

        await migrateDiscoveries();

        // Precargar sesiones diarias
        await preloadDailySessions();

        // Precargar exotics run
        await preloadExoticsRun();
        const resume = coldVisit ?? history.state;
        if (resume?.edition === edition && resume.studyReturn && resume.eventProgressId) {
          await preloadPuzzleProgress(resume.eventProgressId, { throwOnError: true });
        }

        setIsHydrated(true);
        console.log('[App] Almacenamiento inicializado');
      } catch (error) {
        console.error('[App] Error al inicializar:', error);
        setStartupError(t('app.storage_error'));
      }
    }

    initialize();
  }, [t, coldVisit]);

  const restoredRoute = useRef(false);
  useEffect(() => {
    if (!isHydrated || !puzzles || restoredRoute.current) return;
    restoredRoute.current = true;
    let route = history.state;
    const saved: GameRoute | null = coldVisit ?? (route?.studyReturn && route.edition === edition ? route : null);
    if (saved) {
      // A reopened PWA may have a fresh browser history. Recreate the return destination first.
      if (saved.screen === 'exotic-play') {
        const run = loadExoticsRun();
        if (!run || saved.studyReturn.gameKey !== run.runId + ':' + (run.boardNumber ?? 0)) {
          forgetStudyRoute(saved.studyReturn.token);
          history.replaceState(HOME_HISTORY_STATE, '');
          return;
        }
      }
      if (coldVisit) {
        history.replaceState(HOME_HISTORY_STATE, '');
        history.pushState({ ...saved, studyOpen: false }, '');
        if (saved.studyOpen) history.pushState(saved, '');
      }
      route = saved;
    }
    if (!isCatalan && route?.screen !== 'study' && !saved) {
      // Spanish startup displays Home; its history entry must describe the visible screen.
      if (route?.screen !== 'home') history.replaceState(HOME_HISTORY_STATE, '');
      return;
    }
    if (route?.screen === 'ca-daily' && /^\d{4}-\d{2}-\d{2}$/.test(route.caDate)) {
      const converted = { screen: 'daily-game', dailyDateKey: route.caDate, edition } as const;
      history.replaceState(converted, '');
      updateScreenFromHistory(converted);
    } else if (route?.edition === edition) {
      updateScreenFromHistory(route);
    }
  }, [isHydrated, puzzles, updateScreenFromHistory, coldVisit]);

  // Manejar el botón "atrás" del navegador/móvil
  useEffect(() => {
    if (window.history.state === null) {
      window.history.replaceState(HOME_HISTORY_STATE, '');
    }

    const handlePopState = (event: PopStateEvent) => {
      updateScreenFromHistory((event.state as AppHistoryState | null) ?? null);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [updateScreenFromHistory]);

  // Cargar diccionario solo cuando una pantalla lo necesita
  useEffect(() => {
    if (!screenNeedsDictionary || !isHydrated || !puzzles) return;
    let active = true;
    setDictionaryLoadError(null);
    (version === 'ca1' ? getCatalanDictionary() : getSpanishDictionary(version)).then(data => {
      if (active) setDictionary({ version, data });
    }).catch(error => {
      if (active) setDictionaryLoadError(error instanceof Error ? error.message : 'Error desconocido');
    });
    return () => { active = false; };
  }, [screenNeedsDictionary, version, isHydrated, puzzles]);

  // Cargar puzzles por idioma de forma lazy para reducir bundle inicial.
  useEffect(() => {
    let isCancelled = false;
    setPuzzles(null);

    async function loadPuzzlesByLanguage() {
      try {
        if (isCatalan) {
          const { catalanPuzzles } = await import('./lib/catalanCatalog');
          if (!isCancelled) setPuzzles(catalanPuzzles);
          return;
        }
        const module = await import('./data/puzzles.json');
        if (!isCancelled) {
          setPuzzles([...(module.default as Puzzle[]), ...spanishClassicBoards]);
        }
      } catch (error) {
        console.error('[App] Error al cargar puzzles:', error);
        if (!isCancelled) setStartupError(t('app.catalog_error'));
      }
    }

    loadPuzzlesByLanguage();

    return () => {
      isCancelled = true;
    };
  }, [t]);

  const loadError = startupError ?? (screenNeedsDictionary && dictionaryLoadError ? `${t('dictionary.load_error')} ${dictionaryLoadError}` : null);
  useEffect(() => {
    if ((isHydrated && puzzles) || loadError) onEditionReady?.();
  }, [isHydrated, puzzles, loadError, onEditionReady]);
  if (loadError) {
    return (
      <>
        <UpdateBanner
          isVisible={updateAvailable}
          isUpdating={isUpdating}
          showPersistentMessage={showPersistentMessage}
          onUpdate={handleUpdate}
        />
        <InitialLoadingScreen error message={loadError}>
          <button onClick={() => window.location.reload()}>{t('common.reload')}</button>
        </InitialLoadingScreen>
      </>
    );
  }

  const handleNavigate = (screen: Screen) => {
    setCurrentScreen(screen);
    setNavigationStack((prev) => [...prev, screen]);
    pushHistoryState({ screen });
  };

  const handleBackToHome = () => {
    goBackOrFallback(HOME_HISTORY_STATE);
  };

  const handleBackToExoticHome = () => {
    goBackOrFallback({ screen: 'exotic' });
  };

  const handleNavigateToSettings = () => {
    setCurrentScreen('settings');
    setNavigationStack((prev) => [...prev, 'settings']);
    pushHistoryState({ screen: 'settings' });
  };

  const handleSelectClassicPuzzle = (puzzle: Puzzle) => {
    setSelectedClassicPuzzle(puzzle);
    setCurrentScreen('classic-game');
    setNavigationStack((prev) => [...prev, 'classic-game']);
    pushHistoryState({ screen: 'classic-game', classicPuzzleId: puzzle.id });
  };

  const handleBackToClassicList = () => {
    goBackOrFallback({ screen: 'classic' });
  };

  const handlePlayDaily = (dateKey: string) => {
    setSelectedDailyDateKey(dateKey);
    setCurrentScreen('daily-game');
    setNavigationStack((prev) => [...prev, 'daily-game']);
    pushHistoryState({ screen: 'daily-game', dailyDateKey: dateKey });
  };

  const handleBackToDailyList = () => {
    goBackOrFallback({ screen: 'daily' });
  };

  const handleBackToSpecialHome = () => {
    goBackOrFallback({ screen: 'event-detail', eventId: selectedEventId ?? MOTHERS_DAY_PROGRESS_ID });
  };

  const openEvent = async (eventId: string, play: boolean) => {
    if (eventEntryController.current) return;
    const event = getEventPuzzleById(eventId);
    if (!event) return;

    const controller = new AbortController();
    eventEntryController.current = controller;
    setEventEntry({ eventId, play, error: null });
    try {
      const canOpen = await prepareEventEntry(event, { startNew: play, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!canOpen) {
        setEventEntry({ eventId, play, error: t('app.event_inactive') });
        return;
      }

      const screen = play ? 'event-game' : 'event-detail';
      setSelectedEventId(eventId);
      setCurrentScreen(screen);
      setNavigationStack((prev) => [...prev, screen]);
      pushHistoryState({ screen, eventId, eventProgressId: play ? getEventProgressId(event) : undefined });
      setEventEntry(null);
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error('[App] No se pudo abrir el evento:', error);
      setEventEntry({ eventId, play, error: t('app.event_error') });
    } finally {
      if (eventEntryController.current === controller) eventEntryController.current = null;
    }
  };

  const handleNavigateToEventDetail = (eventId: string) => { void openEvent(eventId, false); };

  const handleBackToEvents = () => {
    goBackOrFallback({ screen: 'events' });
  };

  const handlePlayEvent = (eventId: string) => {
    void openEvent(eventId, true);
  };

  const handlePlaySpecial = () => {
    handlePlayEvent(MOTHERS_DAY_PROGRESS_ID);
  };

  // Mostrar carga mientras se inicializa
  if (!isHydrated || !puzzles || (screenNeedsDictionary && !dictionary)) {
    return (
      <>
        <UpdateBanner
          isVisible={updateAvailable}
          isUpdating={isUpdating}
          showPersistentMessage={showPersistentMessage}
          onUpdate={handleUpdate}
        />
        <InitialLoadingScreen
          message={
            !isHydrated
              ? t('common.initializing')
              : screenNeedsDictionary && !dictionary
                ? t('common.loading_dictionary')
                : t('common.loading_puzzles')
          }
        />
      </>
    );
  }

  let screenContent: React.ReactNode;
  const selectedEvent = getEventPuzzleById(selectedEventId ?? MOTHERS_DAY_PROGRESS_ID);
  const selectedEventProgressId = selectedEvent ? (currentScreen === 'event-game' || currentScreen === 'special-game')
    ? history.state?.eventProgressId ?? getEventProgressId(selectedEvent) : getEventProgressId(selectedEvent) : null;
  const selectedEventProgress = selectedEventProgressId ? loadPuzzleProgress(selectedEventProgressId) : null;
  const selectedEventAvailability = selectedEvent
    ? getEventPuzzleAvailability(selectedEvent, selectedEventProgress)
    : null;

  if (eventEntry) {
    screenContent = (
      <InitialLoadingScreen message={eventEntry.error ?? t('game.loading_progress')} error={Boolean(eventEntry.error)}>
        {eventEntry.error && (
          <button onClick={() => { void openEvent(eventEntry.eventId, eventEntry.play); }}>{t('common.retry')}</button>
        )}
        <button onClick={cancelEventEntry}>{t('common.back')}</button>
      </InitialLoadingScreen>
    );
  } else if (currentScreen === 'home') {
    screenContent = (
      <Home
        puzzles={puzzles}
        onNavigate={handleNavigate}
        onNavigateToEvent={handleNavigateToEventDetail}
        onNavigateToSettings={handleNavigateToSettings}
      />
    );
  } else if (currentScreen === 'study') {
    screenContent = <PersonalStudy onBack={handleBackToHome} />;
  } else if (currentScreen === 'settings') {
    screenContent = <Settings onBack={handleBackToHome} />;
  } else if (currentScreen === 'daily') {
    screenContent = (
      <DailyScreen
        puzzles={puzzles}
        onPlayDaily={handlePlayDaily}
        onBack={handleBackToHome}
      />
    );
  } else if (currentScreen === 'daily-game' && dailySession && selectedDailyDateKey) {
    const session = dailySession;
    const puzzle = getPuzzleForDailySession(session, puzzles);

    screenContent = (
      <Game
        key={session.progressId}
        initialPuzzle={puzzle}
        dictionary={dictionary!}
        allPuzzles={puzzles}
        onBack={handleBackToDailyList}
        mode="daily"
        dailyProgressId={session.progressId}
        dailyDateKey={selectedDailyDateKey}
      />
    );
  } else if (currentScreen === 'classic') {
    screenContent = (
      <ClassicList
        puzzles={puzzles}
        onSelectPuzzle={handleSelectClassicPuzzle}
        onBack={handleBackToHome}
      />
    );
  } else if (currentScreen === 'classic-game' && selectedClassicPuzzle) {
    screenContent = (
      <Game
        key={selectedClassicPuzzle.id}
        onChangeClassic={puzzle => {
          setSelectedClassicPuzzle(puzzle);
          window.history.replaceState({ ...window.history.state, classicPuzzleId: puzzle.id }, '');
        }}
        onOpenDaily={() => handlePlayDaily(getDailyKey())}
        initialPuzzle={selectedClassicPuzzle}
        dictionary={dictionary!}
        allPuzzles={puzzles}
        onBack={handleBackToClassicList}
        mode="classic"
      />
    );
  } else if (currentScreen === 'exotic') {
    screenContent = (
      <ExoticsHome
        onBack={handleBackToHome}
        onStart={(runId: string) => {
          console.log('[App] Iniciando run exótica:', runId);
          setCurrentScreen('exotic-play');
          setNavigationStack((prev) => [...prev, 'exotic-play']);
          pushHistoryState({ screen: 'exotic-play' });
        }}
        dictionary={dictionary!}
      />
    );
  } else if (currentScreen === 'exotic-play') {
    screenContent = (
      <ExoticsPlay
        onBack={handleBackToExoticHome}
        dictionary={dictionary!}
      />
    );
  } else if (currentScreen === 'events') {
    screenContent = (
      <EventsScreen
        onBack={handleBackToHome}
        onSelectEvent={handleNavigateToEventDetail}
      />
    );
  } else if (currentScreen === 'event-detail' && selectedEvent && selectedEventAvailability?.canOpen) {
    screenContent = (
      <SpecialScreen
        event={selectedEvent}
        puzzle={selectedEvent.puzzle}
        onBack={handleBackToEvents}
        onPlay={() => handlePlayEvent(selectedEvent.id)}
      />
    );
  } else if (currentScreen === 'event-game' && selectedEvent && selectedEventAvailability?.canOpen) {
    screenContent = (
      <Game
        initialPuzzle={selectedEvent.puzzle}
        dictionary={dictionary!}
        allPuzzles={puzzles}
        onBack={handleBackToSpecialHome}
        mode="special"
        dailyProgressId={selectedEventProgressId ?? selectedEvent.id}
        eventConfig={selectedEvent}
      />
    );
  } else if (currentScreen === 'special' && selectedEvent && selectedEventAvailability?.canOpen) {
    screenContent = (
      <SpecialScreen
        event={selectedEvent ?? undefined}
        puzzle={selectedEvent?.puzzle ?? null}
        onBack={handleBackToHome}
        onPlay={handlePlaySpecial}
      />
    );
  } else if (currentScreen === 'special-game' && selectedEvent && selectedEventAvailability?.canOpen) {
    screenContent = (
      <Game
        initialPuzzle={selectedEvent.puzzle}
        dictionary={dictionary!}
        allPuzzles={puzzles}
        onBack={handleBackToSpecialHome}
        mode="special"
        dailyProgressId={selectedEventProgressId ?? MOTHERS_DAY_PROGRESS_ID}
        eventConfig={selectedEvent}
      />
    );
  } else {
    screenContent = <Home puzzles={puzzles} onNavigate={handleNavigate} onNavigateToEvent={handleNavigateToEventDetail} onNavigateToSettings={handleNavigateToSettings} />;
  }

  return (
    <>
      <UpdateBanner
        isVisible={updateAvailable}
        isUpdating={isUpdating}
        showPersistentMessage={showPersistentMessage}
        onUpdate={handleUpdate}
      />
      {screenContent}
    </>
  );
}
