import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { indexSpanishWords } from '../src/lib/dictionary';
import { solvePuzzle } from '../src/lib/solvePuzzle';
import { getDailyPuzzleForDate, SPANISH_CALENDAR_START } from '../src/lib/dailyPuzzle';
import { chooseClassicBoards, spanishClassicBoards, spanishDailyBoards } from '../src/lib/spanishCatalog';
import type { Article } from '../src/lib/spanishLexicon';
import type { Puzzle } from '../src/types';
import originals from '../src/data/puzzles.json';

const root = new URL('../public/es/lexico-1/', import.meta.url);
const unpack = (file: string) => gunzipSync(readFileSync(new URL(file, root)));
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const packedWords = unpack('palabras.txt.gz').toString('utf8');
assert.equal(sha(packedWords), 'e18f757c916fd4226e1f2467e99c56363b2ca2d08383b1ee4c0e94cb33d16c55');
const legacyWords = readFileSync(new URL('../../wordlist_normalizado.txt', root), 'utf8').replaceAll('\r\n', '\n');
assert.equal(sha(legacyWords), 'bf898b4e08d0d84b2326118f85a1f3801ebf090157abe278a26a477b639c4bab');
const words = packedWords.trimEnd().split('\n');
const missing = new Set(words);
assert.equal(missing.size, 698880);
const hash = createHash('sha256');
let direct = 0;
const fold = (s: string) => s.replace(/[áéíóúü]/g, c => 'aeiouu'['áéíóúü'.indexOf(c)]);
for (let i = 0; i < 64; i++) {
  const raw = unpack(`fichas-${i}.json.gz`);
  hash.update(raw);
  const entries: Record<string, Article> = JSON.parse(raw.toString('utf8'));
  for (const [key, variants] of Object.entries(entries)) {
    assert(missing.delete(key) && /^[a-zñ]{3,}$/.test(key), key);
    let bucket = 0;
    for (const c of key) bucket = (bucket * 31 + c.charCodeAt(0)) % 64;
    assert.equal(bucket, i, key);
    let hasGloss = false;
    assert(Object.keys(variants).length, key);
    for (const [spelling, groups] of Object.entries(variants)) {
      assert.equal(fold(spelling.replaceAll('-', '')), key);
      assert(Object.keys(groups).length, spelling);
      for (const senses of Object.values(groups)) {
        assert(senses.p.length > 0 && (senses.s.length > 0 || senses.l.length > 0), spelling);
        hasGloss ||= !spelling.includes('-') && senses.s.length > 0;
      }
    }
    if (hasGloss) direct++;
    if (key === 'oso') {
      assert(variants.oso.Sustantivo.s.some(s => s.includes('mamíferos')));
      assert(variants['-oso'].Sufijo.s.length);
    }
    if (key === 'papa') assert(variants.papa && variants.papá);
    if (key === 'publico') assert(variants.publicó.Verbo && variants.público.Adjetivo);
  }
}
assert.equal(hash.digest('hex'), 'ff540df74677f880d27a8e0fb88166946ea55ce592516bec5ac792acda53fab2');
assert.equal(missing.size, 0);
assert.equal(direct, 675569);

const dictionary = indexSpanishWords(words);
const boards = [...spanishDailyBoards, ...spanishClassicBoards];
const fingerprint = boards.map(p => [p.id, p.center, p.outer, p.solutionCount]);
assert.equal(sha(JSON.stringify(fingerprint)), 'e12ec22a825ac5244fe7e2bcb5c6e0798455c8f43daeaabcb471811e2b2a9685');
const catalog = originals as Puzzle[];
for (const puzzle of boards) {
  const solutions = solvePuzzle(puzzle.center, puzzle.outer, dictionary);
  assert.equal(solutions.length, puzzle.solutionCount, puzzle.id);
  assert(solutions.some(w => puzzle.outer.every(l => w.includes(l))), puzzle.id);
  if (puzzle.mode === 'daily') {
    assert(solutions.length >= 120 && solutions.length <= 350, puzzle.id);
    assert(puzzle.outer.every(l => solutions.filter(w => w.includes(l)).length >= 5), puzzle.id);
  } else {
    const old = catalog.find(p => 'es1-' + p.id === puzzle.id)!;
    assert.equal(solutions.length < 150, old.solutionCount! < 150);
    assert.deepEqual(chooseClassicBoards([old, puzzle], () => false), [puzzle]);
    assert.deepEqual(chooseClassicBoards([old, puzzle], p => p === old), [old]);
  }
}
assert(getDailyPuzzleForDate(SPANISH_CALENDAR_START, catalog).id.startsWith('es1-'));
assert(!getDailyPuzzleForDate('2026-12-07', catalog).id.startsWith('es1-'));
console.log(`Verificados ${words.length} fichas jugables, ${direct} con acepción explícita, y ${boards.length} tableros españoles.`);
