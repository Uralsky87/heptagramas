import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HeptagramBoardSvg, { type HeptagramBoardHandle } from './HeptagramBoardSvg';
import WordInput from './WordInput';
import FoundWordsList from './FoundWordsList';
import PuzzleStats from './PuzzleStats';
import PuzzleSelector from './PuzzleSelector';
import PageContainer from './layout/PageContainer';
import InitialLoadingScreen from './InitialLoadingScreen';
import MenuHeader from './MenuHeader';
import GameMark from './icons/GameMark';
import UnifiedFeedback from './UnifiedFeedback';
import type { Puzzle, PuzzleProgress } from '../types';
import { validateWord, isSuperHepta } from '../lib/validateWord';
import { catalanKey } from '../lib/catalanLexicon';
import { getCatalanSpellings } from '../lib/catalanDictionary';
import { normalizeWord } from '../lib/normalizeWord';
import {
  recordCatalanDailyWord,
  loadPuzzleProgress,
  savePuzzleProgress,
  preloadPuzzleProgress,
  loadPlayerState,
  savePlayerState,
  flushPendingWrites,
} from '../lib/storageAdapter';
import { type DictionaryData } from '../lib/dictionary';
import { solvePuzzle } from '../lib/solvePuzzle';
import { calculateLevel } from '../lib/xpSystem';
import { getDailyKey } from '../lib/dailySession';
import DefinitionModal from './DefinitionModal';
import { useLanguage } from '../contexts/useLanguage';
import type { FeedbackTone } from '../lib/feedback';
import { buildSuccessFeedbackIntent, buildValidationFeedbackIntent } from '../lib/feedback';
import useSubmissionFeedback from '../lib/useSubmissionFeedback';
import { getEventPuzzleById, type EventPuzzle } from '../lib/specialPuzzles';

interface GameProps {
  initialPuzzle: Puzzle;
  dictionary: DictionaryData;
  allPuzzles: Puzzle[];
  onBack: () => void;
  mode: 'daily' | 'classic' | 'special';
  onChangeClassic?: (puzzle: Puzzle) => void;
  onOpenDaily?: () => void;
  dailyProgressId?: string;
  dailyDateKey?: string;
  eventConfig?: EventPuzzle;
}

