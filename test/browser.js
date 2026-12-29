// Helpers for the browser tests: a small web server for site/, and a phone-sized page with saved data in place.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { sample, train, DAY, HOUR } = require('./load.js');
const ROOT = path.join(__dirname, '../site'), T = { html: 'text/html', js: 'text/javascript', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json', txt: 'text/plain' };
let bad = 0, n = 0; const errs = [];
exports.ok = (c, m) => { n++; if (!c) { bad++; console.log('  FAIL', m); } };
// over: { 'index.html': text } replaces a file; 'down' refuses every request
exports.serve = () => new Promise(y => { const over = {}, s = http.createServer((q, r) => { if (over.down) return q.socket.destroy(); const u = q.url.split('?')[0]; if (over.portal) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<html><body>Free gym wifi. Please log in.</body></html>'); }
  const f = u.replace(/^\/w\//, '') || 'index.html'; if (f === 'blank.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<p>blank'); }
  try { const b = over[f] ?? fs.readFileSync(path.join(ROOT, f)); r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  s.listen(0, () => y({ url: `http://localhost:${s.address().port}/w/`, over, close: () => s.close() })); });
const doc = T => ({ doc: JSON.stringify({ v: 1, pi: 0, BW: T.BW, BWS: [], NOTE: { bench: 'Rack height 5. Feet back.' }, M: { bk: 0, auto: false, bell: false, asked: false }, LIB: Object.fromEntries(['ext', 'curl'].map(k => [k, T.LIB[k]])),
  PR: T.PR.map(p => ({ ...p, days: p.days.map(({ done, skip, log, ...d }) => ({ ...d, ex: d.ex.map(({ last, lm, ...e }) => e) })) })) }), log: T.LOG });
exports.sampleData = () => doc(sample());
// twelve weeks of training up to yesterday, two days into week 3 of a block
exports.longData = (weeks = 12) => { const T = sample(); T.PR[0].now = 0; T.PR[0].runs = { 0: 'a' }; T.use(0); const n = weeks * 4 + 2; let t = Date.now() - DAY - (n - 1) * 1.75 * DAY, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  T.LOG = T.LOG.map((s, i) => ({ ...s, run: 'old', t0: t - (5 - i) * DAY, t1: t - (5 - i) * DAY + HOUR })); for (let i = 0; i < n; i++, t += 1.75 * DAY) train(T, T.nowI(), t, s => ({ ...s, r: Math.max(1, s.r + (rnd() < .12 ? -1 : rnd() < .2 ? 1 : 0)) })); return doc(T); };
exports.run = async (name, fn, o = {}) => { const srv = await exports.serve(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-')), launch = () => chromium.launchPersistentContext(dir, { viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true, colorScheme: 'light', acceptDownloads: true, ...o }); let b = await launch();
  const page = async (seed, u = srv.url) => { const p = await b.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(`${name}: ${e.message}`)); p.on('console', m => m.type() === 'error' && !/Failed to load|ERR_|Error: newer/.test(m.text()) && errs.push(`${name}: ${m.text()}`)); if (seed) await exports.put(p, srv.url, seed); await p.goto(u); await p.waitForTimeout(700); return p; };
  try { await fn({ srv, page, get b() { return b; }, crash: async () => { await b.close(); b = await launch(); } }); } catch (e) { bad++; console.log('  STOPPED in', name, e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close().catch(() => {}); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); };
exports.put = async (p, url, { doc, log, w }) => { await p.goto(url + 'blank.html'); await p.evaluate(({ doc, log, w }) => new Promise((y, n) => { const r = indexedDB.open('lift-log', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('log', { keyPath: 'id' }); };
  r.onsuccess = () => { const tx = r.result.transaction(['kv', 'log'], 'readwrite'), k = tx.objectStore('kv'); k.put(1, 'rev'); k.put(doc, 'doc'); k.put(w || 'null', 'w'); log.forEach(s => tx.objectStore('log').put(s)); tx.oncomplete = () => { r.result.close(); y(); }; tx.onerror = n; }; }), { doc, log, w }); };
// what is on disk right now
exports.disk = p => p.evaluate(() => new Promise(y => { const r = indexedDB.open('lift-log', 1); r.onsuccess = () => { const tx = r.result.transaction(['kv', 'log']), k = tx.objectStore('kv'), o = {}; for (const a of ['rev', 'doc', 'w']) k.get(a).onsuccess = e => o[a] = a === 'rev' ? e.target.result : JSON.parse(e.target.result || 'null'); tx.objectStore('log').getAll().onsuccess = e => o.log = e.target.result; tx.oncomplete = () => { r.result.close(); y(o); }; }; }));
exports.txt = (p, s) => p.evaluate(s => document.querySelector(s)?.innerText.replace(/\s+/g, ' ').trim(), s);
exports.log = async p => { const s = await p.$('#dock [data-a=skip]'); if (s) await s.click(); await p.click('#dock [data-a=log]'); await p.waitForTimeout(780); };
// logs everything that is left, going wherever the app sends us
exports.logAll = async p => { for (let i = 0; i < 40; i++) { const s = await p.$('#dock [data-a=skip]'); if (s) await s.click(); const g = await p.$('#dock [data-a=next]'); if (g) { await g.click(); await p.waitForTimeout(450); continue; } if (await p.$('#dock [data-a=fin]')) return; await p.click('#dock [data-a=log]'); await p.waitForTimeout(760); } };
exports.end = () => { if (errs.length) console.log('page errors:', [...new Set(errs)]); console.log(bad || errs.length ? `${bad} FAILED, ${errs.length} page errors` : `${n} checks pass`); process.exit(bad || errs.length ? 1 : 0); };
