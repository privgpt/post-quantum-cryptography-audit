#!/usr/bin/env node
'use strict';

/**
 * Merges unit-result.json files from many agents into one findings.json and,
 * with --ledger, records each unit's outcome in coverage-ledger.json.
 *
 *   node merge-findings.cjs <units-dir | unit-result.json ...> --out <findings.json>
 *        [--ledger <coverage-ledger.json>] [--prior <findings.json>]
 *
 * A directory is searched for <dir>/<unit>/unit-result.json and
 * <dir>/unit-result.json. The same fingerprint from two agents becomes one
 * record with both evidence lists. Two agents that disagree about the same
 * fingerprint produce a conflict: it is written to merge-conflicts.json next
 * to the output, left out of findings.json, and the exit code is 3.
 *
 * Exit 0 merged, 1 invalid input, 2 usage or read error, 3 merged with conflicts.
 */

const fs = require('fs');
const path = require('path');
const { writeJsonFiles, parseArgs, readJson, runCli } = require('./pqm-lib.cjs');
const { evidenceLevel, validateFindings, validateUnitResult } = require('./validate-findings.cjs');
const { validateLedger } = require('./validate-coverage-ledger.cjs');

function collectFiles(inputs) {
  const files = [];
  for (const input of inputs) {
    const full = path.resolve(input);
    const stat = fs.statSync(full);
    if (stat.isFile()) {
      files.push(full);
      continue;
    }
    const direct = path.join(full, 'unit-result.json');
    if (fs.existsSync(direct)) files.push(direct);
    for (const entry of fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const nested = path.join(full, entry.name, 'unit-result.json');
      if (fs.existsSync(nested)) files.push(nested);
    }
  }
  return [...new Set(files)];
}

const evidenceKey = (item) => JSON.stringify(item, Object.keys(item).sort());

function sameClassification(a, b) {
  if (a.verdict !== b.verdict) return false;
  const left = a.asset || {};
  const right = b.asset || {};
  return ['family', 'algorithm', 'parameters', 'key_bits', 'function', 'quantum_status'].every((key) => left[key] === right[key]);
}

function mergeInto(base, extra) {
  const seen = new Set(base.evidence.map(evidenceKey));
  for (const item of extra.evidence || []) {
    if (!seen.has(evidenceKey(item))) {
      base.evidence.push(item);
      seen.add(evidenceKey(item));
    }
  }
  if (base.verdict !== 'rejected' && (base.evidence_level || extra.evidence_level)) {
    base.evidence_level = evidenceLevel(base.evidence);
  }
  const others = new Set(base.also_found_by || []);
  for (const agent of [extra.found_by, ...(extra.also_found_by || [])]) {
    if (agent && agent !== base.found_by) others.add(agent);
  }
  if (others.size > 0) base.also_found_by = [...others].sort();
  const related = new Set([...(base.related || []), ...(extra.related || [])]);
  if (related.size > 0) base.related = [...related].sort();
}

function merge(results, prior = []) {
  const byFingerprint = new Map();
  const conflicts = [];
  const conflicted = new Set();
  const add = (record, source) => {
    const fp = record.fingerprint;
    if (conflicted.has(fp)) {
      conflicts.find((c) => c.fingerprint === fp).records.push({ source, record });
      return;
    }
    const existing = byFingerprint.get(fp);
    if (!existing) {
      byFingerprint.set(fp, { record: structuredClone(record), source });
    } else if (sameClassification(existing.record, record)
        && existing.record.severity?.level === record.severity?.level
        && existing.record.provisional_band === record.provisional_band
        && existing.record.remediation_status === record.remediation_status) {
      mergeInto(existing.record, record);
    } else {
      conflicted.add(fp);
      byFingerprint.delete(fp);
      conflicts.push({
        fingerprint: fp,
        reason: 'agents disagree on verdict, asset, severity or remediation status',
        records: [{ source: existing.source, record: existing.record }, { source, record }],
      });
    }
  };
  // Choose the same primary source regardless of CLI argument order.
  const ordered = [...results].sort((a, b) => a.file.localeCompare(b.file));
  for (const { file, result } of ordered) for (const record of result.findings) add(record, file);
  // Keep ongoing work. A new open observation supersedes a prior verified fix.
  // Flag inherited records for the parent to check before declaring completion.
  for (const record of prior) {
    const current = byFingerprint.get(record.fingerprint);
    if (current) {
      const fresh = current.record;
      if (fresh.remediation_status === 'open' && record.remediation_status && record.remediation_status !== 'remediated' && sameClassification(fresh, record)) {
        fresh.remediation_status = record.remediation_status;
        if (record.remediation_evidence) fresh.remediation_evidence = record.remediation_evidence;
      }
    } else if (!conflicted.has(record.fingerprint)) {
      byFingerprint.set(record.fingerprint, { record: { ...structuredClone(record), carried_forward: true }, source: 'prior' });
    }
  }
  const findings = [...byFingerprint.values()].map((entry) => entry.record).sort((a, b) => (a.fingerprint < b.fingerprint ? -1 : 1));
  const uncovered = ordered.flatMap(({ file, result }) => (result.uncovered || []).map((item) => ({ ...item, reported_by: result.agent_id, source: file })));
  return { findings, conflicts, uncovered };
}

