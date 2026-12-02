// High tier is seen every 45 days.
//
// Courtney, in the CSM / AI Support meeting on 2 Dec, describing it as
// something already live: "it will automatically set to a 90-day cadence
// unless the CSM feels like they're higher touch, and we've taught it that
// if it's higher touch it's going to send them to a 45-day cadence, the AI
// is going to do it itself... if they move them to a high tier they
// immediately go to a 45-day cadence. I just want to make sure they have
// the ability to adjust that if needed."
//
// It was not live. Tier drove the touchpoint clock (30 days) and the care
// conversation clock (180 days) and had never touched the visit clock, and
// all 34 high-tier clients sat on the 90-day default.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const SRC = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '../v2/redesign.css'), 'utf8');
const MX  = fs.readFileSync(path.join(__dirname, '../v2/v2-metrics.js'), 'utf8');
ok('the shipped copy and the build source agree',
   SRC === fs.readFileSync(path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));

// ── the rule ──────────────────────────────────────────────────────────────
ok('high tier is 45 days', /const TIER_HIGH_CAD = 45;/.test(SRC));
ok('...and everyone else is the 90-day standard',
   /return c\.tier === 'High' \? TIER_HIGH_CAD : CAD_DEFAULT;/.test(SRC));
ok('...and a client with no cadence stays without one',
   /if \(!c \|\| c\.freq === 'NA'\) return null;/.test(SRC));

/* DERIVED, NOT WRITTEN. Stamping freq = 45 onto 34 records would fill the
   Cadence changed column with the system's own decisions and destroy the
   thing Courtney asked for in the same meeting: seeing who CHOSE a tighter
   cadence. So nothing writes to the record. */
ok('the rule never writes to the client record',
   !/\.freq\s*=\s*(TIER_HIGH_CAD|45)/.test(SRC) && !/freq:\s*TIER_HIGH_CAD/.test(SRC));
ok('a CSM’s own choice beats the rule',
   /if \(cadenceChanged\(c\)\) return cadenceOf\(c\);/.test(SRC));

// ── it has to apply EVERYWHERE, or the Hub disagrees with itself ─────────
ok('the overdue test uses it', /d === null \|\| d > effCad\(c\)/.test(SRC));
ok('the visit status uses it', /const cad = effCad\(c\);/.test(SRC));
ok('the next-due date uses it', /const d = A\(\)\.fn\.nextDue\(c\.lastVisit, cad\);/.test(SRC));
ok('...by handing V1 the derived number rather than teaching V1 the rule',
   /V1's nextDue takes the cadence as an argument/.test(SRC));
ok('the "overdue by N days" wording uses it',
   /const by = daysSince\(c\.lastVisit\) - effCad\(c\);/.test(SRC));
ok('the cadence clocks use it', /add\('Visit', effCad\(c\), c\.lastVisit, nextVisit\(c\)\)/.test(SRC));
/* A high-tier short-hour client must not soften on the strength of a 90
   that no longer applies to them. */
ok('short-hour measures against the effective cadence, not the raw field',
   /if \(c\.freq === 'NA' \|\| effCad\(c\) < 90\) return false;/.test(SRC));

/* Courtney's KSF page computed visitOverdue off c.freq. Left alone it
   would have gone on saying 90 for a client the client page had moved to
   45: two numbers for one question, on the two pages a manager reads
   against each other. */
ok('the KSF metrics page asks for the same rule',
   /window\.TributeRedesign\.effCad\(c\)/.test(MX));
ok('...and is exported for it to ask', /effCad: effCad,/.test(SRC));
ok('...with the old behaviour as the fallback if the layer has not loaded',
   /\(parseInt\(c\.freq, 10\) \|\| 90\)/.test(MX));

// ── a CSM can see which number they are being held to, and why ───────────
ok('the client record says where the cadence came from',
   /src === 'tier' \? ' \\u00b7 high need'/.test(SRC));
ok('the cadence card says it in words',
   /Visit cadence: every ' \+ plural\(effCad\(c\), 'day'\)/.test(SRC));
ok('...naming the tier when the tier set it', /set by High need/.test(SRC));
ok('...and naming the override when a person set it', /set by a CSM, overriding the/.test(SRC));
/* .rd-cad uses display:contents inside a three-column grid, so a note
   dropped between two rows lands in one cell unless it spans them. */
ok('...without breaking the three-column grid it sits in',
   /\.rd-cad-why \{[\s\S]{0,120}grid-column: 1 \/ -1;/.test(CSS));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
