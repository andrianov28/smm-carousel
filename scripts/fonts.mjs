/**
 * Скачивает Inter и Inter Tight в папку fonts/.
 *
 *   node scripts/fonts.mjs
 *   node scripts/fonts.mjs ./templates/fonts
 *
 * Шрифты распространяются по лицензии SIL Open Font License.
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || 'fonts');
fs.mkdirSync(dir, { recursive: true });

const files = [
  ['Inter.ttf', 'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf'],
  ['InterTight.ttf', 'https://raw.githubusercontent.com/google/fonts/main/ofl/intertight/InterTight%5Bwght%5D.ttf']
];

for (const [name, url] of files) {
  const out = path.join(dir, name);
  if (fs.existsSync(out)) {
    console.log('уже есть', out);
    continue;
  }
  console.log('качаю', name);
  const res = await fetch(url);
  if (!res.ok) {
    console.error('не скачалось', name, res.status);
    process.exit(1);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(out, buf);
  console.log('saved', out, Math.round(buf.length / 1024) + ' KB');
}
console.log('Готово. Шрифты в', dir);