export default function Game({
  initialPuzzle,
  dictionary,
  allPuzzles,
  onBack,
  mode,
  onChangeClassic,
  onOpenDaily,
  dailyProgressId,
  dailyDateKey,
  eventConfig,
}: GameProps) {
  const { t, language } = useLanguage();
  const [currentPuzzle, setCurrentPuzzle] = useState<Puzzle>(initialPuzzle);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [score, setScore] = useState<number>(0);
  const [achievements, setAchievements] = useState({ superHeptaWords: [] as string[] });
  const [message, setMessage] = useState<string>('');
  const [messageTone, setMessageTone] = useState<FeedbackTone>('neutral');
  const [clickedWord, setClickedWord] = useState('');
  const [showPuzzleSelector, setShowPuzzleSelector] = useState(false);
  const [shuffle, setShuffle] = useState<{ board: string; letters: string[] } | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [selectedAnswerWord, setSelectedAnswerWord] = useState<string | null>(null);
  const [eventExtraLetter, setEventExtraLetter] = useState<string | null>(null);
  // This marker belongs to the loaded snapshot, never to the selected puzzle.
  const [loadedProgress, setLoadedProgress] = useState<{ id: string; startedAt: string | null } | null>(null);
  const [hasProgressChanges, setHasProgressChanges] = useState(false);
  const [progressLoadError, setProgressLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const heptagramRef = useRef<HeptagramBoardHandle>(null);
  const wordInputRef = useRef<HTMLInputElement>(null);
  const {
    banner,
    dismissBanner,
    errorAnimation,
    feedbackTone,
    resetFeedbackTone,
    submitPulseTone,
    successAnimation,
    triggerFeedback,
  } = useSubmissionFeedback();

  const progressId = dailyProgressId ?? currentPuzzle.id;
  const isProgressReady = loadedProgress?.id === progressId;
  const activeEventConfig = mode === 'special'
    ? eventConfig ?? getEventPuzzleById(progressId) ?? getEventPuzzleById(currentPuzzle.id)
    : null;
  const isThemedSpecial = Boolean(activeEventConfig && activeEventConfig.theme !== 'default');
  const eventUnlockLetter = activeEventConfig?.unlockedExtraLetter ?? null;
  const isEventExtraLetterUnlocked = Boolean(eventUnlockLetter && eventExtraLetter === eventUnlockLetter);
  const isChristmasEvent = activeEventConfig?.theme === 'christmas';
  const isHalloweenEvent = activeEventConfig?.theme === 'halloween';
  const seasonalPage = isHalloweenEvent || isChristmasEvent ? `special-game-theme-${activeEventConfig?.theme}` : '';
  const hasEventGift = isChristmasEvent || isHalloweenEvent;
  const eventRewardTitle = isHalloweenEvent ? t('events.shadow_gift') : isChristmasEvent ? t('events.winter_gift') : t('events.summer_reward');
  const eventRewardOpenedTitle = isChristmasEvent || isHalloweenEvent ? t('events.gift_opened') : t('events.reward_unlocked');
  const eventRewardOpenText = hasEventGift ? t('events.open_gift') : t('events.open_reward');
  const eventRewardUnlockText = hasEventGift ? t('events.unlock_gift') : t('events.unlock_reward');
  const activeAllowMissingCenterWords = [
    ...(activeEventConfig?.allowMissingCenterWords ?? []),
    ...(isEventExtraLetterUnlocked ? activeEventConfig?.unlockedAllowMissingCenterWords ?? [] : []),
  ];
  const activeHighlightedWords = [
    ...(activeEventConfig?.highlightedWords ?? []),
    ...(isEventExtraLetterUnlocked ? activeEventConfig?.unlockedHighlightedWords ?? [] : []),
  ];
  const giftUnlockThreshold = activeEventConfig?.unlockAtWordCount ?? null;
  const canOpenEventGift = Boolean(
    giftUnlockThreshold &&
    eventUnlockLetter &&
    !isEventExtraLetterUnlocked &&
    foundWords.length >= giftUnlockThreshold
  );
  const wordsUntilGift = giftUnlockThreshold
    ? Math.max(0, giftUnlockThreshold - foundWords.length)
    : 0;
  const displayedOuter = isEventExtraLetterUnlocked && eventUnlockLetter
    ? [...currentPuzzle.outer, eventUnlockLetter]
    : currentPuzzle.outer;
  const boardKey = `${currentPuzzle.id}-${displayedOuter.join('')}`;
  const shuffledOuter = shuffle?.board === boardKey ? shuffle.letters : displayedOuter;
  const extraLetterIndices = isEventExtraLetterUnlocked && eventUnlockLetter
    ? new Set(shuffledOuter
      .map((letter, index) => (letter === eventUnlockLetter ? index : -1))
      .filter((index) => index >= 0))
    : undefined;

  const puzzleSolutions = useMemo(() => {
    const minLen = currentPuzzle.minLen || 3;
    const allowEnye = currentPuzzle.allowEnye ?? true;
    const baseSolutions = solvePuzzle(currentPuzzle.center, currentPuzzle.outer, dictionary, minLen, allowEnye, eventExtraLetter ?? undefined);
    const extraSolutions = [
      ...(activeEventConfig?.extraSolutions ?? []),
      ...(isEventExtraLetterUnlocked ? activeEventConfig?.unlockedExtraSolutions ?? [] : []),
    ];
    const solutions = extraSolutions.length > 0
      ? Array.from(new Set([...baseSolutions, ...extraSolutions])).sort((a, b) => a.localeCompare(b, language))
      : baseSolutions;

    if (import.meta.env.DEV) {
      console.log(`[Game] Soluciones cargadas para ${currentPuzzle.id}:`, solutions.length, 'palabras');
    }

    return solutions;
  }, [activeEventConfig, currentPuzzle, dictionary, eventExtraLetter, isEventExtraLetterUnlocked, language]);

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      try {
        // A quick A → B → A must not read A before its last save finishes.
        await flushPendingWrites();
        if (cancelled) return;

        // A read failure must never enable saving an empty replacement.
        await preloadPuzzleProgress(progressId, { throwOnError: true });
        if (cancelled) return;

        const progress = loadPuzzleProgress(progressId);
        setFoundWords(progress?.foundWords ?? []);
        setScore(progress?.score ?? 0);
        setAchievements({ superHeptaWords: mode === 'daily'
          ? (progress?.foundWords ?? []).filter(word => isSuperHepta(word, currentPuzzle))
          : progress?.superHeptaWords ?? [] });
        setEventExtraLetter(progress?.exoticLetter ?? null);
        setClickedWord('');
        setHasProgressChanges(false);
        setProgressLoadError(null);
        setLoadedProgress({ id: progressId, startedAt: progress?.startedAt ?? null });
      } catch (error) {
        if (cancelled) return;
        console.error('[Game] No se pudo cargar el progreso:', error);
        setProgressLoadError(t('game.progress_error'));
      }
    }

    void loadProgress();

    return () => { cancelled = true; };
  }, [loadAttempt, progressId, mode, currentPuzzle, t]);

  const savePuzzleProgressState = useCallback(() => {
    if (!isProgressReady || !hasProgressChanges || (language === 'ca' && mode === 'daily')) return;

    const now = new Date().toISOString();
    const progress: PuzzleProgress = {
      foundWords,
      score,
      superHeptaWords: achievements.superHeptaWords,
      startedAt: loadedProgress.startedAt || loadPuzzleProgress(progressId)?.startedAt || now,
      lastPlayedAt: now,
      exoticLetter: eventExtraLetter ?? undefined,
    };
    savePuzzleProgress(progressId, progress, currentPuzzle.id);
  }, [achievements.superHeptaWords, currentPuzzle.id, eventExtraLetter, foundWords, hasProgressChanges, isProgressReady, loadedProgress, progressId, score, language, mode]);

  useEffect(() => {
    if (foundWords.length > 0 || score > 0) {
      savePuzzleProgressState();
    }
  }, [eventExtraLetter, foundWords, savePuzzleProgressState, score]);

  const handleSelectPuzzle = (puzzle: Puzzle) => {
    savePuzzleProgressState();
    if (puzzle.id === currentPuzzle.id) return;
    if (onChangeClassic) { onChangeClassic(puzzle); return; }
    dismissBanner();
    setMessage('');
    setLoadedProgress(null);
    setProgressLoadError(null);
    setCurrentPuzzle(puzzle);
  };

  const handleBackButton = () => {
    savePuzzleProgressState();
    onBack();
  };

  const isPastDaily =
    mode === 'daily' &&
    typeof dailyDateKey === 'string' &&
    dailyDateKey < getDailyKey();

  const answerGroups = useMemo(() => {
    if (!isPastDaily || !showAnswers) return [];
    const groups = new Map<number, string[]>();
    for (const word of puzzleSolutions) {
      const group = groups.get(word.length);
      if (group) group.push(word);
      else groups.set(word.length, [word]);
    }
    for (const group of groups.values()) group.sort((a, b) => a.localeCompare(b, language));
    return [...groups].sort(([a], [b]) => a - b);
  }, [isPastDaily, showAnswers, puzzleSolutions, language]);

  const renderWordWithCenter = (word: string, center: string) => {
    const centerLower = center.toLowerCase();
    return word.split('').map((char, index) =>
      (language === 'ca' ? catalanKey(char) : char.toLowerCase()) === centerLower ? (
        <strong key={`${word}-${index}`}>{char}</strong>
      ) : (
        <span key={`${word}-${index}`}>{char}</span>
      )
    );
  };

  const handleLetterClick = (letter: string) => {
    if (savingDaily.current) return false;
    dismissBanner();
    setClickedWord((prev) => prev + letter.toLowerCase());
  };

  const handleBackspace = () => {
    dismissBanner();
    setClickedWord((prev) => prev.slice(0, -1));
  };

  const handleDeleteLetter = () => {
    dismissBanner();
    setClickedWord((prev) => prev.slice(0, -1));
  };

  const handleOpenEventGift = () => {
    if (!isProgressReady || !eventUnlockLetter || !canOpenEventGift) {
      return;
    }

    setEventExtraLetter(eventUnlockLetter);
    setHasProgressChanges(true);
    setMessage(t('events.gift_letter', eventRewardOpenedTitle, eventUnlockLetter.toUpperCase()));
    setMessageTone('success');
  };

  useEffect(() => {
    if (!message) {
      return;
    }

    const timer = setTimeout(() => {
      setMessage('');
      setMessageTone('neutral');
      resetFeedbackTone();
    }, 3000);

    return () => clearTimeout(timer);
  }, [message, resetFeedbackTone]);

  const savingDaily = useRef(false);
  const handleSubmit = async (word: string) => {
    if (!isProgressReady || savingDaily.current) return;

    const result = validateWord(
      word,
      currentPuzzle,
      foundWords,
      puzzleSolutions,
      eventExtraLetter,
      { allowMissingCenterWords: activeAllowMissingCenterWords }
    );
    const playerState = loadPlayerState();

    if (!result.ok) {
      const feedbackIntent = buildValidationFeedbackIntent(result, t);
      setMessage(result.code === 'too-short' ? t('game.min_letters', currentPuzzle.minLen ?? 3)
        : result.code === 'missing-central' ? t('game.must_contain', currentPuzzle.center.toUpperCase())
        : result.code === 'invalid-letters' ? t('game.only_puzzle_letters')
        : result.code === 'already-found' ? t('game.already_found_word') : t('game.not_in_dictionary'));
      setMessageTone(feedbackIntent.detailTone);
      triggerFeedback(feedbackIntent, { soundEnabled: playerState.settings.soundEnabled });
      setClickedWord('');

      if (import.meta.env.DEV) {
        console.log(
          `[Game] Palabra rechazada: "${word}"`,
          `\nRazon: ${result.reason}`,
          `\nNormalizada: ${word.toLowerCase()}`,
          `\nSoluciones disponibles: ${puzzleSolutions.length}`
        );
      }
      return;
    }

    const normalized = normalizeWord(word);
    let wordXP = normalized.length;
    if (language === 'ca' && mode === 'daily' && dailyDateKey) {
      savingDaily.current = true;
      try {
        const saved = await recordCatalanDailyWord(dailyDateKey, currentPuzzle, normalized);
        setFoundWords(saved.found);
        setAchievements({ superHeptaWords: saved.found.filter(w => isSuperHepta(w, currentPuzzle)) });
        wordXP = saved.earned;
        if (!wordXP) {
          triggerFeedback(buildValidationFeedbackIntent({ ok: false, code: 'already-found' }, t));
          setClickedWord('');
          return;
        }
      } catch {
        setMessage(t('game.save_error'));
        setMessageTone('error');
        return;
      } finally { savingDaily.current = false; }
    } else {
      setHasProgressChanges(true);
      setFoundWords((prev) => [...prev, normalized].sort());
      const newXP = playerState.xpTotal + wordXP;
      playerState.xpTotal = newXP;
      playerState.level = calculateLevel(newXP);
      savePlayerState(playerState);
    }
    setClickedWord('');

    const isSH = isSuperHepta(normalized, currentPuzzle);

    if (isSH) {
      setAchievements((prev) => {
        if (!prev.superHeptaWords.includes(normalized)) {
          return { superHeptaWords: [...prev.superHeptaWords, normalized] };
        }
        return prev;
      });
      setMessage(t('game.super_message'));
    } else {
      setMessage('');
    }

    const successIntent = buildSuccessFeedbackIntent(isSH ? 'superhepta' : 'correct');
    successIntent.bannerText = (language === 'ca' ? getCatalanSpellings(normalized)[0] : normalized).toUpperCase();
    successIntent.reward = `+${wordXP} XP`;
    setMessageTone(successIntent.detailTone);
    triggerFeedback(successIntent, { soundEnabled: playerState.settings.soundEnabled });
  };

  if (!isProgressReady) {
    return (
      <InitialLoadingScreen message={progressLoadError ?? t('game.loading_progress')} error={Boolean(progressLoadError)}>
        {progressLoadError && (
          <button onClick={() => {
            setProgressLoadError(null);
            setLoadAttempt((attempt) => attempt + 1);
          }}>{t('common.retry')}</button>
        )}
        <button onClick={onBack}>{t('common.back')}</button>
      </InitialLoadingScreen>
    );
  }

  return (
    <PageContainer className={`play-page play-${activeEventConfig?.theme ?? mode} ${seasonalPage ? `special-page-theme ${seasonalPage}` : ''}`.trim()}>
      <div className={seasonalPage ? `game-screen special-game-theme ${seasonalPage}` : 'game-screen'}>
      <MenuHeader
        mode={mode === 'special' ? 'events' : mode}
        ornament={activeEventConfig && activeEventConfig.theme !== 'default' ? <GameMark kind={activeEventConfig.theme} /> : undefined}
        title={isHalloweenEvent ? 'Halloween' : mode === 'daily' ? t('common.daily') : mode === 'special' ? t('common.special') : t('home.classic_title')}
        onBack={handleBackButton}
      />

      <header className="header game-header">
        {isHalloweenEvent && <p className="halloween-dates">26 OCT — 26 NOV</p>}
        <div className="game-header-row">
          <p className="puzzle-title">{currentPuzzle.title}</p>
          {mode === 'classic' && (
            <button className="btn-change-puzzle" onClick={() => setShowPuzzleSelector(true)}>
              <GameMark kind="pages" /> {t('game.change_puzzle')}
            </button>
          )}
        </div>
      </header>

      <HeptagramBoardSvg
        key={boardKey}
        ref={heptagramRef}
        wordInputRef={wordInputRef}
        center={currentPuzzle.center}
        outer={shuffledOuter}
        onLetterClick={handleLetterClick}
        successAnimation={successAnimation}
        onShuffleOuter={letters => setShuffle({ board: boardKey, letters })}
        variant={activeEventConfig?.theme ?? 'default'}
        extraLetterIndices={extraLetterIndices}
      >
        <UnifiedFeedback signal={banner} onAnimationEnd={dismissBanner}
          hint={activeAllowMissingCenterWords.length ? undefined : t('game.center_hint')} />
      </HeptagramBoardSvg>

      <WordInput
        inputRef={wordInputRef}
        onSubmit={handleSubmit}
        message={message}
        messageTone={messageTone === 'neutral' ? feedbackTone : messageTone}
        clickedWord={clickedWord}
        onBackspace={handleBackspace}
        onDeleteLetter={handleDeleteLetter}
        onShuffle={() => heptagramRef.current?.shuffle()}
        successAnimation={successAnimation}
        errorAnimation={errorAnimation}
        submitPulseTone={submitPulseTone}
      />

      {giftUnlockThreshold && eventUnlockLetter && (
        <section className={`event-gift-panel ${isEventExtraLetterUnlocked ? 'event-gift-panel-open' : ''}`}>
          <div className="event-gift-icon" aria-hidden="true">
            {isEventExtraLetterUnlocked ? eventUnlockLetter.toUpperCase() : hasEventGift ? <span className="winter-parcel" /> : <GameMark kind="summer" />}
          </div>
          <div className="event-gift-copy">
            <h2>{isEventExtraLetterUnlocked ? eventRewardOpenedTitle : eventRewardTitle}</h2>
            <p>
              {isEventExtraLetterUnlocked
                ? t('events.new_tile', eventUnlockLetter.toUpperCase())
                : canOpenEventGift
                  ? t('events.goal_reached', giftUnlockThreshold, eventRewardOpenText, eventUnlockLetter.toUpperCase())
                  : t('events.words_until', wordsUntilGift, eventRewardUnlockText)}
            </p>
            {isChristmasEvent && !isEventExtraLetterUnlocked && (
              <progress className="winter-gift-progress" aria-label={t('events.gift_progress')} value={Math.min(foundWords.length, giftUnlockThreshold)} max={giftUnlockThreshold} />
            )}
          </div>
          {canOpenEventGift && (
            <button className="event-gift-button" onClick={handleOpenEventGift}>
              {hasEventGift ? t('events.open_gift_button') : t('events.open_reward_button')}
            </button>
          )}
        </section>
      )}

      {isPastDaily && (
        <div className="answers-section">
          <button className="btn-action btn-answers" aria-expanded={showAnswers} onClick={() => setShowAnswers((prev) => !prev)}>
            {showAnswers ? t('game.hide_answers') : t('game.show_answers')}
          </button>

          {showAnswers && (
            <div className="answers-list">
              {answerGroups.map(([length, words]) => (
                <div key={length} className="answers-group">
                  <div className="answers-group-title">{length} {t('game.letters')}</div>
                  <div className="answers-words">
                    {words.map(word =>
                      <button className="answers-word" key={word} onClick={() => setSelectedAnswerWord(word)}>{renderWordWithCenter(language === 'ca' ? getCatalanSpellings(word).join(' / ') : word, currentPuzzle.center)}</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedAnswerWord && (
        <DefinitionModal
          word={selectedAnswerWord}
          definition={activeEventConfig?.customDefinitions && Object.hasOwn(activeEventConfig.customDefinitions, selectedAnswerWord)
            ? activeEventConfig.customDefinitions[selectedAnswerWord] : undefined}
          isOpen={true}
          onClose={() => setSelectedAnswerWord(null)}
        />
      )}

      <FoundWordsList
        words={foundWords}
        total={puzzleSolutions.length}
        superHeptaWords={achievements.superHeptaWords}
        customDefinitions={activeEventConfig?.customDefinitions}
        highlightedWords={activeHighlightedWords}
      />

      {isThemedSpecial ? <PuzzleStats
        letters={[...displayedOuter, currentPuzzle.center]}
        solutions={puzzleSolutions}
        foundWords={foundWords}
        specialMissingCenterWord={activeAllowMissingCenterWords[0]}
      /> : <details className="base-stats">
        <summary>{t('game.stats')}<span className="base-stats-toggle" aria-hidden="true">+</span></summary>
        <PuzzleStats letters={[...displayedOuter, currentPuzzle.center]} solutions={puzzleSolutions} foundWords={foundWords} showTitle={false} />
      </details>}

      {showPuzzleSelector && mode === 'classic' && (
        <PuzzleSelector
          puzzles={allPuzzles}
          currentPuzzleId={currentPuzzle.id}
          onSelectPuzzle={handleSelectPuzzle}
          onSelectDaily={onOpenDaily ?? (() => {})}
          onClose={() => setShowPuzzleSelector(false)}
        />
      )}
      </div>
    </PageContainer>
  );
}
