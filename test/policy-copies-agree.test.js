// v2/v2-policy.js and the prototype's copy must agree on every capability.
//
// WHY THIS EXISTS. build-v2.py copies the LAYER files prototype -> v2, and
// mirrors the phone and client files v2 -> prototype. v2-policy.js is in
// NEITHER list, so the two copies drift silently and nothing notices.
//
// On 2 Dec they had drifted: the prototype said usage_telemetry: false and
// v2 said true. Reading the prototype copy produced a confident, wrong
// report that Courtney's usage dashboard would have no data to stand on,
// when in fact it had been collecting since 24 November. The file is 3.7KB
// behind and looks exactly like the real one.
//
// This does not force the files to be identical, which would be a lie about
// how they are maintained. It forces the CAPABILITY FLAGS to match, because
// those are what decide whether a button writes, sends or texts, and a
// disagreement there is the kind that gets reported as fact.
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n); } };

const V2   = fs.readFileSync(path.join(__dirname, '../v2/v2-policy.js'), 'utf8');
const PROTO_PATH = path.join(process.env.HOME, 'tribute-csm-hub-redesign/prototype/v2-policy.js');

ok('the prototype still has a copy to keep in step', fs.existsSync(PROTO_PATH));
const PROTO = fs.readFileSync(PROTO_PATH, 'utf8');

/* The capability block only: `  name: true,` at four spaces of indent,
   which is how both files declare them and nothing else is written. */
const flags = (src) => {
  const out = {};
  for (const m of src.matchAll(/^ {4}([a-z][a-z0-9_]*):\s*(true|false),?\s*(?:\/[/*]|$)/gm)) {
    out[m[1]] = m[2];
  }
  return out;
};
const a = flags(V2), b = flags(PROTO);
ok('the live file declares a capability block at all', Object.keys(a).length > 15);

const names = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
const drift = names.filter(n => a[n] !== b[n]);
drift.forEach(n => console.log('        drift: ' + n + ' = ' + a[n] + ' in v2, ' + b[n] + ' in the prototype'));
ok('every capability flag agrees between the two copies', drift.length === 0);

/* The two that decide whether something leaves Tribute. Named explicitly so
   a rename cannot quietly drop them from the comparison above. */
['ltc_send_carrier', 'ltc_nudge_caregiver', 'graph_mail', 'weekly_send', 'usage_telemetry']
  .forEach(n => ok('...including ' + n, a[n] !== undefined && a[n] === b[n]));

console.log('\n' + (fail ? 'FAILED ' + fail : 'PASSED all ' + pass));
process.exit(fail ? 1 : 0);
