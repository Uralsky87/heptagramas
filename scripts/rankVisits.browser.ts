import type { Puzzle } from '../src/types';
import { edition } from '../src/lib/edition';
import { getCatalanDictionary } from '../src/lib/catalanDictionary';
import { getSpanishDictionary } from '../src/lib/spanishLexicon';
import { spanishClassicBoards, spanishDailyBoards } from '../src/lib/spanishCatalog';
import { getDailyKey, preloadDailySessions } from '../src/lib/dailySession';
import { createNewRun, preloadExoticsRun } from '../src/lib/exoticsStorage';
import { clearRuntimeCaches, preloadPuzzleProgress } from '../src/lib/storageAdapter';
import { getEventProgressId, getEventPuzzleById, MOTHERS_DAY_PROGRESS_ID } from '../src/lib/specialPuzzles';
import { exportToJson, importFromJson } from '../src/storage/exportImport';
import { solvePuzzle } from '../src/lib/solvePuzzle';

// Seed the disposable profile with a v1 backup. Only the final word is played through the UI.
export async function rankFixture(mode: string, threshold: number, complete: boolean) {
  const ca = edition === 'ca';
  const date = getDailyKey();
  const catalog = ca ? (await import('../src/lib/catalanCatalog')).catalanPuzzles : [...spanishClassicBoards, ...spanishDailyBoards];
  const event = getEventPuzzleById(mode === 'special' ? MOTHERS_DAY_PROGRESS_ID : 'special-halloween')!;
  const themed = mode === 'event' || mode === 'special';
  const puzzle: Puzzle = themed ? event.puzzle : catalog.find(p => p.mode === (mode === 'daily' ? 'daily' : 'classic'))!;
  const dictionary = ca ? await getCatalanDictionary() : await getSpanishDictionary(themed ? 'legacy' : 'es1');
  const extra = mode === 'exotic' ? [...'aelionstr'].find(c => c !== puzzle.center && !puzzle.outer.includes(c)) : undefined;
  const solutions = solvePuzzle(puzzle.center, puzzle.outer, dictionary, 3, puzzle.allowEnye ?? true, extra);
  const target = solutions.find(word => word.length >= 4 && word.length <= 6)!;
  const preceding = solutions.filter(w => w !== target).slice(0, complete ? solutions.length : mode === 'event'
    ? event.unlockAtWordCount! - 1 : mode === 'exotic' ? 9 : 1);
  if (!target || preceding.length >= threshold) throw Error('Invalid rank fixture');
  const progressId = mode === 'daily' ? 'daily-' + edition + '-' + date : themed ? getEventProgressId(event) : puzzle.id;
  const classic = (id: string, foundWords: string[]) => ({ id, foundWords, lastPlayedAt: 1, startedAt: 1, score: 0, completed: false, superHeptaWords: [] });
  const backup = await exportToJson();
  backup.data.daily = [];
  backup.data.dailySessions = {};
  backup.data.classic = [];
  backup.data.exoticsRunState = null;
  if (mode === 'exotic') {
    const run = await createNewRun({ center: puzzle.center, outer: puzzle.outer, allowExtraLetters: true });
    backup.data.exoticsRunState = { ...run, runId: 'rank-test-' + edition, boardNumber: 4, lexicon: ca ? 'ca1' : 'es1',
      puzzle: { center: puzzle.center, outer: puzzle.outer, allowExtraLetters: true }, extraLetters: extra ? [extra] : [],
      foundWords: preceding, foundWordsAll: preceding, streak10Count: 0, scorePoints: 560, xpEarned: 90, doublePointsRemaining: 3,
      statsUnlocked: { lengthHint: true, byStartLetter: true }, uiState: { lengthHintExpanded: true, byStartLetterExpanded: false, runPanelMinimized: false },
      milestones: { reached50Percent: false, reached100Found: false, claimed50PercentBonus: false }, solutionsTotal: solutions.length };
  } else if (mode === 'daily') {
    const key = edition + '-' + date;
    backup.data.daily = [{ date: key, progressId, puzzleId: puzzle.id, foundWords: preceding, completed: false, lastPlayedAt: 1 }];
    backup.data.dailySessions = { [key]: { dateKey: date, puzzleId: puzzle.id, progressId } };
  } else backup.data.classic.push(classic(progressId, preceding));
  const other = new Set(preceding);
  other.add(target);
  const source = ca ? 'ca/mots-v1.txt' : 'wordlist_normalizado.txt';
  const { normalizeWord } = await import('../src/lib/normalizeWord');
  const words = (await (await fetch(import.meta.env.BASE_URL + source)).text()).split(/\s+/);
  const history: string[] = [];
  for (const spelling of words) {
    const word = normalizeWord(spelling);
    if (history.length + preceding.length >= threshold - 1) break;
    if (!word || other.has(word)) continue;
    history.push(word);
    other.add(word);
  }
  backup.data.classic.push(classic('rank-history', history));
  const file = new File([JSON.stringify({ ...backup, saveVersion: 1 })], 'rank-test.json');
  const result = await importFromJson(file);
  if (!result.success) throw Error(result.message);
  clearRuntimeCaches();
  await Promise.all([preloadDailySessions(), preloadExoticsRun(), preloadPuzzleProgress(progressId)]);
  const route = mode === 'exotic' ? { screen: 'exotic-play' } : mode === 'daily' ? { screen: 'daily-game', dailyDateKey: date }
    : mode === 'classic' ? { screen: 'classic-game', classicPuzzleId: puzzle.id }
    : { screen: mode + '-game', eventId: event.id, eventProgressId: progressId };
  return { target, route: { ...route, edition }, date, progressId, count: preceding.length };
}
