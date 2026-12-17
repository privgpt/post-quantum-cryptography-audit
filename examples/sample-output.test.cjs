'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const skill = path.join(__dirname, '..', 'skills', 'migrate-post-quantum');
const { validateFindings, validateUnitResult } = require(path.join(skill, 'validate-findings.cjs'));
const { validateLedger } = require(path.join(skill, 'validate-coverage-ledger.cjs'));
const { merge } = require(path.join(skill, 'merge-findings.cjs'));

const output = path.join(__dirname, 'sample-output');
const target = path.join(__dirname, 'sample-target');
const read = (file) => JSON.parse(fs.readFileSync(path.join(output, file), 'utf8'));

const findings = read('findings.json');
const ledger = read('coverage-ledger.json');
const unitFiles = fs.readdirSync(path.join(output, 'units')).map((dir) => path.join('units', dir, 'unit-result.json'));

test('sample findings and ledger pass the validators', () => {
  assert.deepEqual(validateFindings(findings), []);
  assert.deepEqual(validateLedger(ledger, findings, { requireAllAreas: true }), []);
});

test('each sample unit result is valid and the merge reproduces the record set', () => {
  assert.ok(unitFiles.length > 0);
  const results = unitFiles.map((file) => ({ file, result: read(file) }));
  for (const { file, result } of results) assert.deepEqual(validateUnitResult(result), [], file);
  const merged = merge(results);
  assert.deepEqual(merged.conflicts, []);
  assert.deepEqual(merged.findings.map((record) => record.fingerprint), findings.map((record) => record.fingerprint));
});

test('every source and config evidence item points at a real line of the sample target', () => {
  const items = findings.flatMap((record) => record.evidence.map((item) => ({ fingerprint: record.fingerprint, ...item })));
  const local = items.filter((item) => item.kind === 'source' || item.kind === 'config');
  assert.ok(local.length > 0);
  for (const item of local) {
    const file = path.join(target, item.ref);
    assert.ok(fs.existsSync(file), `${item.fingerprint}: ${item.ref} does not exist`);
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    assert.ok(item.line >= 1 && item.line <= lines.length && lines[item.line - 1].trim() !== '', `${item.fingerprint}: ${item.ref}:${item.line} is not a line with content`);
  }
});

test('the sample CBOM lists exactly the confirmed records', () => {
  const cbom = read('cbom.json');
  assert.equal(cbom.bomFormat, 'CycloneDX');
  assert.equal(cbom.specVersion, '1.6');
  const exported = new Set(
    cbom.components.flatMap((component) => component.properties.filter((p) => p.name === 'migrate-post-quantum:fingerprint').map((p) => p.value)),
  );
  const confirmed = findings.filter((record) => record.verdict === 'confirmed').map((record) => record.fingerprint);
  assert.deepEqual([...exported].sort(), confirmed.sort());
});

test('the sample reports name every record they should', () => {
  const report = fs.readFileSync(path.join(output, 'REPORT.md'), 'utf8');
  const plan = fs.readFileSync(path.join(output, 'REMEDIATION-PLAN.md'), 'utf8');
  const pending = fs.readFileSync(path.join(output, 'NEEDS-VALIDATION.md'), 'utf8');
  for (const record of findings) {
    if (record.verdict === 'confirmed') {
      assert.ok(report.includes(record.title), `REPORT.md is missing "${record.title}"`);
      assert.ok(plan.includes(record.fingerprint), `REMEDIATION-PLAN.md is missing ${record.fingerprint}`);
    }
    if (record.verdict === 'needs_validation') assert.ok(pending.includes(record.fingerprint), `NEEDS-VALIDATION.md is missing ${record.fingerprint}`);
  }
});

