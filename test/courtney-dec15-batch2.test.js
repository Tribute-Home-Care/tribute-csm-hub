/* The second batch of staff feedback from 15 December 2026, worked through on
   the 17th, plus showing who really logged a record while covering.

   Each block is one ticket. As in courtney-dec15-batch.test.js the rule is
   RUN wherever it can be: the real functions are cut out of v2/redesign.js,
   v2/v2-onboarding.js and index.html and run against stand-ins for their
   neighbours. Wiring that cannot be run without a browser is asserted as
   text, and says so.

   Every name below is invented. This repo is public. */
const fs = require('fs'), path = require('path'), os = require('os');
const read = (p) => fs.readFileSync(p, 'utf8');
const RD = read(path.join(__dirname, '../v2/redesign.js'));
const OB = read(path.join(__dirname, '../v2/v2-onboarding.js'));
const CSS = read(path.join(__dirname, '../v2/redesign.css'));
const OBCSS = read(path.join(__dirname, '../v2/v2-onboarding.css'));
const HUB = read(path.join(__dirname, '../index.html'));
const PROTO = path.join(os.homedir(), 'tribute-csm-hub-redesign/prototype');
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  PASS  ' + name); } else { fail++; console.log('  FAIL  ' + name); } };
// Comments out, so an assertion about the code cannot be satisfied by a
// sentence describing it.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const CODE = strip(RD);
// A one-line function ends on its own line; a longer one ends at the first
// closing brace at the layer's two-space indent. Same cut as the first batch.
const fn = (src, name) => {
  const m = src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[^\\n]*\\}(?=\\n)')) ||
            src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}'));
  if (!m) throw new Error('not found in the layer: function ' + name);
  return m[0];
};
// v2-onboarding.js is a classic script: its functions sit at the left margin
// and are written without the space before the brace.
const obFn = (name) => {
  const m = OB.match(new RegExp('function ' + name + '\\([^)]*\\)\\{[^\\n]*\\}(?=\\n)')) ||
            OB.match(new RegExp('function ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}'));
  if (!m) throw new Error('not found in v2-onboarding.js: function ' + name);
  return m[0];
};
const cut = (src, a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error('not found: ' + a);
  return src.slice(i, j);
};
const world = (names, pre, ret) =>
  new Function(pre + '\n' + names.map((n) => fn(RD, n)).join('\n') + '\nreturn ' + ret + ';')();
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BASICS = `
  const esc = ${esc.toString()};
  const DAY = 864e5;
  const todayISO = () => '2026-12-17';
  const daysSince = (d) => (d ? Math.floor((new Date(todayISO() + 'T12:00:00') - new Date(String(d).slice(0, 10) + 'T12:00:00')) / DAY) : null);
  const fmtShort = (d) => (d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—');
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
`;
const ago = (n) => { const d = new Date('2026-12-17T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const ACK_WORDS_SRC = cut(RD, 'const ACK_WORDS = {', '};') + '};\nconst PULSE_RESORT_DAYS = 30;\nconst PULSE_RANK = { green: 0, amber: 1, red: 2 };\n';

console.log('--- the generated copies are the prototype ---');
if (fs.existsSync(PROTO)) {
  ok('redesign.js matches its source', read(path.join(PROTO, 'redesign.js')) === RD);
  ok('v2-onboarding.js matches its source', read(path.join(PROTO, 'v2-onboarding.js')) === OB);
  ok('redesign.css matches its source', read(path.join(PROTO, 'redesign.css')) === CSS);
  ok('v2-onboarding.css matches its source', read(path.join(PROTO, 'v2-onboarding.css')) === OBCSS);
}

/* ── 1 ───────────────────────────────────────────────────────────────────── */
console.log('\n--- 1: a Pulse flag that changed under an old sort comes back (15 Dec ticket) ---');
/* The case from the ticket is client `s`: sorted as Nothing needed on 27 Oct
   against reason L2, and rated red for L5 today. Everyone here has a healthy
   cadence, so the Pulse flag is the only reason any of them could be listed. */
const ACK = (o) => Object.assign({ state: 'aware_none', note: '', by: 'Riley Example', at: '2026-10-27T14:05:00.000Z',
                                   forReason: 'L2', forLevel: 'amber', forHeadline: 'An older worry' }, o || {});
const RED = { level: 'red', flagReason: 'L5', headline: 'Three falls and a hospital stay. More detail.' };
const PULSE_CASELOAD = [
  { id: 's', name: 'Sasha Stale-Sort',     pp: RED, pulseAck: ACK() },
  { id: 'l', name: 'Logan Live-Sort',      pp: RED, pulseAck: ACK({ forReason: 'L5', forLevel: 'red' }) },
  { id: 'h', name: 'Harlow Headline-Only', pp: RED, pulseAck: ACK({ forReason: 'L5', forLevel: 'red', forHeadline: 'Yesterday\'s wording' }) },
  { id: 'o', name: 'Oakley Old-Ack',       pp: RED, pulseAck: (() => { const a = ACK({ forReason: 'L5' }); delete a.forLevel; return a; })() },
  { id: 'v', name: 'Vesper Level-Moved',   pp: RED, pulseAck: ACK({ forReason: 'L5', forLevel: 'amber' }) },
  { id: 'n', name: 'Nico No-Pulse',        pp: null, pulseAck: ACK() },
  { id: 'u', name: 'Uma Unsorted',         pp: RED },
  { id: 'a', name: 'Arden Now-Amber',      pp: { level: 'amber', flagReason: 'L3', headline: 'Worth an eye' }, pulseAck: ACK() },
  { id: 'g', name: 'Greer Now-Green',      pp: { level: 'green', flagReason: '', headline: 'Fine' }, pulseAck: ACK() },
  { id: 'q', name: 'Quinn Quiet',          pp: null }
].map((c) => Object.assign({ lastVisit: ago(10), tp: ago(5) }, c));
const PULSE_WORLD = () => world(
  ['pulseAckStale', 'pulseAckReturns', 'pulseChangedNote', 'pulseLevel',
   'isOnHold', 'visitSt', 'isShortHour', 'shortHourQuarterly', 'cadenceOf', 'cadenceChanged', 'effCad', 'lastOf',
   'tpSt', 'ciSt', 'nextVisit', 'exceptionFor', 'isVisitDue', 'visitDaysOverdue', 'visitLongOverdue', 'needsAction',
   'dueOn', 'dueClocks', 'nextDueDetail', 'daysUntilDue', 'dueThisWeek', 'onWatch',
   'todayRows', 'setTodayFilter', 'renderToday'],
  BASICS + ACK_WORDS_SRC + `
    const clients = ${JSON.stringify(PULSE_CASELOAD)};
    ${cut(HUB, 'function nextDue(lv,f){', '\n')}
    let _loaded = true, _viewing = false, _me = 'Riley Example';
    const isViewingAs = () => _viewing;
    const A = () => ({ ready: true, profile: { name: _me }, fn: { get: () => clients, nextDue: nextDue }, tpCadence: {}, ciCadence: {} });
    const CAD_DEFAULT = 90, TIER_HIGH_CAD = 45, SHORT_HOUR = 'short', VISIT_LATE_DAYS = ${/const VISIT_LATE_DAYS = (\d+);/.exec(RD)[1]};
    const byId = (cid) => clients.filter((c) => c.id === cid)[0] || {};
    const rowsFor = (key, cid) => key === 'touchpoints' ? [{ date: byId(cid).tp }]
                                : key === 'checkins' ? [{ date: '${ago(20)}' }] : [];
    const clientState = () => 'MA';
    const visitWindowCovers = () => true, vivWindowStart = () => '';
    const vivStatusLabel = (s) => s;
    const pulseFor = (c) => (_loaded && c.pp) || null;
    const pulseFirst = (h) => String(h || '').split('. ')[0];
    const pulseLabel = () => ({ label: 'Safety' }), pulseOwner = () => '', pulseTell = () => '';
    const shortStep = (s) => s, s30Open = () => 0, s30Risk = () => null, s60Win = () => 30, s30Day = () => '';
    const escalateFirst = () => '', rowAckFor = () => null;
    const ROW_ACK_KINDS = { visit: 1, touchpoint: 1, careconvo: 1 };
    const openVisitsSoon = () => ({ byClient: {} });
    const TODAY_BUCKETS = ${/const TODAY_BUCKETS = (\[[\s\S]*?\]\]);/.exec(RD)[1]};
    let _todayFilter = '', _todayAll = true, _todayKey = '', _attnKey = '';
    const el = { innerHTML: '' };
    const $ = (s) => (s === '#rd-today' ? el : null), $$ = () => [];
    const onRowOpen = () => {}, openClient = () => {}, readPulse = () => {};
    const renderAttention = () => { renderToday(); };
  `, `{ rows: todayRows, act: needsAction, watch: onWatch, stale: pulseAckStale, returns: pulseAckReturns, note: pulseChangedNote, level: pulseLevel,
        clients: clients, loaded: (v) => { _loaded = v; }, viewing: (v) => { _viewing = v; },
        list: () => { _todayKey = ''; renderToday(); return el.innerHTML; } }`);
{
  const w = PULSE_WORLD();
  const C = (id) => w.clients.filter((c) => c.id === id)[0];
  const rows = () => w.rows();
  const row = (id) => rows().filter((r) => r.cid === id)[0];
  const tile = (k) => rows().filter((r) => (r.buckets || [r.bucket]).indexOf(k) > -1).length;

  ok('an ack made against a different reason is stale', w.stale(C('s')) === true);
  ok('...and so is one made at a different level', w.stale(C('v')) === true);
  ok('the same reason and level is live', w.stale(C('l')) === false);
  ok('a headline that was merely reworded does NOT make it stale', w.stale(C('h')) === false);
  ok('an ack from before forLevel existed does not test the level', w.stale(C('o')) === false);
  ok('with no Pulse record there is nothing to be stale against', w.stale(C('n')) === false);
  ok('and no ack at all is not a stale ack', w.stale(C('u')) === false && w.stale(C('q')) === false);

  ok('the client in the ticket needs action again', w.act(C('s')) === true && w.level(C('s')) === 'red');
  ok('...and is on Today\'s list as a Pulse row with today\'s reason, under Need action today',
     row('s') && row('s').isPulse === true && row('s').why === 'Three falls and a hospital stay' &&
     row('s').buckets.indexOf('action') > -1);
  ok('...and the row says plainly why it is back',
     row('s').changed === 'Changed since you marked it Nothing needed on Oct 27');
  const html = w.list();
  ok('...in the list itself, under the reason',
     html.indexOf('<div class="rd-td-chg">Changed since you marked it Nothing needed on Oct 27</div>') > -1);
  ok('...with Sort still on the row, which is how it is bound to the new flag',
     new RegExp('data-sortbtn="s" data-sortkind=""').test(html));
  ok('a live sort still keeps its flag off the list, exactly as before',
     !row('l') && !row('h') && !row('o') && w.act(C('l')) === false && w.level(C('l')) === '');
  ok('a flag that was never sorted says nothing about changing', row('u').isPulse === true && row('u').changed === '');
  /* Narrowed the same afternoon, after counting the live data: any stale ack
     returning would have put 13 red clients back on one list at once, because
     Pulse's reason code moves between builds. A sorted client returns only
     when the flag got worse, or it is red for a different reason and was
     sorted more than 30 days ago. */
  ok('a sort whose flag only changed its reason at the SAME amber level stays sorted',
     w.stale(C('a')) === true && w.returns(C('a')) === false && !row('a') && w.watch(C('a')) === false);
  ok('a flag that got worse since it was sorted comes back whatever its age',
     w.returns(C('v')) === true && w.returns(C('s')) === true);
  const iso = (d) => new Date(Date.now() - d * 864e5).toISOString();
  const redThen = (days, reason) => ({ pp: RED, pulseAck: ACK({ forReason: reason, forLevel: 'red', at: iso(days) }) });
  ok('red for a different reason, sorted ten days ago: still sorted', w.returns(redThen(10, 'L2')) === false);
  ok('red for a different reason, sorted exactly thirty days ago: still sorted', w.returns(redThen(30, 'L2')) === false);
  ok('red for a different reason, sorted forty days ago: back on the list', w.returns(redThen(40, 'L2')) === true);
  ok('red for the SAME reason, however old the sort: still sorted', w.returns(redThen(400, 'L5')) === false);
  ok('amber now, red when sorted: not worse, so it stays sorted',
     w.returns({ pp: { level: 'amber', flagReason: 'L3' }, pulseAck: ACK({ forLevel: 'red' }) }) === false);
  ok('amber now, green when sorted: worse, so it comes back as a watch',
     w.returns({ pp: { level: 'amber', flagReason: 'L3' }, pulseAck: ACK({ forLevel: 'green' }) }) === true);
  ok('a red sort with no date on it is treated as old',
     w.returns({ pp: RED, pulseAck: (() => { const a = ACK({ forLevel: 'red' }); delete a.at; return a; })() }) === true);
  ok('a flag that has gone green stays gone, stale ack or not', !row('g') && w.level(C('g')) === '');

  // The tile counts rows by bucket, the tab counts clients with needsAction.
  const tab = w.clients.filter(w.act).length;
  ok('Need action: the Home tile, the Clients tab and the list agree', tile('action') === tab && tab === 3 &&
     rows().filter((r) => r.bucket === 'action').map((r) => r.cid).sort().join('') === 'suv');

  // Not knowing is not the same as knowing it changed.
  w.loaded(false);
  ok('before Pulse has loaded nothing is stale and nobody is listed for it',
     w.stale(C('s')) === false && rows().length === 0 && w.clients.filter(w.act).length === 0);
  w.loaded(true);

  // Somebody else's sort, or somebody else reading.
  C('s').pulseAck.by = 'Dana Example';
  ok('a sort made by somebody else names them, first name only',
     w.note(C('s')) === 'Changed since Dana marked it Nothing needed on Oct 27');
  C('s').pulseAck.by = 'Riley Example';
  w.viewing(true);
  ok('...and a manager or covering colleague reads the name, not "you"',
     w.note(C('s')) === 'Changed since Riley marked it Nothing needed on Oct 27');
  w.viewing(false);
  C('s').pulseAck.state = 'aware_1to1';
  ok('the other two sorts read as words too', w.note(C('s')) === 'Changed since you marked it Raising in the 1:1 on Oct 27');
  C('s').pulseAck.state = 'aware_none';

  // Sorting it again is what setPulseAck does: same ack, bound to the flag as it is now.
  const before = JSON.stringify(C('s').pulseAck);
  rows();
  ok('listing the client does not delete or alter the old ack', JSON.stringify(C('s').pulseAck) === before);
  Object.assign(C('s').pulseAck, { forReason: 'L5', forLevel: 'red', at: '2026-12-17T15:00:00.000Z' });
  ok('sorting it again rebinds it, and the client leaves the list and the count together',
     w.stale(C('s')) === false && !row('s') && tile('action') === w.clients.filter(w.act).length && tile('action') === 2);
}
{
  // The client page says the same thing the row did.
  const b = world(['pulseAckStale', 'pulseAckReturns', 'pulseChangedNote', 'ackLabel', 'wsPulseBanner'], BASICS + ACK_WORDS_SRC + `
    const isViewingAs = () => false;
    const A = () => ({ profile: { name: 'Riley Example' } });
    const pulseFor = (c) => c.pp || null;
    const pulseHeadline = (h) => '<p>' + esc(h) + '</p>';
    const escalateTo = () => null;
  `, '{ banner: wsPulseBanner }');
  const stale = { pp: RED, pulseAck: ACK() };
  const live = { pp: RED, pulseAck: ACK({ forReason: 'L5', forLevel: 'red' }) };
  const s = b.banner(stale, stale.pp), l = b.banner(live, live.pp);
  ok('the banner on the client page says it changed and offers the marks again',
     s.indexOf('Changed since you marked it Nothing needed on Oct 27. Mark it again.') > -1 &&
     ['aware_working', 'aware_1to1', 'aware_none'].every((k) => s.indexOf('data-state="' + k + '"') > -1) &&
     s.indexOf('ack-clear') < 0);
  ok('a live sort still shows the sort and Undo, and no such sentence',
     l.indexOf('ack-clear') > -1 && l.indexOf('Nothing needed') > -1 && l.indexOf('Changed since') < 0 &&
     l.indexOf('data-state="aware_none"') < 0);
}
ok('one rule, asked by every count: pulseLevel is the only place the ack is weighed',
   /if \(c\.pulseAck && !pulseAckReturns\(c\)\) return '';/.test(CODE) &&
   /if \(pulseLevel\(c\) === 'red'\) return true;/.test(CODE));
ok('the sentence is in the repaint key, or the row would not update when it appears',
   /r\.isPulse, r\.changed \|\| ''\]\.join/.test(CODE));
