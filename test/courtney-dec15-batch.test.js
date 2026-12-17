/* Courtney's feedback of 15 and 16 December 2026, worked through on the 17th,
   plus one LTC item of Andrew's.

   Each block is one ticket. The rule is RUN wherever it can be: the real
   functions are cut out of v2/redesign.js, v2/v2-onboarding.js and index.html
   and run against stand-ins for their neighbours. Wiring that cannot be run
   without a browser is asserted as text, and says so.

   Every name below is invented. This repo is public. */
const fs = require('fs'), path = require('path'), os = require('os');
const read = (p) => fs.readFileSync(p, 'utf8');
const RD = read(path.join(__dirname, '../v2/redesign.js'));
const OB = read(path.join(__dirname, '../v2/v2-onboarding.js'));
const RT = read(path.join(__dirname, '../v2/router.js'));
const CSS = read(path.join(__dirname, '../v2/redesign.css'));
const HUB = read(path.join(__dirname, '../index.html'));
const PROTO = path.join(os.homedir(), 'tribute-csm-hub-redesign/prototype');
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  PASS  ' + name); } else { fail++; console.log('  FAIL  ' + name); } };
// A one-line function ends on its own line; a longer one ends at the first
// closing brace at the layer's two-space indent. Same cut as the 10 Dec file.
const fn = (src, name) => {
  const m = src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[^\\n]*\\}(?=\\n)')) ||
            src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}'));
  if (!m) throw new Error('not found in the layer: function ' + name);
  return m[0];
};
const cut = (src, a, b) => {
  const i = src.indexOf(a), j = src.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error('not found: ' + a);
  return src.slice(i, j);
};
/* Several real functions sharing one scope, the way they share the layer's.
   `pre` declares the stand-ins and the module state; `ret` is what to hand
   back. */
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

console.log('--- the generated copies are the prototype ---');
if (fs.existsSync(PROTO)) {
  ok('redesign.js matches its source', read(path.join(PROTO, 'redesign.js')) === RD);
  ok('v2-onboarding.js matches its source', read(path.join(PROTO, 'v2-onboarding.js')) === OB);
  ok('router.js matches its source', read(path.join(PROTO, 'router.js')) === RT);
  ok('redesign.css matches its source', read(path.join(PROTO, 'redesign.css')) === CSS);
}

/* ── 1 and 2 ─────────────────────────────────────────────────────────────── */
console.log('\n--- 1, 2: Clients reopens on the list, on All clients (Courtney, 15 Dec) ---');
ok('the tab the layer starts on is All clients', /\n  let _view = 'all';/.test(RD) && !/_view = 'attention';/.test(RD));
{
  /* The real hook, the real reset and the real openClient, around a stand-in
     for V1's showPage that records what the page would have drawn. */
  const w = world(['landOnClientList', 'hookShowPage', 'openClient'], `
    let _view = 'watch', _selected = 'c-old';
    const drawn = [], log = [];
    const window = { showPage: function (p) { drawn.push({ page: p, view: _view, selected: _selected }); } };
    const nav = { click: function () { window.showPage('clients', nav); } };
    const $ = (s) => (s === '.nav-item[data-page="clients"]' ? nav : null);
    const swapIcons = () => {}, decorateTeam = () => {}, decorateKpi = () => {}, decorateMd = () => {};
    const installFillPriority = () => {}, decorateFillPriority = () => {}, watchLtc = () => {};
    const deselectClient = () => { log.push('deselect ' + _selected); _selected = null; };
    const selectClient = (id) => { log.push('select ' + id); _selected = id; };
    const clients = [{ id: 'c-old' }, { id: 'c-new' }];
    const A = () => ({ fn: { get: () => clients } });
    const trackerRows = () => clients.map((c) => ({ c: c }));
    const renderTrackerList = () => {};
    const rdDialog = () => { log.push('dialog'); };
    const requestAnimationFrame = (f) => f();
  `, `{ hook: hookShowPage, open: openClient, drawn: drawn, log: log, win: window,
        state: () => ({ view: _view, selected: _selected }),
        set: (v, s) => { _view = v; _selected = s; } }`);
  w.hook();
  w.win.showPage('clients');
  ok('opening Clients puts the tab back on All clients', w.state().view === 'all');
  ok('...and closes the client that was left open', w.state().selected === null && w.log[0] === 'deselect c-old');
  ok('...before the page draws, so the list is what appears',
     w.drawn[0].page === 'clients' && w.drawn[0].view === 'all' && w.drawn[0].selected === null);
  w.set('soon', null);
  w.win.showPage('clients');
  ok('it happens every time, not only the first', w.state().view === 'all');
  w.set('watch', 'c-old');
  w.win.showPage('home');
  ok('going anywhere else touches neither', w.state().view === 'watch' && w.state().selected === 'c-old');
  ok('the hook is installed once', (w.hook(), w.win.showPage.__rdSwap === true));
  // Clicking a client on Home, in the search palette or on a to-do.
  w.set('watch', 'c-old');
  w.open('c-new');
  ok('clicking one particular client still opens that client', w.state().selected === 'c-new' &&
     w.log.slice(-2).join(' | ') === 'deselect c-old | select c-new');
  ok('...on the Clients page', w.drawn[w.drawn.length - 1].page === 'clients');
}
// Wiring, as text: these run only in a browser.
ok('a profile switch resets to the same tab',
   /_view = 'all';/.test(cut(RD, 'function resetViewState()', 'function profileGuard()')));
