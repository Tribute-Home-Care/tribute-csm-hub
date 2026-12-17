/* My KSFs tiles (Courtney, 2026-12-14).
   1. Two CSMs' "company" long-hour closure rates differed: one was shown her
      market, the other the company, each for a single month. The comparison
      tiles are now the company, year to date, for every CSM.
   2. "NPS isn't correct on any of theirs": the NPS tile was the market's last
      month. A CSM now sees the NPS of their own clients, year to date.
   Runs the real renderKsfLive from index.html against a made-up feed. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = src.indexOf('let _ksfLive=null'), b = src.indexOf("const VIV_KEY_LS='tribute_csm_viv_key'");
assert(a > 0 && b > a, 'renderKsfLive block not found');
const block = src.slice(a, b);

const feed = {
  currentMonth: '2026-12',
  monthly: { periods: ['2025-12', '2026-10', '2026-11', '2026-12'], metrics: {
    nps: {
      ALL: { '2025-12': { num: 5, den: 5 }, '2026-10': { num: 7, den: 8 }, '2026-11': { num: 6, den: 8 }, '2026-12': { num: 3, den: 3 } },
      MA: { '2026-11': { num: 5, den: 5, value: 100, responses: 5 } },
      byCsm: { pat: { '2025-12': { num: 1, den: 1 }, '2026-10': { num: 1, den: 3 }, '2026-11': { num: 1, den: 1 }, '2026-12': { num: 1, den: 1 } } },
    },
    longhour: {
      ALL: { '2026-10': { num: 9, den: 16 }, '2026-11': { num: 14, den: 24, value: 14 / 24 } },
      MA: { '2026-11': { num: 12, den: 20, value: 0.6 } },
      byCsm: { pat: { '2026-10': { num: 2, den: 3 }, '2026-11': { num: 1, den: 3 } } },
    },
    dissat: { byCsm: { pat: { '2026-11': { num: 0, den: 27, value: 0 } } }, MA: { '2026-11': { num: 1, den: 150, value: 1 / 150 } } },
  } },
};
function run(P) {
  const host = { innerHTML: '' };
  // 17 Dec 2026: the card asks managerViewAllowed() instead of reading the
  // three flags itself. Nobody is covering anybody here, so it is the flags.
  const env = { P, host, managerViewAllowed: () => !!(P.isManager || P.isDirector || P.isCSC),
    document: { getElementById: () => host },
    window: { tributeKsfGate: null },
    fetch: async () => ({ ok: true, json: async () => feed }),
    VIV_PROXY: 'x' };
  const fn = new Function(...Object.keys(env), block + '\nreturn renderKsfLive("h");');
  return fn(...Object.values(env)).then(() => host.innerHTML.replace(/\s+/g, ' '));
}
const tile = (html, name) => { const i = html.indexOf('>' + name); assert(i > 0, 'no tile ' + name); return html.slice(i, html.indexOf('Target', i) + 120); };

(async () => {
  let n = 0; const ok = async (t, f) => { await f(); n++; console.log('  ✓ ' + t); };
  const single = await run({ id: 'pat', hub: 'MA' });
  const dual = await run({ id: 'pat', hub: ['MA', 'CHI'] });

  await ok('a CSM sees the NPS of their own clients, year to date through the last complete month', async () => {
    const t = tile(single, 'Your NPS');
    assert(/2026 through Nov/.test(t), t);
    assert(/\+50</.test(t), t);                 // (1 + 1) of (3 + 1); December and last year are out
    assert(/4 responses from your clients/.test(t), t);
    assert(!/\+100/.test(t), t);
  });
  await ok('the company NPS is the same number for a one-market and a two-market CSM', async () => {
    const t1 = tile(single, 'NPS · company'), t2 = tile(dual, 'NPS · company');
    assert(/\+81</.test(t1) && /16 responses/.test(t1), t1);   // 13 of 16
    assert.strictEqual(t1, t2);
  });
  await ok('the company long-hour closure rate is the same for both, and year to date', async () => {
    const t1 = tile(single, 'Long-hour closure rate · company'), t2 = tile(dual, 'Long-hour closure rate · company');
    assert(/2026 through Nov/.test(t1) && /57\.5%/.test(t1) && /23 of 40/.test(t1), t1);
    assert.strictEqual(t1, t2);
    assert(!/· market/.test(single), 'no CSM tile is labelled market any more');
  });
  await ok('the CSM\'s own long-hour closure tile is unchanged', async () => {
    const t = tile(single, 'Your long-hour closure rate');
    assert(/50\.0%/.test(t) && /3 of 6 leads you took/.test(t), t);
  });
  await ok('a CSM with no survey responses reads No data, not a market figure', async () => {
    const h = await run({ id: 'sam', hub: 'MA' });
    const t = tile(h, 'Your NPS'); assert(/No data/.test(t), t);
  });
  await ok('a manager still sees the market for the month, with no personal tiles', async () => {
    const h = await run({ id: 'boss', hub: 'MA', isManager: true });
    assert(!/Your NPS/.test(h) && !/Your long-hour/.test(h));
    assert(/\+100</.test(tile(h, 'NPS<')) || /\+100</.test(h), h.slice(0, 900));
    assert(/60\.0%/.test(h) && /12 of 20/.test(h));
  });
  console.log(n + ' passed');
})().catch(e => { console.error(e); process.exit(1); });
