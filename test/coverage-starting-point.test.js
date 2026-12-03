// The Coverage list said "Needed" in red about every client.
//
// Courtney, 3 Dec: "see how it says like needed all right here, down the
// side? I kind of want that to go away... I just would like to see if we
// could pull a one-time for all the clients, like a coverage plan so it
// lives there, and then Emily could go back in and edit it, but not start
// from total scratch. I don't want them to have to go through 30 clients and
// do this when we first roll it out."
//
// The baseline already existed. V1's covPrefill() builds one from the care
// team, the family contact and the current Pulse headline, and _covFill()
// drops it into the form. It only ran when a CSM opened that one client, so
// the LIST still called every client Needed and the page read as thirty jobs
// rather than thirty confirmations.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const RD = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
const V1 = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '../v2/redesign.css'), 'utf8');
ok('the shipped copy and the build source agree',
   RD === fs.readFileSync(path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));

// ── it reuses V1's baseline rather than inventing a second one ───────────
ok('the baseline is V1’s own covPrefill', /if \(typeof window\.covPrefill !== 'function'\) return null;/.test(RD));
ok('...which V1 still defines', /function covPrefill\(c\)\{/.test(V1));
ok('...and a client with nothing known yields no baseline',
   /return has\.length \? \{ has: has, pre: pre \} : null;/.test(RD));
ok('...so "Needed" stays red where it is true',
   /if \(!base\) \{\n        needed\+\+;/.test(RD));

/* NOT A BULK WRITE. Saving a machine-built note under a CSM's name would make
   this page say a human had written something they had never seen, and a
   covering CSM reads it during a handover precisely because they do not know
   the client. That is the one place a confident wrong answer does damage. */
ok('nothing is written to the shared document',
   !/setCov\(/.test(RD) && !/shared\.coverage\s*=/.test(RD));
ok('the row says it is a starting point, not a note',
   /pill\.textContent = 'Starting point';/.test(RD));
ok('...and says what is in it', /'Open it to confirm ' \+ base\.has\.join\(', '\)/.test(RD));
ok('...naming the three things the baseline can carry',
   /if \(pre\.cg\) has\.push\('caregivers'\);/.test(RD) &&
   /if \(pre\.fam\) has\.push\('family contact'\);/.test(RD) &&
   /if \(pre\.concerns\) has\.push\('what Pulse is flagging'\);/.test(RD));

// ── decorating V1's markup safely ────────────────────────────────────────
/* The id comes off the row's own handler, not from the order of the list, so
   a re-render between reading and decorating cannot put one client's
   baseline on another client's row. */
ok('a row is matched to its client by its own handler, not by position',
   /const m = \(row\.getAttribute\('onclick'\) \|\| ''\)\.match\(\/value='\(\[\^'\]\+\)'\/\);/.test(RD));
ok('...against the markup V1 actually emits',
   /onclick="document\.getElementById\('cov-sel'\)\.value='\$\{c\.id\}';loadCovNote\(\);"/.test(V1));

/* IDEMPOTENT, which it was not at first. Reading the pill TEXT alone meant
   that after the first pass it said "Starting point", so the second pass
   counted none of them and deleted the line under the progress bar it had
   just written. The marker is what makes repeated ticks safe. */
ok('an already-relabelled row is recognised on the next tick',
   /const mine = pill\.dataset\[COV_DEC\] === '1';/.test(RD) &&
   /if \(String\(pill\.textContent\)\.trim\(\) !== COV_RED && !mine\) return;/.test(RD));
ok('...and is not relabelled twice', /if \(mine\) return;                                  \/\/ already relabelled/.test(RD));
/* Pulse can arrive and leave between passes. A row whose baseline has gone
   must say so again rather than keep a stale label. */
ok('a baseline that disappears puts the row back',
   /if \(mine\) \{\n          delete pill\.dataset\[COV_DEC\];\n          pill\.textContent = COV_RED;/.test(RD));
ok('...including its subtitle', /s0\.textContent\.replace\(\/Open it to confirm \.\*\$\/, 'No note yet'\)/.test(RD));

// ── the arithmetic she objected to ───────────────────────────────────────
ok('the progress bar gains a line saying how many are confirmations',
   /' a starting point ready to confirm' \+/.test(RD) &&
   /' need writing from scratch'/.test(RD));
ok('...which is removed rather than left stale when none are',
   /if \(!txt\) \{ if \(note\) note\.remove\(\); return; \}/.test(RD));
ok('...and has a style', /\.rd-cov-base \{/.test(CSS));

// ── it runs with the rest of the decoration pass ─────────────────────────
/* Inside tick(), where _decorating is true, so the MutationObserver ignores
   what it changes and cannot drive itself in a loop. */
ok('it runs inside the decoration pass', /recomposeProfileScreen\(\);\n      decorateCoverage\(\);/.test(RD));
ok('...which the observer ignores while it runs', /if \(!relevant \|\| _decorating\) return;/.test(RD));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
