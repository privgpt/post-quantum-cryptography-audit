'use strict';

const fs = require('fs');
const path = require('path');
const defaults = require('./templates/run-config.json');
const { AREAS, SCHEMA_VERSION, findPrivateKeys, readJson, encodeJson, writeJson } = require('./pqm-lib.cjs');
const { validateFindings } = require('./validate-findings.cjs');
const { validateLedger } = require('./validate-coverage-ledger.cjs');

const CONFIG_FIELDS = Object.keys(defaults);

/** @typedef {{schema_version:number, scope:string[], live_observation:boolean,
 * local_execution:boolean, remediation:'audit_only'|'ask_after_report'}} RunConfig */

/** @returns {RunConfig} */
function checkConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)
    || Object.keys(config).some((key) => !CONFIG_FIELDS.includes(key))
    || config.schema_version !== SCHEMA_VERSION
    || !Array.isArray(config.scope) || !config.scope.length || new Set(config.scope).size !== config.scope.length
    || !config.scope.every((area) => AREAS.includes(area))
    || typeof config.live_observation !== 'boolean' || typeof config.local_execution !== 'boolean'
    || !['audit_only', 'ask_after_report'].includes(config.remediation)) {
    throw new Error('Invalid run-config.json. Check the version, scope and controls against templates/run-config.json.');
  }
  return config;
}

// Accept the original unversioned controls. Never infer authorization from a prior audit.
function migrateConfig(legacy) {
  if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy) || 'schema_version' in legacy) {
    throw new Error('Expected unversioned controls');
  }
  return checkConfig({ ...structuredClone(defaults), ...legacy });
}

/** @param {RunConfig} config */
function buildBriefs(config) {
  const worklist = fs.readFileSync(path.join(__dirname, 'WORKLIST.md'), 'utf8');
  const controls = {
    scope: config.scope,
    live_observation: false, // The lead coordinates authorized live checks.
    local_execution: false, // Only the lead may run area G.
    remediation: 'No changes during an audit. Follow the limits in strategy.md and SKILL.md.',
  };
  const helpers = [];
  const sections = [...worklist.matchAll(/^\*\*([A-F])\. .+$/gm)];
  if (sections.map((match) => match[1]).join('') !== 'ABCDEF') throw new Error('Missing or duplicate work list assignments');
  for (const match of sections) {
    const area = match[1] === 'E' ? 'build_and_release' : 'product';
    if (config.scope.includes(area)) helpers.push({ ...controls, area, assignment: match[1], task: match[0] });
  }
  for (const area of config.scope) {
    if (!['product', 'build_and_release'].includes(area)) helpers.push({ ...controls, area, assignment: area, task: 'Review only the named systems in this area of the scope map.' });
  }
  return {
    schema_version: SCHEMA_VERSION, helpers,
    lead_live_observation: config.live_observation,
    lead_area_g: config.local_execution && config.scope.includes('product'),
  };
}

function checkObservation(item, config, where, errors) {
  if (typeof item.live !== 'boolean') errors.push(`${where}: observation requires a live flag`);
  if (item.live && !config.live_observation) errors.push(`${where}: live observation disabled`);
  if (item.live === false && typeof item.local_execution !== 'boolean') errors.push(`${where}: specify local_execution for local observations`);
  if (item.local_execution && (!config.local_execution || item.live)) errors.push(`${where}: local execution outside permitted scope`);
}

