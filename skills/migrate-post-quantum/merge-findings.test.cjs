'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { merge, updateLedger } = require('./merge-findings.cjs');
const { validateLedger } = require('./validate-coverage-ledger.cjs');
const { confirmed, needsValidation, unit, unitResult } = require('./test-fixtures.cjs');

const depsResult = () => ({
  unit_result_version: 1,
  agent_id: 'agent-deps-npm',
  units: [{ coverage_id: 'deps/npm', disposition: 'covered', reviewed: ['package.json'], checks: [{ method: 'source', description: 'Read manifest', result: 'jsonwebtoken' }], unresolved: [] }],
  findings: [],
  uncovered: [{ kind: 'vendor', name: 'ExampleMail', reason: 'SDK present in package.json' }],
});

test('merges the same fingerprint from two agents into one record', () => {
  const second = unitResult({ agent_id: 'agent-b' });
  second.findings = [confirmed({ found_by: 'agent-b', evidence: [{ kind: 'source', ref: 'src/auth/verify.js', line: 7, description: 'verify with RS256' }] })];
  const { findings, conflicts } = merge([{ file: 'a', result: unitResult() }, { file: 'b', result: second }]);
  assert.equal(conflicts.length, 0);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].evidence.length, 2);
  assert.deepEqual(findings[0].also_found_by, ['agent-b']);
});

test('does not duplicate identical evidence', () => {
  const { findings } = merge([{ file: 'a', result: unitResult() }, { file: 'b', result: unitResult() }]);
  assert.equal(findings[0].evidence.length, 1);
  assert.equal(findings[0].also_found_by, undefined);
});

test('reports disagreement as a conflict and leaves the record out', () => {
  const other = unitResult({ agent_id: 'agent-b' });
  other.findings = [needsValidation({ fingerprint: confirmed().fingerprint, scope: confirmed().scope, found_by: 'agent-b' })];
  const { findings, conflicts } = merge([{ file: 'a', result: unitResult() }, { file: 'b', result: other }]);
  assert.equal(findings.length, 0);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].records.length, 2);
});

test('sorts by fingerprint, collects uncovered items, carries prior records and keeps remediation state', () => {
  const prior = [confirmed({ fingerprint: 'repo:api:old-finding', remediation_status: 'planned' }), confirmed({ remediation_status: 'planned' })];
  const { findings, uncovered } = merge([{ file: 'a', result: unitResult() }, { file: 'd', result: depsResult() }], prior);
  assert.deepEqual(findings.map((r) => r.fingerprint), ['repo:api:jwt-signing:RS256:src/auth/tokens.js', 'repo:api:old-finding']);
  assert.equal(findings[0].remediation_status, 'planned');
  assert.equal(uncovered.length, 1);
  assert.equal(uncovered[0].reported_by, 'agent-deps-npm');
});

test('records unit outcomes in the ledger and refuses unknown or foreign units', () => {
  const ledger = [unit({ coverage_id: 'deps/npm', kind: 'dependency', name: 'npm' }), unit({ status: 'in_progress', agent_id: 'agent-repo-api' })];
  const results = [{ file: 'a', result: unitResult() }, { file: 'd', result: depsResult() }];
  const { findings } = merge(results);
  assert.deepEqual(updateLedger(ledger, results, findings), []);
  assert.deepEqual(validateLedger(ledger, findings), []);
  assert.equal(ledger[1].status, 'covered');
  assert.deepEqual(ledger[1].result_fingerprints, [confirmed().fingerprint]);

  const foreign = [unit({ status: 'in_progress', agent_id: 'agent-other' })];
  assert.match(updateLedger(foreign, [results[0]], findings)[0], /is assigned to agent-other/);
  assert.match(updateLedger([unit({ coverage_id: 'repo/web', name: 'web' })], [results[0]], findings)[0], /not in the ledger/);
});

