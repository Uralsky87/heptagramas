import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { catalanPuzzles } from '../src/lib/catalanCatalog';
import { catalanBoards, catalanKey, solveCatalan } from '../src/lib/catalanLexicon';

const forms = readFileSync(new URL('../public/ca/mots-v1.txt', import.meta.url), 'utf8').trim().split(/\r?\n/);
for (const word of ['braç', 'raïm', 'col·legi', 'canyes', 'muntanya', 'qüestió']) assert.ok(forms.includes(word), word);
assert.equal(catalanKey('BRAÇ'), 'braç');
assert.equal(catalanKey('col·legi'), 'collegi');
assert.equal(catalanKey('rai\u0308m'), 'raim');
assert.ok(!forms.includes("l'arbre"));
for (const board of catalanBoards) {
  const solutions = solveCatalan(forms, board);
  assert.equal(solutions.size, board.solutionCount, board.id);
  assert.ok(solutions.size >= 120 && solutions.size <= 350, board.id);
  assert.equal(new Set([board.center, ...board.outer]).size, 7, board.id);
  for (const letter of board.outer) {
    assert.ok(Array.from(solutions.keys()).filter(word => word.includes(letter)).length >= 5, board.id + ' ' + letter);
  }
}
// Exercise the same edition selection and bitmask solver as a Catalan game.
Object.defineProperty(globalThis, 'window', { value: { history: {}, localStorage: { getItem: () => 'ca' } } });
const { solvePuzzle } = await import('../src/lib/solvePuzzle');
const { indexWords } = await import('../src/lib/dictionary');
const { EVENT_PUZZLES } = await import('../src/lib/specialPuzzles');
const { getDailyPuzzleForDate } = await import('../src/lib/dailyPuzzle');
const catalanDailyPuzzle = (date: string) => getDailyPuzzleForDate(date, catalanPuzzles);
const dictionary = indexWords([...new Set(forms.map(catalanKey))]);
for (const puzzle of catalanPuzzles) {
  const solutions = solvePuzzle(puzzle.center, puzzle.outer, dictionary);
  assert.equal(solutions.length, puzzle.solutionCount, puzzle.id);
  for (const letter of puzzle.outer) assert.ok(solutions.filter(w => w.includes(letter)).length >= 5, puzzle.id);
}
assert.equal(catalanPuzzles.filter(p => p.mode === 'classic').length, 202);
assert.equal(catalanPuzzles.filter(p => p.mode === 'daily').length, 272);
assert.equal(catalanDailyPuzzle('2026-12-07').id, 'ca-v1-01');
assert.equal(catalanDailyPuzzle('2026-12-20').id, 'ca-v1-14');
assert.equal(catalanDailyPuzzle('2026-12-21').id, 'ca1-daily-001');
for (const event of EVENT_PUZZLES) {
  const { center, outer } = event.puzzle;
  const solutions = new Set([...solvePuzzle(center, outer, dictionary), ...(event.extraSolutions ?? [])]);
  assert.equal(solutions.size, event.puzzle.solutionCount, event.id);
  for (const word of event.highlightedWords ?? []) assert.ok(solutions.has(word), word);
  if (event.unlockedExtraLetter) {
    const unlocked = new Set(solvePuzzle(center, outer, dictionary, 3, true, event.unlockedExtraLetter));
    assert.equal(unlocked.size, event.unlockedSolutionCount);
    for (const word of event.unlockedHighlightedWords ?? []) assert.ok(unlocked.has(word), word);
  }
}
function resource(path: string) { return readFileSync(new URL('../public/' + path, import.meta.url)); }
const ca = JSON.parse(resource('i18n/ca.json').toString());
const es = JSON.parse(resource('i18n/es.json').toString());
assert.deepEqual(Object.keys(ca).sort(), Object.keys(es).sort());
for (const key of Object.keys(es)) {
  assert.deepEqual(ca[key].match(/\{\d+\}/g)?.sort(), es[key].match(/\{\d+\}/g)?.sort(), key);
}
assert.ok(JSON.parse(gunzipSync(resource('ca/lemes-v1.json.gz')).toString())['braços'].includes('braç'));
let entries = 0;
for (let i = 0; i < 64; i++) {
  entries += Object.keys(JSON.parse(gunzipSync(resource('ca/fitxes-1/fichas-' + i + '.json.gz')).toString())).length;
}
assert.ok(entries > 50000);
console.log(`Verificats 272 diaris, 202 clàssics, 4 especials, ${forms.length} grafies i ${entries} fitxes del Viccionari.`);