ok('a link that names a tab names it after the page opens, so the reset cannot undo it',
   /if \(n\) n\.click\(\);[\s\S]{0,420}if \(c\.dataset\.view\) \{ _view = c\.dataset\.view;/.test(RD));
ok('the router, the Onboarding board and Following up all select after they navigate',
   /if \(nav && !already\) \{ nav\.click\(\);[\s\S]*?if \(RD && RD\.select\) RD\.select\(s\.client\);/.test(RT) &&
   /showPage\('clients',nv\);\s*setTimeout\(\(\)=>\{ try\{\s*if\(window\.TributeRedesign\)\{ TributeRedesign\.setView\('all'\); TributeRedesign\.select\(cid\); \}/.test(OB));

/* ── 3 ───────────────────────────────────────────────────────────────────── */
console.log('\n--- 3: a gap between the tab name and its count (Courtney, 15 Dec) ---');
{
  // The real tab template from renderObBoard, and the real list of tabs.
  const tabsConst = cut(OB, 'const OB_BOARD_TABS=', ';') + ';';
  const stmt = cut(OB, 'if(tabs)tabs.innerHTML=OB_BOARD_TABS.map(', ".join('');") + ".join('');";
  const tabs = new Function('n', 'escHtml', tabsConst + "let _obTab='onboarding'; const tabs={innerHTML:''};" + stmt + 'return tabs.innerHTML;')(
    { onboarding: 5, s30: 12, offboarding: 0, done: 3 }, esc);
  const withCount = tabs.match(/<div class="tab[^>]*>[^<]*<span[^>]*>\d+<\/span><\/div>/g) || [];
  ok('every tab with a count draws it', withCount.length === 3 && />5<\/span>/.test(tabs) && />12<\/span>/.test(tabs));
  ok('...with a real gap in front of it', withCount.every((t) => /margin-left:8px;/.test(t)));
  ok('a tab with nothing in it shows no count', />Offboarding<\/div>/.test(tabs));
  ok('the labels are hers', ['Onboarding', 'Success in 30', 'Offboarding', 'Completed'].every((l) => tabs.indexOf('>' + l) > -1));
}
// Why the typed space never showed: a tab is a flex box.
ok('the reason is still true, a tab is a flex box',
   /\n\.tab \{[^}]*display: inline-flex;/.test(CSS));

/* ── 4 ───────────────────────────────────────────────────────────────────── */
console.log('\n--- 4: Quick care facts open where they are (Courtney, 15 Dec) ---');
{
  const LONG = 'Uses a rollator indoors and a wheelchair outside. Stand-by assist on the stairs, one step at a time, ' +
    'and never left alone on the landing. The grab rail by the back door is loose and is being replaced.';
  const w = world(['block', 'quiet', 'wsSnapshot', 'installSnapToggle'], BASICS + `
    let _snapOpen = false, redraws = 0;
    const secs = [{ title: 'Mobility', items: [{ q: 'How', a: ${JSON.stringify(LONG)} }, { q: 'Aids', a: 'Rollator' }, { q: 'Third', a: 'Not shown' }] },
                  { title: 'Medication', items: [{ q: 'Who', a: 'Daughter fills the box on Sundays' }] }];
    const CP = () => ({ data: { careplan: {} } });
    const unread = () => '';
    const cpSections = () => secs;
    const cpBand = () => 0, cpRank = () => 0, CP_ORDER = [1];
    const listeners = {};
    const document = { documentElement: { dataset: {} },
                       addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); } };
    const window = { getSelection: () => ({ isCollapsed: true }) };
    const renderWorkspace = () => { redraws++; };
  `, `{ draw: () => wsSnapshot({}), install: installSnapToggle, listeners: listeners,
        open: () => _snapOpen, redraws: () => redraws }`);
  const closed = w.draw();
  ok('closed, each fact is there in full and marked as something to press',
     closed.indexOf(esc(LONG)) > -1 && /class="rd-snap-t" data-snap="1" role="button" tabindex="0" aria-expanded="false"/.test(closed));
  ok('...with Show all under them, beside the care plan link',
     />Show all<\/button>/.test(closed) && /data-go="careplan">Full care plan/.test(closed) && !/rd-snap-open/.test(closed));
  w.install(); w.install();
  ok('one listener each for a click and a key, however often it is installed',
     w.listeners.click.length === 1 && w.listeners.keydown.length === 1);
  const fact = { tagName: 'P', contains: () => false };
  const press = (type, el, key) => w.listeners[type][0]({ type: type, key: key, preventDefault() {},
    target: { closest: (s) => (s === '[data-snap]' ? el : null) } });
  press('click', fact);
  const opened = w.draw();
  ok('pressing a fact opens them and redraws', w.open() === true && w.redraws() === 1);
  ok('...open, the block is marked so the clamp lifts, and offers Show less',
     /class="rd-snaps rd-snap-open"/.test(opened) && />Show less<\/button>/.test(opened) && /aria-expanded="true"/.test(opened));
  press('click', { tagName: 'BUTTON', contains: () => false });
  ok('pressing again closes them', w.open() === false);
  press('keydown', fact, 'Enter');
  ok('Enter on a fact does the same, for a keyboard', w.open() === true);
  press('keydown', fact, 'a');
  ok('...and no other key does', w.open() === true);
  w.listeners.click[0]({ type: 'click', target: { closest: () => null } });
  ok('a click anywhere else is ignored', w.open() === true && w.redraws() === 3);
}
ok('the open state lifts the two-line clamp',
   /\.rd-snap-open \.rd-snap-t \{[^}]*-webkit-line-clamp: unset;[^}]*overflow: visible;/.test(CSS));
ok('the next client starts with them closed',
   /_snapOpen = false;/.test(fn(RD, 'selectClient')));
ok('the toggle is installed at boot', /installSnapToggle\(\);/.test(cut(RD, '  function boot() {', '\n  }')));

/* ── 5 ───────────────────────────────────────────────────────────────────── */
console.log('\n--- 5: Following up starts right under Today\'s list (Courtney, 15 Dec) ---');
{
  const make = () => {
    const cols = { id: 'rd-home-cols', kids: [], appendChild(n) { if (n.parentNode) n.parentNode.kids = n.parentNode.kids.filter((k) => k !== n); n.parentNode = this; this.kids.push(n); } };
    const home = { id: 'page-home', kids: [] };
    const fup = { id: 'rd-s-fup', parentNode: home }; home.kids.push(fup);
    return { cols, home, fup };
  };
  const run = (nodes) => new Function('document', fn(RD, 'placeFollowUps') + '\nplaceFollowUps();')(
    { getElementById: (id) => nodes[id] || null });
  const a = make();
  run({ 'rd-s-fup': a.fup, 'rd-home-cols': a.cols });
  ok('the panel is moved into the two-column grid, last', a.fup.parentNode === a.cols && a.cols.kids[a.cols.kids.length - 1] === a.fup && a.home.kids.length === 0);
  let appended = 0; const orig = a.cols.appendChild; a.cols.appendChild = function (n) { appended++; return orig.call(this, n); };
  run({ 'rd-s-fup': a.fup, 'rd-home-cols': a.cols });
  ok('...once: a second pass moves nothing, so it cannot feed the observer', appended === 0);
  const b = make();
  run({ 'rd-home-cols': b.cols }); run({ 'rd-s-fup': b.fup });
  ok('nothing to place, or nowhere to put it, is not an error', b.fup.parentNode === b.home);
}
ok('it is placed on every tick, after Home is built',
   /restructureHome\(\);\n\s*placeFollowUps\(\);/.test(RD));
// Layout, as text. Measured in a browser on 17 Dec; see the report.
{
  const wide = cut(CSS, '#rd-home-cols > #rd-s-fup { margin-top: 0;', '\n}\n');
  ok('on a desk it takes the left column, second row, with the rail beside both',
     /@media \(min-width: 1200px\) \{/.test(wide) &&
     /#rd-home-cols \{ grid-template-rows: auto 1fr; \}/.test(wide) &&
     /#rd-home-cols > \.rd-hr \{ grid-column: 2; grid-row: 1 \/ span 2; \}/.test(wide) &&
     /#rd-home-cols > #rd-s-fup \{ grid-column: 1; grid-row: 2; \}/.test(wide));
  ok('...which starts where the one-column layout stops',
     /@media \(max-width: 1199px\) \{\n  #rd-home-cols \{ grid-template-columns: minmax\(0, 1fr\); \}/.test(CSS));
}

/* ── 6, 8, 9: one caseload, run through the real rules ───────────────────── */
/* Today is 17 Dec 2026. Visits are due every 90 days, touchpoints every 30. */
const CASELOAD = [
  { id: 'a', name: 'Avery Late-Five',     lastVisit: ago(95),  tp: ago(5)  },   // 5 days overdue, nothing else
  { id: 'b', name: 'Blair Late-Thirty',   lastVisit: ago(120), tp: ago(5)  },   // 30 days overdue
  { id: 'c', name: 'Casey Never-Seen',    lastVisit: '',       tp: ago(5)  },   // no visit on record
  { id: 'd', name: 'Devon Touch-Overdue', lastVisit: ago(95),  tp: ago(40) },   // and a touchpoint overdue
  { id: 'e', name: 'Emery Touch-Soon',    lastVisit: ago(95),  tp: ago(26) },   // and a touchpoint due soon
  { id: 'f', name: 'Finley Due-In-Ten',   lastVisit: ago(80),  tp: ago(5)  },   // visit due in ten days
  { id: 'g', name: 'Gray Red-Flag',       lastVisit: ago(95),  tp: ago(5), pulse: 'red' },
  { id: 'h', name: 'Harper Open-Visits',  lastVisit: ago(95),  tp: ago(5)  },   // and unfilled visits in 48h
  { id: 'i', name: 'Indigo Short-Hour',   lastVisit: ago(110), tp: ago(5), weeklyHours: 'short' },   // 20 days overdue
  { id: 'j', name: 'Jules Exactly-Two-Weeks', lastVisit: ago(104), tp: ago(5) } // 14 days overdue: not MORE than 14
];
const TODAY_WORLD = () => world(
  ['isOnHold', 'visitSt', 'isShortHour', 'shortHourQuarterly', 'cadenceOf', 'cadenceChanged', 'effCad', 'lastOf',
   'tpSt', 'ciSt', 'nextVisit', 'exceptionFor', 'isVisitDue', 'visitDaysOverdue', 'visitLongOverdue', 'needsAction',
   'dueOn', 'dueClocks', 'nextDueDetail', 'daysUntilDue', 'dueThisWeek', 'onWatch',
   'todayRows', 'setTodayFilter', 'renderToday'],
  BASICS + `
    const clients = ${JSON.stringify(CASELOAD)};
    ${cut(HUB, 'function nextDue(lv,f){', '\n')}
    const A = () => ({ ready: true, fn: { get: () => clients, nextDue: nextDue }, tpCadence: {}, ciCadence: {} });
    const CAD_DEFAULT = 90, TIER_HIGH_CAD = 45, SHORT_HOUR = 'short', VISIT_LATE_DAYS = ${/const VISIT_LATE_DAYS = (\d+);/.exec(RD)[1]};
    const byId = (cid) => clients.filter((c) => c.id === cid)[0] || {};
    const rowsFor = (key, cid) => key === 'touchpoints' ? [{ date: byId(cid).tp }]
                                : key === 'checkins' ? [{ date: '${ago(20)}' }] : [];
    const clientState = () => 'MA';
    const visitWindowCovers = () => true, vivWindowStart = () => '';
    const vivStatusLabel = (s) => s;
    const pulseFor = (c) => c.pulse ? { headline: 'A fall on the stairs', level: c.pulse } : null;
    const pulseLevel = (c) => c.pulse || '';
    /* Added with the second batch (17 Dec 2026): a Pulse row now carries the
       "changed since it was sorted" sentence. Nothing here is sorted. */
    const pulseChangedNote = () => '';
    const pulseLabel = () => ({ label: 'Safety' }), pulseOwner = () => '', pulseTell = () => '', pulseFirst = (h) => h;
    const shortStep = (s) => s, s30Open = () => 0, s30Risk = () => null, s60Win = () => 30, s30Day = () => '';
    const escalateFirst = () => '', rowAckFor = () => null;
    const ROW_ACK_KINDS = { visit: 1, touchpoint: 1, careconvo: 1 };
    const openVisitsSoon = () => ({ byClient: { 'Harper Open-Visits': 2 } });
    const TODAY_BUCKETS = ${/const TODAY_BUCKETS = (\[[\s\S]*?\]\]);/.exec(RD)[1]};
    let _todayFilter = '', _todayAll = true, _todayKey = '', _attnKey = '';
    const el = { innerHTML: '' };
    const $ = (s) => (s === '#rd-today' ? el : null), $$ = () => [];
    const onRowOpen = () => {}, openClient = () => {}, readPulse = () => {};
    const renderAttention = () => { renderToday(); };
  `, `{ rows: todayRows, ex: exceptionFor, due: dueThisWeek, act: needsAction, late: visitLongOverdue,
        clients: clients, press: setTodayFilter, filter: () => _todayFilter,
        list: () => { _todayKey = ''; renderToday(); return el.innerHTML; } }`);
const listed = (html) => CASELOAD.filter((c) => html.indexOf('<span>' + esc(c.name) + '</span>') > -1).map((c) => c.id).join('');

console.log('\n--- 6: a visit that is due stays off Home\'s list until it is two weeks late (Courtney, 15 Dec) ---');
{
  const w = TODAY_WORLD();
  const rows = w.rows();
  const row = (id) => rows.filter((r) => r.cid === id)[0];
  const C = (id) => w.clients.filter((c) => c.id === id)[0];
  ok('more than fourteen days late is the line, and exactly fourteen is not over it',
     w.late(C('b')) === true && w.late(C('i')) === true && w.late(C('a')) === false && w.late(C('j')) === false);
  ok('no visit on record has no days-late figure, so it is not over the line', w.late(C('c')) === false);
  ok('every client still has a row: nothing is deleted', rows.length === CASELOAD.length);
  ok('a visit a few days late, alone, is held back', row('a').visitQuiet === true && row('j').visitQuiet === true);
  ok('...and so are no visit on record and a visit that is only coming due',
     row('c').visitQuiet === true && row('f').visitQuiet === true);
  ok('thirty days late is not held back', !row('b').visitQuiet && /^Visit overdue by 30 days/.test(row('b').why));
  ok('...nor is a short-hour client twenty days late', !row('i').visitQuiet);
  ok('an overdue touchpoint behind the visit still leads, and still needs action today',
     !row('d').visitQuiet && /^Touchpoint overdue/.test(row('d').why) && row('d').buckets.indexOf('action') > -1);
  ok('a touchpoint due soon behind the visit is shown in its place rather than lost',
     !row('e').visitQuiet && row('e').why === 'Touchpoint due soon');
  ok('a red Pulse flag is untouched', !row('g').visitQuiet && row('g').isPulse === true);
  ok('unfilled visits in the next 48 hours are shown, not the visit that is merely due',
     !row('h').visitQuiet && row('h').kind === 'Open visits' && row('h').buckets.indexOf('open') > -1);

  const all = w.list();
  ok('Home\'s list, with no tile pressed, leaves the held-back rows out', listed(all) === 'bdeghi');
  ok('...and says so, with the way to them', /data-td="week">3 visits due are under Due this week<\/button>/.test(all));

  // THE NUMBERS DO NOT MOVE. The tile counts rows by bucket, as renderAttention does.
  const tile = (k) => rows.filter((r) => (r.buckets || [r.bucket]).indexOf(k) > -1).length;
  const tab = w.clients.filter(w.due).length;
  ok('the Due this week tile still counts them, and still equals the Clients tab', tile('week') === tab && tab === 7);
  ok('Need action today is what it was', tile('action') === w.clients.filter(w.act).length && tile('action') === 2);
  w.press('week');
  const week = w.list();
  ok('press Due this week and every one of them is listed: the number is the rows', listed(week) === 'abcehij' &&
     /Showing 7 of 10/.test(week));
  ok('...with no note about rows being elsewhere', !/under Due this week/.test(week));
}
ok('consistent with 10 Dec: a visit row is still filed under the due tile, not under action',
   /bucket: _visitRow \? 'week' : ex\.tone === 'bad' \? 'action'/.test(RD));
ok('...and the predicates the Clients tabs use were not touched',
   fn(RD, 'isVisitDue').indexOf('visitLongOverdue') < 0 && fn(RD, 'dueThisWeek').indexOf('visitLongOverdue') < 0 &&
   fn(RD, 'needsAction').indexOf('visitLongOverdue') < 0 && fn(RD, 'trackerRows').indexOf('visitQuiet') < 0);

console.log('\n--- 8: each tile shows its own list (Courtney, 15 Dec; already the behaviour) ---');
{
  const w = TODAY_WORLD();
  w.press('action');
  const act = w.list();
  ok('pressing Need action today lists only those clients', w.filter() === 'action' && listed(act) === 'dg' && /Showing 2 of 10 · need action today/.test(act));
  ok('...with a way back to everything', /class="rd-td-all" data-td="">Show everything<\/button>/.test(act));
  w.press('open');
  ok('pressing another tile switches to that list', listed(w.list()) === 'h');
  w.press('open');
  ok('pressing the same tile again clears it', w.filter() === '' && listed(w.list()) === 'bdeghi');
  w.press('onboarding');
  ok('a tile with nobody under it says so', /Nothing under that filter\./.test(w.list()));
}
ok('a tile is a filter button wired to that', /' data-td="' \+ k \+ '"'/.test(RD) &&
   /\$\$\('\.rd-attn-card\[data-td\]', el\)\.forEach\(function \(c\) \{\n\s*c\.addEventListener\('click', function \(\) \{ setTodayFilter\(c\.dataset\.td\); \}\);/.test(RD));
ok('...except Open visits when it is a doorway to Viv Tasks, which is left alone (3 Dec)',
   /const door = !!\(x && x\.doorway\);/.test(RD) && /class="rd-attn-card ' \+ esc\(x\.tone\) \+ ' rd-attn-out" href="/.test(RD));

console.log('\n--- 9: one wording for an overdue visit (Courtney, 15 Dec) ---');
{
  const w = TODAY_WORLD();
  const C = (id) => w.clients.filter((c) => c.id === id)[0];
  const std = w.ex(C('b')), sh = w.ex(C('i'));
  ok('an overdue visit says how late and against what cadence', std.text === 'Visit overdue by 30 days (due every 90)');
  ok('a short-hour one says the same thing, with its tag', sh.text === 'Visit overdue by 20 days (due every 90) · short-hour');
  ok('...and neither says "quarterly" any more', !/quarterly/i.test(std.text + sh.text));
  ok('the rule did not move: red and rank 2, amber and rank 5',
     std.tone === 'bad' && std.rank === 2 && sh.tone === 'warn' && sh.rank === 5 && std.kind === 'visit' && sh.kind === 'visit');
  const high = w.ex({ id: 'b', name: 'High Tier', tier: 'High', lastVisit: ago(60) });
  ok('a high tier client is measured against 45 days, and the row says so', high.text === 'Visit overdue by 15 days (due every 45)');
  const own = w.ex({ id: 'b', name: 'Own Cadence', freq: '30', lastVisit: ago(31) });
  ok('one day is one day', own.text === 'Visit overdue by 1 day (due every 30)');
  ok('the next step on Home still recognises the row', /visit overdue/i.test(std.text));
}

/* ── 7 ───────────────────────────────────────────────────────────────────── */
console.log('\n--- 7: the client schedule, a week at a time (Courtney, 16 Dec) ---');
{
  const w = world(['weekStart', 'weekLabel', 'byWeek'], BASICS, '{ weekStart, weekLabel, byWeek }');
  ok('a week runs Sunday to Saturday', w.weekStart('2026-12-17') === '2026-12-13' &&
     w.weekStart('2026-12-13') === '2026-12-13' && w.weekStart('2026-12-19') === '2026-12-13' &&
     w.weekStart('2026-12-20') === '2026-12-20');
  ok('...across a year end', w.weekStart('2027-01-01') === '2026-12-27');
  ok('the heading is "Week of Dec 20"', w.weekLabel('2026-12-20') === 'Week of Dec 20');
  const g = w.byWeek(['2026-12-22', '2026-12-17', '2026-12-20', '2026-12-19', '2026-12-28']);
  ok('days are grouped under their week, in order',
     JSON.stringify(g.map((x) => [x.label, x.days])) === JSON.stringify([
       ['Week of Dec 13', ['2026-12-17', '2026-12-19']],
       ['Week of Dec 20', ['2026-12-20', '2026-12-22']],
       ['Week of Dec 27', ['2026-12-28']]]));
  ok('a bad date makes no heading rather than a wrong one', w.weekStart('') === '' && w.weekStart('nonsense') === '');
}
{
  // The real Schedule tab, on the machine's own today, because wsSchedule asks the clock.
  const s = world(['localDay', 'dayLabel', 'visitRow', 'visitList', 'block', 'quiet', 'schAhead', 'schRangeBar', 'schWords',
                   'weekStart', 'weekLabel', 'byWeek', 'wsSchedule'], BASICS + `
    const SCH_RANGES = ${/const SCH_RANGES = (\[\[.*?\]\]);/.exec(RD)[1]};
    const window = { TributeClientData: { scheduleAhead: () => 28, setScheduleAhead: () => {} } };
    const unread = () => '', nextVisit = () => null, wsTeam = () => '', extraBlocks = () => '';
  `, '{ wsSchedule, localDay, weekStart }');
  const days = [0, 1, 3, 8, 9, 15, 22].map((n) => s.localDay(n));
  const visits = [];
  days.forEach((d, i) => { visits.push({ date: d, start: '9:00 AM', end: '1:00 PM', caregiver: 'Caregiver ' + i }); });
  visits.push({ date: days[0], start: '2:00 PM', end: '6:00 PM', open: true });
  visits.push({ date: s.localDay(-2), start: '9:00 AM', end: '1:00 PM', caregiver: 'Last Week' });
  const html = s.wsSchedule({ vivId: 'v1', freq: '90' }, { data: { schedule: { visits: visits } } });
  const weeks = Array.from(new Set(days.map(s.weekStart)));
  const heads = (html.match(/<h3 class="rd-sch-wk-h">Week of [A-Z][a-z]{2} \d+<span>\d+ visits?<\/span><\/h3>/g) || []);
  ok('there is one week heading per week that has visits', heads.length === weeks.length && weeks.length >= 3);
  ok('...each saying how many visits are under it',
     heads.reduce((t, h) => t + parseInt(/<span>(\d+)/.exec(h)[1], 10), 0) === days.length + 1);
  ok('every day is still there, under a week', (html.match(/<section class="rd-ws-block"><h4>/g) || []).length === days.length &&
     html.split('<div class="rd-sch-wk">').length - 1 === weeks.length);
  ok('...Today and Tomorrow still say so', /<h4>Today<\/h4>/.test(html) && /<h4>Tomorrow<\/h4>/.test(html));
  ok('the Next 2 weeks / Next 4 weeks switch is still above it',
     html.indexOf('data-schfwd="14"') > -1 && html.indexOf('Next 4 weeks') > -1 &&
     html.indexOf('data-schfwd="28"') < html.indexOf('rd-sch-wk'));
  ok('the past week is still folded away below, not grouped', /<summary>The past week<\/summary>/.test(html) &&
     html.indexOf('The past week') > html.lastIndexOf('rd-sch-wk-h'));
  const none = s.wsSchedule({ vivId: 'v1', freq: '90' }, { data: { schedule: { visits: [] } } });
  ok('nothing scheduled still says so, with no empty week', /Nothing is scheduled for this client in the next four weeks\./.test(none) && !/rd-sch-wk/.test(none));
}

/* ── 10 ──────────────────────────────────────────────────────────────────── */
console.log('\n--- 10: Download all documents on every LTC route (Andrew, 17 Dec) ---');
{
  const preview = cut(HUB, 'function renderLtcPreview(){', '\n// QuickBooks documents come back');
  const download = cut(HUB, 'async function ltcDownloadAll(btn){', '\n// Text a caregiver about');
  const packet = (route) => ({ id: 'p1', route: route, clientName: 'Sample Client', insurer: 'Sample Mutual',
    week: { label: 'Dec 6 to Dec 12', start: '2026-12-06' }, warnings: [], instructions: '',
    destination: route === 'portal' ? 'https://portal.example.test/upload' : route === 'fax' ? '555-0100' : 'claims@example.test',
    faxEmail: route === 'fax' ? '5550100@fax.example.test' : '',
    email: { to: route === 'email' ? 'claims@example.test' : '', subject: 'Weekly packet', bodyHtml: '<p>Body</p>' },
    careNotesHtml: '<p>Notes</p>',
    attachments: [{ kind: 'qbDoc', ready: true, label: 'Invoice (QuickBooks)', name: 'invoice.pdf', source: 'QuickBooks', qbKind: 'invoice', qbId: '77' },
                  { kind: 'qbDoc', ready: false, label: 'Statement', name: 'statement.pdf', source: 'QuickBooks', qbKind: 'statement', qbId: '78' }] });
  const draw = (route) => {
    const nodes = {};
    const document = { getElementById: (id) => (nodes[id] = nodes[id] || { textContent: '', innerHTML: '' }) };
    new Function('document', '_ltcPk', '_ltcData', 'escHtml', preview + '\nrenderLtcPreview();')(document, packet(route), { rows: [] }, esc);
    return nodes['ltc-pk-body'].innerHTML;
  };
  const DL = /onclick="ltcDownloadAll\(this\)">[^<]*Download all documents<\/button>/;
  const fax = draw('fax'), email = draw('email'), portal = draw('portal');
  ok('a fax packet offers Download all documents', DL.test(fax));
  ok('...beside the two send buttons it already had', /ltcSend\(this,'test'\)/.test(fax) && /ltcSend\(this,'live'\)[^>]*>Send to Sample Mutual</.test(fax));
  ok('an email packet offers it too', DL.test(email) && /ltcSend\(this,'test'\)/.test(email));
  ok('...once', (fax.match(/ltcDownloadAll/g) || []).length === 1 && (portal.match(/ltcDownloadAll/g) || []).length === 1);
  ok('a portal packet is as it was: download, and nothing to send', DL.test(portal) && !/ltcSend/.test(portal));
  ok('the line under the buttons says what it is for', /fax or send by hand/.test(fax) && /upload them to the portal/.test(portal));

  // The real download, with the document service stood in for.
  const gather = async (route) => {
    const toasts = [], fetched = [];
    const btn = { textContent: 'Download all documents', disabled: false, outerHTML: '' };
    const fetch = async (u) => { fetched.push(u); return { json: async () => ({ base64: Buffer.from('%PDF-1.4').toString('base64') }) }; };
    await new Function('btn', '_ltcPk', 'fetch', 'VIV_PROXY', 'dataHeaders', 'showToast', 'escHtml', 'atob', 'URL', 'Blob',
      download + '\nreturn ltcDownloadAll(btn);')(btn, packet(route), fetch, 'https://api.example.test/x', async () => ({}),
      (m) => toasts.push(m), esc, (b) => Buffer.from(b, 'base64').toString('binary'),
      { createObjectURL: () => 'blob:doc-1' }, function Blob() {});
    return { btn, toasts, fetched };
  };
  (async () => {
    const f = await gather('fax');
    ok('on a fax route it gathers the ready documents the same way',
       f.fetched.length === 1 && /endpoint=qb_doc&kind=invoice&id=77/.test(f.fetched[0]) && f.toasts[0] === '1 documents ready');
    ok('...and hands back a link to each', /href="blob:doc-1"[^>]*>Invoice ↗<\/a>/.test(f.btn.outerHTML));
    ok('...with no "Open the portal" link pointing at a fax number', !/Open the portal/.test(f.btn.outerHTML) && !/555-0100/.test(f.btn.outerHTML));
    const e = await gather('email');
    ok('nor at an email address', !/Open the portal/.test(e.btn.outerHTML) && !/example\.test"/.test(e.btn.outerHTML));
    const p = await gather('portal');
    ok('a portal route still gets its portal link', /href="https:\/\/portal\.example\.test\/upload"[^>]*>Open the portal/.test(p.btn.outerHTML));
    finish();
  })().catch((err) => { fail++; console.log('  FAIL  the download ran: ' + (err && err.message)); finish(); });
}

function finish() {
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED ' + fail); process.exit(1); }
}
