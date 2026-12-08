import { isCatalan } from './edition';
import { catalanBoardForDate, catalanBoards } from './catalanLexicon';
import type { Puzzle } from '../types';
import { spanishDailyBoards } from './spanishCatalog';
import replacements from '../data/dailyReplacements2027.json';
import { DAILY_MIN_SOLUTIONS, DAILY_MAX_SOLUTIONS, DAILY_FALLBACK_MIN_SOLUTIONS } from './puzzleRanges';

export const DAILY_CALENDAR_2027_START = '2027-01-01';

// Revisions occupy the same calendar slot but are separate, immutable saved-game IDs.
const revisionsBySlot = new Map<string, Puzzle>();
const revisionsById = new Map<string, Puzzle>();
for (const { replaces, ...board } of replacements) {
  const puzzle: Puzzle = { ...board, mode: 'daily', minLen: 3, allowEnye: true };
  revisionsBySlot.set(replaces, puzzle);
  revisionsById.set(puzzle.id, puzzle);
}

export function findSavedDailyPuzzle(id: string, puzzles: Puzzle[]): Puzzle | undefined {
  if (isCatalan) return puzzles.find(p => p.mode === 'daily' && p.id === id);
  return spanishDailyBoards.find(p => p.id === id) ?? revisionsById.get(id) ?? getDailyPool(puzzles).find(puzzle => puzzle.id === id);
}

function getDailyPool(puzzles: Puzzle[]): Puzzle[] {
  const dailyPuzzles = puzzles.filter((puzzle) => puzzle.mode === 'daily');
  return dailyPuzzles.length > 0 ? dailyPuzzles : puzzles;
}

function getSelectableDailyPool(puzzles: Puzzle[]): Puzzle[] {
  const dailyPool = getDailyPool(puzzles);

  const optimalPuzzles = dailyPool.filter((puzzle) => {
    const count = puzzle.solutionCount;
    return count !== undefined && count >= DAILY_MIN_SOLUTIONS && count <= DAILY_MAX_SOLUTIONS;
  });

  if (optimalPuzzles.length > 0) {
    return optimalPuzzles;
  }

  const fallbackPuzzles = dailyPool.filter((puzzle) => {
    const count = puzzle.solutionCount;
    return count !== undefined && count >= DAILY_FALLBACK_MIN_SOLUTIONS;
  });

  if (fallbackPuzzles.length > 0) {
    return fallbackPuzzles;
  }

  return dailyPool;
}

/**
 * Obtiene la fecha actual en formato YYYY-MM-DD (hora local)
 */
export function getDailyKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Convierte una fecha YYYY-MM-DD a indice de dia (UTC) para rotacion estable
 */
function getDayIndex(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utc = Date.UTC(year, month - 1, day);
  return Math.floor(utc / 86400000);
}

export function getLegacyDailyPuzzleForDate(dateKey: string, puzzles: Puzzle[]): Puzzle {
  const pool = getSelectableDailyPool(puzzles);
  if (!pool.length) throw new Error('No hay puzzles disponibles');
  const index = getDayIndex(dateKey);
  return pool[((index % pool.length) + pool.length) % pool.length];
}

export function getPublishedDailyPuzzleForDate(dateKey: string, puzzles: Puzzle[]): Puzzle {
  const original = getLegacyDailyPuzzleForDate(dateKey, puzzles);
  if (dateKey < DAILY_CALENDAR_2027_START) return original;
  return revisionsBySlot.get(original.id) ?? original;
}

export const SPANISH_CALENDAR_START = '2026-12-08';

export function getDailyPuzzleForDate(dateKey: string, puzzles: Puzzle[]): Puzzle {
  if (isCatalan) {
    const daily = getDailyPool(puzzles);
    // Keep every date in the pilot's first fortnight (and its archives) stable.
    const offset = (Date.parse(dateKey) - Date.UTC(2026, 11, 21)) / 86_400_000;
    if (offset < 0) return daily.find(p => p.id === catalanBoardForDate(dateKey).id)!;
    return daily[(offset + catalanBoards.length) % daily.length];
  }
  if (dateKey < SPANISH_CALENDAR_START || !puzzles.some(p => p.mode === 'daily')) {
    return getPublishedDailyPuzzleForDate(dateKey, puzzles);
  }
  return spanishDailyBoards[getDayIndex(dateKey) % spanishDailyBoards.length];
}
