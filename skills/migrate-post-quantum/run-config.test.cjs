'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const defaults = require('./templates/run-config.json');
const { buildBriefs, checkConfig, migrateConfig, validateRun } = require('./run-config.cjs');
const { confirmed, needsValidation, rejected } = require('./test-fixtures.cjs');
const { diffFindings } = require('./diff-findings.cjs');
const sample = (name) => structuredClone(require('../../examples/sample-output/' + name + '.json'));

test('safe defaults filter work list briefs, including the release helper and area G', () => {
  assert.deepEqual(migrateConfig({}), defaults);
  for (const bad of [{ schema_version: 2 }, { scope: ['anything'] }, { local_execution: 'false' }, { live: true }]) {
    assert.throws(() => checkConfig({ ...defaults, ...bad }));
  }
  assert.throws(() => migrateConfig({ schema_version: 2 }));
  const plan = buildBriefs(defaults);
  assert.deepEqual(plan.helpers.map((h) => h.assignment), ['A', 'B', 'C', 'D', 'F']);
  assert.equal(plan.lead_area_g, false);
  assert.ok(plan.helpers.every((h) => !h.local_execution && !h.live_observation));
  const expanded = buildBriefs({ ...defaults, scope: ['product', 'build_and_release'], local_execution: true });
  assert.equal(expanded.helpers.length, 6);
  assert.ok(expanded.lead_area_g);
  assert.ok(expanded.helpers.every((h) => !h.local_execution));
});

test('checks declared scope, execution controls, approval, final coverage and verification', () => {
  const config = sample('run-config');
  const meta = sample('run-metadata');
  const ledger = sample('coverage-ledger');
  const findings = sample('findings');
  const check = () => validateRun(config, meta, ledger, findings);
  assert.deepEqual(check(), []);
  config.scope = ['product'];
  config.live_observation = false;
  config.remediation = 'audit_only';
  ledger[0].checks.push({ method: 'observation', description: 'Checked', result: 'Found', live: true });
  ledger[0].checks.push({ method: 'observation', description: 'Ran', result: 'Found', live: false, local_execution: true });
  delete findings[0].verified_by;
  const errors = check().join();
  for (const expected of ['outside scope', 'execution controls', 'Remediation', 'live observation disabled', 'local execution', 'verification missing']) {
    assert.ok(errors.includes(expected), errors);
  }
});

test('diff distinguishes missing, pending, historical and recurring findings', () => {
  const fixed = (fingerprint) => confirmed({ fingerprint, remediation_status: 'remediated', remediation_evidence: 'Verified removal' });
  const open = (fingerprint) => confirmed({ fingerprint });
  const previous = [fixed('a'), open('b'), open('c'), open('d'), fixed('e')];
  const current = [open('a'), fixed('b'), open('c'), fixed('e'), open('f'), needsValidation({ fingerprint: 'g' }),
    rejected({ fingerprint: 'h' }), confirmed({ fingerprint: 'i', carried_forward: true })];
  assert.deepEqual(diffFindings(previous, current).groups, {
    regressions: ['a'], remediated: ['b'], still_present: ['c'], missing: ['d'], already_remediated: ['e'],
    discovered: ['f'], needs_validation: ['g'], rejected: ['h'], carried_forward: ['i'],
  });
});

test('a complete standard run requires sampling even when all high findings were reviewed', () => {
  const findings = sample('findings');
  delete findings.find((r) => r.severity?.level === 'medium').verified_by;
  const meta = sample('run-metadata');
  const validate = () => validateRun(sample('run-config'), meta, sample('coverage-ledger'), findings);
  assert.match(validate().join(), /insufficient standard verification sample/);
  meta.profile = 'quick';
  assert.deepEqual(validate(), []);
  meta.profile = 'deep';
  assert.match(validate().join(), /verification missing/);
});

test('accepts explicit audit-only delivery and static evidence while rejecting runtime observations', () => {
  const config = { ...sample('run-config'), remediation: 'audit_only', live_observation: false };
  const meta = sample('run-metadata');
  meta.live_observation = { enabled: false, observed: [] };
  meta.remediation = { decision: 'audit_only', work_items: [] };
  const findings = sample('findings');
  const item = { kind: 'observation', method: 'Read metadata', description: 'Existing metadata', ref: 'tag', live: false, observed_at: '2026-12-03', local_execution: false };
  findings[1].evidence.push(item);
  const validate = () => validateRun(config, meta, sample('coverage-ledger'), findings);
  assert.deepEqual(validate(), []);
  item.local_execution = true;
  assert.match(validate().join(), /local execution outside/);
  meta.remediation = { decision: 'selected', work_items: ['WI-001'] };
  assert.match(validate().join(), /approval/);
});

test('the lead coordinates live observation without authorizing every helper to repeat it', () => {
  const plan = buildBriefs(sample('run-config'));
  assert.ok(plan.lead_live_observation);
  assert.ok(plan.helpers.every((h) => !h.live_observation));
  assert.deepEqual(plan.helpers.map((h) => h.assignment), ['A', 'B', 'C', 'D', 'F', 'cloud_infrastructure', 'vendors']);
});
