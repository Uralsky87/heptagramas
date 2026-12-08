import { testStudyRoomOffline } from './testStudyRoomOffline.mjs';
import { testStudyRoom } from './testStudyRoom.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';

export async function testPersonalStudy(cdp, events, base, capture) {
  async function evaluate(expression) {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 160; i++) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error('Timed out: ' + expression + '\n' + await evaluate('document.body.innerText'));
  }
  async function reload() {
    const loaded = new Promise(resolve => events.set('Page.loadEventFired', resolve));
    await cdp('Page.reload');
    await loaded;
  }
  async function click(selector) {
    await until(`document.querySelector(${JSON.stringify(selector)}) !== null`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  }
  async function screenshot(name) {
    if (!capture) return;
    await evaluate('document.fonts.ready.then(() => Promise.all([...document.images].map(img => img.decode())))');
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL('../design/base/' + name + '.png', import.meta.url), Buffer.from(data, 'base64'));
  }

  await cdp('Page.navigate', { url: base });
  await until("document.querySelector('.study-link-count') !== null");
  const thresholds = [0,25,75,150,300,500,800,1200,1800,2500,3500,5000];
  const ranks = await evaluate(`import('${base}src/lib/palabrariumRanks.ts').then(({ getPalabrariumRank, palabrariumRanks }) => ({
    table: palabrariumRanks, results: ${JSON.stringify(thresholds)}.flatMap((n,i,a) =>
      [n, (a[i+1] ?? 100001)-1].map(value => getPalabrariumRank(value)))
  }))`);
  assert.deepEqual(ranks.table.map(r => r.threshold), thresholds);
  assert.equal(new Set(ranks.table.map(r => r.id)).size, 12);
  for (const [i, threshold] of thresholds.entries()) {
    const next = ranks.table[i + 1] ?? null;
    const result = remaining => ({ current: ranks.table[i], next, remaining });
    assert.deepEqual(ranks.results[i * 2], result(next ? next.threshold - threshold : 0));
    assert.deepEqual(ranks.results[i * 2 + 1], result(next ? 1 : 0));
  }
  console.log('PASS All 12 rank boundaries, next ranks, remaining counts and maximum through 100000');

  // Import actual word keys through the v1 backup path in the disposable browser.
  async function seedHistory(distinct, repeated) {
    await evaluate(`(async () => {
      const { importFromJson, exportToJson } = await import('${base}src/storage/exportImport.ts');
      const words = [...new Set((await (await fetch('${base}wordlist_normalizado.txt')).text()).trim().split(/\\s+/))];
      const backup = await exportToJson();
      backup.data.playerState.settings.activeFont = 'classic';
      const classic = { id: 'study-test', completed: false, lastPlayedAt: 1, foundWords: words.slice(0, ${distinct}) };
      const data = { ...backup.data, daily: [], dailySessions: {}, classic: [classic,
        { ...classic, id: 'study-repeat', foundWords: words.slice(0, ${repeated}) }], exoticsRunState: null };
      const restored = await importFromJson(new File([JSON.stringify({ ...backup, saveVersion: 1, data })], 'study-v1.json'));
      if (!restored.success) throw new Error(restored.message);
    })()`);
    await reload();
  }

  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: true });
  await seedHistory(24, 24);
  await until("document.querySelector('.study-link-count')?.textContent === '24 palabras distintas'");
  await click('.study-link');
  await until("document.querySelector('#study-rank')?.textContent === 'Aprendiz de letras'");
  assert.match(await evaluate("document.querySelector('.study-next').textContent"), /Te falta una palabra distinta/);
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.study-counts dd')].map(e => e.textContent)"), ['24','48']);
  await click('.personal-study .top-bar-btn-left');
  await until("document.querySelector('.study-link-count') !== null");

  await seedHistory(82, 37);
  await until("document.querySelector('.study-link-count')?.textContent === '82 palabras distintas'");
  assert.equal(await evaluate("document.querySelector('.study-link-rank').textContent"), 'Recolector de vocablos');
  await screenshot('mi-palabrarium-inicio');
  await click('.study-link');
  await until("document.querySelector('#study-rank')?.textContent === 'Recolector de vocablos'");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.study-counts dd')].map(e => e.textContent)"), ['82','119']);
  assert.match(await evaluate("document.querySelector('.study-next').textContent"), /68 palabras distintas/);
  await screenshot('mi-palabrarium');
  await reload();
  await until("document.querySelector('#study-rank')?.textContent === 'Recolector de vocablos'");
  await click('.personal-study .top-bar-btn-left');
  await until("document.querySelector('.study-link-rank')?.textContent === 'Recolector de vocablos'");
  await evaluate('history.forward()');
  await until("document.querySelector('#study-rank')?.textContent === 'Recolector de vocablos'");
  await evaluate('history.back()');
  await until("document.querySelector('.study-link-count') !== null");
  console.log('PASS Recovered history, distinct vs total, Home, study, reload, Back and Forward');

  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: true });
  await seedHistory(5001, 0);
  await until("document.querySelector('.study-link-rank')?.textContent === 'Gran Archivero del Palabrarium'");
  async function fits(selector) {
    assert.ok(await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      const rect = el.getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && rect.left >= 0 && rect.right <= innerWidth
        && el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
    })()`), selector + ' clipped or outside the viewport');
  }
  await fits('.study-link');
  await fits('.study-link-copy');
  await click('.study-link');
  await until("document.querySelector('.study-next')?.textContent === 'Has alcanzado el rango más alto del Palabrarium.'");
  await fits('.study-room');
  await fits('#study-rank');
  await fits('.study-counts');
  assert.ok(await evaluate("[...document.querySelectorAll('.study-counts dd')].every(e => e.clientHeight <= parseFloat(getComputedStyle(e).lineHeight) + 1)"), 'Four-digit totals must fit on one line');
  console.log('PASS Maximum rank and long titles at 320px');

  await evaluate(`(async () => {
    const { openDatabase } = await import('${base}src/storage/db.ts');
    const db = await openDatabase();
    const get = db.get.bind(db);
    db.get = (store, key) => store === 'kv' && key === 'discoveryStats'
      ? Promise.reject(new Error('Simulated read failure')) : get(store, key);
    window.restoreStudyRead = () => { db.get = get; };
  })()`);
  await click('.personal-study .top-bar-btn-left');
  await until("document.querySelector('.study-link-rank')?.textContent === 'No se han podido leer tus estadísticas.'");
  assert.equal(await evaluate("document.querySelector('.study-link-count') === null"), true);
  await click('.study-link');
  await until("document.querySelector('.study-read-state [role=alert]') !== null");
  assert.equal(await evaluate("document.querySelector('.study-counts') === null"), true);
  await evaluate('window.restoreStudyRead()');
  await click('.study-read-state button');
  await until("document.querySelector('#study-rank')?.textContent === 'Gran Archivero del Palabrarium'");
  console.log('PASS Read failure and retry on the personal screen without displaying false zero counts');
  const roomTests = await testStudyRoom({ cdp, evaluate, until, seedHistory, ranks: ranks.table,
    capture: process.argv.includes('--review-study-room') });
  await click('.personal-study .top-bar-btn-left');
  const spanishSave = () => evaluate(`import('${base}src/storage/exportImport.ts').then(async m => (await m.exportToJson()).data)`);
  const beforeSwitch = await spanishSave();
  await click('.home-footer button[aria-label="Catalán"]');
  await click('.confirm-action');
  await until("document.documentElement.lang === 'ca' && !document.querySelector('.edition-opening') && document.querySelector('.study-link-count') !== null");
  await click('.study-link');
  await until("document.querySelector('.study-room')?.dataset.rank === 'apprentice'");
  const caCounts = await evaluate(`import('${base}src/storage/discoveries.ts').then(m => m.getDiscoveryStats())`);
  assert.ok(caCounts.distinctWords > 0 && caCounts.distinctWords < 25);
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.study-counts dd')].map(e => Number(e.textContent))"),
    [caCounts.distinctWords, caCounts.totalAccepted]);
  assert.match(await evaluate("document.querySelector('.study-room title').textContent"), /butaca de vellut/);
  await click('.personal-study .top-bar-btn-left');
  await click('.home-footer button[aria-label="Castellà"]');
  await click('.confirm-action');
  await until("document.documentElement.lang === 'es' && !document.querySelector('.edition-opening') && document.querySelector('.study-link-rank')?.textContent === 'Gran Archivero del Palabrarium'");
  await click('.study-link');
  await until("document.querySelector('.study-room')?.dataset.rank === 'archivist'");
  assert.deepEqual(await spanishSave(), beforeSwitch);
  console.log('PASS Spanish final room, Catalan first room, and return to Spanish through edition controls');
  if (process.argv.includes('--review-study-room') || process.argv.includes('--offline')) {
    await testStudyRoomOffline({ cdp, events, evaluate, until, click, reload, base });
    return 6 + roomTests;
  }
  return 5 + roomTests;
}
