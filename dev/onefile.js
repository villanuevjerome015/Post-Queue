// Builds one HTML file with sample data and no server, to click through before going live.
import { readFile, writeFile } from 'node:fs/promises';
import { addDays, todayIn } from '../public/logic.js';

const read = (f) => readFile(new URL(`../public/${f}`, import.meta.url), 'utf8');
const t = todayIn();
const v = (id, o) => ({ id, u: 1, channelId: 'c1', time: '18:00', status: 'ready', caption: '', hashtags: '#sample #demo', overrides: {}, posted: {}, ...o });
const sample = {
  channels: [
    { id: 'c1', u: 1, name: 'Sample Stories', platforms: ['youtube', 'instagram', 'tiktok'], handles: {} },
    { id: 'c2', u: 1, name: 'Demo Channel', platforms: ['youtube', 'instagram'], handles: {} },
  ],
  videos: [
    v('v1', { title: 'Sample video: the lost jeepney', date: t, caption: 'A made-up story for the demo.', posted: { youtube: 'x' } }),
    v('v2', { title: 'Demo video: five quick tips', channelId: 'c2', date: addDays(t, -1), caption: 'Demo caption.' }),
    v('v3', { title: 'Sample video: market day', date: addDays(t, 1), status: 'edited' }),
    v('v4', { title: 'Sample video: rainy season', date: addDays(t, 3), status: 'idea' }),
  ],
  tagsets: [{ id: 't1', u: 1, name: 'Demo set', tags: '#shorts #cartoon #demo' }],
};
const strip = (js) => js.replace(/^import .*$/gm, '').replace(/^export /gm, '');
const script = `globalThis.PQ_TRIAL=${JSON.stringify(sample)};\n(() => {\n${strip(await read('logic.js'))}\n${strip(await read('app.js'))}\n})();`;
const html = (await read('index.html'))
  .replace('<link rel="manifest" href="/app.webmanifest">\n', '')
  .replace('<link rel="stylesheet" href="/style.css">', `<style>${await read('style.css')}</style>`)
  .replace('<script type="module" src="/app.js"></script>\n', '')
  .replace('</body>', () => `<script>${script.replaceAll('</script', '<\\/script')}</script>\n</body>`);
await writeFile(process.argv[2] || 'trial.html', html);
