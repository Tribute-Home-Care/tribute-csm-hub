/* Third batch of the 15 and 16 December tickets, built 17 Dec 2026.

     1. The to-do box on every page.
     2. After Hours handoff from Home, by email from the CSM's own mailbox.
     3. A CSM covering a manager's Hub does not get the manager pages.
     4. Friday email recipients picked from the community's contacts.

   Wherever it can, this cuts the real function out of the source and runs it
   against fakes. Every person, community and address here is invented. */
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const src = read('index.html');
const RD = read('v2/redesign.js'), RDCSS = read('v2/redesign.css'), OBJS = read('v2/v2-onboarding.js');
const POLICY = read('v2/v2-policy.js');
const cutFrom = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); assert(i >= 0 && j > i, 'not found: ' + a); return s.slice(i, j); };
const cut = (a, b) => cutFrom(src, a, b);
const escHtml = s => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let n = 0;
const ok = async (t, f) => { await f(); n++; console.log('  ✓ ' + t); };
const tick = () => new Promise(r => setTimeout(r, 0));

const ecAddrsSrc = cut('function _ecAddrs(v){', 'function _ecRead(){');

(async () => {

  // ═══════════════ 1. THE TO-DO BOX ON EVERY PAGE ═══════════════
  console.log('\n1. To-do box on every page');
  const todoSrc = cut('function addTodo(quick){', 'function loadQN(){');

  // One store, one V1, shared by the Home card and the dock.
  function todoWorld(opts) {
    opts = opts || {};
    const store = { todos: (opts.todos || []).slice(), clients: [{ id: 'c1', name: 'Wilma Farrow' }] };
    const els = { 'td-text': { value: '' }, 'td-client': { value: '' }, 'td-due': { value: '' }, 'td-pri': { value: 'normal' } };
    if (opts.homeCard) els['todo-list'] = { innerHTML: '' };
    const events = [], toasts = [], touched = [];
    const document = {
      getElementById: id => { touched.push(id); return els[id] || null; },
      dispatchEvent: e => { events.push(e.type); return true; }
    };
    const env = {
      document, CustomEvent: function (type) { this.type = type; },
      get: k => JSON.parse(JSON.stringify(store[k] || [])), set: (k, v) => { store[k] = v; },
      showToast: m => toasts.push(m), escHtml, generatedTodos: () => [], TODO_SOURCES: {}
    };
    const v1 = new Function(...Object.keys(env), todoSrc + '\nreturn {addTodo,toggleTodo,renderTodos};')(...Object.values(env));
    return { v1, store, els, events, toasts, touched };
  }

  await ok('a quick note from the box goes through V1\'s own addTodo and reads none of the Home card\'s boxes', () => {
    const w = todoWorld();
    w.v1.addTodo('  Call the daughter back  ');
    assert.strictEqual(w.store.todos.length, 1);
    const t = w.store.todos[0];
    assert.deepStrictEqual([t.text, t.clientId, t.due, t.priority, t.done], ['Call the daughter back', '', '', 'normal', false]);
    assert(!w.touched.some(id => /^td-/.test(id)), 'the Home card boxes were read: ' + w.touched.join(','));
  });
  await ok('the Home card adds exactly as before, and clears its own boxes', () => {
    const w = todoWorld();
    Object.assign(w.els['td-text'], { value: 'Order supplies' }); w.els['td-client'].value = 'c1';
    w.els['td-due'].value = '2026-12-20'; w.els['td-pri'].value = 'high';
    w.v1.addTodo();
    const t = w.store.todos[0];
    assert.deepStrictEqual([t.text, t.clientId, t.due, t.priority], ['Order supplies', 'c1', '2026-12-20', 'high']);
    assert.deepStrictEqual([w.els['td-text'].value, w.els['td-due'].value, w.els['td-client'].value], ['', '', '']);
  });
  await ok('an empty note adds nothing', () => {
    const w = todoWorld(); w.v1.addTodo('   '); assert.strictEqual(w.store.todos.length, 0);
  });
  await ok('every redraw of the list is announced, even on a page where the Home card is not drawn', () => {
    const w = todoWorld(); w.v1.renderTodos();
    assert.deepStrictEqual(w.events, ['tribute:todos']);
    const w2 = todoWorld({ homeCard: true }); w2.v1.addTodo('x');
    assert(w2.events.includes('tribute:todos') && /x/.test(w2.els['todo-list'].innerHTML));
  });

  // The dock's own functions, from the layer.
  const dockSrc = cutFrom(RD, '  let _tdockOpen = false, _tdockKey = \'\';', '  function tdockSet(open, quiet) {');
  function dock(w, opts) {
    opts = opts || {};
    const refused = [];
    const env = {
      A: () => ({ fn: { get: k => JSON.parse(JSON.stringify(w.store[k] || [])) }, profile: opts.noProfile ? null : { id: 'pat' } }),
      esc: escHtml, fmtShort: d => 'D' + String(d).slice(5),
      roRefuse: () => { if (opts.readOnly) { refused.push(1); return true; } return false; },
      window: { addTodo: w.v1.addTodo, openTodoFinish: id => (w.finishing = id) },
      document: { getElementById: () => (opts.appHidden === undefined ? null : { }) },
      getComputedStyle: () => ({ display: opts.appHidden ? 'none' : 'flex' })
    };
    const api = new Function(...Object.keys(env), dockSrc +
      '\nreturn {todos:tdockTodos,rows:tdockRowsHtml,add:tdockAdd,finish:tdockFinish,showing:tdockAppShowing};')(...Object.values(env));
    api.refused = refused; return api;
  }

  await ok('the box and the Home card are one list: added in the box, it is in get(\'todos\'), and the box shows it', () => {
    const w = todoWorld({ todos: [{ id: 'a', text: 'Already there', done: false }, { id: 'b', text: 'Finished', done: true }] });
    const d = dock(w);
    assert.deepStrictEqual(d.todos().map(t => t.id), ['a'], 'only open to-dos are listed');
    assert.strictEqual(d.add('  Bring the folder '), true);
    assert.strictEqual(w.store.todos[0].text, 'Bring the folder');
    assert.deepStrictEqual(d.todos().map(t => t.text), ['Bring the folder', 'Already there']);
    assert(w.events.includes('tribute:todos'), 'and the change was announced so the box redraws');
  });
  await ok('ticking one opens V1\'s own finish sheet for that to-do; it is not completed behind the CSM\'s back', () => {
    const w = todoWorld({ todos: [{ id: 'a', text: 'Already there', done: false }] });
    const d = dock(w);
    assert.strictEqual(d.finish('a'), true);
    assert.strictEqual(w.finishing, 'a');
    assert.strictEqual(w.store.todos[0].done, false);
  });
  await ok('read-only: nothing is added and nothing is finished, and the refusal is said', () => {
    const w = todoWorld({ todos: [{ id: 'a', text: 'Already there', done: false }] });
    const d = dock(w, { readOnly: true });
    assert.strictEqual(d.add('Should not land'), false);
    assert.strictEqual(d.finish('a'), false);
    assert.strictEqual(w.store.todos.length, 1); assert.strictEqual(w.finishing, undefined);
    assert.strictEqual(d.refused.length, 2);
  });
  await ok('a row shows the text safely, with the client and due date when it has them', () => {
    const d = dock(todoWorld());
    const h = d.rows([{ id: 'a"1', text: '<b>Ring</b> pharmacy', clientId: 'c1', due: '2026-12-20', priority: 'high' }], { c1: 'Wilma Farrow' });
    assert(h.includes('&lt;b&gt;Ring&lt;/b&gt; pharmacy') && !h.includes('<b>Ring'));
    assert(h.includes('data-tdock-done="a&quot;1"'));
    assert(h.includes('Wilma Farrow · Due D12-20 · High'));
    assert(/Nothing on your list/.test(d.rows([], {})));
  });
  await ok('it is hidden on the picker screens: no profile open, or the app not showing', () => {
    const w = todoWorld();
    assert.strictEqual(dock(w, { appHidden: false }).showing(), true);
    assert.strictEqual(dock(w, { appHidden: true }).showing(), false);
    assert.strictEqual(dock(w, { appHidden: false, noProfile: true }).showing(), false);
    assert.strictEqual(dock(w).showing(), false, 'no #app at all');
  });
  await ok('the box has its own ids, a label, a close button, Escape, and is mounted on every pass', () => {
    const mount = cutFrom(RD, '  function mountTdock() {', '  function renderTdock() {');
    assert(!/id="(td-text|todo-list|td-client|td-due|td-pri)"/.test(mount), 'the Home card\'s ids are not cloned');
    assert(/<button type="button" id="rd-tdock-btn" aria-expanded="false" aria-controls="rd-tdock-panel">/.test(mount));
    assert(/role="dialog" aria-label="Your to-do list"/.test(mount) && /aria-label="Close the to-do list"/.test(mount));
    assert(/aria-label="Add a to-do"/.test(mount) && /<form id="rd-tdock-form"/.test(mount), 'Enter adds, through a real form');
    assert(/ev\.key !== 'Escape' \|\| !_tdockOpen/.test(mount));
    assert(/document\.addEventListener\('tribute:todos'/.test(mount));
    assert(/mountTdock\(\); renderTdock\(\);/.test(RD));
    assert(/#rd-today, #rd-tdock'\)\) continue;/.test(RD), 'redrawing the box does not wake the layer');
  });
  await ok('it sits beside Feedback, under every sheet, and moves above the tab bar on a phone', () => {
    const z = /#rd-tdock \{ position: fixed; right: (\d+)px; bottom: (\d+)px; z-index: (\d+); \}/.exec(RDCSS);
    assert(z, 'dock rule');
    assert(+z[3] < 1000, 'below the sheets, which start at 1000');
    assert(+z[1] >= 130, 'clear of the Feedback pill at right:20px');
    assert(+z[2] + 40 <= 72, 'inside the 72px every page keeps free at the bottom');
    assert(/#rd-tdock\[hidden\], #rd-tdock \[hidden\] \{ display: none !important; \}/.test(RDCSS));
    assert(/@media \(max-width: 900px\) \{\s*#rd-tdock \{ right: 14px; bottom: calc\(var\(--m-tabbar, 56px\)/.test(RDCSS));
  });

  // ═══════════════ 2. AFTER HOURS HANDOFF ═══════════════
  console.log('\n2. After Hours handoff');
  const ahSrc = cut('// ═══════════════════════ AFTER HOURS HANDOFF', '// ═══════════════════════ COVERAGE (shared');

  function ahWorld(opts) {
    opts = opts || {};
    const store = { clients: [{ id: 'c1', name: 'Wilma Farrow', loc: 'Maple Court Place', city: 'Towson' }, { id: 'c2', name: 'Abel Quist' }],
      ahHandoffs: (opts.handoffs || []).slice() };
    const els = {};
    const el = id => (els[id] = els[id] || { value: '', innerHTML: '', textContent: '', style: {}, disabled: false, focus() { this.focused = true; } });
    ['home-ah-card', 'ah-client', 'ah-text', 'ah-action', 'ah-send', 'ah-msg', 'ah-setup', 'ah-today'].forEach(el);
    els['ah-text'].value = opts.text === undefined ? 'Sunday morning visit is still open.\nFamily knows.' : opts.text;
    els['ah-action'].value = opts.action === undefined ? 'Call the daughter first.' : opts.action;
    els['ah-client'].value = opts.client === undefined ? 'c1' : opts.client;
    const calls = [], toasts = [], tokenAsks = [], dry = [], live = [];
    let refusals = 0;
    const App = opts.noPolicy ? undefined : {
      installWritePolicy() {}, countDryRun: k => dry.push(k), countLiveSend: k => live.push(k),
      suppressAfterHoursSend: () => !!opts.suppressed
    };
    const window = { TributeApp: App, tributeKsfGate: { getGraphToken: async scopes => { tokenAsks.push(scopes); if (opts.slowToken) await opts.slowToken; return opts.noToken ? null : 'tok'; } } };
    const env = {
      DATA: { shared: { settings: { afterHoursTo: opts.to === undefined ? 'nights@example.test; desk@example.test' : opts.to } } },
      P: { id: 'pat', name: 'Pat Tester' },
      get: k => JSON.parse(JSON.stringify(store[k] || [])), set: (k, v) => { store[k] = v; },
      escHtml, document: { getElementById: id => els[id] || null }, window,
      writesBlocked: () => !!opts.readOnly, _viewAsRefuse: () => { refusals++; },
      whoIsActing: () => opts.acting || 'Pat Tester', showToast: m => toasts.push(m),
      fetch: async (url, o) => {
        calls.push({ url, o, intent: App && App.__intent ? Object.assign({}, App.__intent) : null });
        return { status: opts.status || 202, text: async () => 'ErrorAccessDenied' };
      }
    };
    const api = new Function(...Object.keys(env), ecAddrsSrc + ahSrc +
      '\nreturn {send:ahSend,render:renderAhHandoff,subject:_ahSubject,recipients:_ahRecipients,html:_ahEmailHtml};')(...Object.values(env));
    return { api, store, els, calls, toasts, tokenAsks, dry, live, App, refusals: () => refusals };
  }
  const sent = w => JSON.parse(w.calls[0].o.body);

  await ok('it sends one email from the signed-in mailbox, to the addresses in the Hub setting', async () => {
    const w = ahWorld(); await w.api.send();
    assert.strictEqual(w.calls.length, 1);
    assert.strictEqual(w.calls[0].url, 'https://graph.microsoft.com/v1.0/me/sendMail');
    assert.strictEqual(w.calls[0].o.method, 'POST');
    assert.strictEqual(w.calls[0].o.headers.Authorization, 'Bearer tok');
    assert.deepStrictEqual(w.tokenAsks, [['Mail.Send']]);
    const b = sent(w);
    assert.strictEqual(b.saveToSentItems, true);
    assert.deepStrictEqual(b.message.toRecipients.map(r => r.emailAddress.address), ['nights@example.test', 'desk@example.test']);
  });
  await ok('the subject names the client, the CSM and the day', async () => {
    const w = ahWorld();
    assert.strictEqual(w.api.subject('Wilma Farrow', 'Pat Tester', new Date(2026, 11, 17, 16, 5)), 'After Hours handoff: Wilma Farrow (Pat Tester, Dec 17)');
    assert.strictEqual(w.api.subject('', 'Pat Tester', new Date(2026, 0, 3)), 'After Hours handoff: General (Pat Tester, Jan 3)');
    await w.api.send();
    assert(/^After Hours handoff: Wilma Farrow \(Pat Tester, [A-Z][a-z]{2} \d{1,2}\)$/.test(sent(w).message.subject));
  });
  await ok('the body carries the client, community and city, both boxes, and who sent it', async () => {
    const w = ahWorld({ text: 'Visit <open> & unfilled.\nFamily knows.' }); await w.api.send();
    const m = sent(w).message; assert.strictEqual(m.body.contentType, 'HTML');
    const h = m.body.content;
    ['Wilma Farrow', 'Maple Court Place, Towson', 'Visit &lt;open&gt; &amp; unfilled.<br>Family knows.', 'Call the daughter first.', 'Pat Tester'].forEach(x => assert(h.includes(x), 'missing: ' + x));
    assert(!h.includes('<open>'), 'what the CSM typed is escaped');
    assert(!/—/.test(h), 'no em dashes');
  });
  await ok('no client is fine: it goes as General, with no community line', async () => {
    const w = ahWorld({ client: '', action: '' }); await w.api.send();
    const m = sent(w).message;
    assert(/^After Hours handoff: General \(/.test(m.subject));
    assert(m.body.content.includes('No specific client') && !m.body.content.includes('Community / city') && !m.body.content.includes('What to do if it comes up'));
  });
  await ok('it is written down in the profile pocket only after Outlook accepts it, and the form is cleared', async () => {
    const w = ahWorld(); await w.api.send();
    assert.strictEqual(w.store.ahHandoffs.length, 1);
    const r = w.store.ahHandoffs[0];
    assert.deepStrictEqual(Object.keys(r).sort(), ['action', 'at', 'by', 'clientId', 'clientName', 'id', 'sentTo', 'text']);
    assert.deepStrictEqual([r.clientId, r.clientName, r.action, r.sentTo, r.by], ['c1', 'Wilma Farrow', 'Call the daughter first.', 'nights@example.test, desk@example.test', 'Pat Tester']);
    assert(/^ah\d+$/.test(r.id) && !isNaN(new Date(r.at)));
    assert.deepStrictEqual([w.els['ah-text'].value, w.els['ah-action'].value, w.els['ah-client'].value], ['', '', '']);
    assert(/Sent to After Hours/.test(w.els['ah-msg'].innerHTML) && w.toasts.includes('Sent to After Hours.'));
    assert(/Handed off today/.test(w.els['ah-today'].innerHTML) && /Wilma Farrow/.test(w.els['ah-today'].innerHTML)
      && /Sunday morning visit is still open\./.test(w.els['ah-today'].innerHTML) && !/Family knows/.test(w.els['ah-today'].innerHTML), 'first line only');
    assert.deepStrictEqual(w.live, ['afterHours']);
  });
  await ok('the Graph request is claimed for the write policy as afterhours_send, at the moment it goes', async () => {
    const w = ahWorld(); await w.api.send();
    assert.strictEqual(w.calls[0].intent.capability, 'afterhours_send');
    assert(Date.now() - w.calls[0].intent.at < 2000);
    const w2 = ahWorld({ noPolicy: true }); await w2.api.send();   // V1 with no policy layer still sends
    assert.strictEqual(w2.calls.length, 1); assert.strictEqual(w2.store.ahHandoffs.length, 1);
  });
  await ok('no recipients set: the card says so, the button is off, and pressing it sends nothing', async () => {
    for (const to of ['', '   ', 'not an address']) {
      const w = ahWorld({ to }); w.api.render();
      assert.strictEqual(w.els['ah-send'].disabled, true); assert.strictEqual(w.els['ah-setup'].style.display, '');
      await w.api.send();
      assert.strictEqual(w.calls.length, 0); assert.strictEqual(w.tokenAsks.length, 0); assert.strictEqual(w.store.ahHandoffs.length, 0);
      assert.strictEqual(w.els['ah-msg'].innerHTML, 'After Hours handoff is not set up yet. Ask Andrew to add who receives it.');
    }
    const w = ahWorld(); w.api.render();
    assert.strictEqual(w.els['ah-send'].disabled, false); assert.strictEqual(w.els['ah-setup'].style.display, 'none');
    assert(/"After Hours handoff is not set up yet\. Ask Andrew to add who receives it\."|>After Hours handoff is not set up yet\. Ask Andrew to add who receives it\.</.test(src), 'the card carries the sentence');
  });
  await ok('the recipients come from the setting, split on commas or semicolons, and nowhere else', () => {
    assert.deepStrictEqual(ahWorld({ to: 'a@example.test, b@example.test;c@example.test' }).api.recipients(), ['a@example.test', 'b@example.test', 'c@example.test']);
    assert(!/@/.test(ahSrc.replace(/&ldquo;|&rdquo;/g, '')), 'no address is written in the handoff code');
    assert(!/@/.test(cut('<div class="card" id="home-ah-card">', '<div class="card" id="home-coc-card"')), '...or in the card');
  });
  await ok('the main box is required', async () => {
    const w = ahWorld({ text: '   ' }); await w.api.send();
    assert.strictEqual(w.calls.length, 0); assert.strictEqual(w.tokenAsks.length, 0);
    assert(/Say what After Hours needs to know first/.test(w.els['ah-msg'].innerHTML) && w.els['ah-text'].focused);
  });
  await ok('read-only: no token is asked for, nothing is sent, nothing is recorded', async () => {
    const w = ahWorld({ readOnly: true }); await w.api.send();
    assert.strictEqual(w.tokenAsks.length, 0); assert.strictEqual(w.calls.length, 0);
    assert.strictEqual(w.store.ahHandoffs.length, 0); assert.strictEqual(w.refusals(), 1);
    assert.strictEqual(w.App.__intent, undefined, 'and nothing was claimed for the tripwire');
    assert(/Read-only: nothing was sent/.test(w.els['ah-msg'].innerHTML));
    assert.strictEqual(w.els['ah-text'].value.length > 0, true, 'what they typed is still there');
    w.api.render(); assert.strictEqual(w.els['ah-send'].disabled, true);
  });
  await ok('test mode: validated, nothing sent, and not recorded as sent', async () => {
    const w = ahWorld({ suppressed: true }); await w.api.send();
    assert.strictEqual(w.calls.length, 0); assert.strictEqual(w.store.ahHandoffs.length, 0);
    assert(/Validated, nothing sent\./.test(w.els['ah-msg'].innerHTML)); assert(w.toasts.includes('Validated, nothing sent.'));
    assert.deepStrictEqual(w.dry, ['afterHours']); assert.deepStrictEqual(w.live, []);
    assert.strictEqual(w.App.__intent, undefined);
    assert.strictEqual(w.els['ah-today'].innerHTML, '');
  });
  await ok('a double click sends once', async () => {
    let release; const slow = new Promise(r => (release = r));
    const w = ahWorld({ slowToken: slow });
    const a = w.api.send(), b = w.api.send(), c = w.api.send();
    assert.strictEqual(w.els['ah-send'].disabled, true, 'the button is off while it is going');
    release(); await Promise.all([a, b, c]);
    assert.strictEqual(w.calls.length, 1); assert.strictEqual(w.store.ahHandoffs.length, 1);
    assert.strictEqual(w.els['ah-send'].disabled, false); assert.strictEqual(w.els['ah-send'].textContent, 'Send to After Hours');
  });
  await ok('Outlook refusing it, or no permission, records nothing and says nothing was sent', async () => {
    const w = ahWorld({ status: 403 }); await w.api.send();
    assert.strictEqual(w.store.ahHandoffs.length, 0);
    assert(/Send failed: Outlook said 403/.test(w.els['ah-msg'].innerHTML) && /Nothing was sent/.test(w.els['ah-msg'].innerHTML));
    assert(w.els['ah-text'].value.length > 0, 'the text is kept so they can try again');
    assert.strictEqual(w.els['ah-send'].disabled, false);
    const w2 = ahWorld({ noToken: true }); await w2.api.send();
    assert.strictEqual(w2.calls.length, 0); assert.strictEqual(w2.store.ahHandoffs.length, 0);
  });
  await ok('covering a colleague: it is signed by the person who sent it, and says whose Hub', async () => {
    const w = ahWorld({ acting: 'Robin Cover' }); await w.api.send();
    const m = sent(w).message;
    assert(m.subject.includes('(Robin Cover, '));
    assert(m.body.content.includes('Robin Cover (covering for Pat Tester)'));
    assert.strictEqual(w.store.ahHandoffs[0].by, 'Robin Cover');
    assert(/const now=new Date\(\), who=whoIsActing\(\);/.test(ahSrc));
  });
  await ok('the last 60 are kept, and only today\'s are listed', async () => {
    const old = Array.from({ length: 60 }, (_, i) => ({ id: 'old' + i, at: '2026-11-0' + (1 + i % 9) + 'T15:00:00.000Z', clientName: 'Older ' + i, text: 'x' }));
    const w = ahWorld({ handoffs: old }); await w.api.send();
    assert.strictEqual(w.store.ahHandoffs.length, 60);
    assert.strictEqual(w.store.ahHandoffs[0].clientName, 'Wilma Farrow'); assert.strictEqual(w.store.ahHandoffs[59].id, 'old58');
    assert(!/Older/.test(w.els['ah-today'].innerHTML));
  });
  await ok('the client list is this profile\'s own clients, by name, with "No specific client" first', () => {
    const w = ahWorld({ client: '' }); w.api.render();
    const h = w.els['ah-client'].innerHTML;
    assert(h.indexOf('No specific client') < h.indexOf('Abel Quist') && h.indexOf('Abel Quist') < h.indexOf('Wilma Farrow'));
  });
  await ok('the card is on Home, is drawn with Home, and the read-only marks know its button', () => {
    assert(/syncTC\(\);renderTodos\(\);loadQN\(\);\n\s*try\{renderAhHandoff\(\);\}catch\(e\)\{\}/.test(src));
    assert(src.indexOf('id="home-ah-card"') > src.indexOf('id="todo-list"') && src.indexOf('id="home-ah-card"') < src.indexOf('id="home-coc-card"'), 'in the grid the V2 rail shows as Your work');
    assert(/<button class="btn btn-p btn-sm" id="ah-send" onclick="ahSend\(\)">Send to After Hours<\/button>/.test(src));
    assert(/\['ahSend',\s*'send an After Hours handoff'\]/.test(RD));
  });

  // The real write policy, loaded the way the page loads it.
  function policyWorld(serverWrite) {
    const net = [];
    const win = { TributeApp: {}, fetch: async (url, o) => { net.push({ url: String(url), o }); return { ok: true, status: 202, clone() { return this; }, json: async () => ({}) }; } };
    win.window = win;
    win.ahSend = function () { win.__ahRan = (win.__ahRan || 0) + 1; return 'ran'; };
    const noEl = () => null;
    const sandbox = { window: win, document: { readyState: 'complete', getElementById: noEl, createElement: () => ({ style: {} }), body: { appendChild() {} }, addEventListener() {} },
      setInterval: () => 0, setTimeout: () => 0, clearInterval() {}, clearTimeout() {}, console: { warn() {}, log() {} },
      Response: function (body, init) { this.status = init.status; this.ok = false; this.json = async () => JSON.parse(body); }, Date, JSON, Promise, Object, String, Set };
    vm.runInNewContext(POLICY, sandbox);
    const App = win.TributeApp;
    App.serverWrite = Object.assign({ known: true, enabled: true, isPilotWriter: true, capabilities: ['csm_data_pocket'],
      capabilityMap: null, fullCapability: false, liveDelivery: { community: true } }, serverWrite || {});
    return { App, win, net };
  }
  const GRAPH = 'https://graph.microsoft.com/v1.0/me/sendMail';

  await ok('the write policy lists the handoff: its own capability, riding on the pocket save', () => {
    const { App } = policyWorld();
    assert.strictEqual(App.writePolicy().afterhours_send, true);
    assert.strictEqual(App.isBusinessCapability('afterhours_send'), true);
    assert.strictEqual(App.canWrite('afterhours_send'), true);
    assert.strictEqual(policyWorld({ capabilities: [] }).App.canWrite('afterhours_send'), false, 'pocket saves off, handoff off');
    assert.strictEqual(policyWorld({ enabled: false }).App.canWrite('afterhours_send'), false, 'the kill switch stops it');
    assert.strictEqual(policyWorld({ known: false }).App.canWrite('afterhours_send'), false, 'not before the server has answered');
    assert.strictEqual(policyWorld({ isPilotWriter: false }).App.canWrite('afterhours_send'), false);
  });
  await ok('ahSend is gated: allowed it runs, refused it never starts and the refusal is recorded', () => {
    const a = policyWorld();
    assert(a.App.writeGates().some(g => g.name === 'ahSend' && g.status === 'GATED' && g.capability === 'afterhours_send'));
    assert.strictEqual(a.win.ahSend(), 'ran');
    const b = policyWorld({ enabled: false });
    b.win.ahSend();
    assert.strictEqual(b.win.__ahRan, undefined);
    assert(b.App.writeAttempts.some(r => r.feature === 'After Hours handoff' && r.capability === 'afterhours_send'));
  });
  await ok('the tripwire lets the handoff\'s sendMail through when it is claimed, and refuses an unclaimed one', async () => {
    const a = policyWorld();
    a.App.__intent = { capability: 'afterhours_send', at: Date.now() };
    const r = await a.win.fetch(GRAPH, { method: 'POST', body: '{}' });
    assert.strictEqual(r.status, 202); assert.strictEqual(a.net.length, 1);
    assert(a.App.writeLog.some(w => w.capability === 'afterhours_send' && w.recordType === 'After Hours handoff' && w.ok));
    assert.strictEqual(a.App.__intent, null, 'one authorisation, one request');
    const r2 = await a.win.fetch(GRAPH, { method: 'POST', body: '{}' });
    assert.strictEqual(r2.status, 403); assert.strictEqual(a.net.length, 1, 'the second, unclaimed, never reached the network');
    const b = policyWorld({ capabilities: [] });
    b.App.__intent = { capability: 'afterhours_send', at: Date.now() };
    assert.strictEqual((await b.win.fetch(GRAPH, { method: 'POST', body: '{}' })).status, 403);
    assert.strictEqual(b.net.length, 0);
  });
  await ok('delivery: live for an ordinary user, validated only for a full-capability tester, and the server can overrule either', () => {
    assert.strictEqual(policyWorld().App.suppressAfterHoursSend(), false);
    assert.strictEqual(policyWorld({ fullCapability: true }).App.suppressAfterHoursSend(), true);
    assert.strictEqual(policyWorld({ fullCapability: true, liveDelivery: { afterHours: true } }).App.suppressAfterHoursSend(), false);
    assert.strictEqual(policyWorld({ liveDelivery: { afterHours: false } }).App.suppressAfterHoursSend(), true);
    const { App } = policyWorld(); App.countDryRun('afterHours'); App.countLiveSend('afterHours'); App.countLiveSend('afterHours');
    assert.deepStrictEqual([App.sendCounters().afterHoursDryRuns, App.sendCounters().afterHoursLive], [1, 2]);
  });

  // Settings: who can change where it goes.
  const settingsSrc = cut('function _ahSettingsEditable(){', '// ═══════════════════════ TRIBUTE ASSISTANT');
  function settingsWorld(isMgr, typed, prev) {
    const els = { 'settings-ah-to': { value: typed }, 'settings-viv-email': { value: ' notes@example.test ' }, 'settings-viv-key': { value: '' } };
    const DATA = { shared: { settings: { afterHoursTo: prev || '' } } }; const toasts = []; let saves = 0, closed = 0;
    const env = { DATA, ACCT: {}, accountIsManager: () => isMgr, document: { getElementById: id => els[id] || null },
      localStorage: { setItem() {} }, VIV_KEY_LS: 'k', queueSave: () => saves++, closeM: () => closed++, showToast: m => toasts.push(m),
      vivSyncNow() {}, renderAhHandoff() {} };
    new Function(...Object.keys(env), ecAddrsSrc + settingsSrc + '\nsaveSettings();')(...Object.values(env));
    return { DATA, toasts, saves: () => saves, closed: () => closed };
  }
  await ok('Settings: a manager or admin sets who receives it; the addresses are kept clean', () => {
    const w = settingsWorld(true, ' Nights <nights@example.test>; desk@example.test ,');
    assert.strictEqual(w.DATA.shared.settings.afterHoursTo, 'nights@example.test, desk@example.test');
    assert.strictEqual(w.DATA.shared.settings.vivEmail, 'notes@example.test'); assert.strictEqual(w.saves(), 1);
    assert.strictEqual(settingsWorld(true, '', 'old@example.test').DATA.shared.settings.afterHoursTo, '', 'emptying it turns the handoff off');
  });
  await ok('Settings: something that is not an address is refused and nothing is saved', () => {
    const w = settingsWorld(true, 'the night team', 'old@example.test');
    assert.strictEqual(w.DATA.shared.settings.afterHoursTo, 'old@example.test'); assert.strictEqual(w.saves(), 0); assert.strictEqual(w.closed(), 0);
    assert(/does not look like an email address/.test(w.toasts[0]));
  });
  await ok('Settings: a CSM cannot change it, whatever is in the box, and the rest of the form still saves', () => {
    const w = settingsWorld(false, 'someone@example.test', 'old@example.test');
    assert.strictEqual(w.DATA.shared.settings.afterHoursTo, 'old@example.test');
    assert.strictEqual(w.DATA.shared.settings.vivEmail, 'notes@example.test'); assert.strictEqual(w.saves(), 1);
    assert(/ah\.disabled=!can;/.test(src) && /id="settings-ah-to"/.test(src));
  });

  // ═══════════════ 3. COVERING A MANAGER ═══════════════
  console.log('\n3. A CSM covering a manager\'s Hub');
  const mgrSrc = cut('function managerViewAllowed(){', 'async function routeAfterConnect(){');
  const PEOPLE = {
    csm: { id: 'csm', name: 'Robin Cover', role: 'CSM' },
    csm2: { id: 'csm2', name: 'Lee Other', role: 'CSM' },
    senior: { id: 'senior', name: 'Morgan Lead', role: 'Senior CSM · Manager', isManager: true },
    boss: { id: 'boss', name: 'Sam Boss', role: 'Manager', isManager: true },
    partner: { id: 'partner', name: 'Jo Partner', role: 'CSP', isCSC: true },
    director: { id: 'director', name: 'Di Rector', role: 'Market Director', isDirector: true }
  };
  // signedIn: a key of PEOPLE, 'admin', or null. open: whose Hub is on screen.
  function mgrWorld(signedIn, open, extraSrc, extraEnv) {
    const admin = signedIn === 'admin', own = admin ? null : signedIn;
    const env = Object.assign({
      P: open ? PEOPLE[open] : null, ACCT: signedIn ? { name: 'x' } : null,
      isViewingAs: () => !!open && own !== open,
      accountIsManager: a => !!a && (admin || !!(PEOPLE[own] && PEOPLE[own].isManager))
    }, extraEnv || {});
    return new Function(...Object.keys(env), mgrSrc + (extraSrc || '') + '\nreturn {allowed:managerViewAllowed,refused:managerViewRefused' + (extraSrc ? ',run:__run' : '') + '};')(...Object.values(env));
  }
  await ok('the manager on her own Hub, a director and a partner on theirs: the manager view, as today', () => {
    ['senior', 'boss', 'director', 'partner'].forEach(id => { const w = mgrWorld(id, id); assert.strictEqual(w.allowed(), true, id); assert.strictEqual(w.refused(), false, id); });
  });
  await ok('a CSM covering the Senior CSM who is also a manager does not get the manager view', () => {
    const w = mgrWorld('csm', 'senior'); assert.strictEqual(w.allowed(), false); assert.strictEqual(w.refused(), true);
  });
  await ok('an admin, or another manager, looking inside a manager\'s Hub sees what they see today', () => {
    [['admin', 'senior'], ['boss', 'senior'], ['admin', 'director'], ['boss', 'partner']].forEach(([a, b]) => {
      const w = mgrWorld(a, b); assert.strictEqual(w.allowed(), true, a + ' in ' + b); assert.strictEqual(w.refused(), false);
    });
  });
  await ok('a CSM on their own Hub, or covering another CSM, is not refused anything they had: there is no manager view to refuse', () => {
    [['csm', 'csm'], ['csm', 'csm2'], ['admin', 'csm']].forEach(([a, b]) => {
      const w = mgrWorld(a, b); assert.strictEqual(w.allowed(), false); assert.strictEqual(w.refused(), false);
    });
    assert.strictEqual(mgrWorld('csm', null).allowed(), false, 'no Hub open');
  });

  const showPageSrc = cut('const MANAGER_PAGES=[', 'function aTab(');
  const pageWorld = (signedIn, open) => {
    const toasts = [];
    // Anything past the guard touches the page; the fake says so by throwing.
    const document = new Proxy({}, { get() { throw new Error('PAST THE GUARD'); } });
    const w = mgrWorld(signedIn, open, showPageSrc + '\nfunction __run(p){ return showPage(p,null); }',
      { document, window: {}, showToast: m => toasts.push(m) });
    return { go: p => { try { w.run(p); return 'refused'; } catch (e) { if (/PAST THE GUARD/.test(e.message)) return 'opened'; throw e; } }, toasts };
  };
  await ok('showPage refuses Team and Client Pulse to a CSM covering a manager, and says why', () => {
    const w = pageWorld('csm', 'senior');
    assert.strictEqual(w.go('team'), 'refused'); assert.strictEqual(w.go('pulse'), 'refused');
    assert.strictEqual(w.toasts.length, 2); assert(/for managers/.test(w.toasts[0]));
    assert.strictEqual(w.go('home'), 'opened'); assert.strictEqual(w.go('clients'), 'opened'); assert.strictEqual(w.go('priority'), 'opened');
  });
  await ok('...and opens them for the manager herself, an admin and another manager', () => {
    [['senior', 'senior'], ['admin', 'senior'], ['boss', 'senior'], ['director', 'director']].forEach(([a, b]) => {
      const w = pageWorld(a, b); assert.strictEqual(w.go('team'), 'opened', a); assert.strictEqual(w.go('pulse'), 'opened', a); assert.strictEqual(w.toasts.length, 0);
    });
  });
  await ok('Change password is refused to the CSM covering, and still opens for the manager', () => {
    const pwdSrc = cut('function changePwd(){', 'function switchProfile(){') + '\nfunction __run(){ return changePwd(); }';
    const mk = (a, b) => {
      const st = { opened: 0, toasts: [], removed: 0 };
      const el = { textContent: '', value: '', style: {}, focus() {} };
      const w = mgrWorld(a, b, pwdSrc, { localStorage: { removeItem: () => st.removed++ }, PWD_KEY: 'k', pendingProfileId: null,
        document: { getElementById: () => el }, openM: () => st.opened++, setTimeout: () => 0, showToast: m => st.toasts.push(m) });
      w.run(); return st;
    };
    const no = mk('csm', 'senior');
    assert.deepStrictEqual([no.opened, no.removed, no.toasts.length], [0, 0, 1], 'the saved password is not cleared either');
    assert.strictEqual(mk('senior', 'senior').opened, 1); assert.strictEqual(mk('admin', 'senior').opened, 1);
  });
  await ok('the sidebar is decided by the one helper, which is what the V2 rail and its router read', () => {
    const lp = cut('async function launchProfile(id){', 'function changePwd(){');
    assert(/if\(managerViewAllowed\(\)\)\{\s*\n\s*document\.getElementById\('mgr-sec'\)\.style\.display='block';\s*\n\s*document\.getElementById\('nav-team'\)\.style\.display='flex';/.test(lp));
    assert(/\} else \{\s*\n\s*document\.getElementById\('mgr-sec'\)\.style\.display='none';\s*\n\s*document\.getElementById\('nav-team'\)\.style\.display='none';\s*\n\s*document\.getElementById\('nav-pulse'\)\.style\.display='none';\s*\n\s*document\.getElementById\('sb-lock'\)\.style\.display='none';/.test(lp));
    assert(!/if\(P\.isManager\|\|P\.isCSC\|\|P\.isDirector\)\{/.test(lp));
    const router = read('v2/router.js');
    assert(/const navVisible = \(page\) => \{ const n = navFor\(page\); return !!n && n\.style\.display !== 'none'; \};/.test(router));
    assert(/if \(!navVisible\(s\.page\)\) \{/.test(router), 'a hidden nav item is a page the router will not open');
    assert(/const NAV_ID = \{ pulse: 'nav-pulse', team: 'nav-team', md: 'nav-md' \};/.test(RD), 'the V2 rail keeps V1\'s two elements');
  });
  await ok('manager controls inside shared pages ask the same helper', () => {
    assert(/function renderFillPriority\(\)\{\s*\n\s*\/\/[^\n]*\n\s*const isManager=managerViewAllowed\(\)&&!!\(P\?\.isManager\|\|P\?\.isCSC\);/.test(src), 'Fill Priority');
    assert.strictEqual((src.match(/const isMgr=managerViewAllowed\(\)&&!!\(P\?\.isManager\|\|P\?\.isCSC\);/g) || []).length, 4, 'Assistant: add, edit and delete');
    assert(/function _pulseIsMgrView\(\)\{return managerViewAllowed\(\);\}/.test(src), 'Pulse scope');
    assert(/const team=managerViewAllowed\(\);/.test(src), 'the KSF card');
    assert(/function openCSMDetail\(pid\)\{\s*\n\s*if\(managerViewRefused\(\)\)return;/.test(src), 'a team member\'s detail');
    assert(!/!!\(P\?\.isManager\|\|P\?\.isCSC\);\s*\n/.test(src.replace(/managerViewAllowed\(\)&&!!\(P\?\.isManager\|\|P\?\.isCSC\);/g, '')), 'no bare copy of the old test is left');
    const search = cutFrom(RD, 'const mgrView = typeof window.managerViewAllowed', "add('People', pr.name, pr.role,");
    assert(/if \(p\.isManager && mgrView\) \{/.test(search) && /\} else if \(\(p\.isCSC \|\| p\.isDirector\) && mgrView\) \{/.test(search) && /if \(p\.isManager && mgrView\) \(app\.profiles/.test(search), 'V2 search');
  });
  await ok('approving a discharge and clearing a Day 30 result: a manager yes, a CSM covering her no', () => {
    const obSrc = cutFrom(OBJS, 'function _obMgr(){', 'function obApprove(cid){');
    const mk = (a, b) => mgrWorld(a, b, obSrc + '\nfunction __run(){ return _obMgr(); }').run();
    assert.strictEqual(mk('senior', 'senior'), true); assert.strictEqual(mk('admin', 'senior'), true); assert.strictEqual(mk('director', 'director'), true);
    assert.strictEqual(mk('csm', 'senior'), false); assert.strictEqual(mk('csm', 'csm'), false);
    assert.strictEqual(mk('partner', 'partner'), false, 'a partner could not before and cannot now');
    assert.strictEqual((OBJS.match(/_obMgr\(\)/g) || []).length, 4, 'defined once, asked in three places');
    assert(!/if\(!\(P&&\(P\.isManager\|\|P\.isDirector\)\)\)\{ showToast/.test(OBJS));
  });

  // ═══════════════ 4. FRIDAY EMAIL RECIPIENTS FROM CONTACTS ═══════════════
  console.log('\n4. Friday email recipients from the community\'s contacts');
  const contactsSrc = cut('let _cmContacts={};', 'function _cmHsLabel(c){');
  const pickSrc = cut('let _ecContactsTried={};', 'function _ecSettingsHtml(){');
  const _cmNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const HS = { company: { id: '1', name: 'Maple Court Place' }, contacts: [
    { name: 'Dana Whitlow', title: 'Resident Care Director', email: 'dw@maple.example.test', phone: '410-555-0111' },
    { name: 'Priya Okafor', title: '', email: 'po@maple.example.test' },
    { name: 'Lee Marsh', title: 'Front Desk', email: '' }] };

  function ecWorld(opts) {
    opts = opts || {};
    const els = { 'ec-to': { value: opts.to || '' }, 'ec-cc': { value: opts.cc || '' }, 'ec-to-pick': { innerHTML: '' }, 'ec-cc-pick': { innerHTML: '' } };
    const toasts = []; let fetches = 0; let release = null;
    const gate = opts.hold ? new Promise(r => (release = r)) : null;
    const env = {
      DATA: { shared: { communities: { 'Maple Court Place': Object.assign({ extraContacts: [{ name: 'Nia Brook', title: 'Wellness Nurse', email: 'nb@maple.example.test' }] }, opts.community || {}) } } },
      _ecSel: opts.sel === undefined ? 'Maple Court Place' : opts.sel, _cmDirSel: opts.dirSel || null, _cmExtraWork: opts.extraWork || null,
      _cmNorm, escHtml, document: { getElementById: id => els[id] || null }, showToast: m => toasts.push(m),
      VIV_PROXY: 'https://api.example.test/x', dataHeaders: async () => ({}), encodeURIComponent,
      fetch: async () => { fetches++; if (gate) await gate; if (opts.offline) throw new Error('offline'); return { ok: true, json: async () => (opts.hs || HS) }; }
    };
    const api = new Function(...Object.keys(env), ecAddrsSrc + contactsSrc + pickSrc +
      '\nreturn {load:loadCommunityContacts,list:_ecContactList,html:_ecPickHtml,draw:_ecDrawPickers,ensure:_ecEnsureContacts,append:_ecAppendAddr,pick:_ecPickAdd};')(...Object.values(env));
    return { api, els, toasts, fetches: () => fetches, release: () => release && release() };
  }

  await ok('adding to an empty box puts the address in; to a box of lines, on a new line', () => {
    const a = ecWorld().api.append;
    assert.strictEqual(a('', 'dw@maple.example.test'), 'dw@maple.example.test');
    assert.strictEqual(a('  \n', 'dw@maple.example.test'), 'dw@maple.example.test');
    assert.strictEqual(a('first@example.test', 'dw@maple.example.test'), 'first@example.test\ndw@maple.example.test');
    assert.strictEqual(a('first@example.test\nsecond@example.test\n', 'dw@maple.example.test'), 'first@example.test\nsecond@example.test\ndw@maple.example.test');
  });
  await ok('...and carries on with commas or semicolons if that is how the box was typed', () => {
    const a = ecWorld().api.append;
    assert.strictEqual(a('first@example.test, second@example.test', 'dw@maple.example.test'), 'first@example.test, second@example.test, dw@maple.example.test');
    assert.strictEqual(a('first@example.test; second@example.test', 'dw@maple.example.test'), 'first@example.test; second@example.test; dw@maple.example.test');
    assert.strictEqual(a('first@example.test, second@example.test,', 'dw@maple.example.test'), 'first@example.test, second@example.test, dw@maple.example.test');
  });
  await ok('an address already in the box is not added twice, whatever its case, and nothing typed is moved', () => {
    const a = ecWorld().api.append;
    assert.strictEqual(a('Dana <DW@Maple.Example.Test>\nz@example.test', 'dw@maple.example.test'), null);
    const typed = 'z@example.test\na@example.test';
    assert(a(typed, 'dw@maple.example.test').startsWith(typed), 'what was typed stays first, in its order');
  });
  await ok('the list is HubSpot, then the ones added in the Hub, then the saved main contact: only those with an email, each once', async () => {
    const w = ecWorld({ community: { mainContact: 'Dana W.', mainEmail: 'DW@maple.example.test', extraContacts: [
      { name: 'Nia Brook', title: 'Wellness Nurse', email: 'nb@maple.example.test' }, { name: 'No Email', title: 'Chef' }] } });
    await w.api.load('Maple Court Place');
    assert.deepStrictEqual(w.api.list(), [
      { email: 'dw@maple.example.test', label: 'Dana Whitlow · Resident Care Director' },
      { email: 'po@maple.example.test', label: 'Priya Okafor' },
      { email: 'nb@maple.example.test', label: 'Nia Brook · Wellness Nurse' }]);
    const w2 = ecWorld({ community: { extraContacts: [], mainContact: 'Ola Main', mainTitle: 'Director', mainEmail: 'om@maple.example.test' }, hs: { company: null, contacts: [] } });
    await w2.api.load('Maple Court Place');
    assert.deepStrictEqual(w2.api.list(), [{ email: 'om@maple.example.test', label: 'Ola Main · Director' }], 'the main contact alone is enough');
  });
  await ok('a contact added in the open "Who to call" form is offered before it is saved', async () => {
    const w = ecWorld({ dirSel: 'Maple Court Place', extraWork: [{ name: 'New Person', title: 'Nurse', email: 'np@maple.example.test' }] });
    await w.api.load('Maple Court Place');
    assert(w.api.list().some(c => c.email === 'np@maple.example.test') && !w.api.list().some(c => c.email === 'nb@maple.example.test'));
  });
  await ok('under each box: "Loading contacts" while they are fetched, then the list, without touching what was typed', async () => {
    const w = ecWorld({ hold: true, community: { extraContacts: [] }, to: 'half-typed@exam' });
    assert(/<select[^>]*id="ec-to-add" disabled[^>]*><option>Loading contacts…<\/option>/.test(w.api.html('to')));
    w.api.ensure(); w.api.ensure();                       // a second ask while it is going asks nobody
    assert(/Loading contacts/.test(w.api.html('cc')));
    w.release(); await tick(); await tick(); await tick();
    assert.strictEqual(w.fetches(), 1);
    ['ec-to-pick', 'ec-cc-pick'].forEach(id => {
      const h = w.els[id].innerHTML;
      assert(/<option value="">Add from contacts…<\/option>/.test(h) && !/disabled/.test(h), id);
      assert(h.includes('<option value="dw@maple.example.test">Dana Whitlow · Resident Care Director</option>'));
      assert(!h.includes('Lee Marsh'), 'no email, not offered');
    });
    assert(/onchange="_ecPickAdd\('cc',this\)"/.test(w.els['ec-cc-pick'].innerHTML));
    assert.strictEqual(w.els['ec-to'].value, 'half-typed@exam');
  });
  await ok('it works when "Who to call" was never opened: the email settings ask for the contacts themselves', async () => {
    const w = ecWorld({ dirSel: null }); w.api.ensure(); await tick(); await tick(); await tick();
    assert.strictEqual(w.fetches(), 1); assert(w.els['ec-to-pick'].innerHTML.includes('Dana Whitlow'));
    assert(/_ecEnsureContacts\(\);[^\n]*\n\s*renderEmailDraft\(\);/.test(cut('function renderEmailCommDetail(){', 'function _ecTA(')));
  });
  await ok('the two forms asking at the same moment make one lookup', async () => {
    const w = ecWorld({ hold: true });
    const a = w.api.load('Maple Court Place'), b = w.api.load('Maple Court Place');
    w.release(); const [x, y] = await Promise.all([a, b]);
    assert.strictEqual(w.fetches(), 1); assert.strictEqual(x, y);
    await w.api.load('Maple Court Place'); assert.strictEqual(w.fetches(), 2, 'a later ask is a new lookup');
  });
  await ok('no contacts with an email: the list says so and is off; a failed lookup is tried again next time', async () => {
    const w = ecWorld({ community: { extraContacts: [] }, hs: { company: null, contacts: [{ name: 'Lee Marsh', email: '' }] } });
    w.api.ensure(); await tick(); await tick(); await tick();
    assert(/<select[^>]*id="ec-to-add" disabled[^>]*><option>No contacts with an email yet<\/option>/.test(w.els['ec-to-pick'].innerHTML));
    const off = ecWorld({ offline: true, community: { extraContacts: [] } });
    off.api.ensure(); await tick(); await tick(); await tick();
    assert(/No contacts with an email yet/.test(off.els['ec-cc-pick'].innerHTML));
    off.api.ensure(); await tick(); await tick();
    assert.strictEqual(off.fetches(), 2);
    assert(/No contacts with an email yet/.test(ecWorld({ sel: null }).api.html('to')), 'no community picked');
  });
  await ok('picking one adds it to that box only, puts the list back to its prompt, and saves nothing', async () => {
    const w = ecWorld({ to: 'first@example.test' }); await w.api.load('Maple Court Place');
    const sel = { value: 'dw@maple.example.test' };
    w.api.pick('to', sel);
    assert.strictEqual(w.els['ec-to'].value, 'first@example.test\ndw@maple.example.test');
    assert.strictEqual(w.els['ec-cc'].value, ''); assert.strictEqual(sel.value, '');
    assert(/Press Save settings to keep it/.test(w.toasts[0]));
    w.api.pick('to', { value: 'dw@maple.example.test' });
    assert.strictEqual(w.els['ec-to'].value, 'first@example.test\ndw@maple.example.test');
    assert(/already in the To box/.test(w.toasts[1]));
    w.api.pick('cc', { value: 'po@maple.example.test' });
    assert.strictEqual(w.els['ec-cc'].value, 'po@maple.example.test');
    assert(!/queueSave|DATA\.shared\.communities\[[^\]]+\]\s*=/.test(pickSrc), 'the picker never saves');
  });
  await ok('the lists are in the settings card, and saving reads the same two boxes as before', () => {
    const html = cut('function _ecSettingsHtml(){', 'function _ecWhoHtml(');
    assert(/id="ec-to"[\s\S]*?<\/textarea><div id="ec-to-pick"[^>]*>\$\{_ecPickHtml\('to'\)\}<\/div>/.test(html));
    assert(/id="ec-cc"[\s\S]*?<\/textarea><div id="ec-cc-pick"[^>]*>\$\{_ecPickHtml\('cc'\)\}<\/div>/.test(html));
    assert(/<button class="btn btn-sm btn-p" onclick="saveEmailComm\(\)">Save settings<\/button>/.test(html));
    assert(/to:split\(document\.getElementById\('ec-to'\)\.value\),cc:split\(document\.getElementById\('ec-cc'\)\.value\),/.test(src));
  });

  // ═══════════════ HOUSE RULES ═══════════════
  console.log('\nHouse rules');
  await ok('what the user reads says visit, never shift, and has no em dashes', () => {
    const mine = [cut('<div class="card" id="home-ah-card">', '<div class="card" id="home-coc-card"'), ahSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
      pickSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), cutFrom(RD, '  function mountTdock() {', '  function renderTdock() {').replace(/\/\*[\s\S]*?\*\//g, '')].join('\n');
    assert(!/—/.test(mine), 'an em dash');
    assert(!/\bshifts?\b/i.test(mine), 'shift');
  });

  console.log('\nPASSED all ' + n);
})().catch(e => { console.error('\nFAILED: ' + (e && e.stack || e)); process.exit(1); });
