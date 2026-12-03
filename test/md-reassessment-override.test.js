// Kristen's manual override on the Maryland board, and Courtney's condition
// on granting it.
//
// Kristen, 3 Dec: "I spoke with the son and documented that in Viv. So that
//   was addressed." The board still said it was owed.
// Courtney:       "I would like you to still write why you're editing it...
//   so we can pull that data back and show people there was a reason."
//
// The server clears a reassessment trigger with exactly one thing -- a dated
// formal assessment later than the event:
//     (c.cocAll||[]).forEach(x => { if (x.date && (!asmt||!asmt.date||x.date>asmt.date)) triggers.push(...) })
// A clinical update note, a documented call and a visit chart clear nothing,
// because none of them is an assessment. Teaching the server to read a
// nurse's note is an API change (those notes are not in the Maryland payload
// at all). This is the human account of it, in the meantime.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const RD = fs.readFileSync(path.join(__dirname, '../v2/redesign.js'), 'utf8');
const WF = fs.readFileSync(path.join(__dirname, '../v2/workflows.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '../v2/redesign.css'), 'utf8');
const H = process.env.HOME;
ok('redesign.js ships what the prototype holds',
   RD === fs.readFileSync(path.join(H, 'tribute-csm-hub-redesign/prototype/redesign.js'), 'utf8'));
ok('workflows.js ships what the prototype holds',
   WF === fs.readFileSync(path.join(H, 'tribute-csm-hub-redesign/prototype/workflows.js'), 'utf8'));

// ── the record ───────────────────────────────────────────────────────────
ok('a resolution is stored in the shared document, like every other override',
   /d\.shared\.mdResolved = d\.shared\.mdResolved \|\| \{\};/.test(RD) &&
   /window\.queueSave\(\)/.test(RD));
/* KEYED TO THE EVENT, NOT THE CLIENT. mdChecked is per client, which is right
   for "somebody looked at this page" and wrong here: clearing the 12 November
   change of condition must not clear one reported next week. */
ok('the key is the client, the date and the kind',
   /return String\(cid\) \+ '\|' \+ String\(\(t && t\.date\) \|\| ''\) \+ '\|' \+ String\(\(t && t\.kind\) \|\| ''\);/.test(RD));
ok('...so a new event arrives unresolved',
   /mdResolutions\(\)\[mdTriggerKey\(cid, t\)\] \|\| null/.test(RD));

// ── the reason, which is the whole condition ─────────────────────────────
ok('an empty reason is not saved', /why = String\(why \|\| ''\)\.trim\(\);\n      if \(!why\) return false;/.test(RD));
ok('...and the prompt re-asks rather than giving up',
   /if \(!String\(v \|\| ''\)\.trim\(\)\) \{ askMdResolved\(cid, t, v\); return; \}/.test(RD));
ok('...and cancelling is told apart from answering nothing',
   /if \(v === null\) return;/.test(RD));
ok('the record keeps who and when beside the reason',
   /by: \(A\(\)\.profile \|\| \{\}\)\.name \|\| '',/.test(RD) && /at: new Date\(\)\.toISOString\(\),/.test(RD));
/* The server re-derives triggers on every run. If one later changes shape or
   disappears, the audit record still has to say what was cleared. */
ok('...and a copy of what was cleared, so the record survives the trigger',
   /forDate: \(t && t\.date\) \|\| '', forKind: \(t && t\.kind\) \|\| '',/.test(RD));
ok('the prompt says plainly where the answer ends up',
   /what we would ' \+\n {12}'show an auditor/.test(RD));

// ── one definition of "still owed" ───────────────────────────────────────
/* Four places read the reassessment count: the filter, the row line, the KPI
   tile and the detail panel. Four copies of the rule is how a tile and the
   list under it come to disagree, and this is the board about to be audited.
   Courtney's rule from 17 Nov: if the badge says 9, the list has 9 in it. */
ok('redesign.js owns it', /function mdOpenTriggers\(r\) \{[\s\S]{0,200}filter\(function \(t\) \{ return !mdResolvedFor\(r\.cid, t\); \}\)/.test(RD));
ok('...and exports it', /mdOpenTriggers: mdOpenTriggers,/.test(RD));
ok('...the requirement state reads it', /const a = r\.lastAssessment, ini = r\.initial \|\| \{\}, tr = mdOpenTriggers\(r\);/.test(RD));
ok('...the caseload tile reads it', /mdOpenTriggers\(r\)\.length > 0; \}\)\.length;/.test(RD));
ok('...the board asks for it rather than keeping a copy',
   /const openTriggers = \(r\) => \{[\s\S]{0,160}R\.mdOpenTriggers\(r\)/.test(WF));
ok('...the reassess filter reads it', /if \(view === 'reassess'\) return openTriggers\(r\)\.length > 0/.test(WF));
ok('...the row line reads it', /const _ot = openTriggers\(r\)\.length;/.test(WF));
ok('...the KPI tile reads it', /\['Reassessment owed', rows\.filter\(function \(r\) \{ return openTriggers\(r\)\.length > 0; \}\)\.length\]/.test(WF));
ok('nothing on the board still reads the raw count',
   !/r\.reassessmentCount > 0/.test(WF));
/* V1's _mdFlags is the application's own summary and still counts every
   trigger. It cannot be changed from here, so its entry is REPLACED rather
   than a second one added beside it -- otherwise a client whose only flag
   was a cleared trigger stayed in Needs attention with nothing on the board
   to explain why. */
ok('V1’s own flag line is corrected, not duplicated',
   /rest = raw\.filter\(function \(f\) \{ return !\/reassessment\(s\)\? owed\/i\.test\(String\(f\)\); \}\)/.test(WF) &&
   /return n > 0 \? rest\.concat/.test(WF));

// ── what the panel shows ─────────────────────────────────────────────────
ok('every trigger is listed, cleared ones included',
   /\(r\.reassessmentOwed \|\| \[\]\)\.map\(function \(t, i\) \{/.test(WF));
ok('...an open one offers the account', /data-trigfix="/.test(WF) && /Already addressed/.test(WF));
ok('...a cleared one shows the reason, the name and the date',
   /<b>Addressed:<\/b> ' \+ esc\(res\.why\)/.test(WF) && /esc\(res\.by \|\| 'somebody'\)/.test(WF));
ok('...and can be put back', /data-trigundo="/.test(WF) && /Put it back/.test(WF));
ok('...and is struck through rather than hidden',
   /\.md-trig\.done > strong \{ text-decoration: line-through/.test(CSS));
ok('the controls do not fire the row underneath them',
   (WF.match(/ev\.stopPropagation\(\);\n        const t = \(r\.reassessmentOwed/g) || []).length === 2);

// ── who may sign it ──────────────────────────────────────────────────────
/* A manager reading someone else's board must not sign an audit record in
   their own name without unlocking. setMdChecked had no guard at all, which
   was survivable while it only recorded "somebody looked". */
ok('a read-only view-as cannot record a resolution',
   /if \(roRefuse\(\)\) return false;/.test(RD));
ok('...nor undo one', /if \(roRefuse\(\)\) return;\n      const d = A\(\)\.data;/.test(RD));
ok('...and the refusal explains itself rather than doing nothing',
   /function roRefuse\(\) \{[\s\S]{0,200}window\._viewAsRefuse\(\)/.test(RD));
ok('the older Mark-checked write is guarded too',
   /function setMdChecked\(cid, on\) \{\n    try \{\n      if \(roRefuse\(\)\) return;/.test(RD));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
