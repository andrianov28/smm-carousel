/**
 * Генерация картинки через Kie.ai.
 *
 *   node scripts/kie-image.mjs "<промпт>" "<out.png>" [refUrl ...]
 *
 * Ключ: KIE_AI_API_KEY в окружении или в ~/.vibe/.env.
 * Без референсов – text-to-image, с референсами – image-to-image.
 * Модель: gpt-image-2, 4:5, 1K. Ссылка на результат живёт 24 часа.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [, , prompt, outArg, ...refs] = process.argv;
if (!prompt || !outArg) {
  console.error('usage: node scripts/kie-image.mjs "<prompt>" "<out.png>" [refUrl ...]');
  process.exit(1);
}

function readKey() {
  if (process.env.KIE_AI_API_KEY) return process.env.KIE_AI_API_KEY.trim();
  const envPath = path.join(os.homedir(), '.vibe', '.env');
  if (fs.existsSync(envPath)) {
    const text = fs.readFileSync(envPath, 'utf8');
    const m = text.match(/KIE_AI_API_KEY\s*=\s*(.+)/);
    if (m) return m[1].trim().replace(/^['"]|['"]$/g, '');
  }
  return null;
}

const key = readKey();
if (!key) {
  console.error('Нет ключа KIE_AI_API_KEY. Добавьте его в окружение или ~/.vibe/.env.');
  process.exit(1);
}

const model = refs.length ? 'gpt-image-2-image-to-image' : 'gpt-image-2-text-to-image';
const input = { prompt, aspect_ratio: '4:5', resolution: '1K' };
if (refs.length) input.input_urls = refs;

const create = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model, input })
});
const created = await create.json().catch(() => ({}));
if (!create.ok || !created?.data?.taskId) {
  console.error('Kie не принял задачу:', create.status, created?.msg || JSON.stringify(created).slice(0, 500));
  process.exit(1);
}
const taskId = created.data.taskId;
console.log('task', taskId, 'model', model);

let resultUrl = null;
for (let i = 0; i < 90; i++) {
  await new Promise(r => setTimeout(r, 2000));
  const res = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, {
    headers: { Authorization: `Bearer ${key}` }
  });
  const json = await res.json().catch(() => ({}));
  const data = json.data || {};
  const state = data.state;
  if (state === 'success') {
    let parsed = {};
    try { parsed = JSON.parse(data.resultJson || '{}'); } catch {}
    resultUrl = parsed.resultUrls?.[0] || parsed.result_url || parsed.url;
    if (!resultUrl) {
      console.error('Нет ссылки в ответе:', JSON.stringify(data).slice(0, 600));
      process.exit(1);
    }
    break;
  }
  if (state === 'fail') {
    console.error('Задача не выполнилась:', data.failMsg || data.msg || JSON.stringify(data).slice(0, 600));
    process.exit(1);
  }
  if (i % 5 === 0) console.log('state', state || 'unknown');
}
if (!resultUrl) {
  console.error('Таймаут.');
  process.exit(1);
}

const img = await fetch(resultUrl);
if (!img.ok) {
  console.error('Не скачалась картинка:', img.status);
  process.exit(1);
}
const buf = Buffer.from(await img.arrayBuffer());
const out = path.resolve(outArg);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buf);
console.log('saved', out, Math.round(buf.length / 1024) + ' KB');
console.log('resultUrl', resultUrl);
