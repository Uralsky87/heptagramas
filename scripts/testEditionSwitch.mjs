import assert from 'node:assert/strict';

// Edition switches reload the document, so drive them from outside the page.
export async function testEditionSwitch(cdp, events, base) {
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  async function until(expression) {
    for (let i = 0; i < 180; i++) {
      try {
        if (await evaluate('Boolean(' + expression + ')')) return;
      } catch (error) {
        if (!/context.*(?:destroyed|not found)|Cannot find context/i.test(error.message)) throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error('Timed out waiting for ' + expression + '\n' + await evaluate('document.body.innerText'));
  }
  async function click(selector) {
    const target = 'document.querySelector(' + JSON.stringify(selector) + ')';
    await until(target + ' !== null');
    await evaluate(target + ".dispatchEvent(new MouseEvent('click', { bubbles: true }))");
  }
  await cdp('Page.navigate', { url: base + '?preview=navidad' });
  await until("document.querySelector('.home-footer') !== null");

  const snapshot = () => evaluate(`(async () => {
    const { openDatabase } = await import('${base}src/storage/db.ts');
    const db = await openDatabase();
    return Promise.all(['kv','progress_classic','progress_daily','discoveries'].map(store => db.getAll(store)));
  })()`);
  const es = await snapshot();
  await evaluate(`(async () => {
    const open = indexedDB.open('palabrarium-ca', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('days', { keyPath: 'date' });
    const db = await new Promise((ok, fail) => { open.onsuccess = () => ok(open.result); open.onerror = fail; });
    const now = new Date();
    const date = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    const tx = db.transaction('days','readwrite');
    tx.objectStore('days').put({ date, boardId:'ca-v1-01', found:['bar'], xp:10 });
    await new Promise((ok, fail) => { tx.oncomplete = ok; tx.onabort = fail; });
    db.close();
  })()`);
  await click('.menu-btn-settings');
  await until("document.querySelector('.settings-menu') !== null");
  assert.equal(await evaluate("document.querySelector('.edition-flags') === null"), true);
  await click('.settings-menu .top-bar-btn-left');
  const catalan = '.home-footer button[aria-label="Catalán"]';
  const spanish = '.home-footer button[aria-label="Castellà"]';
  await until("document.querySelector('.home-footer .edition-flag[aria-current=true]')?.ariaLabel === 'Castellano'");
  await click(catalan);
  await click('dialog button');
  assert.equal(await evaluate('document.documentElement.lang'), 'es');
  await click(catalan);
  await click('.confirm-action');
  await until("document.querySelector('.edition-opening[lang=ca]') !== null");
  await until("document.documentElement.lang === 'ca' && document.querySelector('.edition-opening[data-turning=true]') && document.querySelector('.edition-content[inert] .home-footer')");
  const reduced = await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.edition-leaf')).animationName"), reduced ? 'edition-dissolve' : 'edition-turn');
  await until("!document.querySelector('.edition-opening')");
  await until("document.querySelector('.home-footer .edition-flag[aria-current=true]')?.ariaLabel === 'Català'");
  for (const width of [320, 960, 390]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
    const fits = await evaluate(`(() => {
      const bounds = selector => document.querySelector(selector).getBoundingClientRect();
      const footer = bounds('.home-footer'), version = bounds('.app-version');
      return Math.abs(version.left + version.right - footer.left - footer.right) < 2
        && bounds('.edition-flags').right <= version.left && version.right <= bounds('.menu-btn-settings').left
        && footer.right <= innerWidth;
    })()`);
    assert.ok(fits, 'Footer controls should fit around the centered version at ' + width + 'px');
  }
  const playerXP = () => evaluate(`import('${base}src/storage/api.ts').then(async m => (await m.getPlayerState()).xpTotal)`);
  await until("document.querySelector('.study-link-count')?.textContent === '1 paraula diferent'");
  assert.equal(await playerXP(), 10);
  assert.equal(await evaluate("document.querySelectorAll('.home-mode-link').length"), 3);
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  await click('.menu-btn-daily');
  await click('.btn-play-today');
  await until("document.querySelector('.found-word-button')?.textContent === 'bar'");
  async function enter(word) {
    for (const tile of word.toUpperCase()) await click('.letter-tile[aria-label$="' + tile + '"]');
    await click('.btn-submit');
  }
  await enter('braç');
  await until("[...document.querySelectorAll('.found-word-button')].some(b=>b.textContent === 'braç')");
  await enter('braç');
  await until("document.querySelector('.is-already-found') !== null");
  const reloaded = new Promise(resolve => events.set('Page.loadEventFired', resolve));
  await cdp('Page.reload');
  await reloaded;
  await until("document.querySelectorAll('.found-word-button').length === 2");
  await evaluate("[...document.querySelectorAll('.found-word-button')].find(b=>b.textContent === 'braç').click()");
  await until("document.querySelector('.dictionary-entry li') !== null");
  assert.ok(await evaluate("document.querySelector('.dictionary-credit a').href.includes('ca.wiktionary.org')"));
  await click('.definition-close');
  await click('.top-bar-btn-left');
  await click('.daily-menu .top-bar-btn-left');
  await until("document.querySelector('.study-link-count')?.textContent === '2 paraules diferents'");
  assert.equal(await playerXP(), 10);
  await click('.study-link');
  await until("document.querySelector('#study-rank')?.textContent === 'Aprenent de lletres'");
  const studyReloaded = new Promise(resolve => events.set('Page.loadEventFired', resolve));
  await cdp('Page.reload');
  await studyReloaded;
  await until("document.querySelector('.personal-study .menu-header h1')?.textContent === 'El meu Palabrarium' && document.querySelectorAll('.study-counts dd').length === 2");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.study-counts dd')].map(e => e.textContent)"), ['2','2']);
  await click('.personal-study .top-bar-btn-left');
  await click('.menu-btn-classic');
  await click('.classic-section-card');
  await click('.puzzle-card .btn-play');
  await until("document.querySelector('.play-classic .word-input') !== null");
  await click('.top-bar-btn-left');
  await click('.classic-menu .top-bar-btn-left');
  await click('.classic-menu .top-bar-btn-left');
  await click('.menu-btn-exotic');
  await click('.btn-start-exotic');
  await click('.btn-abilities-header');
  assert.ok(await evaluate("document.querySelector('.abilities-list').innerText.includes('Tria una lletra addicional')"));
  await click('.btn-close-panel');
  const exoticWord = await evaluate(`(async () => {
    const { loadExoticsRun } = await import('${base}src/lib/exoticsStorage.ts');
    const { getCatalanDictionary } = await import('${base}src/lib/catalanDictionary.ts');
    const { solvePuzzle } = await import('${base}src/lib/solvePuzzle.ts');
    const run = loadExoticsRun();
    return solvePuzzle(run.puzzle.center, run.puzzle.outer, await getCatalanDictionary(), 3, false)
      .find(w => !['bar','braç','pessebre'].includes(w));
  })()`);
  assert.ok(exoticWord);
  await enter(exoticWord);
  await until("document.querySelector('.feedback-reward')?.textContent.endsWith(' P')");
  await until("document.querySelector('.found-word-button') !== null");
  await click('.top-bar-btn-left');
  await click('.exotic-menu .top-bar-btn-left');
  await click('.menu-btn-events');
  await click('.event-card-christmas');
  await click('.btn-play-today');
  await until("document.querySelector('.play-christmas .word-input') !== null");
  await enter('pessebre');
  await until("document.querySelector('.found-word-button')?.textContent === 'pessebre'");
  const collection = await evaluate(`(async () => {
    const { getDiscoveryStats, listDiscoveries } = await import('${base}src/storage/discoveries.ts');
    const { normalizeWord } = await import('${base}src/lib/normalizeWord.ts');
    return [await getDiscoveryStats(), (await listDiscoveries()).map(r => r.word), normalizeWord('BRAC\\u0327'),
      normalizeWord('COL·LEGI'), normalizeWord('RAÏM')];
  })()`);
  assert.deepEqual(collection, [{ distinctWords: 4, totalAccepted: 4 }, ['bar','braç','pessebre',exoticWord].sort(), 'braç','collegi','raim']);
  const backups = await evaluate(`(async () => {
    const { exportToJson, importFromJson } = await import('${base}src/storage/exportImport.ts');
    const backup = await exportToJson();
    const foreign = { ...backup, edition:'es' };
    const rejected = await importFromJson(new File([JSON.stringify(foreign)], 'es.json'));
    const broken = { ...backup, data: { ...backup.data, daily: [{}] } };
    const failed = await importFromJson(new File([JSON.stringify(broken)], 'broken.json'));
    const intact = (await exportToJson()).data;
    const restored = await importFromJson(new File([JSON.stringify(backup)], 'ca.json'));
    return [backup.edition, rejected.success, failed.success, intact.daily[0].foundWords.length,
      restored.success, (await exportToJson()).data.daily[0].foundWords.length];
  })()`);
  assert.deepEqual(backups, ['ca', false, false, 2, true, 2]);
  await click('.top-bar-btn-left');
  await until("document.querySelector('.special-content') !== null");
  await click('.top-bar-btn-left');
  await click('.events-menu .top-bar-btn-left');
  await click(spanish);
  await click('.confirm-action');
  await until("document.documentElement.lang === 'es' && document.querySelector('.home-footer') && !document.querySelector('.edition-opening')");
  assert.deepEqual(await snapshot(), es);
  console.log('PASS Catalan pilot migration, dictionary, frozen pilot XP, reload, classics, exotic abilities, seasonal play, backup isolation and return to Spanish');
}
