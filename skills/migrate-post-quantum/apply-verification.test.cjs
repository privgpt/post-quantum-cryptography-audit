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

test('rejects occupied destinations and two corrections that converge on a new fingerprint', () => {
  const records = ['a', 'b'].map((fingerprint) => confirmed({ fingerprint }));
  const change = (fingerprint, target) => ({ fingerprint, decision: 'replace', reason: 'Correct locator', record: confirmed({ fingerprint: target }) });
  for (const entries of [[change('a', 'b')], [change('a', 'c'), change('b', 'c')]]) {
    const out = applyVerification(records, verifier(entries));
    assert.match(out.errors.join(), /collision/);
    assert.equal(out.findings, undefined);
  }
  records[1].related = ['a'];
  const renamed = applyVerification(records, verifier([change('a', 'c')]));
  assert.deepEqual(renamed.findings[0].related, ['c']);
  assert.deepEqual(records[1].related, ['a']);
});

test('different replacements conflict in both orders, identical corrections agree', () => {
  const record = confirmed();
  const correction = (id, value) => verifier([
    { fingerprint: record.fingerprint, decision: 'replace', reason: 'Correct severity', record: value },
  ], { verifier_id: id })[0];
  const a = correction('one', record);
  const b = correction('two', confirmed({ severity: { level: 'high', rationale: 'Pinned' } }));
  for (const files of [[a, b], [b, a]]) assert.match(applyVerification([record], files).errors.join(), /conflicting replacements/);
  assert.deepEqual(applyVerification([record], [a, correction('two', structuredClone(record))]).errors, []);
});

test('contributors cannot verify their own findings or disappear during a correction', () => {
  const record = confirmed({ also_found_by: ['coauthor'] });
  const entry = { fingerprint: record.fingerprint, decision: 'replace', reason: 'Correction', record: confirmed() };
  assert.match(applyVerification([record], verifier([entry], { verifier_id: 'coauthor' })).errors.join(), /cannot verify/);
  assert.match(validateFindings([{ ...record, verified_by: 'coauthor' }]).join(), /different agent/);
  assert.deepEqual(applyVerification([record], verifier([entry])).findings[0].also_found_by, ['coauthor']);
});