test('the report labels how each finding was established and never claims more', () => {
  const report = fs.readFileSync(path.join(output, 'REPORT.md'), 'utf8');
  const labels = { live: 'Verified live', code: 'Code only', stated: 'Stated' };
  const confirmed = findings.filter((record) => record.verdict === 'confirmed');
  assert.ok(confirmed.length > 0);
  for (const record of confirmed) {
    const row = report.split('\n').find((line) => line.startsWith('|') && line.includes(record.title));
    assert.ok(row, `REPORT.md has no table row for "${record.title}"`);
    assert.ok(row.includes(labels[record.evidence_level]), `the row for "${record.title}" lacks the label ${labels[record.evidence_level]}`);
    if (record.blast_radius && record.blast_radius.reach !== 'single_system') {
      for (const item of record.blast_radius.what_falls_next) assert.ok(report.includes(item), `REPORT.md does not say what falls next for "${record.title}"`);
    }
  }
  const count = (level) => confirmed.filter((record) => record.evidence_level === level).length;
  assert.ok(report.includes(`| ${confirmed.length} | ${count('live')} | ${count('code')} | ${count('stated')} |`));
});

test('the memo and the chat summary carry no raw research and no dashes', () => {
  for (const name of ['MEMO.md', 'SLACK-SUMMARY.md']) {
    const text = fs.readFileSync(path.join(output, name), 'utf8');
    for (const record of findings) assert.ok(!text.includes(record.fingerprint), `${name} contains the fingerprint ${record.fingerprint}`);
    assert.ok(!/\b(src|deploy)\//.test(text.replace(/\.\.\/sample-target/g, '')), `${name} contains a source path`);
    assert.ok(!text.includes('\u2014'), `${name} contains an em dash`);
    assert.match(text, /WI-00\d/, `${name} names no work item`);
  }
});

test('the sample run metadata records the start, live observation and the remediation decision', () => {
  const meta = read('run-metadata.json');
  assert.ok(['interview', 'strategy_file'].includes(meta.start));
  if (meta.start === 'interview' || meta.start === 'strategy_file') assert.ok(fs.existsSync(path.join(output, meta.strategy)));
  assert.equal(typeof meta.live_observation.enabled, 'boolean');
  if (meta.live_observation.enabled) {
    assert.ok(meta.live_observation.access.length > 0, 'live observation is on but no access is recorded');
    assert.ok(Array.isArray(meta.live_observation.observed));
  } else {
    assert.ok(meta.live_observation.disabled_by, 'live observation is off but nobody is recorded as turning it off');
  }
  assert.ok(['ask_after_report', 'all_code_fixable', 'selected', 'none'].includes(meta.remediation.decision));
  assert.ok(Array.isArray(meta.assumptions));
});

test('the sample plan gives every work item a delivery and a row in the decision table', () => {
  const plan = fs.readFileSync(path.join(output, 'REMEDIATION-PLAN.md'), 'utf8');
  const ids = [...new Set(plan.match(/WI-\d{3}/g))];
  assert.ok(ids.length > 0);
  const decision = plan.slice(plan.indexOf('## Decision'));
  assert.ok(plan.includes('## Decision'));
  for (const id of ids) {
    const section = plan.slice(plan.indexOf(`### ${id}:`));
    assert.match(section.split('\n### ')[0], /\*\*Delivery\*\*: (pull request|human task)/, `${id} has no delivery`);
    assert.match(decision, new RegExp(`\\| ${id} \\| (Pull request|Human task) \\|`), `${id} is not in the decision table`);
  }
});

test('the sample run metadata names the audit path', () => {
  const meta = read('run-metadata.json');
  assert.ok(['worklist', 'thorough'].includes(meta.path));
  if (meta.path === 'worklist') assert.equal(meta.profile, null);
  else assert.ok(['quick', 'standard', 'deep'].includes(meta.profile));
});

test('the report details every high record and at most ten records', () => {
  const report = fs.readFileSync(path.join(output, 'REPORT.md'), 'utf8');
  const start = report.indexOf('## 5. Top findings in detail');
  assert.ok(start > 0);
  const detail = report.slice(start).split('\n## ')[0];
  const sections = detail.split('\n### ').slice(1);
  assert.ok(sections.length > 0 && sections.length <= 10);
  const high = findings.filter((record) => record.verdict === 'confirmed' && record.severity.level === 'high');
  assert.ok(high.length > 0);
  for (const record of high) assert.ok(sections.some((section) => section.startsWith(record.title)), `no detail section for "${record.title}"`);
});

test('replays the sample audit through the installed CLI and compares full output', (t) => {
  const { spawnSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pqm-replay-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cli = (...args) => {
    const run = spawnSync(process.execPath, [path.join(skill, 'pqm.cjs'), ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
  };
  const load = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const save = (name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value));
  for (const name of ['run-metadata.json', 'run-config.json', 'strategy.md']) fs.copyFileSync(path.join(output, name), path.join(dir, name));
  const starting = structuredClone(ledger);
  for (const unit of starting.filter((u) => u.agent_id)) {
    Object.assign(unit, { status: 'in_progress', checks: [], reviewed: [], result_fingerprints: [], unresolved: [] });
  }
  save('coverage-ledger.json', starting);
  cli('scan-crypto', target, '--out', 'candidates.json');
  assert.ok(load('candidates.json').candidates.length);
  cli('merge-findings', path.join(output, 'units'), '--ledger', 'coverage-ledger.json', '--out', 'findings.json');
  assert.deepEqual(load('coverage-ledger.json'), ledger);
  cli('apply-verification', 'findings.json', path.join(output, 'verification'));
  assert.deepEqual(load('missed.json'), read('missed.json'));
  assert.deepEqual(load('uncovered.json'), read('uncovered.json'));
  // Cross-unit links are added by the parent during consolidation.
  const consolidated = load('findings.json');
  for (const record of consolidated) {
    const { related } = findings.find((r) => r.fingerprint === record.fingerprint);
    if (related) record.related = related;
  }
  save('findings.json', consolidated);
  cli('apply-threat-profile', 'findings.json', '--profile', 'accelerated');
  cli('validate-findings', 'findings.json');
  cli('validate-coverage-ledger', 'coverage-ledger.json', '--findings', 'findings.json');
  cli('validate-run', '.');
  assert.deepEqual(load('findings.json'), findings);
  cli('export-cbom', 'findings.json', '--out', 'cbom.json', '--name', 'parcel-api');
  const bom = load('cbom.json');
  const expected = read('cbom.json');
  bom.serialNumber = expected.serialNumber;
  bom.metadata.timestamp = expected.metadata.timestamp;
  assert.deepEqual(bom, expected);
  const delta = JSON.parse(cli('diff-findings', path.join(output, 'findings.json'), 'findings.json'));
  assert.equal(delta.counts.still_present, 5);
  assert.equal(delta.counts.regressions, 0);
});

test('benchmark detects classification errors, missed records and reversed ranking', () => {
  const { score } = require('../benchmarks/evaluate.cjs');
  const scope = read('run-config.json').scope;
  const levels = ['low', 'medium', 'high'];
  const rank = (r) => levels.indexOf(r.severity?.level || r.provisional_band);
  const ranking = [...findings].sort((a, b) => rank(b) - rank(a)).map((r) => r.fingerprint);
  assert.equal(score(findings, scope, ranking).cross_band_order_accuracy, 1);
  assert.equal(score(findings, scope, ranking.reverse()).cross_band_order_accuracy, 0);
  assert.equal(score(findings.slice(1), scope).recall, 7 / 8);
  const changed = structuredClone(findings);
  changed[0].provisional_band = 'high';
  assert.equal(score(changed, scope).classification_accuracy, 7 / 8);
  changed.push({ ...changed[0], fingerprint: 'new' });
  assert.equal(score(changed, scope).precision, 8 / 9);
});
