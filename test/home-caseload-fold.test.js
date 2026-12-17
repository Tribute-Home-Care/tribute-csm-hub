// Caseload health, folded to one line at the bottom of Home.
//
// Courtney, 17 Nov: "Caseload health is manager information. CSMs don't need
// tier mix and touch counts every morning. That belongs on Team Overview or
// the KPI Tracker." Her layout: one line at the bottom, closed by default.
//
// It is folded rather than deleted. She said CSMs do not need it each morning,
// not that nobody needs it. Folding also retires two of the three disagreeing
// numbers she found, because High touch and the 30-day touch count were only
// ever confusing standing next to High Need and the compliance figure.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const SRC = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
const CODE = strip(SRC);
const CSS = fs.readFileSync(path.join(__dirname, '../v2/redesign.css'), 'utf8');
ok('the shipped copy and the build source agree',
   SRC === fs.readFileSync(path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));

/* HER HOME IS TWO COLUMNS. The order is unchanged, but visits, the CSM's
   own work and caseload health are now a RAIL beside the list rather than
   three full-width sections stacked below it. Stacked, a CSM scrolled past
   twenty-five rows to reach their own to-do list; hers fits a screen. */
/* 17 Dec 2026: two tickets took two of the three out. "I don't think we need
   the little visit tab on the right" removed the visits block, and caseload
   health moved to the top of Clients. The rail is the CSM's own work. */
ok('the rail holds the CSM\'s own work, and neither visits nor caseload health',
   /rail\.appendChild\(sTools\);/.test(CODE) &&
   !/rail\.appendChild\(sNext\)/.test(CODE) && !/rail\.appendChild\(sCase\)/.test(CODE));
ok('...and the rail is the right-hand column of Home',
   /const rail = sAttn\.querySelector\('\.rd-hr'\);/.test(CODE) &&
   /#rd-home-cols \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 320px;/.test(CSS));
/* 1199, NOT 1080. From 1081 to 1199 a fixed 320px rail sat beside Today's
   list: measured at a 1100px viewport the card was 462px wide, so even as a
   four-column grid the reason got 86px and the next step 66px. Nothing
   overlapped and nothing was clipped, and it was still unreadable. The rail
   now comes off at the same width the list changes shape. */
ok('...and it drops under the list on a narrow screen, rather than squeezing it',
   /@media \(max-width: 1199px\) \{\s*\n\s*#rd-home-cols \{ grid-template-columns: minmax\(0, 1fr\); \}/.test(CSS));
/* Today's list no longer has a width at which it "becomes" a grid: the grid
   is its layout everywhere, because six columns were wrong at every width
   rather than only at narrow ones. The rail keeps 1199 on its own merits --
   below that the card is too narrow to read the reason in. */
ok('...and Today\'s list is a grid at every width, so there is nothing to pair with',
   !/@media \(max-width: 1199px\) \{\s*\n\s*\.rd-td-t,/.test(CSS));
/* HOME IS A PAGE OF CARDS. Every section bled into the page with no edge, so
   the list, the visits and the CSM s own work floated in one field with
   nothing grouping them. The edges ARE the organisation, and one heading
   style does the job that three weights were doing. */
ok('each rail section is a card',
   /#rd-home-cols \.rd-hr > \.rd-sec \{[\s\S]{0,160}border: 1px solid var\(--line\);/.test(CSS));
ok('...with one heading style, shared with the list card',
   /#rd-home-cols \.rd-hr > \.rd-sec > \.rd-sec-h h3 \{[\s\S]{0,160}text-transform: uppercase;/.test(CSS));
ok('...and a card inside a card loses its own frame, rather than boxing twice',
   /#rd-home-cols \.rd-hr \.card \{[\s\S]{0,120}border: 0;/.test(CSS));

/* THE FOLD IS GONE (17 Dec 2026). Everything this file used to assert about
   it, closed on arrival, a caret, role=button, Enter and Space, was true of
   a section that no longer folds: the ticket of 15 Dec asks for caseload
   health to "live at the top of the page" on Clients, open. Asserting the
   absence here so the fold cannot come back by accident; where the card went
   and how it draws is in courtney-dec15-batch2.test.js. */
ok('caseload health is not a folding section any more',
   !/sCase\.classList\.add\('rd-sec-fold'\);/.test(CODE) &&
   !/caseH\.setAttribute\('aria-expanded'/.test(CODE) &&
   !/Tier mix, touch counts and visit compliance/.test(CODE));
ok('...it is handed to the Clients page instead', /placeCaseload\(sCase\);/.test(CODE));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
