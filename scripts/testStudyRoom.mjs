import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const directory = new URL('../design/estudio/revision-inicio/', import.meta.url);

async function save(name, base64) {
  await writeFile(new URL(name + '.png', directory), Buffer.from(base64, 'base64'));
}

// Rasterize an independent copy of the actual SVG at print resolution, in its still pose.
async function illustrate(svg, width) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = width * 5 / 8;
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}

async function makeSheet(rooms) {
  const canvas = document.createElement('canvas');
  canvas.width = 1664;
  canvas.height = 1778;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#f2e7d0';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = '#30483d';
  pen.font = '54px Georgia, serif';
  pen.fillText('Mi Palabrarium', 40, 76);
  pen.fillStyle = '#685940';
  pen.textAlign = 'right';
  pen.font = 'italic 26px Georgia, serif';
  pen.fillText('El estudio a través de sus doce rangos', 1624, 71);
  pen.textAlign = 'left';
  pen.fillStyle = '#ac9978';
  pen.fillRect(40, 99, 1584, 2);
  for (const [i, room] of rooms.entries()) {
    const x = 40 + (i % 3) * 536, y = 130 + Math.floor(i / 3) * 409;
    const image = new Image();
    image.src = 'data:image/png;base64,' + room.image;
    await image.decode();
    pen.drawImage(image, x, y, 512, 320);
    pen.strokeStyle = '#87765a';
    pen.strokeRect(x, y, 512, 320);
    pen.fillStyle = '#9b593e';
    pen.font = 'bold 22px Georgia, serif';
    pen.fillText(String(i + 1).padStart(2, '0'), x, y + 352);
    pen.fillStyle = '#30483d';
    pen.font = '26px Georgia, serif';
    pen.fillText(room.title, x + 44, y + 352);
    pen.fillStyle = '#665b49';
    pen.font = '19px Georgia, serif';
    pen.fillText(room.threshold.toLocaleString('es') + ' palabras distintas', x + 44, y + 381);
  }
  return canvas.toDataURL('image/png').split(',')[1];
}

export async function testStudyRoom({ cdp, evaluate, until, seedHistory, ranks, capture }) {
  const rooms = [];
  if (capture) await mkdir(directory, { recursive: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
  for (const [index, { threshold, id }] of ranks.entries()) {
    await seedHistory(threshold, 0);
    await until(`document.querySelector('.study-room')?.dataset.rank === '${id}'`);
    const state = await evaluate(`(() => {
      const room = document.querySelector('.study-room');
      return {
        layers: [...room.querySelectorAll('[data-layer]')].map(g => g.dataset.layer).sort(),
        title: document.querySelector('#study-rank').textContent,
        stats: [...document.querySelectorAll('.study-counts dd')].map(el => Number(el.textContent.replace(/[^0-9]/g, ''))),
        animations: room.getAnimations({subtree:true}).map(a => a.animationName).sort(),
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      };
    })()`);
    assert.deepEqual(state.layers, ranks.slice(0, index + 1).map(r => r.id).sort());
    assert.deepEqual(state.stats, [threshold, threshold]);
    const animations = [];
    if (!state.reduced && index >= 3) animations.push('study-flames', 'study-firelight');
    if (!state.reduced && index >= 5) animations.push('study-steam-rise');
    assert.deepEqual(state.animations, animations.sort());
    if (capture) {
      const svg = await evaluate(`(async () => {
        const copy = document.querySelector('.study-room').cloneNode(true);
        // A standalone SVG image cannot load network subresources while being rasterized.
        for (const image of copy.querySelectorAll('image[href]')) {
          const response = await fetch(image.getAttribute('href'));
          if (!response.ok) throw Error('Could not load the Home illustration for the proof');
          const blob = await response.blob();
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          image.setAttribute('href', data);
        }
        copy.setAttribute('width', '1024'); copy.setAttribute('height', '640');
        return new XMLSerializer().serializeToString(copy);
      })()`);
      const image = await evaluate('(' + illustrate.toString() + ')(' + JSON.stringify(svg) + ', 1024)');
      rooms.push({ image, title: state.title, threshold });
      if (threshold === 0 || threshold === 5000) await save('estudio-' + threshold, image);
      if (threshold === 0 || threshold === 5000) {
        await evaluate('document.fonts.ready');
        const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: 390, height: await evaluate('Math.max(innerHeight, document.documentElement.scrollHeight)'), scale: 1 } });
        await save('movil-' + threshold, data);
      }
    }
  }
  if (capture) await save('doce-rangos', await evaluate('(' + makeSheet.toString() + ')(' + JSON.stringify(rooms) + ')'));
  console.log('PASS Twelve cumulative rooms on imported histories, exact layers, animation eligibility and unchanged distinct/total counts');
  // Sample the busiest scene, after settling: no animation may trigger layout.
  await cdp('Performance.enable');
  const metrics = async () => Object.fromEntries((await cdp('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await evaluate('document.fonts.ready.then(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))))');
  const before = await metrics();
  const frames = await evaluate(`new Promise(resolve => {
    const intervals = [];
    let last;
    function frame(t) {
      if (last !== undefined) intervals.push(t - last);
      last = t;
      if (intervals.length < 60) requestAnimationFrame(frame);
      else resolve(intervals.sort((a,b) => a-b)[30]);
    }
    requestAnimationFrame(frame);
  })`);
  const after = await metrics();
  assert.equal(after.LayoutCount, before.LayoutCount, 'Animation must not reflow the screen');
  console.log('PASS Final room at 390px, 60 frames with zero layouts; median frame interval ' + frames.toFixed(1) + ' ms');
  return 2;
}
