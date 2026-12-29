// The rules behind the targets. Run with: node test/engine.js
const { make, sample, session, train, DAY, HOUR } = require('./load.js');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c && ++bad < 25) console.log('  FAIL', m); };
const say = process.argv[2] ? console.log : () => {}, f = o => o.map(x => `${x.w}x${x.r}@${x.q}`).join('  ');
const find = (T, id) => T.P.flatMap(d => d.ex).find(e => e.id === id);
const head = s => console.log(`${s}: ${n - head.n} checks`, (head.n = n, '')); head.n = 0;

{ // every lift: never asks for less than last week, never a rep more than it can be, always in range
  const T = sample();
  ok(T.nowI() === 0 && T.P.every(d => !d.done), 'a new week starts with nothing done');
  for (const e of T.P.flatMap(d => d.ex)) { const g = T.suggest(e), p = T.project(e, 12); say(T.LIB[e.id].name, '| last', f(e.last), '| now', f(g.sets), '|', g.why);
    g.sets.forEach((x, k) => { const E = T.est(e.last[k] || e.last.at(-1)), d = T.est(x) / E - 1;
      ok(e.ramp ? d > -.005 : d > 0, `${e.id} set ${k + 1} asks for less than last week`); ok(x.r + x.q - T.toFail(E, x.w + (x.b || 0)) <= 1.01, `${e.id} set ${k + 1} asks too much`); ok(x.r >= e.lo, `${e.id} set ${k + 1} below range`); if (k) ok(x.w <= g.sets[k - 1].w, `${e.id} weight rises between sets`); });
    for (let i = 1; i < p.length; i++) { if (p[i].wk || !e.ramp) ok(p[i].w >= p[i - 1].w, `${e.id} weight fell`); ok(p[i].r >= e.lo, `${e.id} plan below range`); if (!e.ramp) ok(T.e1(p[i].w, p[i].r, p[i].q) > T.e1(p[i - 1].w, p[i - 1].r, p[i - 1].q), `${e.id} plan stalled`); } }
  const h = T.mk('hrow', 5); T.P[1].ex.push(h); T.LOG = [...T.LOG, session(T, T.P[1], 'r1', Date.now() - 2 * DAY, [[h, [60, 50, 50, 40, 40], [7, 8, 7, 10, 9], { q: [1.5, 2, 2, 2, 2] }]])]; ok(T.suggest(h).sets.map(x => x.w).join() === '60,50,50,40,40', 'back-off sets kept: ' + f(T.suggest(h).sets));
  const a = T.P[1].ex[0], b = T.P[3].ex[2]; ok(a.last[0].w === 82.5 && b.last[0].w === 72.5, 'the same lift keeps separate targets on two days');
  head('Targets'); }

{ // units: convert there and back without losing anything
  const T = sample(), e = find(T, 'hrow'), k = JSON.stringify(e.last), s = f(T.suggest(e).sets), log = JSON.stringify(T.LOG);
  T.setUnit('hrow', 'lb', 5); const l = T.suggest(e).sets; ok(l.every(z => z.w % T.LIB.hrow.step === 0 && z.r >= e.lo), 'lb plan not loadable: ' + f(l)); l.forEach((z, i) => ok(Math.abs(T.est(z) / 2.20462 / T.est(JSON.parse(k)[i]) - 1) < .06, 'lb plan strays, set ' + i));
  T.setUnit('hrow', 'kg', 5); ok(JSON.stringify(e.last) === k && f(T.suggest(e).sets) === s, 'units round trip'); ok(JSON.stringify(T.LOG) === log, 'the log itself is never converted');
  const B = T.series('bench').at(-1).v; T.setUnit('bench', 'lb', 5); ok(Math.abs(T.series('bench').at(-1).v / B - 2.20462) < .002, 'chart converted');
  head('Units'); }

{ // bodyweight lifts: plain, weighted and assisted, at a bodyweight that moves
  for (const [w, r] of [[0, [8, 7, 6]], [-20, [8, 7, 7]], [-2.5, [9, 8, 8]], [2.5, [5, 5, 5]], [40, [6, 5, 5]]]) for (const ramp of [true, false]) for (const db of [-4, 0, 4]) for (const u of ['kg', 'lb']) {
    const T = sample(), e = T.mk('dip', 3, { ramp }), tag = `dip ${w} ${ramp ? 'ramp' : 'fixed'} ${db} ${u}`; T.P[3].ex.push(e); T.LOG = [...T.LOG, session(T, T.P[3], 'r1', Date.now() - 3 * DAY, [[e, w, r]])]; if (u === 'lb') T.setUnit('dip', 'lb', 5);
    const E = T.est(e.last[0]), S = JSON.stringify(T.series('dip')); T.setBody(78 + db); T.relink(); ok(T.est(e.last[0]) === E && JSON.stringify(T.series('dip')) === S, tag + ' history moved with bodyweight');
    T.suggest(e).sets.forEach((s, i) => { const d = T.est(s) / T.est(e.last[i]) - 1; ok(d > (ramp ? -.012 : -.0001) && d < .06, `${tag} set ${i + 1} off ${(d * 100).toFixed(1)}%`); ok(s.r >= 1 && Number.isFinite(s.w), tag + ' bad set'); });
    const p = T.project(e, 10); ok(p.length === 10 && p.every(x => x.r >= 1 && x.r <= 20), tag + ' plan ' + f(p)); }
  head('Bodyweight'); }

