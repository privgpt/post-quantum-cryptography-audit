'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { evidenceLevel, validateFindings, validateUnitResult } = require('./validate-findings.cjs');
const { confirmed, needsValidation, rejected, unitResult } = require('./test-fixtures.cjs');

const has = (errors, fragment) => errors.some((message) => message.includes(fragment));

test('accepts one record of each verdict', () => {
  assert.deepEqual(validateFindings([confirmed(), needsValidation(), rejected()]), []);
});

test('rejects unknown fields, bad enums and duplicate fingerprints', () => {
  assert.ok(has(validateFindings([confirmed({ cvss: 9.8 })]), 'unknown field "cvss"'));
  assert.ok(has(validateFindings([confirmed({ control: 'us' })]), 'is not one of'));
  assert.ok(has(validateFindings([confirmed(), confirmed()]), 'duplicate fingerprint'));
  assert.ok(has(validateFindings([confirmed({ fingerprint: 'has space' })]), 'does not match'));
  assert.ok(has(validateFindings({}), 'expected array'));
});

test('enforces the contract of each verdict', () => {
  const noSeverity = confirmed();
  delete noSeverity.severity;
  assert.ok(has(validateFindings([noSeverity]), 'needs "severity"'));
  assert.ok(has(validateFindings([needsValidation({ severity: { level: 'high', rationale: 'guess' } })]), 'must not have "severity"'));
  assert.ok(has(validateFindings([needsValidation({ blockers: [] })]), 'at least 1'));
  assert.ok(has(validateFindings([rejected({ migration: confirmed().migration })]), 'must not have "migration"'));
  assert.ok(has(validateFindings([confirmed({ reason: 'x' })]), 'must not have "reason"'));
});

test('allows a provisional band only on needs_validation records', () => {
  assert.deepEqual(validateFindings([needsValidation({ provisional_band: 'medium' })]), []);
  assert.ok(has(validateFindings([confirmed({ provisional_band: 'medium' })]), 'belongs only on needs_validation'));
  assert.ok(has(validateFindings([needsValidation({ provisional_band: 'critical' })]), 'is not one of'));
});

test('keeps family, status and severity consistent', () => {
  const asset = confirmed().asset;
  assert.ok(has(validateFindings([confirmed({ asset: { ...asset, quantum_status: 'not_affected' } })]), 'must be "vulnerable"'));
  assert.ok(has(validateFindings([confirmed({ asset: { ...asset, family: 'ML-DSA', quantum_status: 'vulnerable' } })]), 'must have quantum_status "post_quantum"'));
  assert.ok(has(validateFindings([confirmed({ severity: { level: 'informational', rationale: 'x' } })]), 'cannot be "informational"'));
  const hybrid = confirmed({
    asset: { family: 'hybrid', algorithm: 'X25519MLKEM768', function: 'key_exchange', protocol: 'TLS 1.3', quantum_status: 'hybrid' },
    severity: { level: 'high', rationale: 'x' },
  });
  assert.ok(has(validateFindings([hybrid]), 'takes severity "informational"'));
  hybrid.severity.level = 'informational';
  delete hybrid.migration;
  assert.deepEqual(validateFindings([hybrid]), []);
});

test('requires a migration and a harvest answer where they matter', () => {
  const noMigration = confirmed();
  delete noMigration.migration;
  assert.ok(has(validateFindings([noMigration]), 'needs "migration"'));
  const exchange = confirmed({ asset: { family: 'ECDH', algorithm: 'ECDH P-256', key_bits: 256, function: 'key_exchange', quantum_status: 'vulnerable' } });
  assert.ok(has(validateFindings([exchange]), 'harvest_now_decrypt_later must be yes, no or unknown'));
  assert.ok(has(validateFindings([confirmed({ asset: { ...confirmed().asset, family: 'unknown', quantum_status: 'unknown' } })]), 'use needs_validation'));
});

