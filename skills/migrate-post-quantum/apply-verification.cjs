#!/usr/bin/env node
'use strict';

/**
 * Applies verifier results to findings.json, in place (Phase 4, step 1).
 *
 *   node apply-verification.cjs <findings.json> <verification-dir | verifier.json ...>
 *
 * Every verifier file is checked first. If any file is malformed, or two
 * verifiers decide differently about one record, nothing is written.
 *   verified: sets verified_by.
 *   replace:  substitutes the verifier's record and sets verified_by.
 *   reject:   turns the record into a rejected record with the verifier's reason.
 * Items the verifiers list under "missed" are written to missed.json next to
 * findings.json. Exit 0 applied, 1 invalid input, 2 usage or read error.
 */

const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const { AGENT_ID, findPrivateKeys, isAuthor, writeJsonFiles, parseArgs, readJson, runCli } = require('./pqm-lib.cjs');
const { validateFindings } = require('./validate-findings.cjs');

const DECISIONS = new Set(['verified', 'replace', 'reject']);
const SEVERE = new Set(['high']);

function validateVerifierResult(result, findingsByFingerprint) {
  const errors = [];
  findPrivateKeys(result, 'verification', errors);
  if (errors.length) return errors;
  if (!result || typeof result !== 'object' || Array.isArray(result)) return ['expected an object'];
  if (typeof result.verifier_id !== 'string' || !AGENT_ID.test(result.verifier_id)) errors.push('"verifier_id" must match ^[a-z0-9][a-z0-9_-]{0,63}$');
  if (!Array.isArray(result.results)) return [...errors, '"results" must be an array'];
  const seen = new Set();
  result.results.forEach((entry, i) => {
    const at = `results[${i}]`;
    if (!entry || typeof entry.fingerprint !== 'string') return errors.push(`${at}: needs "fingerprint"`);
    const record = findingsByFingerprint.get(entry.fingerprint);
    if (!record) errors.push(`${at}: fingerprint ${entry.fingerprint} is not in findings`);
    else if (isAuthor(record, result.verifier_id)) errors.push(`${at}: ${result.verifier_id} wrote this record and cannot verify it`);
    if (seen.has(entry.fingerprint)) errors.push(`${at}: fingerprint ${entry.fingerprint} appears twice`);
    seen.add(entry.fingerprint);
    if (!DECISIONS.has(entry.decision)) return errors.push(`${at}: "decision" must be verified, replace or reject`);
    if (entry.decision !== 'verified' && (typeof entry.reason !== 'string' || !entry.reason.trim())) errors.push(`${at}: a ${entry.decision} decision needs "reason"`);
    if (entry.decision === 'replace') {
      if (!entry.record || typeof entry.record !== 'object') errors.push(`${at}: a replace decision needs the complete corrected "record"`);
      else for (const message of validateFindings([{ ...entry.record, verified_by: result.verifier_id }], `${at}.record`)) errors.push(message);
    }
    return undefined;
  });
  if (result.missed !== undefined && !Array.isArray(result.missed)) errors.push('"missed" must be an array');
  (Array.isArray(result.missed) ? result.missed : []).forEach((item, i) => {
    if (!item || !item.unit || !item.where || !item.what) errors.push(`missed[${i}]: needs "unit", "where" and "what"`);
  });
  return errors;
}

function toRejected(record, reason, verifierId) {
  const rejected = {
    fingerprint: record.fingerprint,
    verdict: 'rejected',
    title: record.title,
    scope: record.scope,
    evidence: record.evidence,
    reason,
    found_by: record.found_by,
    verified_by: verifierId,
  };
  if (record.also_found_by) rejected.also_found_by = record.also_found_by;
  return rejected;
}