/** Validate the final snapshot before reporting. This checks recorded activity, not OS permissions. */
function validateRun(config, meta, ledger, findings) {
  checkConfig(config);
  const errors = [];
  findPrivateKeys(meta, 'metadata', errors);
  errors.push(...validateFindings(findings, 'findings', { checkRelated: true }), ...validateLedger(ledger, findings, { requireAllAreas: true }));
  if (errors.length) return errors;
  if (!meta || meta.schema_version !== SCHEMA_VERSION) return ['Missing or unsupported run metadata version'];
  if (!['in_progress', 'complete', 'incomplete'].includes(meta.run_status)) errors.push('Unknown run status');
  if (!['worklist', 'thorough'].includes(meta.path)
    || (meta.path === 'worklist' ? meta.profile !== null : !['quick', 'standard', 'deep'].includes(meta.profile))) {
    errors.push('Unknown audit path or profile');
  }
  if (!Array.isArray(meta.live_observation?.observed) || !Array.isArray(meta.local_execution?.executed)) {
    errors.push('Execution logs must be arrays');
  }
  if (meta.live_observation?.enabled !== config.live_observation || meta.local_execution?.enabled !== config.local_execution) {
    errors.push('Metadata execution controls differ from run-config.json');
  }
  if (!config.live_observation && meta.live_observation?.observed?.length) errors.push('Live observations recorded while disabled');
  if (!config.local_execution && meta.local_execution?.executed?.length) errors.push('Local execution recorded while disabled');
  const decision = meta.remediation?.decision;
  const items = meta.remediation?.work_items;
  const approved = ['all_code_fixable', 'selected'].includes(decision);
  if (!Array.isArray(items) || !items.every((item) => typeof item === 'string' && item.trim())
    || (config.remediation === 'audit_only' && decision !== 'audit_only')
    || (config.remediation !== 'audit_only' && !['ask_after_report', 'none', 'selected', 'all_code_fixable'].includes(decision))
    || (approved ? !items.length || !meta.remediation.decided_by || !meta.remediation.decided_at : items.length > 0)) {
    errors.push('Remediation decision or approval evidence conflicts with the run controls');
  }
  const sampleByUnit = new Map();
  for (const unit of ledger) {
    if (!config.scope.includes(unit.area) && !['out_of_scope', 'not_applicable'].includes(unit.status)) errors.push(`${unit.coverage_id}: area outside scope`);
    if (meta.run_status === 'complete' && ['planned', 'in_progress'].includes(unit.status)) errors.push(`${unit.coverage_id}: unfinished unit`);
    for (const check of unit.checks) {
      if (check.method === 'observation') checkObservation(check, config, unit.coverage_id, errors);
      else if ('live' in check || 'local_execution' in check) errors.push(`${unit.coverage_id}: execution flags require an observation`);
    }
  }
  for (const record of findings) {
    for (const item of record.evidence) {
      if (item.kind === 'observation') checkObservation(item, config, record.fingerprint, errors);
    }
    if (meta.run_status === 'complete' && record.carried_forward) errors.push(`${record.fingerprint}: prior record still needs review`);
    if (meta.run_status !== 'complete' || meta.path !== 'thorough') continue;
    const required = meta.profile === 'deep' || record.severity?.level === 'high' || record.severity?.base_level === 'high'
      || (meta.profile === 'standard' && record.verdict === 'needs_validation');
    if (required && !record.verified_by) errors.push(`${record.fingerprint}: verification missing`);
    if (meta.profile === 'standard' && !required) {
      const sample = sampleByUnit.get(record.scope.unit) || { total: 0, reviewed: 0 };
      sample.total++;
      if (record.verified_by) sample.reviewed++;
      sampleByUnit.set(record.scope.unit, sample);
    }
  }
  for (const [unit, sample] of sampleByUnit) {
    if (sample.reviewed < Math.min(sample.total, 5)) errors.push(`${unit}: insufficient standard verification sample`);
  }
  return errors;
}

/** @param {string[]} argv */
function runControls([command, input, output, ...extra]) {
  if (!input || extra.length || (command === 'migrate-config' ? !output : output)) {
    throw new Error('Usage: pqm.cjs brief <config> | validate-run <directory> | migrate-config <legacy-config> <output>');
  }
  if (command === 'migrate-config') {
    if (fs.existsSync(output)) throw new Error('Choose a new output file for the migrated config');
    writeJson(output, migrateConfig(readJson(input)));
  } else if (command === 'brief') {
    process.stdout.write(encodeJson(buildBriefs(checkConfig(readJson(input)))));
  } else {
    const load = (name) => readJson(path.join(input, name + '.json'));
    const meta = load('run-metadata');
    const errors = validateRun(load('run-config'), meta, load('coverage-ledger'), load('findings'));
    for (const name of ['missed', 'uncovered', 'merge-conflicts', 'cbom', 'diff']) {
      if (fs.existsSync(path.join(input, name + '.json'))) findPrivateKeys(load(name), name, errors);
    }
    if (meta?.run_status === 'complete' && fs.existsSync(path.join(input, 'merge-conflicts.json'))) errors.push('Resolve outstanding merge conflicts');
    if (errors.length) {
      console.error(errors.slice(0, 100).join('\n'));
      return 1;
    }
    console.log('Recorded audit scope and execution controls validated.');
  }
  return 0;
}

module.exports = { buildBriefs, checkConfig, migrateConfig, runControls, validateRun };
