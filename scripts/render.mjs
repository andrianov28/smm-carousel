/**
 * Рендер карточек из HTML в PNG.
 *
 *   node scripts/render.mjs cards.html slides 6
 *
 * HTML должен уметь показывать одну карточку по хэшу: cards.html#1, #2, ...
 * Скрипт ищет Chrome/Edge, снимает 1080×1350 и складывает 01.png, 02.png...
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const [, , htmlArg, outArg, countArg] = process.argv;
if (!htmlArg || !outArg) {
  console.error('usage: node scripts/render.mjs <cards.html> <out-dir> [count]');
  process.exit(1);
}

const html = path.resolve(htmlArg);
const outDir = path.resolve(outArg);
const count = Number(countArg || 6);
if (!fs.existsSync(html)) {
  console.error('HTML не найден:', html);
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

function findChrome() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    candidates.push(
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
    );
  } else {
    candidates.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  }
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

const chrome = findChrome();
if (!chrome) {
  console.error('Chrome не найден. Укажите CHROME_PATH.');
  process.exit(1);
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-carousel-'));
const base = pathToFileURL(html).href;

for (let n = 1; n <= count; n++) {
  const out = path.join(outDir, String(n).padStart(2, '0') + '.png');
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--user-data-dir=' + profile,
    '--force-device-scale-factor=1',
    '--window-size=1080,1350',
    '--screenshot=' + out,
    base + '#' + n
  ];
  const r = spawnSync(chrome, args, { encoding: 'utf8' });
  if (r.error) {
    console.error('Chrome error:', r.error.message);
    process.exit(1);
  }
  if (!fs.existsSync(out)) {
    console.error('Не сохранилось:', out);
    if (r.stderr) console.error(r.stderr.slice(0, 500));
    process.exit(1);
  }
  console.log('saved', out);
}

fs.rmSync(profile, { recursive: true, force: true });
console.log('Готово:', count, 'карточек в', outDir);
