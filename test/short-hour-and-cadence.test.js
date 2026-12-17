// Short-hour visits, and who changed a cadence.
//
// Both from the CSM / AI Support meeting, 2 Dec.
//
// Courtney: "for truly short-hour clients, once a quarter is fine, but if
// they miss a short-hour visit I don't think it's the end of the world per
// se." And, on the manager view: "if someone puts everyone at 45 days, I
// can talk to them as to why. I'm actually not worried about not enough.
// I'm worried about them going too much."
//
// Measured against the live caseload the same day, which is why this is
// worth any code at all: of the NINE clients with a visit overdue, SEVEN
// were short-hour and NONE were high tier. And of 243 trackable clients,
// 243 sat on the 90-day default -- the override had never been used once,
// including on all 34 high-tier clients.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const SRC = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
ok('the shipped copy and the build source agree',
   SRC === fs.readFileSync(path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));

// ── short-hour ────────────────────────────────────────────────────────────
ok('short-hour is read from the field that is actually populated',
   /function isShortHour\(c\) \{ return String\(\(c && c\.weeklyHours\) \|\| ''\) === SHORT_HOUR; \}/.test(SRC));
/* The cadence has to BE quarterly. A CSM who tightens a short-hour client
   to 30 days has made a decision, and a decision that slips is news. */
/* Against the EFFECTIVE cadence, not the raw field: a high-tier
   short-hour client is on 45 from 2 Dec, and must not be softened on the
   strength of a 90 that no longer applies to them. */
ok('...and only counts when the cadence is quarterly or longer',
   /if \(c\.freq === 'NA' \|\| effCad\(c\) < 90\) return false;/.test(SRC));

/* ANDREW, 2 Dec: "For Maryland, it doesn't matter if they are short hour
   or not." Maryland is regulated; a missed visit is a compliance finding
   whatever the hours are. */
ok('Maryland is exempt from the exemption',
   /return clientState\(c\) !== 'MD' && clientState\(c\) !== '';/.test(SRC));
/* Failing OPEN here would hide a regulated miss because a market string
   did not parse. It fails closed instead. */
ok('...and an unknown state does not soften either',
   /clientState\(c\) !== ''/.test(SRC));
/* One definition of which state a client is in, not a second list of
   market names to keep in step by hand. */
ok('the state comes from V1’s own market map',
   /PULSE_MKT_STATE\[m\]\) return PULSE_MKT_STATE\[m\];/.test(SRC));
ok('...named bare behind typeof, because a top-level const is not on window',
   /typeof PULSE_MKT_STATE !== 'undefined'/.test(SRC) &&
   /typeof PULSE_HUB_STATE !== 'undefined'/.test(SRC));

/* WORDING CHANGED 17 Dec 2026, rule untouched. Courtney, 15 Dec: "Some say
   visit overdue 60 days and some say quarterly visit?" Both rows now say
   "Visit overdue by N days (due every 90)", and the short-hour one keeps its
   tag. Tone and rank are pinned exactly as before. */
ok('a short-hour miss is amber, and says why',
   /tone: 'warn', rank: 5,[\s\S]{0,140}'Visit overdue by ' \+ plural\(by, 'day'\) \+ every \+ ' \\u00b7 short-hour'/.test(SRC) &&
   !/Quarterly visit overdue '/.test(SRC));
/* Rank 4 and 5 are read elsewhere as the watch band (onWatch, and the Home
   buckets). A brand new rank would have fallen through to 'week' and read
   as something DUE rather than something missed. */
ok('...on the existing watch rank rather than a new one',
   /rank: 5,/.test(SRC) && !/rank: 9/.test(SRC));
ok('...while a real overdue visit stays red',
   /return \{ tone: 'bad', kind: 'visit', text: 'Visit overdue by ' \+ plural\(by, 'day'\) \+ every, rank: 2 \};/.test(SRC));
/* 37 of the 74 clients with no visit on record are short-hour. Softening
   those would hide the backfill that has to happen before Maryland can
   read anything at all. */
/* STILL UNTOUCHED, in both of its spellings. The 'never' branch now says
   "No visit recorded since <date>" when the Viv feed's window started after
   the client's care did -- because 63 days of a three-year relationship
   cannot show an absence -- and the plain "No visit on record" when the
   window does cover their whole history. The short-hour softening must apply
   to NEITHER: tone bad and rank 1 both ways, no rank 5, no 'warn'. */
const neverBranch = SRC.slice(SRC.indexOf("if (vs === 'never')"),
                              SRC.indexOf("if (vs === 'overdue')"));
ok('a client with NO visit on record is untouched',
   /text: 'No visit on record', rank: 1/.test(neverBranch) &&
   (neverBranch.match(/tone: 'bad'/g) || []).length === 2 &&
   (neverBranch.match(/rank: 1/g) || []).length === 2 &&
   !/rank: 5/.test(neverBranch) && !/shortHourQuarterly/.test(neverBranch));
ok('...in the spelling used when the window cannot see their whole history',
   /text: 'No visit recorded since ' \+ fmtShort\(w\)/.test(neverBranch));
ok('the client’s own cadence card says why it is amber',
   /Overdue \\u00b7 quarterly, short-hour/.test(SRC) || /Overdue · quarterly, short-hour/.test(SRC));

// ── who changed a cadence ────────────────────────────────────────────────
ok('the team table has a cadence column', /\['cad', 'Cadence changed'\]/.test(SRC));
ok('...counting clients off the default, either way',
   /function cadenceChanged\(c\) \{ const n = cadenceOf\(c\); return n !== null && n !== CAD_DEFAULT; \}/.test(SRC));
ok('...with tighter counted separately, since that is the half she asked about',
   /cadTight: fCad\.filter\(function \(c\) \{ return cadenceOf\(c\) < CAD_DEFAULT; \}\)\.length,/.test(SRC));
ok('...and tighter is the one that is marked',
   /\(k === 'cad' && r\.cadTight\) \? 'warn'/.test(SRC));
ok('the number opens the list behind it, like every other count',
   /cad: 'on a cadence somebody changed'/.test(SRC));
ok('...which names the cadence, not the unrelated exception',
   /n < CAD_DEFAULT \? 'tighter than the ' \+ CAD_DEFAULT \+ '-day default'/.test(SRC));

/* THE EMPTY STATE IS THE FINDING, so it must not render as a broken
   column of noughts. Today every client really is on 90. */
ok('a column of noughts says which kind of nought it is',
   /Cadence changed is nought across the team/.test(SRC));
ok('...and does not let it read as nobody having looked',
   /That is the ' \+\s*'default standing, not a decision anybody has made per client/.test(SRC));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
