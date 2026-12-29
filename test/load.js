// Runs the app's own engine and logging code, cut out of site/index.html, without a browser.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(process.env.PAGE || path.join(__dirname, '../site/index.html'), 'utf8');
const part = (a, z) => { const i = src.indexOf(a); if (i < 0) throw Error('not found: ' + a); return src.slice(i, src.indexOf(z, i)); };
const code = [
  part('/* ---------- exercises ---------- */', '/* ---------- plates ----------'),
  part('const all=()=>', '\n'), part('const left=()=>', '\n'), part('const mkEx=', 'const RESTS='),
  part('const lastT=', '// The workout goes into the log'), part('const cntS=', '\n'), part('const kgs=', '\n'),
  part('const avg=', '\n'), part('const since=', '\n'), part('const gain=', '\n'), part('const stuck=', '\n'),
].join('\n');
exports.make = () => new Function(`let W=null,wex=null;const hap=()=>{};${part('const clamp=', '\n')}
${part('const kg=', '\n')}
${part('const e1=', '\n')}
${part('const pl=', '\n')}
${code}
return{LIB,mk,mkProg,use,relink,nowI,suggest,project,reaim,offer,past,rollWeek,rolled,setWeek,setUnit,setBody,reg,mat,cnt,many,total,mins,turnSets,nextVol,vol,join,split,placed,tidy,grp,jumpAt,est,e1,toFail,need,grid,series,best,inU,lastSets,mkEx,record,cntS,volS,avg,gain,stuck,weekN,dayN,nid,wt,kw,body,choose,
get P(){return P},get PR(){return PR},set PR(v){PR=v},get RAMP(){return RAMP},get NOW(){return NOW},get LOG(){return LOG},set LOG(v){LOG=v;relink()},get W(){return W},set W(v){W=v},get BW(){return BW},set BW(v){BW=v},get BYID(){return BYID},BIG}`)();

const DAY = 864e5, HOUR = 36e5;
// A session as the app would have written it. x: [slot, weights, reps, {q, m}]
exports.session = (T, day, run, t0, rows, wk = 0) => ({ id: T.nid(), pid: T.PR[0].k, did: day.k, run, wk, name: day.name, c: day.c, t0, t1: t0 + HOUR,
  ex: rows.map(([e, w, r, o = {}]) => { const q = rirs(T, e, r, o), ws = i => [].concat(w)[i] ?? [].concat(w).at(-1), b = T.LIB[e.id].kit === 'bw' ? { b: T.body(e.id) } : {};
    return { id: e.id, k: e.k, u: T.LIB[e.id].u, aim: e.aim, lo: e.lo, hi: e.hi, rest: e.rest, ramp: e.ramp, g: e.g, q: q[0], n: r.length, left: [],
      sets: [...r.map((x, i) => ({ w: ws(i), r: x, q: q[i], ...b, t: t0 + i * 18e4 })), ...(o.m || []).map(m => ({ w: ws(r.length), r: r.at(-1), mt: true, m }))] } }) });
const rirs = (T, e, r, o) => r.map((_, i) => o.q?.[i] ?? (e.ramp ? 1.5 : e.rir));

// The program from the mock-up, in week 3, with last week's sets in the log.
exports.sample = () => {
  const T = exports.make(); T.BW = 78;
  for (const [id, step, max, lw] of [['ext', 5, 110, 45], ['curl', 10, 220, 90]]) Object.assign(T.LIB[id], { u: 'lb', step, max, lw });
  const D = [['Lower A', 'blue', [['squat', 4, 117.5, [7, 6, 6, 6]], ['rdl', 3, 100, [9, 9, 8]], ['press', 3, 140, [12, 12, 11]], ['curl', 2, 110, [12, 11], { match: 1 }, { m: [2] }], ['calf', 4, 110, [12, 12, 11, 10]]]],
    ['Upper A', 'red', [['bench', 4, 82.5, [8, 8, 7, 7]], ['hrow', 4, [70, 60, 60, 50], [8, 9, 8, 10], {}, { q: [1.5, 1, 1.5, 2] }], ['idb', 3, 28, [10, 9, 9], { g: 1 }], ['lat', 3, 10, [17, 15, 14], { g: 1, rest: 120 }], ['row', 3, 70, [9, 9, 8]], ['ext', 2, 55, [12, 11], { rir: .5, match: 1 }, { m: [3] }]]],
    ['Lower B', 'green', [['dead', 3, 145, [5, 5, 4]], ['split', 3, 20, [10, 10, 9]], ['lext', 3, 55, [14, 13, 12]], ['lcurl', 3, 40, [11, 11, 10]], ['scalf', 4, 45, [15, 14, 14, 13]]]],
    ['Upper B', 'yellow', [['ohp', 4, 50, [7, 6, 6, 5]], ['pullup', 4, 10, [7, 7, 6, 6]], ['bench', 3, 72.5, [11, 10, 10], { aim: 11, lo: 9, hi: 13, rest: 120 }], ['csr', 3, 30, [10, 10, 9]], ['dlat', 3, 10, [16, 15, 14], { rir: .5, g: 2, rest: 90 }], ['bic', 3, 12, [12, 11, 10], { g: 2 }]]]];
  const days = D.map(([name, c, ex]) => ({ k: T.nid(), name, c, ex: ex.map(([id, n, , , o]) => T.mk(id, n, o)) }));
  T.PR = [T.mkProg('Upper / lower', days)]; const p = T.PR[0]; p.now = 2; p.runs = { 0: 'r0', 1: 'r1', 2: 'r2' };
  const now = Date.now(); T.use(0);
  T.LOG = days.map((d, i) => exports.session(T, d, 'r1', now - 7 * DAY + i * DAY - 2 * HOUR, D[i][2].map(([, , w, r, , o], j) => [d.ex[j], w, r, o]), 1));
  return T;
};
// Does day i as planned, bar what f changes, and puts it in the log.
exports.train = (T, i, t0, f = z => z) => { const d = T.P[i], run = T.PR[0].runs[T.NOW];
  T.W = { si: i, did: d.k, pid: T.PR[0].k, run, wk: T.NOW, name: d.name, c: d.c, t0, cur: 0, ex: d.ex.map(T.mkEx) }; let t = t0;
  T.W.ex.forEach(x => x.sets.forEach((s, j) => { if (!s.mt) Object.assign(s, f({ ...s }, j, x)); else { const l = x.sets.filter(z => !z.mt).at(-1); Object.assign(s, { w: l.w, r: l.r, b: l.b }); } s.done = true; s.t = t += 15e4; }));
  const w = T.W, rec = T.record(w); T.W = null; T.LOG = [...T.LOG, rec]; if (T.nowI() < 0) T.rollWeek(); return { rec, w }; };
exports.DAY = DAY; exports.HOUR = HOUR;
