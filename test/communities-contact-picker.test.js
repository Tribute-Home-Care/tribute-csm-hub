/* Community contacts picked from HubSpot (CSM meeting, 2026-12-17).
   The CSMs asked for a dropdown so nobody types every community's contacts by
   hand. Runs the real functions from index.html. Every name is invented. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i > 0 && j > i, 'not found: ' + a); return src.slice(i, j); };
const picker = cut('let _cmContacts={};', 'function _levelRow(l,i)');
const save = cut('function saveCommunity(){', '// ═══════════════════════ EMAIL COMMUNITY');
const cell = cut('function _cmMainCell(d){', 'function _cmCadence(name){');
const escHtml = s => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const _cmNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
let n = 0; const ok = async (t, f) => { await f(); n++; console.log('  ✓ ' + t); };

const HS = { company: { id: '1', name: 'Maple Court Place', phone: '410-555-0100' }, candidates: [], contacts: [
  { id: 'a', name: 'Dana Whitlow', title: 'Resident Care Director', email: 'dw@maple.example', phone: '410-555-0111' },
  { id: 'b', name: 'Priya Okafor', title: 'Wellness Nurse', email: 'po@maple.example', phone: '' },
  { id: 'c', name: 'Lee Marsh', title: '', email: '', phone: '' }] };

function world(extra) {
  const els = {}; const el = id => (els[id] = els[id] || { value: '', innerHTML: '' });
  ['cmd-hs', 'cmd-hs-list', 'cmd-main', 'cmd-title', 'cmd-phone', 'cmd-email', 'cmd-add', 'cmd-add-name', 'cmd-add-title', 'cmd-add-phone', 'cmd-add-email'].forEach(el);
  els['cmd-add'].style = { display: 'none' };
  const toasts = [];
  const env = Object.assign({ document: { getElementById: id => els[id] || null }, escHtml, _cmNorm,
    _cmDirSel: 'Maple Court Place', showToast: m => toasts.push(m), VIV_PROXY: 'https://api.example/x',
    P: { name: 'Pat Tester' }, _cmDirDirty: null, dataHeaders: async () => ({}), fetch: async () => ({ ok: true, json: async () => HS }), encodeURIComponent }, extra || {});
  const api = new Function(...Object.keys(env), picker +
    '\nreturn {load:loadCommunityContacts,draw:_cmDrawHsPicker,pick:_cmPickMain,who:_cmWhoPicked,label:_cmHsLabel,cache:()=>_cmContacts,add:_cmAddContact,remove:_cmRemoveExtra,all:_cmAllContacts,extra:()=>_cmExtraWork,setExtra:v=>{_cmExtraWork=v;},dirty:()=>_cmDirDirty};')(...Object.values(env));
  return { api, els, toasts };
}

(async () => {
  await ok('the dropdown lists each HubSpot contact with their role', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.api.draw();
    const h = w.els['cmd-hs'].innerHTML;
    assert(/<select[^>]*id="cmd-hs-pick"/.test(h));
    assert(h.includes('Dana Whitlow · Resident Care Director') && h.includes('Priya Okafor · Wellness Nurse'));
    assert(h.includes('Lee Marsh · no phone or email in HubSpot'));
    assert(w.els['cmd-hs-list'].innerHTML.includes('value="Dana Whitlow"'));
  });
  await ok('picking a contact fills the boxes and saves nothing', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.api.pick('0');
    assert.deepStrictEqual(['cmd-main', 'cmd-title', 'cmd-phone', 'cmd-email'].map(k => w.els[k].value),
      ['Dana Whitlow', 'Resident Care Director', '410-555-0111', 'dw@maple.example']);
    assert(/Check it/.test(w.toasts[0]));
  });
  await ok('a contact with no phone gets the building number', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.api.pick('1');
    assert.strictEqual(w.els['cmd-phone'].value, '410-555-0100');
  });
  await ok('"Choose a contact" changes nothing', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.els['cmd-main'].value = 'Typed By Hand'; w.api.pick('');
    assert.strictEqual(w.els['cmd-main'].value, 'Typed By Hand');
  });
  await ok('no HubSpot company of that name says so, and offers no list', async () => {
    const w = world({ fetch: async () => ({ ok: true, json: async () => ({ company: null, contacts: [], candidates: ['Maple Court Realty'] }) }) });
    await w.api.load('Maple Court Place'); w.api.draw();
    const h = w.els['cmd-hs'].innerHTML;
    assert(/No company in HubSpot/.test(h) && h.includes('Maple Court Realty'));
    assert(!/<option value="0"/.test(h) && h.includes('value="__add"'), 'nothing to pick, but a contact can still be added');
  });
  await ok('a failed lookup says so and is tried again next time', async () => {
    const w = world({ fetch: async () => { throw new Error('offline'); } });
    const out = await w.api.load('Maple Court Place'); w.api.draw(out);
    assert(/could not be reached/.test(w.els['cmd-hs'].innerHTML));
    assert.strictEqual(Object.keys(w.api.cache()).length, 0);
  });
  await ok('choosing a name in a level row fills its empty phone and notes only', async () => {
    const w = world(); await w.api.load('Maple Court Place');
    const ph = { value: '' }, nt = { value: 'already written' };
    const row = { querySelector: q => /phone/.test(q) ? ph : nt };
    w.api.who({ value: ' dana whitlow ', closest: () => row });
    assert.strictEqual(ph.value, '410-555-0111'); assert.strictEqual(nt.value, 'already written');
  });
  await ok('saving keeps the Friday email settings and anything else the form does not show', async () => {
    const els = { 'cmd-main': { value: ' Dana Whitlow ' }, 'cmd-title': { value: 'Resident Care Director' }, 'cmd-phone': { value: '410-555-0111' },
      'cmd-email': { value: 'dw@maple.example' }, 'cmd-notes': { value: 'Park in back' }, 'cmd-cad-weeklyEmail': { checked: true } };
    const DATA = { shared: { communities: { 'Maple Court Place': { email: { enabled: true, to: ['x@maple.example'] }, somethingLater: 7, mainContact: 'Old' } } } };
    const env = { document: { getElementById: id => els[id] || null, querySelectorAll: () => [] }, DATA, _cmDirSel: 'Maple Court Place', _cmExtraWork: null,
      P: { name: 'Pat Tester' }, queueSave() {}, renderEmailCommList() {}, renderCommunityDetail() {}, showToast() {} };
    new Function(...Object.keys(env), save + '\nsaveCommunity();')(...Object.values(env));
    const d = DATA.shared.communities['Maple Court Place'];
    assert.deepStrictEqual([d.mainContact, d.mainTitle, d.mainPhone, d.mainEmail, d.notes, d.somethingLater, d.email.to[0], d.cadence.weeklyEmail, d.updatedBy],
      ['Dana Whitlow', 'Resident Care Director', '410-555-0111', 'dw@maple.example', 'Park in back', 7, 'x@maple.example', true, 'Pat Tester']);
  });
  await ok('the All communities list shows who, their role and how to reach them', async () => {
    const f = new Function('escHtml', cell + '\nreturn _cmMainCell;')(escHtml);
    const h = f({ mainContact: 'Dana Whitlow', mainTitle: 'Resident Care Director', mainPhone: '410-555-0111', mainEmail: 'dw@maple.example' });
    assert(h.includes('Dana Whitlow') && h.includes('Resident Care Director') && h.includes('410-555-0111 · dw@maple.example'));
    assert(/not picked yet/.test(f(undefined)));
  });
  await ok('"Add a contact who is not on this list" opens the form and fills nothing in', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.api.draw();
    assert(w.els['cmd-hs'].innerHTML.includes('+ Add a contact who is not on this list'));
    w.api.pick('__add');
    assert.strictEqual(w.els['cmd-add'].style.display, ''); assert.strictEqual(w.els['cmd-main'].value, '');
  });
  await ok('an added contact joins the dropdown and the Who to call list, and can be picked', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.api.draw();
    Object.assign(w.els['cmd-add-name'], { value: ' Noor Haddad ' }); w.els['cmd-add-title'].value = 'Social Worker'; w.els['cmd-add-email'].value = 'nh@maple.example';
    w.api.add();
    const h = w.els['cmd-hs'].innerHTML;
    assert(h.includes('Noor Haddad · Social Worker · added in the Hub') && h.includes('3 in HubSpot, 1 added in the Hub'));
    assert(w.els['cmd-hs-list'].innerHTML.includes('value="Noor Haddad"'));
    assert.strictEqual(w.api.extra()[0].addedBy, 'Pat Tester'); assert.strictEqual(w.api.dirty(), 'Maple Court Place');
    assert(/Press Save/.test(w.toasts[0]));
    w.api.pick('3');
    assert.deepStrictEqual([w.els['cmd-main'].value, w.els['cmd-email'].value], ['Noor Haddad', 'nh@maple.example']);
  });
  await ok('no name, or a name already on the list, adds nothing', async () => {
    const w = world(); await w.api.load('Maple Court Place'); w.api.draw();
    w.api.add(); assert.strictEqual((w.api.extra() || []).length, 0);
    w.els['cmd-add-name'].value = 'dana whitlow'; w.api.add(); assert.strictEqual((w.api.extra() || []).length, 0);
    assert(/already on the list/.test(w.toasts[1]));
  });
  await ok('a contact can be added when HubSpot has nothing, and removed again', async () => {
    const w = world({ fetch: async () => ({ ok: true, json: async () => ({ company: null, contacts: [], candidates: [] }) }) });
    await w.api.load('Maple Court Place'); w.api.draw();
    w.els['cmd-add-name'].value = 'Noor Haddad'; w.api.add();
    assert.strictEqual(w.api.all().length, 1);
    w.api.remove(0); assert.strictEqual(w.api.all().length, 0);
    assert(!w.els['cmd-hs'].innerHTML.includes('Noor Haddad'));
  });
  await ok('added contacts are saved with the community and survive a save that did not touch them', async () => {
    const mk = (extraWork, prev) => { const els = { 'cmd-main': { value: '' }, 'cmd-title': { value: '' }, 'cmd-phone': { value: '' }, 'cmd-email': { value: '' }, 'cmd-notes': { value: '' } };
      const DATA = { shared: { communities: { 'Maple Court Place': prev } } };
      const env = { document: { getElementById: id => els[id] || null, querySelectorAll: () => [] }, DATA, _cmDirSel: 'Maple Court Place', _cmExtraWork: extraWork,
        P: { name: 'Pat Tester' }, queueSave() {}, renderEmailCommList() {}, renderCommunityDetail() {}, showToast() {} };
      new Function(...Object.keys(env), save + '\nsaveCommunity();')(...Object.values(env));
      return DATA.shared.communities['Maple Court Place'].extraContacts; };
    assert.strictEqual(mk([{ name: 'Noor Haddad' }], {})[0].name, 'Noor Haddad');
    assert.strictEqual(mk(null, { extraContacts: [{ name: 'Kept' }] })[0].name, 'Kept');
    assert.strictEqual(mk([], { extraContacts: [{ name: 'Removed' }] }).length, 0);
  });
  await ok('contacts sit above the Friday draft, so the draft loading cannot push them away', async () => {
    const i = src.indexOf('id="cm-dir-wrap"'), j = src.indexOf('<div id="ec-detail">');
    assert(i > 0 && j > i);
  });
  await ok('a redraw does not wipe a half-filled contact form, but a save or another community does', async () => {
    const code = cut('let _cmDirDirty=null;', '/* CONTACTS FROM HUBSPOT');
    const el = { innerHTML: '' }; let draws = 0;
    const env = { document: { getElementById: id => id === 'cm-dir-detail' ? el : null }, DATA: { shared: { communities: {} } }, PROFILES: [],
      get: () => [], escHtml, _levelRow: () => '', _cmDrawHsPicker() { draws++; }, _cmNorm, _cmContacts: { maplecourtplace: {} },
      loadCommunityContacts: async () => ({}), _cmDirSel: 'Maple Court Place' };
    const api = new Function(...Object.keys(env), code + '\nreturn {draw:renderCommunityDetail,dirty:v=>{_cmDirDirty=v;},isDirty:()=>_cmDirDirty};')(...Object.values(env));
    api.draw(); assert.strictEqual(draws, 1);
    api.draw(); assert.strictEqual(draws, 2);            // nothing typed: redraws freely
    api.dirty('Maple Court Place'); el.innerHTML = 'TYPED';
    api.draw(); assert.strictEqual(el.innerHTML, 'TYPED'); assert.strictEqual(draws, 2);
    api.draw(true); assert.notStrictEqual(el.innerHTML, 'TYPED'); assert.strictEqual(api.isDirty(), null);
  });
  await ok('typing, picking, adding or removing a level all count as unsaved', async () => {
    assert(/id="cm-dir-detail"[^>]*oninput="_cmDirDirty=_cmDirSel"[^>]*onchange="_cmDirDirty=_cmDirSel"/.test(src));
    assert(/_cmDirDirty=_cmDirSel;\s*showToast\(c\.hub\?/.test(src));
    assert(src.includes('this.parentElement.remove();_cmDirDirty=_cmDirSel') && /insertAdjacentHTML\('beforeend',_levelRow\(\{\},0\)\);_cmDirDirty=_cmDirSel;/.test(src));
    assert(src.includes("renderCommunityDetail(true);showToast('Community directory saved"));
  });
  console.log(n + ' passed');
})().catch(e => { console.error(e); process.exit(1); });