test('command line merges a units directory, updates the ledger and signals conflicts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqm-merge-'));
  const write = (name, data) => {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
    return file;
  };
  write('units/repo-api/unit-result.json', unitResult());
  write('units/deps-npm/unit-result.json', depsResult());
  const ledgerFile = write('coverage-ledger.json', [unit({ coverage_id: 'deps/npm', kind: 'dependency', name: 'npm' }), unit()]);
  const out = path.join(dir, 'findings.json');
  const cli = path.join(__dirname, 'merge-findings.cjs');
  const ok = spawnSync(process.execPath, [cli, path.join(dir, 'units'), '--out', out, '--ledger', ledgerFile], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(fs.readFileSync(out, 'utf8')).length, 1);
  assert.equal(JSON.parse(fs.readFileSync(ledgerFile, 'utf8'))[1].status, 'covered');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'uncovered.json'), 'utf8')).length, 1);

  const clash = unitResult({ agent_id: 'agent-b' });
  clash.findings = [needsValidation({ fingerprint: confirmed().fingerprint, scope: confirmed().scope, found_by: 'agent-b' })];
  write('units/repo-api-b/unit-result.json', clash);
  const conflict = spawnSync(process.execPath, [cli, path.join(dir, 'units'), '--out', out], { encoding: 'utf8' });
  assert.equal(conflict.status, 3);
  assert.ok(fs.existsSync(path.join(dir, 'merge-conflicts.json')));

  write('units/broken/unit-result.json', { unit_result_version: 1 });
  assert.equal(spawnSync(process.execPath, [cli, path.join(dir, 'units'), '--out', out], { encoding: 'utf8' }).status, 1);
});

test('a re-run unit that dropped a record does not leave its fingerprint in the ledger', () => {
  const ledger = [unit({ status: 'in_progress', agent_id: 'agent-repo-api', result_fingerprints: [] })];
  const first = [{ file: 'a', result: unitResult() }];
  assert.deepEqual(updateLedger(ledger, first, merge(first).findings), []);
  assert.equal(ledger[0].result_fingerprints.length, 1);
  const second = [{ file: 'a', result: unitResult({ findings: [] }) }];
  const merged = merge(second).findings;
  assert.deepEqual(updateLedger(ledger, second, merged), []);
  assert.deepEqual(ledger[0].result_fingerprints, []);
  assert.deepEqual(validateLedger(ledger, merged), []);
});

test('merge promotes stronger evidence and flags classification disagreements in either order', () => {
  const a = { file: 'a', result: unitResult() };
  const b = { file: 'b', result: unitResult({ agent_id: 'agent-b', findings: [confirmed({
    found_by: 'agent-b', evidence_level: 'live',
    evidence: [{ kind: 'observation', ref: 'service', live: true, observed_at: '2026-01-01', method: 'Read metadata', description: 'Observed signer' }],
  })] }) };
  const result = merge([a, b]);
  assert.deepEqual(result, merge([b, a]));
  assert.equal(result.findings[0].evidence_level, 'live');
  assert.deepEqual(require('./validate-findings.cjs').validateFindings(result.findings), []);
  b.result.findings[0].severity.level = 'high';
  assert.equal(merge([b, a]).conflicts.length, 1);
  assert.deepEqual(merge([a, b]), merge([b, a]));
  b.result.findings[0].severity.level = 'medium';
  b.result.findings[0].asset.key_bits = 4096;
  assert.equal(merge([b, a]).conflicts.length, 1);
});

test('reappearing uses reopen and missing prior records remain pending review', () => {
  const prior = confirmed({ remediation_status: 'remediated', remediation_evidence: 'Verified removal' });
  const [fresh] = merge([{ file: 'a', result: unitResult() }], [prior]).findings;
  assert.equal(fresh.remediation_status, 'open');
  assert.equal(fresh.remediation_evidence, undefined);
  assert.equal(merge([], [prior]).findings[0].carried_forward, true);
});