test('checks each evidence kind', () => {
  const withEvidence = (item) => validateFindings([confirmed({ evidence: [item] })]);
  assert.ok(has(withEvidence({ kind: 'source', ref: '/home/me/repo/a.js', line: 1, description: 'x' }), 'repository-relative'));
  assert.ok(has(withEvidence({ kind: 'source', ref: '../a.js', line: 1, description: 'x' }), 'repository-relative'));
  assert.ok(has(withEvidence({ kind: 'source', ref: 'a.js', description: 'x' }), 'needs "line"'));
  assert.ok(has(withEvidence({ kind: 'observation', ref: 'api.example.com:443', description: 'x' }), 'needs "method"'));
  assert.ok(has(withEvidence({ kind: 'document', ref: 'their docs', description: 'x', observed_at: '2026-12-03' }), 'http(s) URL'));
  assert.ok(has(withEvidence({ kind: 'attestation', ref: 'questionnaire', description: 'x' }), 'needs "observed_at"'));
  assert.ok(has(withEvidence({ kind: 'observation', ref: 'api.example.com:443', description: 'x', method: 'openssl s_client', observed_at: '2026-12-03' }), 'needs "live"'));
  assert.deepEqual(withEvidence({ kind: 'observation', ref: 'certs/server.pem', description: 'x', method: 'openssl x509 -text', observed_at: '2026-12-03', live: false }), []);
});

test('refuses private key material and self-verification', () => {
  const leaked = confirmed({ description: '-----BEGIN EC PRIVATE KEY-----\nabc' });
  assert.ok(has(validateFindings([leaked]), 'private key material'));
  assert.ok(has(validateFindings([confirmed({ verified_by: 'agent-repo-api' })]), 'different agent'));
  assert.ok(has(validateFindings([confirmed({ remediation_status: 'remediated' })]), 'needs "remediation_evidence"'));
});

test('validates a unit result and ties its records to its units and agent', () => {
  assert.deepEqual(validateUnitResult(unitResult()), []);
  assert.ok(has(validateUnitResult(unitResult({ findings: [confirmed({ found_by: 'someone-else' })] })), 'found_by must be'));
  const stray = confirmed({ scope: { kind: 'repository', name: 'web', unit: 'repo/web' } });
  assert.ok(has(validateUnitResult(unitResult({ findings: [stray] })), 'is not one of this result'));
  const empty = unitResult();
  empty.units[0].checks = [];
  assert.ok(has(validateUnitResult(empty), 'non-empty "reviewed" and "checks"'));
  const partial = unitResult();
  partial.units[0].disposition = 'partial';
  assert.ok(has(validateUnitResult(partial), 'needs "unresolved"'));
  assert.ok(has(validateUnitResult(unitResult({ agent_id: 'Agent 1' })), 'agent_id'));
});

test('command line exit codes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqm-vf-'));
  const cli = path.join(__dirname, 'validate-findings.cjs');
  const run = (name, data, flags = []) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
    return spawnSync(process.execPath, [cli, ...flags, file], { encoding: 'utf8' });
  };
  assert.equal(run('good.json', [confirmed()]).status, 0);
  assert.equal(run('bad.json', [confirmed({ control: 'us' })]).status, 1);
  assert.equal(run('broken.json', '{').status, 2);
  assert.equal(run('unit.json', unitResult(), ['--unit']).status, 0);
});

test('a partial unit result needs reviewed items and checks, and check methods are a fixed list', () => {
  const partial = unitResult();
  partial.units[0] = { coverage_id: 'repo/api', disposition: 'partial', reviewed: [], checks: [], unresolved: ['Ran out of time'] };
  assert.ok(has(validateUnitResult(partial), 'a partial unit needs the evidence'));
  const odd = unitResult();
  odd.units[0].checks[0].method = 'intuition';
  assert.ok(has(validateUnitResult(odd), '"method" must be one of'));
});

test('related links must resolve in a complete findings file', () => {
  const record = confirmed({ related: ['deps:npm:missing'] });
  assert.deepEqual(validateFindings([record]), []);
  assert.ok(has(validateFindings([record], 'findings', { checkRelated: true }), 'related fingerprint deps:npm:missing'));
});

test('evidence_level must match the strongest evidence on the record', () => {
  const source = confirmed().evidence[0];
  const live = { kind: 'observation', ref: 'api.example.com:443', description: 'Negotiated X25519', method: 'openssl s_client', observed_at: '2026-12-03', live: true };
  const local = { ...live, ref: 'certs/server.pem', method: 'openssl x509 -text', live: false };
  const wiki = { kind: 'internal_document', ref: 'Security wiki: token signing', description: 'Says tokens use RS256', observed_at: '2026-12-03' };
  const level = (evidence, evidence_level) => validateFindings([confirmed({ evidence, evidence_level })]);
  assert.deepEqual(level([source, live], 'live'), []);
  assert.deepEqual(level([local], 'code'), []);
  assert.deepEqual(level([wiki], 'stated'), []);
  assert.ok(has(level([source], 'live'), 'the evidence supports "code"'));
  assert.ok(has(level([local], 'live'), 'the evidence supports "code"'));
  assert.ok(has(level([wiki], 'code'), 'the evidence supports "stated"'));
  assert.ok(has(level([live], 'code'), 'the evidence supports "live"'));
  const noLevel = confirmed();
  delete noLevel.evidence_level;
  assert.ok(has(validateFindings([noLevel]), 'needs "evidence_level"'));
  assert.ok(has(validateFindings([rejected({ evidence_level: 'code' })]), 'must not have "evidence_level"'));
  assert.equal(evidenceLevel([wiki, source]), 'code');
});

