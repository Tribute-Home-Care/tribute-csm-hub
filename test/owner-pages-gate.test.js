/* Daily Metrics and Exception Review must show for their owner, not only for
   admins (2026-12-29). Both gates ask app.profileForAccount(app.account); the
   bridge only placed that function under app.fn, so the owner was refused and
   the menu items never appeared for her. Runs the real bridge and the real
   gates. Names are invented apart from the owner profile id the gates use. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'v2', f), 'utf8');
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓ ' + t); };

function world(signedInProfileId, admin) {
  const win = { console: { warn() {}, log() {}, error() {} }, addEventListener() {}, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, readyState: 'loading' }, location: { hash: '' }, setTimeout() {} };
  win.window = win;
  win.profileForAccount = acct => (acct && signedInProfileId) ? { id: signedInProfileId } : null;
  win.accountIsManager = () => false;
  const ctx = vm.createContext(win);
  vm.runInContext(`var ACCT=${signedInProfileId === undefined ? 'null' : "{username:'someone@example.test',name:'Some One'}"}; var _viewerIsAdmin=${!!admin}; var P=null, DATA={profiles:{},shared:{}}, PROFILES=[];`, ctx);
  vm.runInContext(read('bridge.js'), ctx);
  for (const f of ['v2-metrics.js', 'v2-sereview.js']) { try { vm.runInContext(read(f), ctx); } catch (e) { if (process.env.DBG) console.log(f, String(e)); } }
  return win;
}

ok('the bridge puts the sign-in matching on the app itself', () => {
  const w = world('courtney');
  assert.strictEqual(typeof w.TributeApp.profileForAccount, 'function');
  assert.strictEqual(w.TributeApp.profileForAccount(w.TributeApp.account).id, 'courtney');
  assert.strictEqual(typeof w.TributeApp.accountIsManager, 'function');
});
ok('the owner, who is not an admin, is allowed on Exception Review and Daily Metrics', () => {
  const w = world('courtney');
  assert.strictEqual(w.TributeSEReview.allowed(), true);
  assert.strictEqual(w.TributeMetrics.allowed(), true);
});
ok('a CSM is still not', () => {
  const w = world('emily');
  assert.strictEqual(w.TributeSEReview.allowed(), false);
  assert.strictEqual(w.TributeMetrics.allowed(), false);
});
ok('nobody signed in is not', () => {
  const w = world(undefined);
  assert.strictEqual(w.TributeSEReview.allowed(), false);
  assert.strictEqual(w.TributeMetrics.allowed(), false);
});
ok('an admin still is', () => {
  const w = world(null, true);
  assert.strictEqual(w.TributeSEReview.allowed(), true);
  assert.strictEqual(w.TributeMetrics.allowed(), true);
});
console.log(n + ' passed');