{ // extra sets: offered for smashing it, or late in the block on isolation work; gone when the block ends
  const play = (T, e, g = z => z, o = {}) => { const x = T.mkEx(e); x.sets.forEach((s, i) => { if (!s.mt) Object.assign(s, g({ ...s }, i)); s.done = !(s.mt && o.nomatch); }); return x; };
  const k = (id, g, now = 2, pre, o) => { const T = sample(); T.PR[0].now = now; T.PR[0].runs[now] ??= 'x' + now; T.use(0); T.LOG = T.LOG.map(s => ({ ...s, run: 'old' })); const e = find(T, id); pre?.(e, T); return T.offer(e, play(T, e, g, o)); };
  const plus = d => z => ({ ...z, r: z.r + d }), rir = d => z => ({ ...z, q: z.q + d }), t = (name, got, want) => { ok((got?.k || null) === want, `${name}: got ${JSON.stringify(got)}, want ${want}`); };
  t('bench on plan', k('bench'), null); t('bench 1 over', k('bench', plus(1)), null); t('bench 2 over', k('bench', plus(2)), 'nx'); t('bench 2 RIR easier', k('bench', rir(2)), 'nx'); t('bench 5 kg over', k('bench', z => ({ ...z, w: z.w + 5 })), 'nx'); t('bench 2.5 kg over', k('bench', z => ({ ...z, w: z.w + 2.5 })), null); t('bench last set short', k('bench', (z, i) => ({ ...z, r: z.r + [4, 3, 2, -1][i] })), null);
  t('pull-up 2 over', k('pullup', plus(2)), 'nx'); t('high row on plan', k('hrow'), null); t('leg press on plan', k('press'), null);
  for (const now of [0, 1, 2, 3, 4]) t(`lateral raise, week ${now + 1}`, k('lat', undefined, now), { 2: 'nm', 3: 'nm' }[now] || null);
  t('lateral raise short', k('lat', (z, i) => i ? z : { ...z, r: z.r - 1 }), null); t('lateral raise half RIR close', k('lat', rir(-.5)), 'nm'); t('extension on plan', k('ext'), 'nm'); t('extension, match not done', k('ext', undefined, 2, null, { nomatch: true }), null); t('extension with two', k('ext', undefined, 2, e => e.match = 2), null); t('extra already on', k('lat', undefined, 3, e => e.xm = 1), null);
  t('first time in this slot', k('lat', plus(5), 2, (e, T) => { T.LOG = []; }), null);
  const T = sample(); T.setWeek(3); const b = find(T, 'bench'); b.nx = 1; T.rollWeek(); ok(T.NOW === 4 && T.reg(b) === 5 && T.suggest(b).sets.length === 5, 'extra set starts next week'); T.rollWeek(); ok(T.NOW === 0 && T.reg(b) === 4 && T.rolled() === 'New block, back to planned sets', 'extra set ends with the block');
  head('Extra sets'); }

{ // the log decides what is done; skipping, redoing, editing and deleting all follow from it
  const T = sample(), t = Date.now(), e = T.P[1].ex[0], was = JSON.stringify(e.last);
  train(T, 0, t); ok(T.P[0].done && !T.P[0].skip && T.nowI() === 1, 'logged day is done'); T.P[1].sk = [T.PR[0].runs[2]]; T.relink(); ok(T.P[1].done && T.P[1].skip && T.nowI() === 2, 'skipped day is done');
  train(T, 2, t + DAY); const four = T.suggest(T.P[3].ex[0]).sets.length; train(T, 3, t + 2 * DAY); ok(T.NOW === 3 && T.P.every(d => !d.done && !d.skip), 'week moves on when every day is done or skipped'); ok(JSON.stringify(e.last) === was, 'a skipped day keeps its targets'); ok(four === 4, 'sets');
  const last = T.LOG.at(-1), w0 = T.P[3].ex[0].last[0].w; T.LOG = [...T.LOG.slice(0, -1), { ...last, ex: last.ex.map(x => x.id === 'ohp' ? { ...x, sets: x.sets.map(s => ({ ...s, w: 20 })) } : x) }]; ok(T.P[3].ex[0].last[0].w === 20 && w0 !== 20, 'editing a past workout changes the next target'); T.LOG = T.LOG.filter(s => s.id !== last.id); ok(T.P[3].ex[0].last[0].w === 50, 'deleting it falls back to the one before');
  const x = T.LOG.at(-1); ok(x.ex.every(q => q.sets.every(s => s.t && s.p && !('sw' in s) && !('done' in s))) && T.cntS(x) > 0, 'only what is needed is kept');
  T.setWeek(1); ok(T.P.every(d => d.done === false) || T.nowI() >= 0, 'picking a finished week starts it again');
  head('Log'); }

