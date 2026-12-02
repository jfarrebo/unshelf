// Genera les portades dels llibres de demostració (PNG 480 × 624, la proporció de <app-book-cover>).
//
// Són portades pròpies, sense drets de tercers: títol i autoria amb Libre Franklin sobre un fons
// de la paleta d'Unshelf. La llista de llibres i el nom de cada fitxer surten del mateix seeder
// (DemoCatalogSeeder::BOOKS i coverFile), així no es poden desquadrar.
//
// Ús (des de l'arrel del projecte, amb l'entorn de Docker en marxa i Chrome instal·lat):
//   node scripts/demo-covers/generate.mjs ["C:/Program Files/Google/Chrome/Application/chrome.exe"]
// Resultat: backend/database/seeders/demo-covers/*.png (es pugen al repositori).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '../..');
const chromePath = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const outDir = join(root, 'backend/database/seeders/demo-covers');
const fonts = join(root, 'frontend/node_modules/@fontsource/libre-franklin/files');
const W = 480;
const H = 624;

// Paleta d'Unshelf (tokens de Figma): fons, text i detall, amb contrast suficient
const PALETTES = [
  { bg: '#2D4A7A', fg: '#FFFFFF', accent: '#F6C59B' }, // blau principal
  { bg: '#F6C59B', fg: '#1C2230', accent: '#2D4A7A' }, // préssec, sempre amb text fosc
  { bg: '#1C2230', fg: '#FFFFFF', accent: '#F6C59B' }, // text (gairebé negre)
  { bg: '#1F5335', fg: '#FFFFFF', accent: '#E8F1EB' }, // verd d'èxit
  { bg: '#E8EBF0', fg: '#1C2230', accent: '#2D4A7A' }, // fons d'informació
  { bg: '#E8F1EB', fg: '#1F5335', accent: '#1F5335' }, // fons d'èxit
];

// 1. Llibres i noms de fitxer, del seeder (contenidor «app» de desenvolupament)
const books = JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'app', 'php', '-r',
  'require "vendor/autoload.php"; use Database\\Seeders\\DemoCatalogSeeder as D; ' +
  'echo json_encode(array_map(fn ($b) => ["title" => $b[0], "author" => $b[1], "file" => D::coverFile($b[0])], D::BOOKS));',
], { cwd: root, encoding: 'utf8' }));

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fontFace = (weight) => ['latin', 'latin-ext'].map((subset) => `
  @font-face { font-family: 'Libre Franklin'; font-weight: ${weight}; font-display: block;
    src: url('${pathToFileURL(join(fonts, `libre-franklin-${subset}-${weight}-normal.woff2`))}') format('woff2'); }`).join('');

const html = ({ title, author }, { bg, fg, accent }) => `<!doctype html><html lang="ca"><head><meta charset="utf-8"><style>
  ${fontFace(400)}${fontFace(600)}${fontFace(700)}
  * { margin: 0; box-sizing: border-box; }
  body { width: ${W}px; height: ${H}px; background: ${bg}; color: ${fg}; font-family: 'Libre Franklin', sans-serif; }
  .cover { position: absolute; inset: 24px; border: 2px solid ${accent}; padding: 40px 34px 36px;
           display: flex; flex-direction: column; align-items: center; text-align: center; }
  .author { font-weight: 600; font-size: 21px; letter-spacing: 0.14em; text-transform: uppercase; }
  .title-box { flex: 1; display: flex; align-items: center; width: 100%; overflow: hidden; }
  .title { width: 100%; font-weight: 700; line-height: 1.08; overflow-wrap: break-word; hyphens: manual; }
  .rule { width: 64px; height: 4px; background: ${accent}; }
</style></head><body><div class="cover">
  <p class="author">${escape(author)}</p>
  <div class="title-box"><h1 class="title">${escape(title)}</h1></div>
  <div class="rule"></div>
</div></body></html>`;

// 2. Chrome headless
const profile = mkdtempSync(join(tmpdir(), 'unshelf-covers-'));
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=9340', `--user-data-dir=${profile}`,
  '--allow-file-access-from-files', `--window-size=${W},${H}`, 'about:blank']);
await new Promise((r) => setTimeout(r, 2500));
const page = (await (await fetch('http://127.0.0.1:9340/json')).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

// 3. Una portada per llibre: el títol es fa tan gran com hi càpiga (de 66 px a 30 px)
mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'unshelf-covers-html-'));
for (const [i, book] of books.entries()) {
  const file = join(work, `cover-${i}.html`);
  writeFileSync(file, html(book, PALETTES[i % PALETTES.length]));
  await send('Page.navigate', { url: pathToFileURL(file).href });
  await new Promise((r) => setTimeout(r, 400));
  const size = await ev(`(async () => {
    await document.fonts.ready;
    const box = document.querySelector('.title-box'), title = document.querySelector('.title');
    let size = 66;
    title.style.fontSize = size + 'px';
    while (size > 30 && (title.scrollHeight > box.clientHeight || title.scrollWidth > box.clientWidth)) {
      size -= 2;
      title.style.fontSize = size + 'px';
    }
    return size;
  })()`);
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
  writeFileSync(join(outDir, book.file), Buffer.from(shot.data, 'base64'));
  console.log(`${book.file.padEnd(36)} títol a ${size} px`);
}

ws.close();
chrome.kill();
console.log(`${books.length} portades a ${outDir}`);
process.exit(0);
