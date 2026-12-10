/* The Hub feedback queue, worked through on 10 December 2026.

   Each block is one ticket. Where the rule can be run it is run; where it is
   wiring, the wiring is asserted in BOTH copies, because v2/redesign.js and
   v2/workflows.js are generated from the prototype and an edit to the
   generated copy alone is reverted by the next build. */
const fs = require('fs'), path = require('path'), os = require('os');
const read = (p) => fs.readFileSync(p, 'utf8');
const RD = read(path.join(__dirname, '../v2/redesign.js'));
const WF = read(path.join(__dirname, '../v2/workflows.js'));
const CL = read(path.join(__dirname, '../v2/v2-client.js'));
const CSS = read(path.join(__dirname, '../v2/redesign.css'));
const PROTO = path.join(os.homedir(), 'tribute-csm-hub-redesign/prototype');
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  PASS  ' + name); } else { fail++; console.log('  FAIL  ' + name); } };
// A one-line function ends on its own line; a longer one ends at the first
// closing brace at the layer's two-space indent.
const fn = (src, name) =>
  (src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[^\\n]*\\}(?=\\n)')) ||
   src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')) || [''])[0];

console.log('--- the generated copies are the prototype ---');
if (fs.existsSync(PROTO)) {
  ok('redesign.js matches its source', read(path.join(PROTO, 'redesign.js')) === RD);
  ok('workflows.js matches its source', read(path.join(PROTO, 'workflows.js')) === WF);
  ok('v2-client.js was mirrored back', read(path.join(PROTO, 'v2-client.js')) === CL);
}