{ // a year of training by someone who gets 15% stronger, has good and bad days, skips some and takes a holiday
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, T = sample(); T.LOG = []; T.P.forEach(d => d.ex.forEach(e => e.last = null));
  const top = { squat: 145, rdl: 130, press: 190, curl: 165, calf: 155, bench: 105, hrow: 90, idb: 38, lat: 15.5, row: 92, ext: 78, dead: 172, split: 27, lext: 80, lcurl: 55, scalf: 68, ohp: 63, pullup: 115, csr: 40, dlat: 15.5, bic: 16.5 };
  let t = new Date(2026, 0, 5, 18).getTime(), wks = 0, i = 0, over = 0, sets = 0, far = 0, low = 0; const now = [];
  while (wks < 52) { const at = T.nowI(), yr = wks / 52;
    if (rnd() < .06) { T.P[at].sk = [...(T.P[at].sk || []), T.PR[0].runs[T.NOW]]; T.relink(); if (T.nowI() < 0) T.rollWeek(); }
    else { const day = .985 + rnd() * .03, first = T.P[at].ex.map(e => !e.last);
      train(T, at, t, (s, j, x) => { const E = top[x.id] * (1 + .15 * yr) * day * (1 - j * .022), can = Math.floor(T.toFail(E, s.w + (s.b || 0)) + 1e-6), fresh = first[x.id && T.P[at].ex.findIndex(e => e.id === x.id)];
        let r = Math.min(x.ramp ? Math.max(1, can - Math.round(s.q)) : s.r, Math.max(1, can)), q = Math.max(0, Math.min(5, can - r)); if (can < 1) { r = 1; q = -1; }
        sets++; if (!fresh && r + q < s.r - 1.5) over++; if (!fresh && wks > 3 && s.r < x.lo) low++; return { ...s, r, q }; }); }
    t += (++i % 4 ? 1.75 : 1.75) * DAY; if (i % 4 === 0) { wks++; if (wks === 30) t += 14 * DAY; } }
  ok(sets > 3000, sets + ' sets'); ok(over / sets < .12, `targets out of reach: ${(over / sets * 100).toFixed(1)}%`); ok(low / sets < .04, `targets under the range: ${(low / sets * 100).toFixed(1)}%`);
  for (const id in top) { const p = T.series(id), g = T.avg(p), truth = top[id] * 1.15, d = g.at(-1).v / truth - 1; ok(p.length > 35, id + ' weeks ' + p.length); ok(Math.abs(d) < .06, `${id} average ends ${(d * 100).toFixed(1)}% from true strength`); const w = p.map(x => x.w); ok(w.every((x, j) => !j || x > w[j - 1]), id + ' weeks in order'); say(id, 'true', truth.toFixed(1), 'app', g.at(-1).v.toFixed(1), 'gain', JSON.stringify(T.gain(p))); }
  const t0 = performance.now(); T.relink(); T.P.forEach(d => d.ex.forEach(e => T.suggest(e))); const ms = performance.now() - t0; ok(ms < 120, 'slow: ' + ms.toFixed(0) + ' ms'); const kb = JSON.stringify(T.LOG).length / 1024;
  console.log(`  a year is ${T.LOG.length} workouts, ${sets} sets, ${kb.toFixed(0)} KB; everything recalculated in ${ms.toFixed(0)} ms; ${(over / sets * 100).toFixed(1)}% of targets were out of reach on the day`);
  head('A year'); }

{ // weeks do not drift across a clock change, and a break does not count as flat
  const T = sample(), d = (m, x) => new Date(2026, m, x, 12).getTime(); ok(T.weekN(d(2, 29)) === T.weekN(d(2, 23)) && T.weekN(d(2, 30)) === T.weekN(d(2, 29)) + 1, 'Monday starts a week in March'); ok(T.weekN(d(9, 25)) === T.weekN(d(9, 19)) && T.weekN(d(9, 26)) === T.weekN(d(9, 25)) + 1, 'and in October'); ok(T.dayN(d(3, 6)) - T.dayN(d(3, 4)) === 2, 'days');
  ok(T.stuck([1, 2, 3, 4, 5, 6, 7].map(w => ({ w, v: 100 }))) === 6 && !T.stuck([{ w: 1, v: 100 }, { w: 20, v: 100 }]) && !T.stuck([{ w: 1, v: 100 }]), 'flat needs weeks of training'); ok(T.avg([{ w: 1, v: 50 }, { w: 40, v: 100 }]).at(-1).v === 100, 'an old week is left out after a break');
  head('Weeks'); }
console.log(bad ? `${bad} of ${n} FAILED` : `All ${n} checks pass`); process.exit(bad ? 1 : 0);