test('internal documents need a date, and only observations carry "live"', () => {
  const withEvidence = (item, evidence_level) => validateFindings([confirmed({ evidence: [item], evidence_level })]);
  assert.ok(has(withEvidence({ kind: 'internal_document', ref: 'Runbook: mail', description: 'x' }, 'stated'), 'internal_document evidence needs "observed_at"'));
  assert.ok(has(withEvidence({ kind: 'source', ref: 'a.js', line: 1, description: 'x', live: true }, 'code'), '"live" belongs only on observation'));
});

test('a vulnerable record says what depends on the key, and reach limits severity', () => {
  const noBlast = confirmed();
  delete noBlast.blast_radius;
  assert.ok(has(validateFindings([noBlast]), 'needs "blast_radius"'));
  const blast = (reach, falls = []) => ({ reach, what_falls_next: falls, stays_isolated: [], rationale: 'Checked the trust configuration of each consumer.' });
  assert.ok(has(validateFindings([confirmed({ blast_radius: { reach: 'everything', rationale: 'x' } })]), 'is not one of'));
  assert.ok(has(validateFindings([confirmed({ blast_radius: { reach: 'unknown' } })]), 'rationale'));
  assert.deepEqual(validateFindings([confirmed({ blast_radius: blast('unknown') })]), []);
  assert.ok(has(validateFindings([confirmed({ blast_radius: blast('multiple_systems') })]), 'needs "what_falls_next"'));
  const root = blast('organization_wide', ['Every internal service that trusts the private CA']);
  assert.ok(has(validateFindings([confirmed({ blast_radius: root, severity: { level: 'low', rationale: 'x' } })]), 'cannot be "low"'));
  assert.ok(has(validateFindings([confirmed({ blast_radius: blast('multiple_systems', ['web', 'worker']), severity: { level: 'low', rationale: 'x' } })]), 'cannot be "low"'));
  const raised = { level: 'high', rationale: 'Medium by exposure, raised one level for reach.', raised_by_blast_radius: true };
  assert.deepEqual(validateFindings([confirmed({ blast_radius: root, severity: raised })]), []);
  assert.ok(has(validateFindings([confirmed({ severity: raised })]), 'raised_by_blast_radius needs'));
  assert.ok(has(validateFindings([rejected({ blast_radius: root })]), 'must not have "blast_radius"'));
});

test('a vulnerable record states its key size, or null when the evidence does not show it', () => {
  const asset = confirmed().asset;
  const { key_bits: _omit, ...noSize } = asset;
  assert.ok(has(validateFindings([confirmed({ asset: noSize })]), 'needs "key_bits"'));
  assert.deepEqual(validateFindings([confirmed({ asset: { ...asset, key_bits: null } })]), []);
  assert.ok(has(validateFindings([confirmed({ asset: { ...asset, key_bits: 0 } })]), 'at least 1'));
  assert.ok(has(validateFindings([confirmed({ asset: { ...asset, key_bits: '2048' } })]), 'expected integer or null'));
});

test('a larger classical key is a labelled stopgap, never the migration target', () => {
  const migration = confirmed().migration;
  assert.ok(has(validateFindings([confirmed({ migration: { ...migration, target: ['RSA-4096'] } })]), 'is a stopgap, not a target'));
  assert.ok(has(validateFindings([confirmed({ migration: { ...migration, target: ['ECDSA P-384', 'Ed25519'] } })]), 'is a stopgap, not a target'));
  const stopgap = { change: 'Regenerate the 1024-bit key as RSA-3072', reason: 'The verifier library has no ML-DSA support yet' };
  assert.deepEqual(validateFindings([confirmed({ migration: { ...migration, stopgap } })]), []);
  assert.ok(has(validateFindings([confirmed({ migration: { ...migration, stopgap: { change: 'RSA-3072' } } })]), 'missing "reason"'));
  assert.deepEqual(validateFindings([confirmed({ migration: { ...migration, target: ['X25519MLKEM768'] } })]), []);
});