function updateLedger(ledger, results, findings) {
  const byId = new Map(ledger.map((unit) => [unit.coverage_id, unit]));
  const errors = [];
  const fingerprintsByUnit = new Map();
  for (const record of findings) {
    const list = fingerprintsByUnit.get(record.scope.unit) || [];
    list.push(record.fingerprint);
    fingerprintsByUnit.set(record.scope.unit, list);
  }
  for (const { file, result } of results) {
    for (const outcome of result.units) {
      const unit = byId.get(outcome.coverage_id);
      if (!unit) {
        errors.push(`${file}: coverage_id ${outcome.coverage_id} is not in the ledger; add the unit before merging`);
        continue;
      }
      if (unit.agent_id && unit.agent_id !== result.agent_id) {
        errors.push(`${file}: unit ${outcome.coverage_id} is assigned to ${unit.agent_id}, not ${result.agent_id}`);
        continue;
      }
      unit.status = outcome.disposition;
      unit.agent_id = result.agent_id;
      unit.reviewed = outcome.reviewed || [];
      unit.checks = outcome.checks || [];
      unit.unresolved = outcome.unresolved || [];
    }
  }
  // Recomputed, not accumulated: a re-run unit may have dropped or renamed records.
  for (const unit of ledger) unit.result_fingerprints = [...new Set(fingerprintsByUnit.get(unit.coverage_id) || [])].sort();
  return errors;
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv, ['out', 'ledger', 'prior']);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (args.positional.length === 0 || !args.flags.out) {
    console.error('Usage: node merge-findings.cjs <units-dir | unit-result.json ...> --out <findings.json> [--ledger <coverage-ledger.json>] [--prior <findings.json>]');
    return 2;
  }
  let files;
  let results;
  let prior = [];
  let ledger;
  try {
    files = collectFiles(args.positional);
    results = files.map((file) => ({ file, result: readJson(file) }));
    if (args.flags.prior) prior = readJson(path.resolve(args.flags.prior));
    if (args.flags.ledger) ledger = readJson(path.resolve(args.flags.ledger));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (files.length === 0) {
    console.error('No unit-result.json files found.');
    return 2;
  }
  const inputErrors = [];
  if (args.flags.ledger) inputErrors.push(...validateLedger(ledger));
  for (const { file, result } of results) {
    for (const message of validateUnitResult(result)) inputErrors.push(`${file}: ${message}`);
  }
  for (const message of validateFindings(prior, 'prior')) inputErrors.push(message);
  if (inputErrors.length > 0) {
    console.error(`${inputErrors.length} error(s) in the inputs; nothing written`);
    for (const message of inputErrors.slice(0, 100)) console.error(`  - ${message}`);
    return 1;
  }

  const { findings, conflicts, uncovered } = merge(results, prior);
  const mergedErrors = validateFindings(findings);
  if (mergedErrors.length) {
    console.error('Merged findings are invalid. Nothing written.', ...mergedErrors.slice(0, 10));
    return 1;
  }
  const out = path.resolve(args.flags.out);
  const outDir = path.dirname(out);

  if (ledger) {
    const ledgerErrors = updateLedger(ledger, results, findings);
    ledgerErrors.push(...validateLedger(ledger, findings));
    if (ledgerErrors.length > 0) {
      console.error(`${ledgerErrors.length} ledger error(s); nothing written`);
      for (const message of ledgerErrors.slice(0, 100)) console.error(`  - ${message}`);
      return 1;
    }
  }

  const conflictFile = path.join(outDir, 'merge-conflicts.json');
  const uncoveredFile = path.join(outDir, 'uncovered.json');
  /** @type {Array<[string, unknown]>} */
  const outputs = [[out, findings], [uncoveredFile, uncovered]];
  if (ledger) outputs.push([args.flags.ledger, ledger]);
  if (conflicts.length) outputs.push([conflictFile, conflicts]);
  else if (outputs.some(([file]) => path.resolve(file) === conflictFile)) throw new Error('Reserved conflict output path');
  writeJsonFiles(outputs);
  if (!conflicts.length) fs.rmSync(conflictFile, { force: true });
  console.log(`Merged ${files.length} unit result(s) into ${out}: ${findings.length} record(s), ${uncovered.length} uncovered item(s), ${conflicts.length} conflict(s).`);
  if (conflicts.length > 0) {
    console.error(`Conflicts written to ${conflictFile}. Settle each one with a fresh verifier, then re-run the merge.`);
    return 3;
  }
  return 0;
}

if (require.main === module) runCli(main);

module.exports = { main, merge, updateLedger };
