import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Puzzle } from '../src/types';
import { DAILY_CALENDAR_2027_START, findSavedDailyPuzzle, getPublishedDailyPuzzleForDate as getDailyPuzzleForDate } from '../src/lib/dailyPuzzle';
import { DAILY_MIN_SOLUTIONS, DAILY_MAX_SOLUTIONS } from '../src/lib/puzzleRanges';
import { loadDictionary } from '../src/lib/dictionary';
import { solvePuzzle } from '../src/lib/solvePuzzle';
import catalog from '../src/data/puzzles.json';
import revisions from '../src/data/dailyReplacements2027.json';

const puzzles = catalog as Puzzle[];
const original = puzzles.filter(p => p.mode === 'daily');
const dictionary = await loadDictionary(readFileSync(new URL('../public/wordlist_normalizado.txt', import.meta.url), 'utf8'));

// Published letters, identifiers and slot order are part of saved games.
function boardFingerprint(boards: (Pick<Puzzle, 'id' | 'center' | 'outer' | 'minLen' | 'allowEnye'> & { replaces?: string })[]) {
  const rows = boards.map(p => [p.id, p.center, p.outer, p.minLen ?? 3, p.allowEnye ?? true, p.replaces ?? null]);
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
assert.equal(boardFingerprint(original), 'fbf585487ff1a815b7fa2485bbbd0fdf3188d1c9d549b9c5fcfc2f98499fdc09', 'El catálogo histórico ha cambiado');
assert.equal(boardFingerprint(revisions), '7f066e9c5dca59c2f875f099a5dabe4e79c0681eb78ab1e4144436b813aa8a20', 'Han cambiado las revisiones publicadas');

const cutoff = Date.parse(DAILY_CALENDAR_2027_START) / 86_400_000;
const seen = new Set<string>();
for (let day = cutoff - original.length; day < cutoff + original.length; day++) {
  const date = new Date(day * 86_400_000).toISOString().slice(0, 10);
  const old = original[day % original.length];
  const selected = getDailyPuzzleForDate(date, puzzles);
  assert.deepEqual(findSavedDailyPuzzle(old.id, puzzles), old);
  if (day < cutoff) {
    assert.deepEqual(selected, old, date);
    continue;
  }
  const solutions = (p: Puzzle) => solvePuzzle(p.center, p.outer, dictionary, p.minLen, p.allowEnye);
  const coverage = (p: Puzzle, words: string[]) => Math.min(...p.outer.map(l => words.filter(w => w.includes(l)).length));
  const oldNeedsReplacement = coverage(old, solutions(old)) < 5;
  assert.equal(selected.id !== old.id, oldNeedsReplacement, date);
  assert.deepEqual(findSavedDailyPuzzle(selected.id, puzzles), selected);
  const words = solutions(selected);
  assert.equal(selected.solutionCount, words.length, selected.id);
  assert.ok(words.length >= DAILY_MIN_SOLUTIONS && words.length <= DAILY_MAX_SOLUTIONS, selected.id);
  assert.ok(coverage(selected, words) >= 5, selected.id);
  assert.equal(new Set([selected.center, ...selected.outer]).size, 7, selected.id);
  assert.equal(selected.outer.length, 6);
  seen.add(selected.id);
}
assert.equal(seen.size, original.length);
console.log(`Verificados ${original.length} turnos históricos y ${seen.size} diarios con cinco palabras por letra exterior.`);
