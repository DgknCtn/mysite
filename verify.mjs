// Siteyi yerelde sunar, kurulu Chrome'da test eder. Bağımlılık yok: `node verify.mjs`
// Ekran görüntüleri .preview/ klasörüne yazılır. Farklı tarayıcı için CHROME=/yol/chrome.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const chromePath = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const site = import.meta.dirname;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.pdf': 'application/pdf' };
const posts = [];

// GitHub Pages gibi /mysite/ altında sunar. /endpoint sayfası formu doğrudan gönderim modunda açar.
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST') {
    let body = '';
    for await (const chunk of req) body += chunk;
    posts.push(body);
    return res.writeHead(path.endsWith('/fail') ? 500 : 200).end('{}');
  }
  const mode = path.match(/^\/mysite\/endpoint-(ok|fail)$/)?.[1];
  const file = mode || path === '/mysite/' ? 'index.html' : normalize(path.replace('/mysite/', ''));
  try {
    if (!path.startsWith('/mysite/') || file.startsWith('..')) throw 0;
    let data = await readFile(join(site, file));
    if (mode) data = data.toString().replace('data-endpoint=""', `data-endpoint="/api/${mode}"`);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(data);
  } catch {
    res.writeHead(404, { 'content-type': types['.html'] }).end(await readFile(join(site, '404.html')));
  }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const profile = await mkdtemp(join(tmpdir(), 'site-verify-'));
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((resolve, reject) => {
  let log = '';
  chrome.stderr.on('data', (d) => { log += d; const m = log.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
  chrome.once('error', reject);
  setTimeout(() => reject(new Error('Chrome açılmadı')), 20000).unref();
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0;
const pending = new Map();
const errors = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  pending.set(++id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

async function open(path, { width = 1280, height = 900, theme = 'light', js = true } = {}) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (m, p) => send(m, p, sessionId);
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (!js) await cdp('Emulation.setScriptExecutionDisabled', { value: true });
  await cdp('Page.navigate', { url: base + path });
  const evaluate = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`location.href !== 'about:blank' && document.readyState === 'complete'`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (js) await evaluate('document.fonts.ready.then(() => 1)');
  const shot = async (name) => {
    const { data } = await cdp('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: await evaluate('document.documentElement.scrollHeight'), scale: 1 } });
    await writeFile(join(site, '.preview', `${name}.png`), Buffer.from(data, 'base64'));
  };
  return { evaluate, shot, cdp };
}

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'HATA'} ${name}${ok ? '' : ` ${JSON.stringify(detail)}`}`); };

// Metinlerin WCAG AA kontrastı: canvas her CSS rengini RGB'ye çevirir.
const contrast = `(() => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0,0,1,1); ctx.fillStyle = c; ctx.fillRect(0,0,1,1); return [...ctx.getImageData(0,0,1,1).data]; };
  const lum = (c) => c.slice(0,3).map(v => (v/=255) <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((s,v,i) => s + v*[.2126,.7152,.0722][i], 0);
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || !el.checkVisibility()) continue;
    if (['SCRIPT','STYLE'].includes(el.tagName)) continue;
    let p = el, bg; do { bg = rgba(getComputedStyle(p).backgroundColor); p = p.parentElement; } while (bg[3] < 250 && p);
    const s = getComputedStyle(el), a = lum(rgba(s.color)), b = lum(bg);
    const ratio = (Math.max(a,b)+.05)/(Math.min(a,b)+.05), size = parseFloat(s.fontSize);
    if (ratio < (size >= 24 ? 3 : 4.5)) bad.push([el.tagName, el.textContent.trim().slice(0,30), +ratio.toFixed(2)]);
    if (size < 14) bad.push([el.tagName, el.textContent.trim().slice(0,30), size + 'px']);
  }
  return bad;
})()`;

const layouts = [[1440, 'light'], [1280, 'dark'], [768, 'light'], [390, 'light'], [390, 'dark'], [320, 'light']].map(async ([width, theme]) => {
  const page = await open('/mysite/', { width, theme });
  const label = `${width}px ${theme}`;
  const wide = await page.evaluate(`[...document.querySelectorAll('body *')].filter(e => e.checkVisibility() && !e.matches('.trap,.skip') && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.tagName + '.' + e.className)`);
  check(`${label}: yatay taşma yok`, !wide.length && await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), wide);
  const bad = await page.evaluate(contrast);
  check(`${label}: kontrast ve yazı boyutu`, !bad.length, bad);
  await page.shot(`${width}-${theme}`);
});

const structure = (async () => {
  const page = await open('/mysite/');
  const broken = await page.evaluate(`[...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => !document.querySelector(h))`);
  check('sayfa içi bağlantılar', !broken.length, broken);
  const missing = await page.evaluate(`Promise.all([...document.querySelectorAll('[src],link[rel=icon],link[href="style.css"],a[download]')].map(async e => { const u = e.src || e.href; return (await fetch(u)).ok ? null : u; })).then(r => r.filter(Boolean))`);
  check('yerel dosyalar', !missing.length, missing);
  const og = await page.evaluate(`fetch(document.querySelector('[property="og:image"]').content.replace(/^https:\\/\\/[^/]+/, location.origin)).then(r => r.ok)`);
  check('paylaşım görseli', og);
  check('yapısal veri', await page.evaluate(`JSON.parse(document.querySelector('[type="application/ld+json"]').textContent).name === 'Doğukan Çetin'`));
  check('tek h1, yinelenen id yok', await page.evaluate(`document.querySelectorAll('h1').length === 1 && new Set([...document.querySelectorAll('[id]')].map(e => e.id)).size === document.querySelectorAll('[id]').length`));
  check('yazı tipi yüklendi', await page.evaluate(`document.fonts.check('16px Archivo') && [...document.fonts].some(f => f.family.includes('Archivo') && f.status === 'loaded')`));
  const theme = await page.evaluate(`(() => { const b = document.querySelector('[data-theme-toggle]'); const c = () => getComputedStyle(document.body).backgroundColor; const before = c(); b.click(); return [before !== c(), b.getAttribute('aria-pressed'), localStorage.getItem('theme')]; })()`);
  check('tema düğmesi', theme[0] && theme[1] === 'true' && theme[2] === 'dark', theme);
  const empty = await page.evaluate(`(() => { document.querySelector('form').requestSubmit(); return [document.activeElement.id, document.getElementById('ad-hata').textContent, document.getElementById('mesaj-hata').textContent, !!document.getElementById('eposta')]; })()`);
  check('taslak modu: boş form uyarısı', empty[0] === 'ad' && empty[1] && empty[2] && !empty[3], empty);
  await page.cdp('Page.enable');
  const draft = await page.evaluate(`(() => { ad.value = 'Ayşe & Çağrı'; mesaj.value = 'Merhaba,\\nşöyle?'; document.querySelector('form').requestSubmit(); return document.querySelector('[data-form-status]').textContent; })()`);
  check('taslak modu: gönderim', draft.includes('taslak'), draft);
})();

const direct = ['ok', 'fail'].map(async (mode) => {
  const page = await open(`/mysite/endpoint-${mode}`);
  const invalid = await page.evaluate(`(() => { ad.value = 'Ayşe'; eposta.value = 'hatalı'; mesaj.value = 'Merhaba'; document.querySelector('form').requestSubmit(); return document.getElementById('eposta-hata').textContent; })()`);
  check(`doğrudan gönderim (${mode}): e-posta denetimi`, invalid.includes('ad@ornek.com'), invalid);
  const status = await page.evaluate(`(async () => { eposta.value = 'a@ornek.com'; document.querySelector('form').requestSubmit(); const s = document.querySelector('[data-form-status]'); while (s.textContent === 'Gönderiliyor…') await new Promise(r => setTimeout(r, 50)); return [s.textContent, mesaj.value]; })()`);
  check(`doğrudan gönderim (${mode})`, mode === 'ok' ? status[0].includes('gönderildi') && !status[1] : status[0].includes('gönderilemedi') && status[1] === 'Merhaba', status);
});

const extras = (async () => {
  const [noJs, lost] = await Promise.all([open('/mysite/', { js: false }), open('/mysite/yok/sayfa', { width: 390 })]);
  await noJs.shot('js-kapali');
  check('JS kapalıyken form gizli, e-posta görünür', await noJs.evaluate(`!document.querySelector('form').checkVisibility() && document.querySelector('.email').checkVisibility()`));
  check('404 sayfası biçimli', await lost.evaluate(`getComputedStyle(document.querySelector('.button')).borderRadius === '6px'`));
  await lost.shot('404');
})();

try {
  await mkdir(join(site, '.preview'), { recursive: true });
  await Promise.all([...layouts, structure, ...direct, extras]);
  check('form verisi sunucuya ulaştı', posts.length === 2 && posts.every((p) => p.includes('a@ornek.com') && p.includes('Ayşe')), posts.length);
  check('JavaScript hatası yok', !errors.length, errors);
} catch (error) {
  check('test çalıştı', false, error.message);
} finally {
  const closed = new Promise((r) => chrome.once('exit', r));
  chrome.kill();
  await closed;
  server.close();
  server.closeAllConnections();
  ws.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(failed ? `\n${failed} kontrol başarısız` : '\nTüm kontroller geçti');
process.exit(failed ? 1 : 0);
