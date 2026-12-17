// The three faults reported in the CSM AI call on 3 Dec 2026.
//
// Julia:   "when I click on sort up there, it brings me to a completely
//           different page unless I click it 80 million times."
// Emily:   "I couldn't really like click on and open things."
// Courtney:"if you go back to Julia's profile, it's gonna bring up my stuff
//           on her profile. Until you reset it."
//
// Each one had a cause that is invisible from the screen, so each assertion
// below names the mechanism rather than the symptom.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const SRC = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
ok('the shipped copy and the build source agree',
   SRC === fs.readFileSync(path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));

// ── 1. a row that opens, and the controls inside it that do not ──────────
/* THE MECHANISM: the Sort button is handled by a listener on `document`,
   which does call stopPropagation(). A delegated listener runs LAST -- the
   click has already bubbled through the row and fired the row's own handler
   on the way up -- so stopping propagation at the document stops nothing.
   Both ran, every time: the menu opened and openClient navigated out from
   under it. The guard therefore has to be on the ROW, which is also the only
   place that survives somebody adding a second button to the row. */
ok('a row asks whether the click landed on a control',
   /const ROW_CONTROLS = /.test(SRC) &&
   /function onRowOpen\(el, go\) \{/.test(SRC));
ok('...and the list covers the controls these rows actually carry',
   /button, a\[href\], input, select, textarea, label/.test(SRC) &&
   /\[data-sortbtn\], \[data-callbtn\]/.test(SRC));
ok('...and stands down when it did',
   /if \(t && t\.closest && t\.closest\(ROW_CONTROLS\)\) return;/.test(SRC));
ok('...while a keyboard user can still open the row itself',
   /if \(ev\.key !== 'Enter' && ev\.key !== ' '\) return;/.test(SRC) &&
   /if \(t && t !== el && t\.closest && t\.closest\(ROW_CONTROLS\)\) return;/.test(SRC));

/* All three row binders go through it. Today's list is the one that was
   reported; the Maryland board and the Team table have the same shape and
   would have grown the same bug the first time a button landed in a row. */
ok('Today’s list binds through it', /onRowOpen\(r, function \(\) \{ openClient\(r\.dataset\.cid\); \}\);/.test(SRC));
ok('the Maryland board binds through it',
   /\$\$\('\[data-mdcid\]', host\)[\s\S]{0,420}onRowOpen\(tr, go\);/.test(SRC));
ok('the Team table binds through it',
   /\$\$\('\[data-csm\]', host\)[\s\S]{0,200}onRowOpen\(tr, go\);/.test(SRC));
/* And no row keeps its own hand-rolled pair, which is how the three drifted
   apart in the first place. */
ok('no row binder hand-rolls click + keydown any more',
   !/\n      tr\.addEventListener\('click', go\);/.test(SRC) &&
   !/\n      r\.addEventListener\('click', go\);/.test(SRC));

// ── 2. opening a client from a flag ──────────────────────────────────────
/* THE MECHANISM: ensureCompat() parks a hidden #cm-det-<id> in #rd-compat
   for every client the workspace has touched. openClient asked
   getElementById for exactly that node to decide whether the client was on
   screen, so for a primed client it answered "yes" about a node inside a
   display:none holder -- then expanded it there. The page changed and
   nothing opened. */
ok('whether a client is open is asked of the data, not of the DOM',
   /const known = \(A\(\)\.fn\.get\('clients'\) \|\| \[\]\)\.some/.test(SRC));
ok('...so the hidden compat node can no longer answer for it',
   !/if \(!document\.getElementById\('cm-det-' \+ id\)\) \{ _view = 'all'; renderTrackerList\(\); \}/.test(SRC));
ok('a flag for a client outside this caseload says so rather than going quiet',
   /That client is not in this caseload/.test(SRC));
ok('opening goes through the one function that owns selection',
   /renderTrackerList\(\);\n      selectClient\(id\);/.test(SRC));
ok('...and not through V1’s inline detail toggle',
   !/if \(det && det\.style\.display === 'none' && window\.toggleClientDetail\) toggleClientDetail\(id\);/.test(SRC));
/* Two nested 100ms timeouts raced the render they were waiting for. One
   frame is enough and cannot race itself. */
ok('the timeout chain is gone', /requestAnimationFrame\(function \(\) \{\n      const known/.test(SRC));

// ── 3. a new profile is a new session ────────────────────────────────────
/* THE MECHANISM: everything the layer remembers about what you are looking
   at lives in module-scope lets inside the IIFE. V1's launchProfile resets
   P, the hub, the market and Julia's filter -- it has never heard of ours,
   so they survived the switch. _selected still held the previous CSM's
   client, and the split pane rendered it on the new CSM's page. */
ok('there is one reset for the layer’s own view state',
   /function resetViewState\(\) \{/.test(SRC));
const reset = SRC.slice(SRC.indexOf('function resetViewState()'), SRC.indexOf('function profileGuard()'));
ok('...clearing which client is open', /_selected = null; _section = 'overview'; _showAdmin = false;/.test(reset));
ok('...and the tab, the sort and every per-page filter',
   /* 'all' since 17 Dec 2026: Clients lands on All clients (Courtney, 15 Dec). */
   /_view = 'all';/.test(reset) && /_sortKey = ''/.test(reset) &&
   /_todayFilter = ''/.test(reset) && /_mdView = 'mine'/.test(reset) &&
   /_teamPanel = ''/.test(reset) && /_s30Who = 'all'/.test(reset) &&
   /_actFilter = 'all'/.test(reset));
/* The repaint guards are content-derived, so they would change on their own
   for two different caseloads. Cleared anyway: two CSMs with the same counts
   and the same client names is unlikely, not impossible, and the failure it
   would produce is a suppressed repaint -- a silent one. */
ok('...and the repaint guards, so nothing is skipped as already drawn',
   /_attnKey = ''; _todayKey = ''; _nextKey = ''; _syncKey = '';/.test(reset) &&
   /_attnPainted = false;/.test(reset));
ok('...and the panes are resynced, since the selection just moved',
   /syncSplitPanes\(\); \} catch \(e\) \{\}/.test(reset));
/* MEASURED, NOT ASSUMED. Driven in the prototype on 3 Dec: after switching
   from Emily to Julia, _selected was null and the pane carried no-ws -- and
   still held Emily's client's markup, name and all. Hidden is not empty, and
   one class toggle away from visible is the same shape as the duplicate-id
   defect compatHost() exists to stop. */
ok('...and the pane is emptied, not merely hidden',
   /try \{ renderWorkspace\(\); \} catch \(e\) \{\}/.test(reset));
/* Same run: the address bar still read #clients/<Emily's client> under
   Julia's profile, so a reload would replay that route into a caseload it
   does not belong to. Replaced, not pushed: the previous person's client is
   not somewhere this person should be able to go Back to. */
ok('...and a route pointing at the previous CSM\u2019s client is replaced',
   /if \(window\.TributeRouter && \/#clients\\\/\/\.test\(location\.hash\)\)/.test(reset) &&
   /TributeRouter\.push\(\{ page: 'clients', client: null, section: null, layer: null \}, true\);/.test(reset));

/* Two triggers, deliberately. The hook fires before V1 repaints; the guard
   in tick() is the net under it, for any path that reaches a new profile
   without going through launchProfile. */
ok('the switch is hooked where V1 performs it',
   /function hookProfileSwitch\(\) \{/.test(SRC) && /window\.launchProfile = wrapped;/.test(SRC));
ok('...wrapped once, not once per tick', /if \(typeof orig !== 'function' \|\| orig\.__rdProfile\) return;/.test(SRC));
ok('...and installed from boot', /mountPalette\(\);\n    hookProfileSwitch\(\);/.test(SRC));
/* P has not changed yet inside the wrapper -- launchProfile is what changes
   it -- so asking who the profile is there answers with the one being left.
   Leaving _stateProfile null lets the guard fire again for the real one. */
ok('...leaving the guard to fire again for the profile actually opened',
   /try \{ resetViewState\(\); \} catch \(e\) \{\}\n      _stateProfile = null;/.test(SRC));
ok('the guard compares the live profile id and runs before any render',
   /const pid = \(A\(\)\.profile \|\| \{\}\)\.id \|\| null;\n    if \(pid === _stateProfile\) return false;/.test(SRC) &&
   /_decorating = true;\n    try \{\n      profileGuard\(\);/.test(SRC));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
