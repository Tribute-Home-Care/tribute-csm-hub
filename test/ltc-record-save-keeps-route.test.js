/* Saving an LTC record must not strip what the sender needs (2026-12-14).
   saveLTCRecord rebuilt the record from the form's fields alone, so the route
   (delivery), the Viv link (vivId) and the market, none of which the form
   shows, were dropped on every save. Runs the real functions from index.html. */
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i > 0 && j > i, 'not found: ' + a); return src.slice(i, j); };
const code = cut('function ltcRouteOf(r){', 'function deleteLTCRecord(id){');

function world(records, clients, form, P) {
  const els = {};
  const F = Object.assign({ 'ltc-client-name': '', 'ltc-edit-id': '', 'ltc-csm-sel': 'pat', 'ltc-insurer': '', 'ltc-status-sel': 'active',
    'ltc-instructions': '', 'ltc-email': '', 'ltc-email2': '', 'ltc-policy': '', 'ltc-claim': '', 'ltc-phone': '', 'ltc-fax': '',
    'ltc-dob': '', 'ltc-ssn4': '', 'ltc-notes': '' }, form);
  Object.keys(F).forEach(k => { els[k] = { value: F[k] }; });
  const env = {
    document: { getElementById: id => els[id] || null },
    getLTC: () => records, setLTC: r => { records = r; }, closeM() {}, renderLTC() {}, showToast() {},
    getAllHubClients: () => clients, P: P || { hub: 'MD' },
    _ltcStateOf: v => ({ Baltimore: 'MD', Boston: 'MA' }[v] || ''), _ltcMyState: () => '',
  };
  new Function(...Object.keys(env), code + '\nsaveLTCRecord();')(...Object.values(env));
  return records;
}
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓ ' + t); };
const CL = [{ id: 'viv111', vivId: '111', name: 'Pat Example', market: 'Baltimore' },
            { id: 'viv222', vivId: '222', name: 'Sam Twin', market: 'Boston' }, { id: 'viv333', vivId: '333', name: 'Sam Twin', market: 'Boston' }];

ok('editing a record keeps its route, Viv link, market and source', () => {
  const old = { id: 'r1', clientName: 'Pat Example', insurer: 'Unum', email: '', fax: '800-555-0100', delivery: 'fax', vivId: '111', vivName: 'Pat Example', market: 'MD', source: 'import', policyNum: 'P1' };
  const out = world([old], CL, { 'ltc-edit-id': 'r1', 'ltc-client-name': 'Pat Example', 'ltc-insurer': 'Unum', 'ltc-fax': '800-555-0100', 'ltc-policy': 'P2' });
  assert.deepStrictEqual([out[0].delivery, out[0].vivId, out[0].market, out[0].source, out[0].policyNum], ['fax', '111', 'MD', 'import', 'P2']);
});
ok('changing the destination re-reads the route', () => {
  const old = { id: 'r1', clientName: 'Pat Example', email: '', fax: '800-555-0100', delivery: 'fax', vivId: '111', market: 'MD' };
  const out = world([old], CL, { 'ltc-edit-id': 'r1', 'ltc-client-name': 'Pat Example', 'ltc-email': 'claims@insurer.example', 'ltc-fax': '800-555-0100' });
  assert.strictEqual(out[0].delivery, 'email');
});
ok('a new record gets a route, the Viv link by its one name match, and the market', () => {
  const out = world([], CL, { 'ltc-client-name': 'pat example ', 'ltc-email': 'https://portal.insurer.example/provider' });
  assert.deepStrictEqual([out[0].delivery, out[0].vivId, out[0].vivName, out[0].market], ['portal', '111', 'Pat Example', 'MD']);
});
ok('two clients with the same name are not guessed between', () => {
  const out = world([], CL, { 'ltc-client-name': 'Sam Twin', 'ltc-fax': '1 (800) 555-0100' });
  assert.strictEqual(out[0].vivId, undefined); assert.strictEqual(out[0].delivery, 'fax'); assert.strictEqual(out[0].market, 'MD');
});
ok('the client the form was opened from wins over the name', () => {
  const out = world([], CL, { 'ltc-client-name': 'Sam Twin', 'ltc-client-id': 'viv333', 'ltc-email': 'a@b.example' });
  assert.deepStrictEqual([out[0].vivId, out[0].market], ['333', 'MA']);
});
ok('no usable destination reads unclear, never a guess', () => {
  const out = world([], CL, { 'ltc-client-name': 'Pat Example', 'ltc-fax': 'Active' });
  assert.strictEqual(out[0].delivery, 'unclear');
});
console.log(n + ' passed');
