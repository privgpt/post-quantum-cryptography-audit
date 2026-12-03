'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { applyVerification } = require('./apply-verification.cjs');
const { validateFindings } = require('./validate-findings.cjs');
const { confirmed, needsValidation } = require('./test-fixtures.cjs');

const verifier = (results, extra = {}) => [{ file: 'verifier-1.json', result: { verifier_id: 'verifier-1', results, missed: [], ...extra } }];

test('verified sets verified_by and leaves the record alone', () => {
  const record = confirmed();
  const out = applyVerification([record], verifier([{ fingerprint: record.fingerprint, decision: 'verified' }]));
  assert.deepEqual(out.errors, []);
  assert.deepEqual(out.findings, [{ ...record, verified_by: 'verifier-1' }]);
});

test('reject produces a valid rejected record that keeps identity, evidence and the reason', () => {
  const record = confirmed();
  const out = applyVerification([record], verifier([{ fingerprint: record.fingerprint, decision: 'reject', reason: 'The file is a test fixture.' }]));
  assert.deepEqual(out.errors, []);
  const [rejected] = out.findings;
  assert.equal(rejected.verdict, 'rejected');
  assert.equal(rejected.reason, 'The file is a test fixture.');
  assert.equal(rejected.verified_by, 'verifier-1');
  assert.deepEqual(rejected.evidence, record.evidence);
  assert.equal('severity' in rejected, false);
  assert.equal('migration' in rejected, false);
  assert.deepEqual(validateFindings(out.findings), []);
});

test('replace substitutes the record and flags a change of family or a rise to high for a second check', () => {
  const record = confirmed();
  const corrected = confirmed({ severity: { level: 'high', rationale: 'The key signs releases.' } });
  const out = applyVerification([record], verifier([{ fingerprint: record.fingerprint, decision: 'replace', reason: 'Wrong severity', record: corrected }]));
  assert.deepEqual(out.errors, []);
  assert.equal(out.findings[0].severity.level, 'high');
  assert.equal(out.findings[0].verified_by, 'verifier-1');
  assert.deepEqual(out.secondCheck, [record.fingerprint]);
});

test('refuses malformed results, unknown fingerprints, self-verification and disagreeing verifiers, and changes nothing', () => {
  const record = confirmed();
  const bad = (results, id = 'verifier-1') => applyVerification([record], [{ file: 'v.json', result: { verifier_id: id, results } }]);
  assert.match(bad([{ fingerprint: 'repo:none', decision: 'verified' }]).errors.join('\n'), /not in findings/);
  assert.match(bad([{ fingerprint: record.fingerprint, decision: 'maybe' }]).errors.join('\n'), /"decision"/);
  assert.match(bad([{ fingerprint: record.fingerprint, decision: 'reject' }]).errors.join('\n'), /needs "reason"/);
  assert.match(bad([{ fingerprint: record.fingerprint, decision: 'replace', reason: 'x', record: { fingerprint: record.fingerprint } }]).errors.join('\n'), /record/);
  assert.match(bad([{ fingerprint: record.fingerprint, decision: 'verified' }], record.found_by).errors.join('\n'), /cannot verify/);
  const split = applyVerification([record], [
    { file: 'a.json', result: { verifier_id: 'verifier-1', results: [{ fingerprint: record.fingerprint, decision: 'verified' }] } },
    { file: 'b.json', result: { verifier_id: 'verifier-2', results: [{ fingerprint: record.fingerprint, decision: 'reject', reason: 'x' }] } },
  ]);
  assert.match(split.errors.join('\n'), /settle it with one fresh verifier/);
  assert.equal(split.findings, undefined);
});

test('collects missed items with the verifier that reported them', () => {
  const record = needsValidation();
  const out = applyVerification([record], verifier([{ fingerprint: record.fingerprint, decision: 'verified' }], { missed: [{ unit: 'repo/api', where: 'src/x.js', what: 'A second signer' }] }));
  assert.deepEqual(out.missed, [{ unit: 'repo/api', where: 'src/x.js', what: 'A second signer', reported_by: 'verifier-1' }]);
});
