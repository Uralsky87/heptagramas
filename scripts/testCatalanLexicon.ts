import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
console.log(`Verificats ${catalanBoards.length} diaris i ${forms.length} grafies catalanes.`);
