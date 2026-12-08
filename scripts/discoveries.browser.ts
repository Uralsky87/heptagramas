import { testExoticsScoring } from '../src/lib/testExoticsScoring';
import type { Puzzle, ExoticsRunState } from '../src/types';
import { clearAllData } from '../src/storage/api';
import { openDatabase } from '../src/storage/db';
import { getDiscoveryStats, listDiscoveries, migrateDiscoveries, recordDiscovery, writeSave } from '../src/storage/discoveries';
import { exportToJson, importFromJson } from '../src/storage/exportImport';
import { createNewRun, finishExoticsRun, recordExoticWord, saveExoticsRun } from '../src/lib/exoticsStorage';
import { recordPuzzleWord } from '../src/lib/storageAdapter';
import { migrateFromLocalStorage } from '../src/storage/migration';
import { normalizeWord } from '../src/lib/normalizeWord';

function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error('Expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }
}

export async function testDiscoveries() {
  const passed: string[] = [];
  testExoticsScoring();
  passed.push('Exotic economy: word lengths, doubled SuperHepta, all ten milestones, 50% bonus and cap through 150 words');
  const db = await openDatabase();
  await clearAllData();
  const puzzle: Puzzle = { id: 'legacy-classic', center: 'a', outer: ['n','o','r','s','l','e'], mode: 'classic' };
  const exotic = { center: 'a', outer: puzzle.outer, allowExtraLetters: true as const };
  const run = await createNewRun(exotic);
  const oldRun: Partial<ExoticsRunState> = { ...run, foundWords: ['año','otra'], scorePoints: 123, xpEarned: 72 };
  delete oldRun.foundWordsAll;
  const player = { xpTotal: 89372, level: 41, cosmeticsUnlocked: ['old'],
    settings: { soundEnabled: false, activeFont: 'system', activeTheme: 'default' } };
  await db.put('kv', { key: 'playerState', value: player, updatedAt: 123 });
  await db.put('kv', { key: 'exoticsRunState', value: oldRun, updatedAt: 124 });
  const classic = { id: puzzle.id, foundWords: ['RÍO', 'n\u0303andu\u0301'], completed: true, score: 9, lastPlayedAt: 100 };
  await db.put('progress_classic', classic);
  await db.put('progress_classic', { ...classic, id: 'special-halloween-2025', foundWords: ['rio'], completed: false });
  const day = { date: '2021-01-03', foundWords: ['rio', 'ri\u0301o'], completed: false, lastPlayedAt: 300 };
  await db.put('progress_daily', day);
  await db.put('progress_daily', { ...day, date: 'es-' + day.date, foundWords: ['RÍO','PINGÜINO'] });
  // A failure in the old localStorage migration must roll back earlier writes and leave it retryable.
  localStorage.removeItem('heptagramas_migrated_to_idb');
  localStorage.setItem('heptagramas_dailySessions', '{}');
  localStorage.setItem('heptagramas_progressByPuzzleId', '{');
  let failed = false;
  try { await migrateFromLocalStorage(); } catch { failed = true; }
  equal(failed, true);
  equal(await db.get('kv', 'dailySessions'), undefined);
  equal(localStorage.getItem('heptagramas_migrated_to_idb'), null);
  localStorage.setItem('heptagramas_progressByPuzzleId', JSON.stringify({
    [classic.id]: { foundWords: ['stale'], lastPlayedAt: '2021-01-03' },
    'daily-2021-01-03': { foundWords: ['stale'], lastPlayedAt: '2021-01-03' },
  }));
  await migrateFromLocalStorage();
  equal(await db.get('progress_classic', classic.id), classic);
  equal(await db.get('progress_daily', day.date), day);
  localStorage.removeItem('heptagramas_dailySessions');
  localStorage.removeItem('heptagramas_progressByPuzzleId');
  passed.push('Interrupted legacy migration rolls back, retries and preserves newer IndexedDB saves');
  const original = await Promise.all(['kv','progress_classic','progress_daily'].map(s => db.getAll(s as 'kv')));
  const stats = { distinctWords: 5, totalAccepted: 7 };
  equal(await Promise.all([migrateDiscoveries(), migrateDiscoveries()]), [stats, stats]);
  equal(await getDiscoveryStats(), stats);
  const after = await Promise.all(['kv','progress_classic','progress_daily'].map(s => db.getAll(s as 'kv')));
  after[0] = after[0].filter(r => r.key !== 'discoveryStats');
  equal(after, original);
  equal((await listDiscoveries()).map(r => [r.word, r.acceptedCount]),
    [['año',1],['otra',1],['pinguino',1],['rio',3],['ñandu',1]]);
  equal(normalizeWord('AN\u0303O'), 'año');
  equal(normalizeWord('ANO'), 'ano');
  passed.push('Historical migration, day aliases, completed and partial saves, Unicode, old exotic, untouched XP and idempotence');

  const backup = await exportToJson();
  const old = { ...backup, saveVersion: 1, data: { ...backup.data, playerState: { ...backup.data.playerState, saveVersion: 1 }, discoveries: undefined } };
  const restore = async (data: unknown) => importFromJson(new File([JSON.stringify(data)], 'save.json'));
  await clearAllData();
  equal((await restore(old)).success, true);
  equal(await getDiscoveryStats(), stats);
  equal(await db.get('kv','exoticsRunState').then(r => r?.value), oldRun);
  const olderBoard = { ...old, data: { ...old.data, exoticsRunState: {
    ...old.data.exoticsRunState!, foundWords: ['otra'], foundWordsAll: ['otra','año','archivada'],
  } } };
  equal((await restore(olderBoard)).success, true);
  equal(await getDiscoveryStats(), { distinctWords: 6, totalAccepted: 8 });
  equal((await listDiscoveries()).find(r => r.word === 'archivada')?.acceptedCount, 1);
  equal((await restore(old)).success, true);
  passed.push('Version 1 replacement rebuilds original counters inside import');

  // Load the app module in a second same-origin document with independent caches and IDB connection.
  const frame = document.createElement('iframe');
  frame.hidden = true;
  const peer = new Promise<typeof recordPuzzleWord>((resolve, reject) => {
    frame.onload = () => {
      const doc = frame.contentDocument!;
      const script = doc.createElement('script');
      script.type = 'module';
      const url = new URL('../src/lib/storageAdapter.ts', import.meta.url).href;
      script.textContent = 'import { recordPuzzleWord } from ' + JSON.stringify(url) + '; window.register(recordPuzzleWord)';
      Object.assign(frame.contentWindow!, { register: resolve });
      script.onerror = () => reject(new Error('Failed to open second connection'));
      doc.body.append(script);
    };
  });
  document.body.append(frame);
  try {
    const playerBeforeWords = await db.get('kv','playerState');
    const other = await peer;
    const submits = await Promise.all([recordPuzzleWord(puzzle.id,puzzle,'ala'), other(puzzle.id,puzzle,'ÁLA'),
      other(puzzle.id,puzzle,'sal')]);
    equal(submits.map(r => r.outcome).sort(), ['duplicate-in-game','new-discovery','new-discovery']);
    equal((await recordPuzzleWord('special-test', puzzle, 'ala')).outcome, 'known-discovery');
    equal((await other('daily-es-' + day.date, puzzle, 'río')).outcome, 'duplicate-in-game');
    equal((await recordPuzzleWord('daily-es-' + day.date, puzzle, 'ala')).outcome, 'known-discovery');
    equal(await db.get('kv','playerState'), playerBeforeWords);
    const baseline = await exportToJson();
    const beforeThreshold = Array.from({length: 24}, (_, i) => 'voz' + String.fromCharCode(97 + i));
    equal((await restore({ ...baseline, saveVersion: 1, data: { ...baseline.data, daily: [], exoticsRunState: null,
      classic: [{ ...classic, foundWords: beforeThreshold }] } })).success, true);
    let aborted = false;
    try {
      await writeSave(async tx => {
        equal((await recordDiscovery(tx, 'ala', [])).promotion?.threshold, 25);
        throw Error('Fail after the discovery and before commit');
      });
    } catch { aborted = true; }
    equal(aborted, true);
    equal((await getDiscoveryStats()).distinctWords, 24);
    const race = await Promise.all([recordPuzzleWord('rank-first', puzzle, 'ala'), other('rank-second', puzzle, 'sal'),
      other('rank-first', puzzle, 'ala')]);
    equal(race.flatMap(record => record.promotion ? [record.promotion.threshold] : []), [25]);
    equal((await other('rank-second', puzzle, 'ala')).promotion, null);
    equal((await recordPuzzleWord('rank-first', puzzle, 'ala')).promotion, null);
    equal((await restore(baseline)).success, true);
    passed.push('Committed rank belongs to exactly one tab at the threshold; rollback, retries and already known words');
  } finally { frame.remove(); }
  passed.push('Concurrent documents, retries, distinct words on one board, same word in classic, event and daily');

  // Two simultaneous exotic words share the persisted multiplier, points and 50% milestone.
  const playerBeforeExotics = await db.get('kv','playerState');
  const active = { ...run, xpEarned: oldRun.xpEarned!, foundWords: oldRun.foundWords!, foundWordsAll: oldRun.foundWords!, scorePoints: 123 };
  const boosted = await saveExoticsRun({ ...active, doublePointsRemaining: 2 });
  equal(boosted.applied, true);
  const expected = boosted.state!;
  const hits = await Promise.all([recordExoticWord(expected,'ala',4), recordExoticWord(expected,'asa',4)]);
  equal(hits.map(r => r.outcome).sort(), ['known-discovery','new-discovery']);
  const retry = await recordExoticWord(expected,'ala',4);
  equal(retry.outcome,'duplicate-in-game');
  const current = retry.state!;
  equal([current.scorePoints, current.xpEarned, current.doublePointsRemaining], [453,72,0]);
  equal((await saveExoticsRun(expected)).applied, false);
  const next = await saveExoticsRun({ ...current, boardNumber: 1, puzzle: exotic, foundWordsAll: [], foundWords: [] });
  equal((await recordExoticWord(expected,'ala',4)).outcome, 'board-changed');
  equal((await recordExoticWord(next.state!,'ala',100)).outcome,'known-discovery');
  await Promise.all([finishExoticsRun(run.runId), finishExoticsRun(run.runId)]);
  equal(await db.get('kv','exoticsRunState'), undefined);
  equal(await db.get('kv','playerState'), playerBeforeExotics);
  equal(await getDiscoveryStats(), { distinctWords: 8, totalAccepted: 14 });
  equal((await listDiscoveries()).find(r => r.word === 'ala')?.acceptedCount, 5);
  passed.push('Exotic multiplier, points, frozen legacy values, milestone, stale writes, replacement, retries and finalization');

  const full = await exportToJson();
  equal(full.saveVersion,2);
  await clearAllData();
  equal(await listDiscoveries(), []);
  equal(await getDiscoveryStats(), { distinctWords: 0, totalAccepted: 0 });
  equal((await restore(full)).success,true);
  equal((await exportToJson()).data, full.data);
  const corrupt = { ...full, data: { ...full.data, discoveries: [...full.data.discoveries!, full.data.discoveries![0]] } };
  equal((await restore(corrupt)).success,false);
  equal((await restore({ ...full, data: { ...full.data, exoticsRunState: {} } })).success,false);
  equal((await restore({ ...full, edition: 'ca' })).success,false);
  equal((await exportToJson()).data, full.data);
  try {
    await writeSave(async tx => {
      await tx.objectStore('discoveries').delete('ala');
      throw new Error('simulate interrupted save');
    });
  } catch { /* Assert the contents of the aborted transaction below. */ }
  equal((await exportToJson()).data, full.data);
  passed.push('Version 2 round trip with finished exotics, failed import rollback, transaction rollback, edition guard and erase');
  return passed;
}
