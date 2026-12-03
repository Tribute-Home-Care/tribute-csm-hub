// "Any CSM visit should count towards a visit."  — Andrew, 3 Dec
//
// It already did. A Home Visit or Home Assessment booked in Viv is credited
// to the CLIENT whoever performed it (mergeVivProfile: "A Home Visit/
// Assessment counts for the CLIENT no matter who performed it — covering
// CSMs and market support keep the client's cadence alive"), and lastVisit
// moves forward from that list.
//
// The defect is the WINDOW. The csm_hub feed defaults to weeksBack=9, so it
// has only ever carried 63 days of visits, and it is used to judge a 90-day
// cadence. A client visited 70 days ago — comfortably inside their cadence —
// is absent from it, lastVisit stays blank, and the Hub announces "No visit
// on record" about somebody who was visited on time. Chicago is worst hit:
// newest market, so almost no visit of theirs has ever landed in a 63-day
// scan. That is Julia's "it thinks there's no visits for any of my Chicago
// clients" and Emily's "that's just not accurate".
//
// Widening the feed belongs in the API. What belongs here is not claiming
// more than the Hub can see.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const RD = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
const V1 = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
ok('the shipped copy and the build source agree',
   RD === fs.readFileSync(path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));

// ── the rule itself is not what was wrong ────────────────────────────────
ok('a Viv visit still counts for the client whoever performed it',
   /A Home Visit\/Assessment counts for the CLIENT no matter who performed it/.test(V1) &&
   /const mineV=\(data\.visits\|\|\[\]\)\.filter\(v=>vmap\[v\.cid\]\|\|names\.includes\(v\.csm\)\);/.test(V1));
ok('...and still moves lastVisit forward', /roster\.forEach\(c=>\{const lv=lastByClient\[c\.id\];if\(lv&&\(!c\.lastVisit\|\|lv>c\.lastVisit\)\)c\.lastVisit=lv;\}\);/.test(V1));

// ── the window the Hub can actually see ──────────────────────────────────
ok('the feed reports the window it covered, and the Hub keeps it',
   /DATA\.shared\.viv=\{generatedAt:data\.generatedAt,window:data\.window,/.test(V1));
ok('...and the layer reads it rather than assuming', /function vivWindowStart\(\) \{/.test(RD));
ok('...rejecting anything that is not a date', /\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(String\(st\)\)/.test(RD));

/* The two cases separate cleanly on when care started versus when the window
   began. Inside the window, the Hub has seen the client's whole history with
   us and a blank really does mean nobody has been. */
ok('a blank is a fact only when the window covers the whole relationship',
   /function visitWindowCovers\(c\) \{/.test(RD) &&
   /return !!started && started >= w;/.test(RD));
ok('...a client not fed by Viv is always covered, having no feed behind them',
   /if \(!c \|\| !c\.vivId\) return true;/.test(RD));
ok('...and with no feed at all the Hub says the plain thing rather than a date',
   /if \(!w\) return true;/.test(RD));

// ── what it says now ─────────────────────────────────────────────────────
ok('it still says "No visit on record" where that is true',
   /if \(visitWindowCovers\(c\)\) return \{ tone: 'bad', kind: 'visit', text: 'No visit on record', rank: 1 \};/.test(RD));
ok('...and names the window where it is not',
   /text: 'No visit recorded since ' \+ fmtShort\(w\)/.test(RD));
/* SAME TONE, SAME RANK, SAME PLACE. Demoting it would hide exactly the
   backfill Maryland needs before it can read anything. Only the claim is
   corrected, not the urgency. */
const branch = RD.slice(RD.indexOf("if (vs === 'never')"), RD.indexOf("if (vs === 'overdue')"));
ok('...with the urgency unchanged either way',
   (branch.match(/tone: 'bad'/g) || []).length === 2 &&
   (branch.match(/rank: 1/g) || []).length === 2);
/* And the next step. "No visit recorded since 1 Oct" is the same obligation
   as "No visit on record"; without the second spelling these rows fell
   through to "Book it or defer it", which is advice for a cadence slipping
   rather than for a visit nobody can find. */
ok('the next step still reads "Schedule in-person visit"',
   /\/no visit \(on record\|recorded\)\|visit overdue\/i\.test\(ex\.text\) \? 'Schedule in-person visit'/.test(RD));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
