// Courtney's PTO workflow, 3 Dec:
//   "Emily's going on PTO. The hub realises that because it's keeping an eye
//    on her calendar, and in her home section under needs attention I would
//    say please have a needs attention at the top that says you have PTO
//    coming up in a week. Please make sure your coverage plan is up to date."
//
// Most of this existed and was pointed at the wrong person. TributePTO
// .readiness() has computed it since October -- "flag 5 business days before
// PTO starts if either the covering CSM or the coverage note is missing" --
// but its only reader was v2-metrics.js, Courtney's own management page. The
// manager could see Emily was not ready; Emily could not.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const RD = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
const PTO = fs.readFileSync(path.join(__dirname, '../v2/v2-pto.js'), 'utf8');
const MX = fs.readFileSync(path.join(__dirname, '../v2/v2-metrics.js'), 'utf8');

ok('the readiness rule is still the one October wrote',
   /Flag 5\s+business days before PTO starts if either is missing/i.test(PTO) &&
   /ready: noCover\.length === 0 && hasNotes/.test(PTO));
ok('...and Home reuses it rather than keeping a second copy',
   /TributePTO\.readiness\(\(p && p\.away\) \|\| \[\]\)/.test(RD));
ok('...which is the same function the metrics page reads',
   /window\.TributePTO\.readiness\(p\.away \|\| \[\]\)/.test(MX));

// ── it is YOUR PTO, not the team's ───────────────────────────────────────
ok('the row is filtered to the profile signed in',
   /return _ptoRows\.filter\(function \(r\) \{ return r\.profileId === pid; \}\)\[0\] \|\| null;/.test(RD));
ok('...and the read is cleared when the profile changes',
   /_ptoRows = null; _ptoKicked = false;/.test(RD));

// ── async source, synchronous row ────────────────────────────────────────
/* build() is a server read and attentionSignals() runs on every tick, so the
   fetch is kicked once and the row repaints when it lands. */
ok('the calendar is read once per session, not once per tick',
   /if \(_ptoKicked \|\| !window\.TributePTO \|\| !A\(\)\.ready\) return;\n    _ptoKicked = true;/.test(RD));
ok('...and the row repaints when it arrives',
   /_attnKey = '';[\s\S]{0,80}renderAttention\(\);/.test(RD));
/* THE FILE'S OWN RULE: an endpoint that failed is not an endpoint that said
   nothing. A calendar we could not read must not render as "no PTO booked". */
ok('a failed read leaves no tile rather than a reassuring one',
   /\.catch\(function \(\) \{ _ptoRows = null; \}\);/.test(RD));

// ── the number means what every other tile's number means ────────────────
/* Her rule: "The number on each tile is the number of rows you get when you
   click it." A countdown would have read well and broken it. */
ok('the count is what is missing, not a countdown',
   /out\.push\(\{ n: pto\.missingCover, label: pto\.missingCover === 1/.test(RD) &&
   !/label: away === 0 \? 'PTO starts today'/.test(RD));
ok('...and the date goes in the subtitle, where it still lands a week ahead',
   /const when = 'Your PTO starts ' \+ fmtShort\(pto\.start\);/.test(RD));
ok('...saying which half is missing', /label: 'Coverage note not written'/.test(RD));
ok('it points at the Coverage page', /sub: when, tone: 'warn', go: 'coverage' \}\);/.test(RD));
/* Under change of condition, which is the only clinically time-critical item
   on the row, and above the cadence backlogs. */
ok('it sits below change of condition and above the cadence counts',
   RD.indexOf("label: coc.length === 1 ? 'Change of condition'") <
   RD.indexOf("const when = 'Your PTO starts '") &&
   RD.indexOf("const when = 'Your PTO starts '") <
   RD.indexOf("'Client needs action' : 'Clients need action'"));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
