import assert from 'node:assert/strict';
import { preview } from 'vite';

// Use a separate origin so development cannot unregister the production worker.
export async function testStudyRoomOffline({ cdp, events, evaluate, until, click, reload, base }) {
  const backup = await evaluate(`import('${base}src/storage/exportImport.ts').then(m => m.exportToJson())`);
  const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 0, open: false } });
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/heptagramas/';
  const network = offline => cdp('Network.emulateNetworkConditions', {
    offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
  });
  try {
    await cdp('Page.navigate', { url });
    await until("document.querySelector('.study-link-count') !== null && location.href === " + JSON.stringify(url));
    await evaluate('navigator.serviceWorker.ready.then(() => true)');
    await click('.menu-btn-settings');
    await until("document.querySelector('input[type=file]') !== null");
    const imported = new Promise(resolve => events.set('Page.loadEventFired', resolve));
    await evaluate(`(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([${JSON.stringify(JSON.stringify(backup))}], 'estudio.json', {type:'application/json'}));
      const input = document.querySelector('input[type=file]');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', {bubbles:true}));
    })()`);
    await imported;
    await until("document.querySelector('.settings-menu, .study-link') !== null");
    if (await evaluate("!!document.querySelector('.settings-menu')")) await click('.settings-menu .top-bar-btn-left');
    await click('.study-link');
    await until("!!navigator.serviceWorker.controller && document.querySelector('.study-room')?.dataset.rank === 'archivist'");
    const stats = () => evaluate("[...document.querySelectorAll('.study-counts dd')].map(e => e.textContent)");
    const onlineCounts = await stats();
    await cdp('Network.enable');
    await network(true);
    await reload();
    await until("document.querySelector('.study-room')?.dataset.rank === 'archivist'");
    assert.equal(await evaluate('navigator.onLine'), false);
    assert.ok(await evaluate("performance.getEntriesByType('navigation')[0].workerStart > 0"));
    assert.deepEqual(await stats(), onlineCounts);
    // The photographed layers depend on the Home plate even when this route opens offline.
    const plateSize = await evaluate(`(async () => {
      const source = document.querySelector('.study-room image').getAttribute('href');
      const response = await fetch(source, { cache: 'reload' });
      if (!response.ok) throw Error('Missing offline room illustration');
      const bitmap = await createImageBitmap(await response.blob());
      const size = [bitmap.width, bitmap.height];
      bitmap.close();
      return size;
    })()`);
    assert.deepEqual(plateSize, [1280, 600]);
    // Cold-open Home offline as a separate visit after restoring the imported route.
    await cdp('Page.navigate', { url: url + '?offline-study' });
    await click('.home-footer button[aria-label="Catalán"]');
    await click('.confirm-action');
    await until("document.documentElement.lang === 'ca' && !document.querySelector('.edition-opening') && document.querySelector('.study-link-count')?.textContent === '0 paraules diferents'");
    await click('.study-link');
    await until("document.querySelector('.study-room')?.dataset.rank === 'apprentice'");
    assert.deepEqual(await stats(), ['0', '0']);
    console.log('PASS Production PWA: full Spanish room and counts after offline reload, Catalan first room opened offline');
  } finally {
    await network(false);
    await server.close();
  }
}
