import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { preview } from 'vite';
import path from 'node:path';

const proofs = new URL('../design/estudio/fase-5/', import.meta.url);

export async function testRankVisits(cdp, events, base, capture, offline = capture) {
  async function evaluate(expression) {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
  async function until(expression) {
    for (let n = 0; n < 180; n++) {
      if (await evaluate('Boolean(' + expression + ')')) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error(expression + '\n' + await evaluate('document.body.innerText.slice(0,1700)'));
  }
  async function click(selector) {
    const el = 'document.querySelector(' + JSON.stringify(selector) + ')';
    await until(el);
    await evaluate(el + ".dispatchEvent(new MouseEvent('click', { bubbles: true }))");
  }
  async function navigate(url) {
    const loaded = new Promise(resolve => events.set('Page.loadEventFired', resolve));
    await cdp('Page.navigate', { url });
    await loaded;
  }
  async function reload() {
    const loaded = new Promise(resolve => events.set('Page.loadEventFired', resolve));
    await cdp('Page.reload');
    await loaded;
  }
  async function importFixture(backup) {
    const imported = new Promise(resolve => events.set('Page.loadEventFired', resolve));
    await evaluate(`(()=>{const t=new DataTransfer();t.items.add(new File([${JSON.stringify(JSON.stringify(backup))}],'rank.json'));const el=document.querySelector('input[type=file]');el.files=t.files;el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    await imported;
  }
  async function enter(word, openDefinition = false) {
    for (const char of word.toUpperCase()) await click('.letter-tile[aria-label$="' + char + '"]');
    await evaluate("document.querySelector('.btn-submit').focus({preventScroll:true})");
    if (openDefinition) {
      await evaluate("document.querySelector('.btn-submit').click(); document.querySelector('.found-word-button').click()");
    } else await click('.btn-submit');
  }
  async function screenshot(name) {
    if (!capture) return;
    await evaluate('document.fonts.ready.then(() => true)');
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name + '.png', proofs), Buffer.from(data, 'base64'));
  }
  const exportData = () => evaluate(`import('${base}src/storage/exportImport.ts').then(async m => (await m.exportToJson()).data)`);
  const order = () => evaluate("[...document.querySelectorAll('.letter-tile')].map(e=>e.ariaLabel)");
  const openGame = "document.querySelector('.play-page .word-input') && !document.querySelector('.personal-study, .rank-celebration')";
  const visiting = "document.querySelector('.personal-study .study-room') && document.querySelector('[inert][hidden] .play-page')";
  const dialog = "document.querySelector('.rank-celebration:modal')";
  if (capture) await mkdir(proofs, { recursive: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1.5, mobile: true });
  await navigate(base + '?rank-review');
  await until("document.querySelector('.study-link-count')");
  const ranks = await evaluate(`import('${base}src/lib/palabrariumRanks.ts').then(m=>m.palabrariumRanks.slice(1))`);
  const cases = [
    ['es','daily'], ['es','classic'], ['es','event'], ['es','exotic'], ['es','special'],
    ['ca','daily'], ['ca','classic'], ['ca','exotic'], ['ca','event'], ['ca','special'], ['es','daily'],
  ];
  cases.push(['es','classic'], ['ca','daily']);
  const offlineFixtures = [];
  let endRunChecks = 0;
  for (const [i, [lang, mode]] of cases.entries()) {
    const rank = ranks[i % ranks.length];
    await evaluate(`localStorage.setItem('app-language','${lang}')`);
    await navigate(base + '?rank-case=' + i);
    await until(`document.documentElement.lang === '${lang}' && document.querySelector('.study-link-count')`);
    const fixture = await evaluate(`import('${base}scripts/rankVisits.browser.ts').then(m=>m.rankFixture('${mode}',${rank.threshold},${i === 6}))`);
    if ((i === 10 || i === 12) && offline) offlineFixtures.push({ lang, target: fixture.target, backup: await evaluate(`import('${base}src/storage/exportImport.ts').then(m=>m.exportToJson())`) });
    if (mode === 'exotic') { await click('.menu-btn-exotic'); await click('.btn-start-exotic'); }
    else if (mode === 'daily') { await click('.menu-btn-daily'); await click('.btn-play-today'); }
    else if (mode === 'event') { await click('.menu-btn-events'); await click('.event-card-halloween'); await click('.btn-play-today'); }
    else {
      // Exercise browser history entries, including the legacy fixed-special route.
      await evaluate(`history.pushState(${JSON.stringify(fixture.route)}, ''); dispatchEvent(new PopStateEvent('popstate', {state:history.state}))`);
    }
    await until(openGame);
    assert.equal(await evaluate("document.querySelectorAll('.found-word-button').length"), fixture.count);
    if (mode === 'exotic') {
      await click('.btn-abilities-header');
      await evaluate("[...document.querySelectorAll('.ability-btn')].find(e=>e.innerText.includes('10 P') && !e.innerText.includes('160 P')).click()");
      await until("!document.querySelector('.abilities-panel')");
    } else await click('.btn-shuffle-inline');
    const letters = await order();
    await evaluate("if(document.querySelector('.base-stats')) document.querySelector('.base-stats').open=true; window.scrollTo(0,100); window.originalBoard=document.querySelector('.heptagram-svg'); true");
    await enter(fixture.target, i === 11);
    if (i === 11) {
      await until("document.querySelector('.definition-modal:modal')");
      await until("document.querySelectorAll('.found-word-button').length === " + (fixture.count + 1));
      assert.equal(await evaluate("document.querySelectorAll('dialog:modal').length"), 1);
      await click('.definition-modal .definition-close');
    }
    await until(dialog);
    assert.equal(await evaluate("document.querySelector('.rank-celebration .study-room').dataset.rank"), rank.id);
    assert.equal(await evaluate("document.querySelector('.rank-word-count').textContent.replace(/[^0-9]/g,'')"), String(rank.threshold));
    assert.equal(await evaluate("document.querySelector('.rank-celebration h2').textContent"), lang === 'ca' ? 'El teu Palabrarium creix!' : '¡Tu Palabrarium crece!');
    assert.ok(await evaluate("document.querySelector('.rank-celebration').contains(document.activeElement) && document.documentElement.scrollWidth <= innerWidth && document.querySelector('.paper-dialog-body').scrollWidth <= document.querySelector('dialog').clientWidth"));
    if (mode === 'event' || mode === 'exotic' || i === 6) assert.ok(await evaluate("document.querySelector('.rank-game-reward')?.textContent.length > 0"));
    if (await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")) {
      assert.equal(await evaluate("document.querySelector('.rank-celebration .study-room').getAnimations({subtree:true}).length"), 0);
    }
    if (i === 0 || i === 7 || i === 10) await screenshot(lang + '-rango-' + rank.threshold);

    const afterWord = await exportData();
    assert.equal(afterWord.discoveries.length, rank.threshold);
    if (mode === 'exotic') {
      assert.equal(afterWord.exoticsRunState.xpEarned, 90);
      assert.equal(afterWord.exoticsRunState.doublePointsRemaining, 2);
      assert.equal(afterWord.exoticsRunState.streak10Count, 1);
      assert.ok(afterWord.exoticsRunState.scorePoints >= 700);
    }
    if (i >= ranks.length) {
      if (i === ranks.length) {
        await click('.rank-celebration button:not(.confirm-action)');
        await until("document.querySelector('.play-page').contains(document.activeElement)");
      } else await reload(); // Closing a document with the congratulation open never replays it.
      await until(openGame);
      assert.deepEqual(await order(), letters);
    } else if (i === 0) {
      await cdp('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', windowsVirtualKeyCode:27 });
      await cdp('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', windowsVirtualKeyCode:27 });
      await until(openGame);
      await until("document.activeElement?.classList.contains('btn-submit')");
      await enter(fixture.target);
      assert.equal(await evaluate("!!document.querySelector('.rank-celebration')"), false);
      await reload();
      await until(openGame);
    } else {
      const expectedScroll = await evaluate('history.state.studyReturn.scroll');
      await click('.rank-celebration .confirm-action');
      await until(visiting);
      await until("document.activeElement === document.querySelector('.personal-study .top-bar-btn-left')");
      assert.ok(await evaluate("!!document.querySelector('[inert][hidden] .word-input') && !document.querySelector('.rank-celebration')"));
      await evaluate("document.querySelector('[inert] .btn-submit').focus()");
      assert.ok(await evaluate("document.querySelector('.personal-study').contains(document.activeElement)"));
      if (i === 10) await screenshot('es-visita-desde-diario');
      const live = i !== 2 && i !== 3 && i !== 5;
      if (i === 5) {
        // Advance the clock before the fresh document hydrates the pinned daily date.
        const { identifier } = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `const OriginalDate=Date;window.Date=class extends OriginalDate{constructor(...a){super(...(a.length?a:[OriginalDate.now()+86400000]))}static now(){return OriginalDate.now()+86400000}}` });
        await reload();
        await until(visiting);
        await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier });
        assert.notEqual(await evaluate(`import('${base}src/lib/dailySession.ts').then(m=>m.getDailyKey())`), fixture.date);
      } else if (!live) { await reload(); await until(visiting); }
      if (i % 2) await evaluate('history.back()'); else await click('.personal-study .top-bar-btn-left');
      await until(openGame);
      assert.deepEqual(await order(), letters);
      assert.equal(await evaluate('window.scrollY'), expectedScroll);
      if (live) assert.equal(await evaluate("window.originalBoard === document.querySelector('.heptagram-svg')"), true);
      assert.equal(await evaluate("document.querySelector('.base-stats')?.open ?? true"), true);
      if (mode === 'event') assert.ok(await evaluate("!!document.querySelector('.event-gift-button')"));
      if (mode === 'daily') assert.equal(await evaluate('history.state.dailyDateKey'), fixture.date);
      if (i === 10) await screenshot('es-diario-reanudado');
      if (i === 1) {
        await evaluate('history.forward()'); await until(visiting);
        await evaluate('history.back()'); await until(openGame);
      }
    }
    assert.deepEqual(await exportData(), afterWord);
    if (mode === 'exotic') {
      const expectedPoints = afterWord.exoticsRunState.scorePoints + ' P';
      const checkSummary = async () => {
        await click('.btn-end-run');
        const message = await evaluate("document.querySelector('.confirmation-message').textContent");
        assert.ok(message.includes(expectedPoints) && message.includes(String(fixture.count + 1)));
        assert.doesNotMatch(message, /\b(?:XP|experiencia|experiència|nivel|nivell)\b|\{\d+\}/iu);
      };
      await checkSummary();
      await click('dialog button:not(.confirm-action)');
      assert.deepEqual(await exportData(), afterWord);
      await click('.play-page .top-bar-btn-left');
      await checkSummary();
      if (lang === 'es') {
        await click('dialog button:not(.confirm-action)');
        await click('.btn-start-exotic'); await until(openGame);
        await checkSummary();
      }
      await click('dialog .confirm-action');
      await until("document.querySelector('.exotic-menu') && !document.querySelector('.btn-end-run')");
      assert.deepEqual(await exportData(), { ...afterWord, exoticsRunState: null });
      endRunChecks++;
      console.log('PASS Exotic summaries, cancel and finish preserve collection and historical player fields · ' + lang);
    }
    console.log('PASS Rank ' + rank.threshold + ' · ' + lang + ' · ' + mode + ' · board order, discoveries and rewards');
  }

  if (offline) {
    // Restore the pre-threshold fixture via Settings, then play the final word entirely offline.
    const diagnostics = [];
    const previousConsole = events.get('Runtime.consoleAPICalled');
    const previousException = events.get('Runtime.exceptionThrown');
    events.set('Runtime.consoleAPICalled', event => {
      previousConsole?.(event);
      if (['warning', 'error'].includes(event.type)) diagnostics.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
    });
    events.set('Runtime.exceptionThrown', event => {
      previousException?.(event);
      diagnostics.push(event.exceptionDetails.exception?.description ?? event.exceptionDetails.text);
    });
    const previousBuild = process.env.PALABRARIUM_PREVIOUS_DIST;
    const serve = (outDir, port) => preview({ logLevel:'error', build:{ outDir }, preview:{ host:'127.0.0.1', port, strictPort:true, open:false } });
    let server = await serve(previousBuild || 'dist', 0);
    const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/heptagramas/';
    const network = offline => cdp('Network.emulateNetworkConditions', { offline, latency:0, downloadThroughput:-1, uploadThroughput:-1 });
    try {
      for (const offlineFixture of offlineFixtures) {
        await navigate(url);
        await evaluate("localStorage.setItem('app-language'," + JSON.stringify(offlineFixture.lang) + ")");
        await reload();
        await until("document.documentElement.lang === " + JSON.stringify(offlineFixture.lang));
        await until("!!document.querySelector('.study-link-count')");
        await evaluate('navigator.serviceWorker.ready.then(()=>true)');
        await click('.menu-btn-settings');
        await until("document.querySelector('input[type=file]')");
        await importFixture(offlineFixture.backup);
        if (previousBuild && offlineFixture.lang === 'es') {
          // Exercise the real prior bundle and service worker before replacing the files at the same origin.
          await click('.menu-btn-daily'); await click('.btn-play-today'); await until(openGame);
          await enter(offlineFixture.target); await until(dialog);
          await click('.rank-celebration .confirm-action'); await until(visiting);
          const readStores = () => evaluate(`(async () => {
            const db = await new Promise((ok, fail) => {const r=indexedDB.open('heptagramas-db');r.onsuccess=()=>ok(r.result);r.onerror=fail});
            try {
              const names=Array.from(db.objectStoreNames), tx=db.transaction(names);
              return await Promise.all(names.map(n=>new Promise((ok,fail)=>{const r=tx.objectStore(n).getAll();r.onsuccess=()=>ok(r.result);r.onerror=fail})));
            } finally {db.close()}
          })()`);
          const previousData = await readStores();
          const script = "document.querySelector('script[type=module][src]').getAttribute('src')";
          const previousScript = await evaluate(script);
          const nextHtml = await readFile(path.resolve('dist/index.html'), 'utf8');
          assert.ok(!nextHtml.includes(previousScript), 'Use a distinct previous production build');
          const port = server.httpServer.address().port;
          await server.close();
          server = await serve('dist', port);
          const activated = new Promise(resolve => events.set('Page.loadEventFired', resolve));
          await evaluate("void navigator.serviceWorker.getRegistration().then(r=>r.update())");
          await activated;
          await until(visiting);
          assert.notEqual(await evaluate(script), previousScript);
          assert.deepEqual(await readStores(), previousData);
          await click('.personal-study .top-bar-btn-left'); await until(openGame);
          assert.equal(await evaluate("document.querySelectorAll('.found-word-button').length"), 2);
          console.log('PASS Actual PWA update from previous worker during a study visit preserves every IndexedDB record and returns to the daily board');
          // Repeat the independent offline crossing from the original backup.
          await navigate(url + '?after-update');
          await click('.menu-btn-settings');
          await until("document.querySelector('input[type=file]')");
          await importFixture(offlineFixture.backup);
        }
        await click('.study-link'); await until("document.querySelector('#study-rank')");
        await click('.personal-study .top-bar-btn-left');
        await until("document.querySelector('.home-footer')");
        await cdp('Network.enable'); await network(true);
        await click('.menu-btn-daily'); await click('.btn-play-today');
        await until(openGame);
        await click('.btn-shuffle-inline');
        const letters = await order();
        await enter(offlineFixture.target); await until(dialog);
        await click('.rank-celebration .confirm-action'); await until(visiting);
        const { identifier } = await cdp('Page.addScriptToEvaluateOnNewDocument', { source:"Object.defineProperty(navigator,'standalone',{value:true})" });
        await navigate('about:blank');
        await cdp('Page.resetNavigationHistory');
        await navigate(url);
        await until(visiting);
        assert.equal(await evaluate('navigator.onLine'), false);
        await click('.personal-study .top-bar-btn-left'); await until(openGame);
        assert.deepEqual(await order(), letters);
        assert.equal(await evaluate("document.querySelectorAll('.found-word-button').length"), 2);
        await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier });
        await network(false);
        console.log('PASS Production offline promotion · ' + offlineFixture.lang + ' · import navigation and standalone cold launch with fresh document and empty history');
      }
      assert.deepEqual(diagnostics, [], 'Production console during the update and offline games');
    } finally {
      events.set('Runtime.consoleAPICalled', previousConsole);
      events.set('Runtime.exceptionThrown', previousException);
      await network(false);
      await server.close();
    }
  }
  return cases.length + endRunChecks + offlineFixtures.length + Number(offline && Boolean(process.env.PALABRARIUM_PREVIOUS_DIST));
}