ok('it has a style', /\.rd-td-chg \{/.test(CSS) && /\.rd-pb-chg \{/.test(CSS));

/* ── 2 ───────────────────────────────────────────────────────────────────── */
console.log('\n--- 2: Offboarding lists who is leaving, and has its checklist (15 Dec ticket) ---');
const OFF_WORLD = (clients, opts) => {
  opts = opts || {};
  const st = { store: { s60_ob: opts.rows || [] }, toasts: [], redraws: 0, refused: 0, sets: 0, drafts: [],
               blocked: !!opts.blocked, approvals: opts.approvals || {} };
  const api = new Function('st', 'clients', `
    const escHtml = ${esc.toString()};
    const P = { name: 'Riley Example' };
    const get = (k) => (k === 'clients' ? clients : st.store[k]);
    const set = (k, v) => { st.sets++; st.store[k] = v; };
    const showToast = (t) => st.toasts.push(t);
    const writesBlocked = () => st.blocked;
    const _viewAsRefuse = () => { st.refused++; };
    const renderObBoard = () => { st.redraws++; };
    const obApprovalFor = (cid) => st.approvals[cid] || null;
    const draftById = (id) => ({ id: id, name: id });
    const openDraftFor = (d, c) => st.drafts.push(d.id + ':' + c.id);
    const _obToday = () => '2026-12-17';
    const daysAgo = () => null;
    const s60Window = () => 30;
    const document = { getElementById: () => null };
    const _obMarket = () => ({}), _obPlus = () => null;
    ${cut(OB, 'const OFF_CHECKLIST = [', '\n];')}\n];
    ${cut(OB, 'let _obOffOpen=null;', '\n')}
    ${['obDueFor', '_obMap', '_obOffFor', 'obBoardRows', 'toggleObOff', '_obOffLocked', 'obOffChecklistHtml',
       'toggleObOffTask', 'openObOffDraft', '_initialsOf'].map(obFn).join('\n')}
    return { OFF_CHECKLIST, offFor: _obOffFor, board: obBoardRows, html: obOffChecklistHtml, tick: toggleObOffTask,
             toggle: toggleObOff, opened: () => _obOffOpen, draft: openObOffDraft };
  `)(st, clients);
  return Object.assign(api, { st });
};
{
  const CL = [
    { id: 'r', name: 'Rowan Restarted',  vivStatus: 'Active',     vivDischarged: '2026-08-02' },
    { id: 'c', name: 'Corin Lowercase',  vivStatus: 'active',     vivDischarged: '2026-12-16' },
    { id: 'p', name: 'Perry Planned',    vivStatus: 'Active',     vivDischarged: '2026-12-29' },
    { id: 't', name: 'Tatum Today',      vivStatus: 'ACTIVE',     vivDischarged: '2026-12-17' },
    { id: 'd', name: 'Darcy Discharged', vivStatus: 'Discharged', vivDischarged: '2026-12-01' },
    { id: 'b', name: 'Bryn Blank',       vivStatus: '',           vivDischarged: '2026-12-01' },
    { id: 'e', name: 'Ellis Hub-Date',   vivStatus: 'Active',     endDate: '2027-01-05' },
    { id: 'n', name: 'Noor No-Date',     vivStatus: 'Active' }
  ];
  const w = OFF_WORLD(CL);
  const off = (id) => w.offFor(CL.filter((c) => c.id === id)[0]);
  ok('an active client whose discharge date is in the past is not offboarding', off('r') === null);
  ok('...whatever case Viv wrote the status in, and even if it was yesterday', off('c') === null);
  ok('an active client with a discharge date still ahead is a planned discharge, and is', off('p') && off('p').end === '2026-12-29');
  ok('...and so is one whose last day is today', !!off('t'));
  ok('a client who is not active is listed as before', !!off('d') && !!off('b'));
  ok('the Hub\'s own end date is read the same way', !!off('e'));
  ok('no end date, no offboarding', off('n') === null);
  ok('the Offboarding tab holds exactly the ones who are leaving',
     w.board().filter((r) => r.tab === 'offboarding').map((r) => r.c.id).sort().join('') === 'bdept');
}
{
  const CL = [{ id: 'p', name: 'Perry Planned', vivStatus: 'Active', vivDischarged: '2026-12-29' },
              { id: 'x', name: 'Xan Tribute', vivStatus: 'Active', vivDischarged: '2026-12-29', endType: 'tribute' }];
  const w = OFF_WORLD(CL);
  const N = w.OFF_CHECKLIST.length;
  ok('the list is her nine steps', N === 9);
  let h = w.html('p');
  ok('every step is drawn, as the onboarding row: box, task, owner, when, initials, date',
     (h.match(/class="ob-row/g) || []).length === 9 && (h.match(/class="ob-cb"/g) || []).length === 9 &&
     w.OFF_CHECKLIST.every((i) => h.indexOf(esc(i.label)) > -1) &&
     /class="ob-own">CSM</.test(h) && /class="ob-due">Same day</.test(h) && /class="ob-by"/.test(h) && /class="ob-at"/.test(h));
  ok('...starting at 0 of 9, which is what the board row says', /0 of 9 done/.test(h) && w.offFor(CL[0]).done === 0);
  ok('each box ticks its own step', w.OFF_CHECKLIST.every((i) => h.indexOf("toggleObOffTask('p','" + i.id + "')") > -1));
  ok('the last step waits for the other eight', /disabled[\s\S]{0,140}toggleObOffTask\('p','off_disch'\)/.test(h) &&
     (h.match(/ disabled/g) || []).length === 1);
  ok('the client page is one button away', h.indexOf("openObClient('p')") > -1);

  w.tick('p', 'off_final');
  const saved = w.st.store.s60_ob;
  ok('a tick is stored under off: + the step, in the store the counter reads',
     saved.length === 1 && saved[0].clientId === 'p' && saved[0].id === 'off:off_final');
  ok('...with who and when', saved[0].by === 'RE' && /^\d{4}-\d\d-\d\dT/.test(saved[0].at));
  ok('...so the board\'s counter and the checklist agree', w.offFor(CL[0]).done === 1 && /1 of 9 done/.test(w.html('p')));
  ok('the ticked row shows as done, with the initials and the date',
     /class="ob-row done">\s*<input type="checkbox" class="ob-cb" checked/.test(w.html('p')) && /value="RE"/.test(w.html('p')));
  ok('the board is redrawn after a tick', w.st.redraws === 1);

  w.tick('p', 'off_disch');
  ok('the last step cannot be ticked early, and says why',
     w.st.store.s60_ob.length === 1 && /Finish the others first/.test(w.st.toasts.join('|')));
  w.tick('p', 'not_a_step');
  ok('an id that is not a step writes nothing', w.st.store.s60_ob.length === 1);

  w.tick('p', 'off_final');
  ok('ticking it again takes the tick off, no questions asked', w.st.store.s60_ob.length === 0 && w.offFor(CL[0]).done === 0);

  w.OFF_CHECKLIST.filter((i) => !i.lastStep).forEach((i) => w.tick('p', i.id));
  ok('with the other eight done the last one opens', w.offFor(CL[0]).done === 8 && !/ disabled/.test(w.html('p')));
  w.tick('p', 'off_disch');
  ok('nine of nine is finished, and the CSM is told where the client went',
     w.offFor(CL[0]).finished === true && /moved to Completed/.test(w.st.toasts.join('|')) &&
     w.board().filter((r) => r.c.id === 'p')[0].tab === 'done');
  ok('onboarding ticks are not disturbed: every id written starts off:',
     w.st.store.s60_ob.every((r) => /^off:off_/.test(r.id)));

  // A Tribute-initiated discharge is locked until a manager approves it.
  h = w.html('x');
  ok('a Tribute-initiated discharge is locked until a manager approves',
     /Locked until a manager approves this discharge/.test(h) && (h.match(/ disabled/g) || []).length === 9);
  const n0 = w.st.store.s60_ob.length;
  w.tick('x', 'off_final');
  ok('...and a tick is refused, not just greyed out', w.st.store.s60_ob.length === n0);
  w.st.approvals.x = { by: 'Dana Example' };
  w.tick('x', 'off_final');
  ok('...until the approval is on record', w.st.store.s60_ob.length === n0 + 1);

  // Opening the row.
  w.toggle('p');
  ok('pressing a row opens its checklist', w.opened() === 'p');
  w.toggle('p');
  ok('...and pressing it again closes it', w.opened() === null);
  w.draft('p', 'off_family');
  ok('a step with a draft opens that draft, for this client', w.st.drafts.join() === 'closing:p');
}
{
  // Read-only: somebody else's Hub, not unlocked.
  const CL = [{ id: 'p', name: 'Perry Planned', vivStatus: 'Active', vivDischarged: '2026-12-29' }];
  const kept = [{ clientId: 'p', id: 'off:off_cg', by: 'RE', at: '2026-12-16T10:00:00.000Z' }];
  const w = OFF_WORLD(CL, { blocked: true, rows: kept });
  w.tick('p', 'off_final');
  w.tick('p', 'off_cg');
  ok('in a read-only Hub a tick writes nothing and an untick removes nothing',
     w.st.sets === 0 && w.st.store.s60_ob === kept && kept.length === 1);
  ok('...the person is told, and the board is put back to what is saved', w.st.refused === 2 && w.st.redraws === 2);
}
// Wiring, as text: the board draws the row and the panel.
ok('the Offboarding row opens its checklist under itself',
   /onclick="toggleObOff\('\$\{r\.c\.id\}'\)"/.test(OB) &&
   /\(isOpen\?`<div class="ob-off">\$\{obOffChecklistHtml\(r\.c\.id\)\}<\/div>`:''\)/.test(OB));
ok('...and says whether it is open, for a screen reader', /aria-expanded="\$\{isOpen\?'true':'false'\}"/.test(OB));
ok('the panel has a style', /\.ob-off\{/.test(OBCSS));

/* ── 3 and 4: Home's rail, and where caseload health went ────────────────── */
console.log('\n--- 3, 4: no visits block on Home; caseload health at the top of Clients (15 Dec tickets) ---');
/* A page small enough to hold in the head: nodes with a parent, children and
   an id. restructureHome, placeCaseload and renderCaseloadHealth are the real
   ones; this is only somewhere for them to put things. */
const makeDom = () => {
  const all = [];
  class Node {
    constructor(tag) { this.tag = tag; this.id = ''; this.className = ''; this.children = []; this.parentNode = null;
      this.dataset = {}; this.style = {}; this.hidden = false; this.html = ''; this._in = ''; this.attrs = {}; all.push(this);
      const self = this; this.classList = { add(c) { self.className += ' ' + c; } }; }
    get firstChild() { return this.children[0] || null; }
    get nextSibling() { const p = this.parentNode; if (!p) return null; return p.children[p.children.indexOf(this) + 1] || null; }
    get parentElement() { return this.parentNode; }
    get innerHTML() { return this._in; }
    set innerHTML(v) { this._in = v; }
    _take(n) { if (n.parentNode) n.parentNode.children.splice(n.parentNode.children.indexOf(n), 1); n.parentNode = this; }
    appendChild(n) { this._take(n); this.children.push(n); return n; }
    insertBefore(n, ref) { this._take(n); const i = ref ? this.children.indexOf(ref) : -1;
      if (i < 0) this.children.push(n); else this.children.splice(i, 0, n); return n; }
    insertAdjacentHTML(pos, h) { this.html += h;
      if (/class="rd-hr"/.test(h)) { const r = new Node('div'); r.className = 'rd-hr'; this.appendChild(r); } }
    querySelector(sel) { return sel === '.rd-hr' ? (this.children.filter((c) => c.className === 'rd-hr')[0] || null) : null; }
    setAttribute(k, v) { this.attrs[k] = v; }
    closest(sel) { let n = this; while (n) { if ('#' + n.id === sel) return n; n = n.parentNode; } return null; }
    within(n) { let p = this; while (p) { if (p === n) return true; p = p.parentNode; } return false; }
  }
  const mk = (tag, id, parent, cls) => { const n = new Node(tag); n.id = id || ''; n.className = cls || ''; if (parent) parent.appendChild(n); return n; };
  const body = mk('body');
  const home = mk('div', 'page-home', body), clientsPage = mk('div', 'page-clients', body);
  const v1 = { ph: mk('div', '', home, 'ph'), stats: mk('div', '', home, 'g4'), caseload: mk('div', 'home-caseload', home),
               drill: mk('div', 'home-drill', home), grid: mk('div', '', home, 'g2') };
  v1.upcoming = mk('div', 'v-upcoming-card', v1.grid);
  mk('div', 'client-master-table', clientsPage);
  const byId = (id) => all.filter((n) => n.id === id && n.within(body))[0] || null;
  const document = { body, createElement: (t) => new Node(t), getElementById: byId };
  const $ = (sel, root) => {
    root = root || body;
    if (sel === '#page-home') return home;
    if (sel === '#rd-s-case .g4') { const c = byId('rd-s-case'); return (c && c.children.filter((n) => n.className === 'g4')[0]) || null; }
    if (sel.charAt(0) === '#') { const n = byId(sel.slice(1)); return n && n.within(root) ? n : null; }
    return all.filter((n) => n.className === sel.slice(1) && n.within(root) && n !== root)[0] || null;
  };
  return { all, body, home, clientsPage, v1, document, $, mk, byId };
};
{
  const d = makeDom();
  let health = { n: 12, highNeed: 2, firstDays: 1, over: 3, logged: 7, mine: 4, auto: 0, vc: null, tiersSet: false };
  const w = new Function('document', '$', 'esc', 'plural', 'caseloadHealthStub', 'A',
    [fn(RD, 'v1Sink'), fn(RD, 'placeCaseload'), fn(RD, 'renderCaseloadHealth'), fn(RD, 'restructureHome'), fn(RD, 'renderComingUp')].join('\n') +
    '\nfunction caseloadHealth() { return caseloadHealthStub(); }' +
    '\nreturn { restructureHome, placeCaseload, renderCaseloadHealth, renderComingUp };')(
    d.document, d.$, esc, (n, s) => n + ' ' + s + (n === 1 ? '' : 's'), () => health, () => ({ ready: true }));

  w.restructureHome();
  const rail = d.all.filter((n) => n.className === 'rd-hr')[0];
  const sCase = d.byId('rd-s-case');
  ok('Home\'s rail holds Your work and nothing else', rail && rail.children.map((n) => n.id).join() === 'rd-s-tools');
  ok('no Visits section is built at all, and no #rd-next',
     !d.all.some((n) => n.id === 'rd-s-next') && !d.all.some((n) => /rd-next|Next 7 days/.test(n.html + n._in)));
  ok('renderComingUp finds nothing to draw into and returns quietly',
     (() => { try { w.renderComingUp(); return true; } catch (e) { return false; } })());
  const sink = d.byId('rd-v1-sink');
  ok('V1\'s own Upcoming visits card is in the hidden sink, not back under Your work',
     sink && d.v1.upcoming.parentNode === sink && !d.v1.upcoming.within(d.home) && d.v1.grid.parentNode.id === 'rd-s-tools');
  ok('...and is still in the document, because V1 still writes into it', d.byId('v-upcoming-card') === d.v1.upcoming);
  ok('the sink cannot show', /#rd-v1-sink \{ display: none !important; \}/.test(CSS));

  ok('caseload health is on the Clients page, at the top', sCase && sCase.parentNode === d.clientsPage && d.clientsPage.firstChild === sCase);
  ok('...not on Home at all', !sCase.within(d.home));
  ok('...holding V1\'s own element, so V1\'s repaint and the fallback still land in it', d.v1.caseload.parentNode === sCase);
  ok('...open: nothing folds it shut', !/rd-sec-fold/.test(sCase.className) && !('data-open' in sCase.attrs) && !('aria-expanded' in sCase.attrs));

  // The Clients render creates its heading as the first child; the card has to end up above it.
  const head = d.mk('div', 'rd-cl-head'); d.clientsPage.insertBefore(head, d.clientsPage.firstChild);
  ok('(the heading arrives above it, as ownClientsChrome inserts it)', d.clientsPage.firstChild === head);
  w.placeCaseload();
  ok('after a Clients render it sits directly above the Clients heading',
     d.clientsPage.children.map((n) => n.id).slice(0, 2).join() === 'rd-s-case,rd-cl-head');
  const order = d.clientsPage.children.slice();
  w.placeCaseload();
  ok('...and placing it again moves nothing', d.clientsPage.children.every((n, i) => n === order[i]));

  w.renderCaseloadHealth();
  ok('with no target it draws into V1\'s element, wherever that now lives',
     /rd-ch-p/.test(d.v1.caseload.innerHTML) && /<span class="rd-ch-n">12<\/span><span class="rd-ch-l">Clients<\/span>/.test(d.v1.caseload.innerHTML));
  ok('...and V1\'s four stat tiles are moved out of sight on that first paint', d.v1.stats.parentNode === sink);
  const other = d.mk('div', 'somewhere-else', d.body);
  w.renderCaseloadHealth(other);
  ok('given a target it draws there instead', /Visits overdue/.test(other.innerHTML));
  health = null;
  w.renderCaseloadHealth();
  ok('an empty caseload hides the whole card, heading included', sCase.hidden === true);
  health = { n: 1, highNeed: 0, firstDays: 0, over: 0, logged: 0, mine: 0, auto: 0, vc: null, tiersSet: false };
  w.renderCaseloadHealth();
  ok('...and it comes back with the first client', sCase.hidden === false);
}
{
  // No Clients page to hold it: it must stay in the document, out of sight.
  const d = makeDom();
  d.body.children.splice(d.body.children.indexOf(d.clientsPage), 1); d.clientsPage.parentNode = null;
  const w = new Function('document', '$', 'esc', [fn(RD, 'v1Sink'), fn(RD, 'placeCaseload'), fn(RD, 'restructureHome')].join('\n') +
    '\nreturn { restructureHome };')(d.document, d.$, esc);
  w.restructureHome();
  ok('with no Clients page the section goes to the sink rather than out of the document',
     d.byId('rd-s-case') && d.byId('rd-s-case').parentNode === d.byId('rd-v1-sink') && d.byId('home-caseload') === d.v1.caseload);
}
// Wiring, as text.
ok('the Clients list redraws it, in place, on every render',
   /ownClientsChrome\(viewBar\);\s*try \{ placeCaseload\(\); renderCaseloadHealth\(\); \} catch \(e\) \{\}/.test(CODE));
ok('it is list chrome, so it gets out of the way when a client is open', /mark\(\$\('#rd-s-case', page\)\);/.test(CODE));
ok('full width it is one card with as many pills across as fit',
   /#page-clients > #rd-s-case \{[\s\S]{0,200}border: 1px solid var\(--line\);/.test(CSS) &&
   /#page-clients > #rd-s-case \.rd-ch \{ grid-template-columns: repeat\(auto-fit, minmax\(138px, 1fr\)\); \}/.test(CSS));
ok('...without the rule and the gap it needed inside Home\'s rail',
   /#page-clients > #rd-s-case #home-caseload \{\s*border-top: 0 !important; padding: 0 !important; margin: 0 !important;/.test(CSS));

/* ── 5 and 6 ─────────────────────────────────────────────────────────────── */
console.log('\n--- 5, 6: a touchpoint opens in full, and says who really logged it ---');
{
  const LONG = 'Spoke with her daughter about the new morning routine. ' +
               'She would like the Tuesday visit moved to ten.\nShe will call back on Friday to confirm.';
  const when = new Date(2026, 11, 14, 15, 5, 0);       // local time, so the test reads the same in any zone
  const DATA = {
    touchpoints: [
      { id: '1765700000000', clientId: 'c1', date: '2026-12-12', type: 'Family Phone Call', contact: 'Mara Example (daughter)',
        notes: LONG, loggedAt: new Date(2026, 11, 12, 16, 40).toISOString(), byAccount: 'Kit Example', byAccountAt: '2026-12-12T21:40:00.000Z' },
      { id: 'auto_abc', clientId: 'c1', date: '2026-12-14', type: 'Family Email', contact: 'Mara Example', kind: 'email', dir: 'in',
        notes: 'Asked whether the Thursday visit can start an hour later.', loggedAt: when.toISOString(), source: 'auto' },
      { id: 'auto_call', clientId: 'c1', date: '2026-12-10', type: 'Family Phone Call', contact: '', kind: 'call', dir: 'out', notes: '', source: 'auto' },
      { id: 't4', clientId: 'c1', date: '2026-12-09', type: 'CG-CHK', note: '<b>bold</b> & plain' },
      { id: 'zz', clientId: 'other', date: '2026-12-01', type: 'Family Email', notes: 'Somebody else' }
    ],
    visits: [
      { id: 'v1', clientId: 'c1', date: '2026-12-11', type: 'In-Person Visit', byAccount: 'Kit Example' },
      { id: 'v2', clientId: 'c1', date: '2026-12-02', type: 'Virtual Visit' }
    ]
  };
  let dialog = null;
  const w = world(['kv', 'isAutoTp', 'activityFor', 'activityLines', 'touchpointDetail', 'openTouchpoint'], BASICS + `
    const DATA = ${JSON.stringify(DATA)};
    const rowsFor = (key, cid) => (DATA[key] || []).filter((x) => x.clientId === cid)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const A = () => ({ data: { shared: {} } });
    const window = {};
    const pulseFor = () => null, pulseFirst = (h) => h;
    const localDay = () => '2026-12-17';
    ${cut(RD, 'const TP_SOURCE = {', ';')};
    let _dlg = null;
    const rdDialog = (o) => { _dlg = o; return Promise.resolve(false); };
  `, '{ items: activityFor, lines: activityLines, detail: touchpointDetail, open: openTouchpoint, dlg: () => _dlg, DATA }');
  const C = { id: 'c1', name: 'Wren Example' };
  const items = w.items(C, {});
  const tps = items.filter((x) => x.kind === 'Touchpoint');
  ok('every touchpoint carries its id through', tps.map((x) => x.tpId).join() === 'auto_abc,1765700000000,auto_call,t4');
  ok('...and nothing else pretends to be one', items.filter((x) => x.kind !== 'Touchpoint').every((x) => !x.tpId));
  ok('the line still shows only the first sixty characters', tps[1].meta === LONG.slice(0, 60));
  ok('a caregiver check-in is still filed under Caregiver', tps[3].party === 'caregiver' && tps[0].party === 'family');

  const html = w.lines(items);
  ok('a touchpoint line is a real button, so the keyboard reaches it',
     (html.match(/<button type="button" class="rd-tl-b rd-tl-go" data-tp="/g) || []).length === 4 &&
     html.indexOf('data-tp="1765700000000" title="See what happened"') > -1);
  ok('a visit line is the plain line it always was',
     /<li><span class="rd-tl-d">Dec 2<\/span><span class="rd-tl-b"><span class="rd-tl-k">Visit<\/span><span class="rd-tl-t">Virtual Visit<\/span><\/span><\/li>/.test(html));
  ok('the button looks like the line and shows that it opens',
     /\.rd-tl-go \{[\s\S]{0,200}background: none;[\s\S]{0,120}cursor: pointer;/.test(CSS) && /\.rd-tl-go:focus-visible \{/.test(CSS));

  // 6: who really logged it.
  ok('a record saved while covering says who logged it, on the visit and on the touchpoint',
     (html.match(/<span class="rd-tl-by">Logged by Kit Example<\/span>/g) || []).length === 2);
  ok('...and a record its own CSM saved says nothing', (html.match(/Logged by/g) || []).length === 2);
  ok('...quietly', /\.rd-tl-by \{[^}]*font-size: 12px;[^}]*color: var\(--ink-3\);/.test(CSS));

  // 5: the dialog.
  w.open(C, '1765700000000');
  dialog = w.dlg();
  ok('pressing one opens the Hub\'s own dialog, titled with the client and the type',
     dialog && dialog.title === 'Wren Example · Family Phone Call' && dialog.cancel === 'Close' && dialog.ok === '');
  const hand = dialog.html;
  ok('it shows the FULL note, not the sixty characters', hand.indexOf(esc(LONG)) > -1 && LONG.length > 60);
  ok('...the type, the day and who it was with',
     /<dt>Type<\/dt><dd>Family Phone Call<\/dd>/.test(hand) && /<dt>When<\/dt><dd>Sat, Dec 12, 2026<\/dd>/.test(hand) &&
     /<dt>With<\/dt><dd>Mara Example \(daughter\)<\/dd>/.test(hand));
  ok('...that it was logged by hand, and when it was written up',
     /<dt>Source<\/dt><dd>Logged by hand in the Hub<\/dd>/.test(hand) && /<dt>Written up<\/dt><dd>Dec 12, 2026, 4:40 PM<\/dd>/.test(hand));
  ok('...and who really logged it', /<dt>Logged by<\/dt><dd>Kit Example<\/dd>/.test(hand));
  ok('a hand-logged row has no direction, so none is printed', hand.indexOf('Direction') < 0);

  const auto = w.detail(w.DATA.touchpoints[1]);
  ok('an automatic row shows the time it happened, its direction and where it came from',
     /<dt>When<\/dt><dd>Dec 14, 2026, 3:05 PM<\/dd>/.test(auto) && /<dt>Direction<\/dt><dd>Incoming<\/dd>/.test(auto) &&
     /<dt>Source<\/dt><dd>Picked up automatically from Outlook<\/dd>/.test(auto));
  ok('...and what it holds is called a summary, because that is all that is stored',
     /<h4>Summary<\/h4><p>Asked whether the Thursday visit can start an hour later\.<\/p>/.test(auto) &&
     !/Subject|Body/.test(auto) && auto.indexOf('Written up') < 0 && auto.indexOf('Logged by<') < 0);
  const bare = w.detail(w.DATA.touchpoints[2]);
  ok('a row with nothing stored says so rather than inventing anything',
     /No summary was stored for this one\./.test(bare) && /<dd>Outgoing<\/dd>/.test(bare) && bare.indexOf('<dt>With</dt>') < 0 &&
     /<dt>When<\/dt><dd>Thu, Dec 10, 2026<\/dd>/.test(bare));
  ok('whatever was typed is shown as text, never as markup',
     w.detail(w.DATA.touchpoints[3]).indexOf('&lt;b&gt;bold&lt;/b&gt; &amp; plain') > -1);
  ok('the note keeps its line breaks', /\.rd-tp-note p \{ white-space: pre-line;/.test(CSS));

  w.open(C, 'zz');
  ok('one client\'s page cannot open another client\'s touchpoint', w.dlg() === dialog);
  w.open(C, 'no-such-id');
  ok('an id that is not there opens nothing', w.dlg() === dialog);
}
// Wiring, as text: the workspace hands the press to openTouchpoint.
ok('the client page wires every touchpoint button',
   /\$\$\('\[data-tp\]', ws\)\.forEach\(function \(b\) \{\s*b\.addEventListener\('click', function \(\) \{ openTouchpoint\(c, b\.dataset\.tp\); \}\);/.test(CODE));
{
  // V1's touchpoint lists, which the router can still reach.
  const line = new Function('escHtml', cut(HUB, 'function loggedByLine(r){', '\n}') + '\n}\nreturn loggedByLine;')(esc);
  ok('V1: a covered record gets one small muted line',
     /^<div style="font-size:11px;color:#8C857B;[^"]*">Logged by Kit Example<\/div>$/.test(line({ byAccount: 'Kit Example' })));
  ok('V1: a record with no byAccount gets nothing', line({}) === '' && line(null) === '' && line({ byAccount: '  ' }) === '');
  ok('V1: a name is shown as text', line({ byAccount: '<i>x</i>' }).indexOf('&lt;i&gt;x&lt;/i&gt;') > -1);
  ok('V1: both touchpoint lists print it', (HUB.match(/\$\{loggedByLine\(t\)\}/g) || []).length === 2);
}

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
