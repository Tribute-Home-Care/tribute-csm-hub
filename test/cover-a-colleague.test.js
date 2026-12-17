/* A CSM can open a colleague's Hub to cover for them (CSM meeting, 2026-12-17).
   "If she's out, I'd take a call and could just still go into her hub and make
   updates as needed... it would be signed by me." Runs the real functions and
   the real profile list from index.html. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i > 0 && j > i, 'not found: ' + a); return src.slice(i, j); };
const profiles = cut('const PROFILES=[', '\n];') + '\n];';
const viewAs = cut('let _viewAsUnlocked=false;', 'let _viewAsToldAt=0;');
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓ ' + t); };

// signedIn: the profile id the Microsoft account maps to (null = none). open: the Hub on screen.
function world(signedIn, open, opts) {
  opts = opts || {};
  const toasts = [];
  const env = { ACCT: signedIn === undefined ? null : { name: opts.acctName || 'Pat Signedin', username: 'x@example.org' },
    _viewerIsAdmin: !!opts.admin, showToast: m => toasts.push(m), renderViewAsBanner() {}, escHtml: s => s };
  const body = profiles + `
    let P=${open ? `PROFILES.find(p=>p.id===${JSON.stringify(open)})` : 'null'};
    function profileForAccount(a){ return a ? (PROFILES.find(p=>p.id===${JSON.stringify(signedIn || '')})||null) : null; }
    function accountIsManager(a){ if(!a)return false; if(_viewerIsAdmin)return true; const p=profileForAccount(a); return !!(p&&p.isManager); }
    ` + viewAs + `
    return { names:()=>colleagueProfiles().map(p=>p.id).sort(), canCover, unlockViewAs, writesBlocked, stamp:_stampCovered, isViewingAs };`;
  const api = new Function(...Object.keys(env), body)(...Object.values(env));
  api.toasts = toasts; return api;
}

ok('a Maryland CSM can open the other Maryland CSMs, the senior CSM included, and nobody else', () => {
  assert.deepStrictEqual(world('kristen').names(), ['bronwyn', 'jada', 'tina']);
});
ok('a Massachusetts CSM gets the Massachusetts CSMs and no director, partner or manager', () => {
  assert.deepStrictEqual(world('emily').names(), ['julia', 'ramya', 'tracy']);
});
ok('the CSM who works two markets gets the CSMs of both, and Chicago can open her', () => {
  assert.deepStrictEqual(world('julia').names(), ['dede', 'emily', 'ramya', 'tracy']);
  assert.deepStrictEqual(world('dede').names(), ['julia']);
});
ok('a Scheduling Partner with LTC only, a Partner and a director are offered nobody', () => {
  ['haley', 'sam', 'michelle', 'chelsea', 'rachel', 'carrie'].forEach(id => assert.deepStrictEqual(world(id).names(), [], id));
});
ok('an account with no profile, or nobody signed in, is offered nobody', () => {
  assert.deepStrictEqual(world(null).names(), []);
  assert.deepStrictEqual(world(undefined).names(), []);
});
ok('a colleague\'s Hub opens read-only, and the CSM covering can turn writing on', () => {
  const w = world('kristen', 'jada');
  assert.strictEqual(w.isViewingAs(), true); assert.strictEqual(w.writesBlocked(), true);
  w.unlockViewAs();
  assert.strictEqual(w.writesBlocked(), false); assert(/carry your name/.test(w.toasts[0]));
});
ok('a CSM still cannot write in a Hub they are not allowed to cover', () => {
  const w = world('kristen', 'emily');   // another market
  w.unlockViewAs();
  assert.strictEqual(w.writesBlocked(), true); assert(/Only an administrator/.test(w.toasts[0]));
  const d = world('kristen', 'rachel');  // her own market's director
  d.unlockViewAs(); assert.strictEqual(d.writesBlocked(), true);
});
ok('an admin can still unlock anywhere, and your own Hub is never read-only', () => {
  const a = world(null, 'emily', { admin: true }); a.unlockViewAs(); assert.strictEqual(a.writesBlocked(), false);
  assert.strictEqual(world('kristen', 'kristen').writesBlocked(), false);
});
ok('what is saved while covering carries the name of the person who saved it', () => {
  const w = world('kristen', 'jada', { acctName: 'Kristen Mayhew' });
  const before = [{ id: 'v1', date: '2026-12-01' }, { id: 'v2', date: '2026-12-02' }];
  const after = w.stamp(before, [{ id: 'v1', date: '2026-12-01' }, { id: 'v2', date: '2026-12-09' }, { id: 'v3', date: '2026-12-17' }]);
  assert.strictEqual(after[0].byAccount, undefined);            // untouched
  assert.strictEqual(after[1].byAccount, 'Kristen Mayhew');     // changed
  assert.strictEqual(after[2].byAccount, 'Kristen Mayhew');     // new
  assert(after[2].byAccountAt);
});
ok('the stamp leaves earlier names alone and passes through what is not a list of records', () => {
  const w = world('kristen', 'jada', { acctName: 'Kristen Mayhew' });
  const prev = [{ id: 'v1', byAccount: 'Tina Merklinger', byAccountAt: 't' }];
  assert.strictEqual(w.stamp(prev, [{ id: 'v1', byAccount: 'Tina Merklinger', byAccountAt: 't' }])[0].byAccount, 'Tina Merklinger');
  assert.strictEqual(w.stamp('old', 'a note'), 'a note');
  assert.deepStrictEqual(w.stamp([], ['x', 3]), ['x', 3]);
});
ok('the stamp goes by content, because some lists reuse one id across clients', () => {
  const w = world('kristen', 'jada', { acctName: 'Kristen Mayhew' });
  const prev = [{ id: 'tick1', clientId: 'a', done: true }, { id: 'tick1', clientId: 'b', done: true }];
  const after = w.stamp(prev, [{ id: 'tick1', clientId: 'a', done: true }, { id: 'tick1', clientId: 'b', done: true }, { id: 'tick1', clientId: 'c', done: true }]);
  assert.strictEqual(after[0].byAccount, undefined); assert.strictEqual(after[1].byAccount, undefined);
  assert.strictEqual(after[2].byAccount, 'Kristen Mayhew');
});
ok('every profile save goes through the stamp while someone else\'s Hub is open', () => {
  const st = cut('function set(key,val){', 'function setStr(key,val){');
  assert(st.includes("if(typeof isViewingAs==='function'&&isViewingAs())val=_stampCovered(DATA.profiles[P.id][key],val);"));
});
ok('Switch profile gives a CSM the cover picker, and picking a colleague skips the manager password', () => {
  assert(/function switchProfile\(\)\{\s*const cover=colleagueProfiles\(\);[\s\S]{0,220}if\(cover\.length\)\{showCoverScreen\(cover\);return;\}/.test(src));
  const sp = cut('function selectProfile(id){', 'if(profile.isManager){');
  assert(/if\(canCover\(id\)\)\{[\s\S]*launchProfile\(id\);return;\s*\}/.test(sp));
});
ok('opening the Hub still starts in your own: nothing remembers the colleague', () => {
  const r = cut('async function routeAfterConnect(){', '// ═══════════════════════ DATA ACCESSORS');
  assert(/MY_PROFILE_ID=p\.id;/.test(r) && /launchProfile\(p\.id\);/.test(r) && !/lastProfile/.test(r));
});
ok('LTC approvals, sends and caregiver texts made while covering are signed by the person signed in', () => {
  const w = cut('function whoIsActing(){', '\n');
  assert(w.includes("(isViewingAs()&&actorName())||(P&&P.name)||'unknown'"));
  assert.strictEqual((src.match(/by:whoIsActing\(\)/g) || []).length, 3);
  assert(!/week:j\.week\.start, by:\(P&&P\.name\)/.test(src));
});
ok('emails leave from the mailbox of whoever is signed in, never the Hub owner\'s', () => {
  assert(src.includes("graph.microsoft.com/v1.0/me/sendMail") && !/users\/'\+[^)]*P\.[a-z]+[^)]*\/sendMail/.test(src));
  assert(/const me=\(acct&&acct\.username\)\|\|'';[\s\S]{0,900}byEmail:me/.test(src));
});
console.log(n + ' passed');