console.log('\n--- on hold is not behind (Emily, 4 Dec) ---');
const isOnHold = eval('(' + fn(RD, 'isOnHold') + ')');
ok('Viv\'s spelling is recognised', isOnHold({ vivStatus: 'onhold' }) && isOnHold({ vivStatus: 'On-Hold' }) && isOnHold({ vivStatus: 'on hold' }));
ok('...and nothing else is', !isOnHold({ vivStatus: 'active' }) && !isOnHold({ vivStatus: 'pending-discharge' }) &&
   !isOnHold({ vivStatus: 'processing' }) && !isOnHold({}) && !isOnHold(null));
{
  // needsAction, run against stand-ins for its neighbours.
  let pulse = '', ex = null, risk = null;
  const pulseLevel = () => pulse, exceptionFor = () => ex, s30Risk = () => risk;
  const needsAction = eval('(' + fn(RD, 'needsAction') + ')');
  ex = { tone: 'bad' };
  ok('an on-hold client with a red status row does not need action', needsAction({ vivStatus: 'onhold' }) === false);
  ok('...an active one with the same row still does', needsAction({ vivStatus: 'active' }) === true);
  pulse = 'red'; ex = null;
  ok('...and a red Pulse flag still counts while on hold', needsAction({ vivStatus: 'onhold' }) === true);
}
ok('At Risk in the first 30 days is not raised for a client on hold',
   /function s30Risk\(c\) \{\n\s*if \(isOnHold\(c\)\) return null;/.test(RD));
ok('Today builds no onboarding or cadence row for them',
   /if \(isOnHold\(c\)\) return;\n\s*if \(age !== null && age <= win\) \{/.test(RD));
ok('the status is said quietly, not in red',
   /if \(isOnHold\(c\)\) return \{ tone: 'mute', isStatus: true, kind: 'status', text: label, rank: 10 \};/.test(RD));
ok('they have a tab of their own', /else if \(_view === 'hold'\) list = list\.filter\(function \(r\) \{ return isOnHold\(r\.c\); \}\);/.test(RD));

console.log('\n--- wording (Courtney, 1 Dec) ---');
ok('the column is a suggestion', /scope="col">Suggested next step</.test(RD));
ok('nobody is told to "work" a checklist', !/step: [^\n]*'Work the /.test(RD) && !/: 'Work the /.test(RD) && /'Go through the onboarding checklist'/.test(RD));

console.log('\n--- the whole Pulse note from Home (Courtney, 1 Dec) ---');
ok('a Pulse row offers it', /data-readcid="' \+ esc\(r\.cid\)/.test(RD) && /function readPulse\(cid\) \{/.test(RD));
ok('it opens wide', /wide: true, width: 720,/.test(RD));
ok('every value is escaped before it reaches the dialog\'s html slot',
   /<p>' \+ esc\(text\) \+ '<\/p>/.test(RD) && /<li>' \+ esc\(x\) \+ '<\/li>/.test(RD));
ok('the row does not also open the client when it is pressed',
   /\[data-readcid\]', el\)\.forEach\(function \(b\) \{\n\s*b\.addEventListener\('click', function \(ev\) \{ ev\.stopPropagation\(\);/.test(RD));

console.log('\n--- a to-do opens its client (Courtney, 24 Nov) ---');
ok('the names are linked after V1 draws the list', /try \{ linkTodoClients\(\); \} catch \(e\) \{\}/.test(RD));
ok('...only when the rows and the to-dos line up', /if \(items\.length !== order\.length\) return;/.test(RD));
ok('...through the one function that opens a client', /openClient\(t\.clientId\)/.test(RD));

console.log('\n--- a different profile opens on Home (Courtney, 1 Dec) ---');
ok('only on a switch, so a deep link into the first profile survives',
   /const switching = _profileOpened;\n\s*_profileOpened = true;/.test(RD) && /if \(switching\) \{/.test(RD));

console.log('\n--- how far ahead the schedule looks (Courtney, 25 Nov) ---');
ok('two choices, the second being the server\'s limit', /\[\[14, 'Next 2 weeks'\], \[28, 'Next 4 weeks'\]\]/.test(RD));
ok('the default read sends no parameter, so it keeps its cache entry', /\(f && f !== 14 \? '&fwd=' \+ f : ''\)/.test(CL));
ok('a read in flight for the old window is waited for, not reused',
   /if \(e\.state === 'loading' && e\.promise\) e\.promise\.then\(again, again\);/.test(CL));

console.log('\n--- one visit is not a place on the team (Courtney, 24 Nov) ---');
ok('the team is whoever has two or more visits', /const ongoing = team\.filter\(function \(t\) \{ return \(t\.visits \|\| 0\) >= 2; \}\);/.test(RD));
ok('...and a single visit is listed under them, not hidden', /One visit only, likely covering/.test(RD) && /\.rd-team-once/.test(CSS));

console.log('\n--- Maryland: accounted for in writing (Kristen, 8 Dec) ---');
{
  let store = {};
  const A = () => ({ data: { shared: { mdWaived: store } } });
  const MD_WAIVE_REGS = { initial: 1, weekly: 1 };
  const mdWaivers = eval('(' + fn(RD, 'mdWaivers') + ')');
  const mdWaiveKey = eval('(' + fn(RD, 'mdWaiveKey') + ')');
  const mdMissedWeeks = eval('(' + fn(RD, 'mdMissedWeeks') + ')');
  const mdWaiveFact = eval('(' + fn(RD, 'mdWaiveFact') + ')');
  const mdWaivedFor = eval('(' + fn(RD, 'mdWaivedFor') + ')');
  const wk = (a) => a.map(w => ({ week: w[0], touched: w[1] }));
  const r = { cid: 'c1', initial: { careStarted: '2026-09-23', ok: false },
              weeklyTouch: wk([['2026-11-01', true], ['2026-11-08', false], ['2026-11-15', false]]) };
  ok('nothing is waived until somebody says so', mdWaivedFor(r, 'initial') === null && mdWaivedFor(r, 'weekly') === null);
  store['c1|initial'] = { why: 'escort only', forFact: mdWaiveFact(r, 'initial') };
  store['c1|weekly'] = { why: 'no visits those weeks', forFact: mdWaiveFact(r, 'weekly') };
  ok('a reason clears the requirement it was written about', !!mdWaivedFor(r, 'initial') && !!mdWaivedFor(r, 'weekly'));
  ok('a blank reason clears nothing', (store['c1|initial'].why = ' ', mdWaivedFor(r, 'initial') === null));
  store['c1|initial'].why = 'escort only';
  ok('a new care start date is judged again',
     mdWaivedFor(Object.assign({}, r, { initial: { careStarted: '2027-02-01' } }), 'initial') === null);
  ok('a week ageing out of the window does not disturb it',
     !!mdWaivedFor(Object.assign({}, r, { weeklyTouch: wk([['2026-11-15', false], ['2026-11-22', true]]) }), 'weekly'));
  ok('...but a NEW week with no note brings it back',
     mdWaivedFor(Object.assign({}, r, { weeklyTouch: wk([['2026-11-15', false], ['2026-11-29', false]]) }), 'weekly') === null);
  ok('only these two requirements can be accounted for this way', mdWaivedFor(r, 'cadence') === null);
}
ok('the answer is applied to the row, so every surface reads it', /wrapped\.__rdWaive = true;\n\s*window\._mdRow = wrapped;/.test(RD));
ok('...and the server\'s own answer is kept beside it', /okRaw: false, waived: wi/.test(RD) && /out\.missedWeeks12Raw = out\.missedWeeks12;/.test(RD));
ok('the reason is required', /if \(!String\(v \|\| ''\)\.trim\(\)\) \{ askMdWaived\(r, reg, v\); return; \}/.test(RD));
ok('a read-only view cannot sign one', /function setMdWaived\(r, reg, why\) \{\n\s*try \{\n\s*if \(roRefuse\(\)\) return false;/.test(RD));
ok('the panel shows the reason and the way back', /data-waiveundo="' \+ reg \+ '"/.test(WF) && /<b>Accounted for:<\/b>/.test(WF));

console.log('\n--- Maryland: the care plan says why it is red (Kristen, 8 Dec) ---');
ok('the panel uses the table\'s test, on file AND approved',
   /mdReq\('Care plan on file and approved',\n\s*!\(cp && cp\.date\) \? null : \(cp\.approved === true\),/.test(WF));
ok('...and says the plan is there but not approved', /is on file but not approved in Viv yet/.test(WF) && /is on file but not approved in Viv yet/.test(RD));

console.log('\n--- Maryland: MOLST for a DNR or DNI client (Kristen, 8 Dec) ---');
ok('the column appears only once the feed carries code status',
   /concat\(mdHasCodeStatus\(\) \? \[MD_REG_MOLST\] : \[\]\)/.test(RD));
ok('it is never Met on the Hub\'s own say-so', /molst:    !r\.dnr \? 'na' : \(mdMolstFor\(r\.cid\) \? true : null\)/.test(RD));
ok('"does not apply" is its own cell, not a pass', /if \(st === 'na'\)/.test(RD) && /\.rd-md-c\.na \{/.test(CSS));
ok('the admission form is no longer what the board asks for', /No initial assessment on file/.test(WF) && !/No admission form on file/.test(WF));

console.log('\n--- a visit that is due belongs with what is due (Courtney, 24 Nov) ---');
{
  // The three predicates, run together against stand-ins, because the point
  // is how they divide one client between them.
  let pulse = '', exAll = null, exNoVisit = null, risk = null, days = null;
  const pulseLevel = () => pulse, s30Risk = () => risk, daysUntilDue = () => days;
  const isOnHold = () => false;
  const exceptionFor = (c, noVisit) => noVisit ? exNoVisit : exAll;
  const isVisitDue = eval('(' + fn(RD, 'isVisitDue') + ')');
  const needsAction = eval('(' + fn(RD, 'needsAction') + ')');
  const dueThisWeek = eval('(' + fn(RD, 'dueThisWeek') + ')');
  const onWatch = eval('(' + fn(RD, 'onWatch') + ')');
  const c = {};
  exAll = { tone: 'bad', kind: 'visit', rank: 2 }; exNoVisit = null;
  ok('an overdue visit alone does not need action today', needsAction(c) === false);
  ok('...it is under Due this week', dueThisWeek(c) === true);
  ok('...and not also on Watch', onWatch(c) === false);
  exAll = { tone: 'bad', kind: 'visit', rank: 1 };
  ok('no visit on record goes the same way', needsAction(c) === false && dueThisWeek(c) === true);
  exAll = { tone: 'warn', kind: 'visit', rank: 5 };
  ok('...and so does a short-hour quarterly miss', dueThisWeek(c) === true && onWatch(c) === false);
  exAll = { tone: 'bad', kind: 'visit', rank: 2 }; exNoVisit = { tone: 'bad', kind: 'touchpoint', rank: 3 };
  ok('an overdue touchpoint behind an overdue visit still needs action', needsAction(c) === true && dueThisWeek(c) === false);
  exAll = { tone: 'bad', kind: 'visit', rank: 2 }; exNoVisit = null; pulse = 'red';
  ok('a red Pulse flag still needs action whatever the visit clock says', needsAction(c) === true);
  pulse = ''; exAll = { tone: 'warn', kind: 'visit', rank: 6 }; days = 12;
  ok('a visit due in twelve days is not due this week', dueThisWeek(c) === false);
  exAll = { tone: 'bad', isStatus: true, kind: 'status', rank: 0 }; exNoVisit = exAll;
  ok('a Viv status row is untouched', needsAction(c) === true);
}
ok('the visit clock can be left out of the question', /const vs = noVisit \? 'ok' : visitSt\(c\), ts = tpSt\(c\), cs = ciSt\(c\);/.test(RD));
ok('Home files a visit row under the due tile', /bucket: _visitRow \? 'week' : ex\.tone === 'bad' \? 'action'/.test(RD));
ok('...and sorts it with what is due, in its red wording', /const urgent = r\.tone === 'bad' && r\.exKind !== 'visit';/.test(RD));

console.log('\n--- one email is one touchpoint (Julia, 3 Dec) ---');
{
  const HUB = read(path.join(__dirname, '../index.html'));
  ok('email rows the feed no longer carries are let go', /_liveMail&&t\.kind==='email'&&!_liveMail\.has\(t\.id\)/.test(HUB));
  ok('...only after a mailbox scan that worked and returned emails',
     /data\.sources\.outlook\.status==='ok'\)&&data\.events\.some\(e=>e\.kind==='email'\)/.test(HUB));
  ok('...and a person\'s own touchpoints are never in question', /t\.source==='auto'&&\(t\.date<cutoff\|\|/.test(HUB));
}

console.log('\n--- what the Hub puts on the to-do list itself (Courtney, 24 Nov) ---');
{
  const today = '2026-12-10';
  const todayISO = () => today, fmtShort = (d) => String(d).slice(0, 10), plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const pulseFirst = (h) => String(h || '').split('. ')[0];
  const clients = [
    { id: 'a', vivId: 'va', pulseAck: { state: 'aware_working', at: '2026-12-03T17:00:00.000Z', forHeadline: 'Daughter is away. Second sentence.' } },
    { id: 'b', vivId: 'vb', pulseAck: { state: 'aware_1to1', at: '2026-12-04T10:00:00.000Z', forHeadline: 'Intake dropped' } },
    { id: 'c', vivId: 'vc', pulseAck: { state: 'aware_none', at: '2026-12-04T10:00:00.000Z' } },
    { id: 'd', vivId: 'vd' },
    { id: 'e', vivId: 've', pulseAck: { state: 'aware_working', at: '2026-11-01T10:00:00.000Z' } },   // the flag has gone
    { id: 'o', vivId: 'vo', isOffice: true, pulseAck: { state: 'aware_working', at: 'x' } }
  ];
  const pulse = { va: { headline: 'x' }, vb: { headline: 'y' }, vc: { headline: 'z' }, vd: { headline: 'w' } };
  const pulseFor = (c) => pulse[c.vivId] || null;
  const A = () => ({ fn: { get: () => clients }, profile: { name: 'Me', hub: 'MD' } });
  const ROW_ACK_KINDS = { visit: 1, touchpoint: 1, careconvo: 1 };
  const rowAckFor = (c, k) => (c.id === 'd' && k === 'visit') ? { state: 'aware_working', at: '2026-12-05T09:00:00.000Z', forText: 'Visit overdue 12 days' } : null;
  let pto = { start: '2026-12-22', missingCover: 2 };
  const myPtoGap = () => pto;
  const window = { TributeScribeReview: { cached: (v) => v === 'vd' ? [{ id: 'enc1', status: 'ready', occurredAt: '2026-12-08' }, { id: 'enc2', status: 'committed' }] : null } };
  const TributeScribeReview = window.TributeScribeReview;
  let _mdData = { rows: [] };
  const _mdRows = () => [{ cid: 'vd', name: 'D', csm: 'Me' }, { cid: 'zz', name: 'Other CSM client', csm: 'Them' }, { cid: 'va', name: 'A', csm: 'Me' }];
  const mdOwn = (r) => r.csm === 'Me';
  const mdStates = (r) => r.cid === 'vd' ? { initial: false, weekly: false, cadence: true, molst: 'na', careplan: null } : { initial: true };
  const mdRegs = () => [['initial'], ['cadence'], ['weekly'], ['careplan'], ['molst']];
  const MD_SHORT = { initial: '48h initial', weekly: 'Weekly note' };
  const mdClientId = (cid) => ({ vd: 'd', va: 'a' })[cid] || '';
  const skipped = {};
  const _todoSkipped = (id) => !!skipped[id];
  const HUB_TODO = 'gen:hub:';
  const ROW_ACK_NAMES = {};
  const hubTodos = eval('(' + fn(RD, 'hubTodos') + ')');
  let t = hubTodos();
  const by = (src) => t.filter(x => x.source === src);
  ok('a flag sorted as Working on it becomes a to-do, in its own words',
     by('Working on it').some(x => x.clientId === 'a' && x.text === 'Follow up: Daughter is away'));
  ok('...and so does a cadence row sorted that way', by('Working on it').some(x => x.clientId === 'd' && /Visit overdue 12 days/.test(x.text)));
  ok('one raised for the 1:1 is listed for the 1:1', by('For your 1:1').length === 1 && by('For your 1:1')[0].clientId === 'b');
  ok('"Nothing needed" puts nothing on the list', !t.some(x => x.clientId === 'c'));
  ok('a flag that has since gone is not chased', !t.some(x => x.clientId === 'e'));
  ok('an office client is never on it', !t.some(x => x.clientId === 'o'));
  ok('a Scribe draft waiting is listed, a finished one is not', by('Scribe').length === 1 && /enc1$/.test(by('Scribe')[0].id));
  ok('PTO with nobody covering is listed, with the date', by('Before your PTO').length === 1 && /2 clients with nobody to cover/.test(by('Before your PTO')[0].text));
  ok('Maryland lists only what is NOT met, on this CSM\'s own clients',
     by('Maryland').length === 1 && by('Maryland')[0].clientId === 'd' && by('Maryland')[0].text === 'Maryland, not met: 48h initial, Weekly note');
  ok('every row is a generated row, so V1 gives it no delete button', t.every(x => x.id.indexOf('gen:hub:') === 0));
  ok('the id carries when it was sorted, so a later flag is a new row', /:2026-12-03T17:00:00$/.test(by('Working on it').find(x => x.clientId === 'a').id));
  skipped[by('Scribe')[0].id] = 1; pto = null; _mdData = null;
  t = hubTodos();
  ok('a row set aside stays away', by('Scribe').length === 0);
  ok('no PTO gap, no row', by('Before your PTO').length === 0);
  ok('Maryland waits for the board\'s data rather than guessing', by('Maryland').length === 0);
}
{
  // The swap: V1's bare call to generatedTodos sees the Hub's list for the
  // length of one call and V1's own afterwards, even when the call throws.
  const window = { generatedTodos: () => ['v1'] };
  const hubTodos = () => ['hub'];
  const withHubTodos = eval('(' + fn(RD, 'withHubTodos') + ')');
  ok('V1 is handed the Hub\'s list during the call', withHubTodos(() => window.generatedTodos()[0], null, []) === 'hub');
  ok('...and its own list back afterwards', window.generatedTodos()[0] === 'v1');
  let threw = false; try { withHubTodos(() => { throw new Error('x'); }, null, []); } catch (e) { threw = true; }
  ok('...even when the call throws', threw && window.generatedTodos()[0] === 'v1');
}
ok('finishing one of the Hub\'s rows sets it aside, since the fact behind it has not moved',
   /if \(t && String\(t\.id\)\.indexOf\(HUB_TODO\) === 0 && typeof _todoSkip === 'function'\) \{\n\s*_todoSkip\(t\.id\);/.test(RD));
ok('opening and snoozing look the row up in the same list', /\['openTodoFinish', 'snoozeTodo'\]\.forEach/.test(RD));
ok('the client link counts the generated rows first, as V1 draws them',
   /const order = gen\.concat\(td\.filter\(function \(t\) \{ return !t\.done; \}\)\)/.test(RD));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
