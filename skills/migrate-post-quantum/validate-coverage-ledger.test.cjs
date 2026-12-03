'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { validateLedger } = require('./validate-coverage-ledger.cjs');
const { confirmed, unit } = require('./test-fixtures.cjs');

const has = (errors, fragment) => errors.some((message) => message.includes(fragment));
const check = { method: 'source', description: 'Read scanner candidates', result: 'One RSA use' };
const covered = (overrides = {}) => unit({ status: 'covered', agent_id: 'agent-repo-api', reviewed: ['src/'], checks: [check], ...overrides });

test('accepts a ledger with units in each kind and state', () => {
  const ledger = [
    unit({ coverage_id: 'deps/npm', kind: 'dependency', name: 'npm' }),
    covered(),
    unit({ coverage_id: 'system/tls-and-certificates', kind: 'system', area: 'cloud_infrastructure', name: 'TLS', status: 'deferred', unresolved: ['No read-only cloud credentials'] }),
    unit({ coverage_id: 'vendor/identity', kind: 'vendor', area: 'vendors', name: 'Identity vendors', status: 'in_progress', agent_id: 'agent-vendors' }),
  ];
  assert.deepEqual(validateLedger(ledger), []);
});

test('rejects malformed identifiers, kinds and ordering', () => {
  assert.ok(has(validateLedger([unit({ coverage_id: 'Repo/API' })]), 'coverage_id'));
  assert.ok(has(validateLedger([unit({ coverage_id: 'system/api' })]), 'needs a coverage_id starting with repo/'));
  assert.ok(has(validateLedger([unit(), unit()]), 'duplicate coverage_id'));
  assert.ok(has(validateLedger([unit({ coverage_id: 'repo/b', name: 'b' }), unit({ coverage_id: 'repo/a', name: 'a' })]), 'sorted'));
  assert.ok(has(validateLedger([]), 'no units'));
  assert.ok(has(validateLedger({}), 'expected a JSON array'));
});

test('enforces the state table', () => {
  assert.ok(has(validateLedger([unit({ agent_id: 'agent-x' })]), 'a planned unit has no agent'));
  assert.ok(has(validateLedger([covered({ checks: [] })]), 'needs non-empty "reviewed" and "checks"'));
  assert.ok(has(validateLedger([covered({ unresolved: ['still unknown'] })]), 'use partial'));
  assert.ok(has(validateLedger([unit({ status: 'blocked', agent_id: 'agent-x' })]), 'needs "unresolved"'));
  assert.ok(has(validateLedger([unit({ status: 'out_of_scope' })]), 'needs the reason'));
  assert.ok(has(validateLedger([unit({ status: 'done' })]), '"status" must be one of'));
});

test('cross-checks the ledger against findings in both directions', () => {
  const record = confirmed();
  assert.deepEqual(validateLedger([covered({ result_fingerprints: [record.fingerprint] })], [record]), []);
  assert.ok(has(validateLedger([covered({ result_fingerprints: ['repo:api:gone'] })], []), 'is not in findings'));
  assert.ok(has(validateLedger([covered()], [record]), 'does not list fingerprint'));
  const stray = confirmed({ scope: { kind: 'repository', name: 'web', unit: 'repo/web' } });
  assert.ok(has(validateLedger([covered()], [stray]), 'is not a ledger unit'));
});

test('a fingerprint may be listed only by the unit that owns the record, and kinds must agree', () => {
  const record = confirmed();
  const owner = covered({ result_fingerprints: [record.fingerprint] });
  const other = covered({ coverage_id: 'repo/web', name: 'web', agent_id: 'agent-repo-web', result_fingerprints: [record.fingerprint] });
  assert.ok(has(validateLedger([owner, other], [record]), 'belongs to unit repo/api'));
  const twice = covered({ result_fingerprints: [record.fingerprint, record.fingerprint] });
  assert.ok(has(validateLedger([twice], [record]), 'lists a fingerprint twice'));
  const wrongKind = confirmed({ scope: { kind: 'vendor', name: 'api', unit: 'repo/api' } });
  assert.ok(has(validateLedger([owner], [wrongKind]), 'does not match unit'));
});

test('every unit names one of the five areas, and vendor units pair with the vendors area', () => {
  assert.ok(has(validateLedger([unit({ area: undefined })]), '"area" must be one of'));
  assert.ok(has(validateLedger([unit({ area: 'marketing' })]), '"area" must be one of'));
  assert.ok(has(validateLedger([unit({ area: 'vendors' })]), 'only vendor units'));
  const vendor = (area) => validateLedger([unit({ coverage_id: 'vendor/workforce-tools', kind: 'vendor', name: 'Workforce tools', area })]);
  assert.ok(has(vendor('product'), 'a vendor unit has area'));
  assert.deepEqual(vendor('corporate_systems'), []);
  assert.deepEqual(vendor('vendors'), []);
});

test('a complete ledger accounts for all five areas, even when one is out of scope', () => {
  const missing = validateLedger([unit()], undefined, { requireAllAreas: true });
  assert.equal(missing.filter((message) => message.includes('no unit for area')).length, 4);
  assert.deepEqual(validateLedger([unit()]), []);
  const reasoned = (coverage_id, kind, area) => unit({ coverage_id, kind, area, name: coverage_id, status: 'out_of_scope', unresolved: ['Owner excluded it from this run'] });
  const full = [
    unit(),
    reasoned('system/ci-and-release', 'system', 'build_and_release'),
    reasoned('system/cloud-accounts', 'system', 'cloud_infrastructure'),
    reasoned('system/email-signing', 'system', 'corporate_systems'),
    reasoned('vendor/identity', 'vendor', 'vendors'),
  ];
  assert.deepEqual(validateLedger(full, undefined, { requireAllAreas: true }), []);
});

test('the command line requires all five areas', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqm-vl-'));
  const file = path.join(dir, 'ledger.json');
  fs.writeFileSync(file, JSON.stringify([unit()]));
  const run = spawnSync(process.execPath, [path.join(__dirname, 'validate-coverage-ledger.cjs'), file], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /no unit for area corporate_systems/);
});
