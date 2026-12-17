'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { writeJsonFiles, writeJson, readJson } = require('./pqm-lib.cjs');
const { validateUnitResult } = require('./validate-findings.cjs');
const { validateLedger } = require('./validate-coverage-ledger.cjs');
const { applyVerification } = require('./apply-verification.cjs');
const { confirmed, unit, unitResult } = require('./test-fixtures.cjs');
const marker = '-----BEGIN PRIVATE KEY-----';

test('rejects private key markers in side files and coverage, without echoing the marker', () => {
  const result = unitResult({ uncovered: [{ kind: 'vendor', name: 'X', reason: marker }] });
  const verifier = { verifier_id: 'other', results: [], missed: [{ unit: 'repo/api', where: 'x', what: marker }] };
  for (const errors of [
    validateUnitResult(result),
    validateUnitResult(unitResult({ notes: [{ [marker]: 123 }] })),
    validateLedger([unit({ name: marker })]),
    applyVerification([confirmed()], [{ file: 'v', result: verifier }]).errors,
  ]) {
    assert.match(errors.join(), /private key material/);
    assert.ok(!errors.join().includes(marker));
  }
});

test('stages private files and leaves destinations intact on validation or staging failure', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqm-private-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'audit.json');
  fs.writeFileSync(file, '[]');
  assert.throws(() => writeJsonFiles([[file, [1]], [path.join(dir, 'side.json'), { marker }]]), /private key/);
  assert.throws(() => writeJsonFiles([[file, [2]], [path.join(dir, 'missing', 'side.json'), []]]));
  assert.deepEqual(readJson(file), []);
  assert.deepEqual(fs.readdirSync(dir), ['audit.json']);
  writeJson(file, [3]);
  assert.deepEqual(readJson(file), [3]);
  // Some Windows-mounted filesystems ignore POSIX mode bits.
  if ((fs.statSync(dir).mode & 0o077) === 0) assert.equal(fs.statSync(file).mode & 0o077, 0);
});

test('the CLI leaves existing audit files intact on conflicting decisions and invalid options', (t) => {
  const { spawnSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqm-guard-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'pqm.cjs'), ...args], { cwd: dir, encoding: 'utf8' });
  const original = [confirmed({ fingerprint: 'a' }), confirmed({ fingerprint: 'b' })];
  const file = path.join(dir, 'findings.json');
  writeJson(file, original);
  writeJson(path.join(dir, 'decision.json'), {
    verifier_id: 'other', results: [{ fingerprint: 'a', decision: 'replace', record: original[1], reason: 'Correct locator' }],
  });
  assert.equal(cli('apply-verification', file, 'decision.json').status, 1);
  assert.equal(cli('diff-findings', file, file, '--out', file).status, 2);
  assert.equal(cli('scan-crypto', '.', '--no-excerpt').status, 2);
  assert.deepEqual(readJson(file), original);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['decision.json', 'findings.json']);
});