function applyVerification(findings, verifierResults) {
  const byFingerprint = new Map(findings.map((record) => [record.fingerprint, structuredClone(record)]));
  const errors = [];
  for (const { file, result } of verifierResults) {
    for (const message of validateVerifierResult(result, byFingerprint)) errors.push(`${file}: ${message}`);
  }
  if (errors.length) return { errors };
  const decided = new Map();
  const destinations = new Set(byFingerprint.keys());
  const renamed = new Map();
  const ordered = [...verifierResults].sort((a, b) => a.result.verifier_id.localeCompare(b.result.verifier_id));
  for (const { file, result } of ordered) {
    for (const entry of result.results) {
      const earlier = decided.get(entry.fingerprint);
      if (earlier && earlier.entry.decision !== entry.decision) {
        errors.push(`${entry.fingerprint}: ${earlier.file} says ${earlier.entry.decision} and ${file} says ${entry.decision}; settle it with one fresh verifier`);
      } else if (earlier && entry.decision === 'replace' && !isDeepStrictEqual(earlier.entry.record, entry.record)) {
        errors.push(`${entry.fingerprint}: conflicting replacements from ${earlier.file} and ${file}; settle it with one fresh verifier`);
      } else if (!earlier) {
        if (entry.decision === 'replace') {
          const original = byFingerprint.get(entry.fingerprint);
          if (entry.record.found_by !== original.found_by) errors.push(`${entry.fingerprint}: replacement changed found_by`);
          const target = entry.record.fingerprint;
          if (target !== entry.fingerprint) {
            if (destinations.has(target)) errors.push(`${entry.fingerprint}: fingerprint collision at ${target}`);
            destinations.add(target);
            renamed.set(entry.fingerprint, target);
          }
        }
        decided.set(entry.fingerprint, { file, entry, verifierId: result.verifier_id });
      }
    }
  }
  if (errors.length > 0) return { errors };

  const counts = { verified: 0, replace: 0, reject: 0 };
  const secondCheck = [];
  for (const [fingerprint, { entry, verifierId }] of decided) {
    const record = byFingerprint.get(fingerprint);
    counts[entry.decision] += 1;
    let next;
    if (entry.decision === 'verified') next = { ...record, verified_by: verifierId };
    else if (entry.decision === 'reject') next = toRejected(record, entry.reason, verifierId);
    else {
      next = { ...entry.record, verified_by: verifierId };
      const contributors = new Set([...(record.also_found_by || []), ...(next.also_found_by || [])]);
      if (contributors.size) next.also_found_by = [...contributors].sort();
      const before = record.asset || {};
      const after = next.asset || {};
      const raised = next.severity && SEVERE.has(next.severity.level) && !(record.severity && SEVERE.has(record.severity.level));
      if (raised || before.family !== after.family || before.function !== after.function) secondCheck.push(next.fingerprint);
    }
    byFingerprint.delete(fingerprint);
    byFingerprint.set(next.fingerprint, next);
  }
  const updated = [...byFingerprint.values()].sort((a, b) => (a.fingerprint < b.fingerprint ? -1 : 1));
  for (const record of updated) {
    if (record.related) record.related = [...new Set(record.related.map((fp) => renamed.get(fp) || fp))];
  }
  const after = validateFindings(updated);
  if (after.length > 0) return { errors: after };
  const missed = ordered.flatMap(({ result }) => (result.missed || []).map((item) => ({ ...item, reported_by: result.verifier_id })));
  return { errors: [], findings: updated, counts, secondCheck, missed };
}

function collect(inputs) {
  const files = [];
  for (const input of inputs) {
    const full = path.resolve(input);
    if (fs.statSync(full).isDirectory()) {
      for (const name of fs.readdirSync(full).sort()) if (name.endsWith('.json')) files.push(path.join(full, name));
    } else files.push(full);
  }
  return files;
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (args.positional.length < 2) {
    console.error('Usage: node apply-verification.cjs <findings.json> <verification-dir | verifier.json ...>');
    return 2;
  }
  const file = path.resolve(args.positional[0]);
  let findings;
  let verifierResults;
  try {
    findings = readJson(file);
    verifierResults = collect(args.positional.slice(1)).map((name) => ({ file: name, result: readJson(name) }));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (verifierResults.length === 0) {
    console.error('No verifier result files found.');
    return 2;
  }
  const before = validateFindings(findings);
  if (before.length > 0) {
    console.error(`${file} is not valid; run validate-findings.cjs first`);
    return 1;
  }
  const outcome = applyVerification(findings, verifierResults);
  if (outcome.errors.length > 0) {
    console.error(`${outcome.errors.length} error(s); nothing written. Give a malformed batch to a new verifier instead of repairing it.`);
    for (const message of outcome.errors.slice(0, 100)) console.error(`  - ${message}`);
    return 1;
  }
  writeJsonFiles([
    [file, outcome.findings],
    [path.join(path.dirname(file), 'missed.json'), outcome.missed],
  ]);
  const unverified = outcome.findings.filter((record) => !record.verified_by).length;
  console.log(`${file}: ${outcome.counts.verified} verified, ${outcome.counts.replace} replaced, ${outcome.counts.reject} rejected; ${unverified} record(s) without verified_by; ${outcome.missed.length} missed item(s) in missed.json`);
  if (outcome.secondCheck.length > 0) {
    console.log('Replacements that changed family or function, or raised severity to high. Give these to a second fresh verifier:');
    for (const fingerprint of outcome.secondCheck) console.log(`  ${fingerprint}`);
  }
  return 0;
}

if (require.main === module) runCli(main);

module.exports = { main, applyVerification, validateVerifierResult };
