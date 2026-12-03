#!/usr/bin/env node
'use strict';

/**
 * Applies the run's threat profile to findings.json, in place.
 *
 *   node apply-threat-profile.cjs <findings.json> --profile <accelerated|harvest-first>
 *
 * accelerated (default): nothing changes. The severity bands already rate the
 * long-lived signing keys and trust anchors that many parties pin as "high",
 * next to confidentiality.
 * harvest-first: a confirmed, vulnerable signature record at "high" becomes
 * "medium", so that only confidentiality uses are "high". The record keeps
 * its band in base_level and is marked adjusted_by_threat_profile.
 * Running the script twice changes nothing more.
 */

const fs = require('fs');
const path = require('path');
const { parseArgs, readJson } = require('./pqm-lib.cjs');
const { validateFindings } = require('./validate-findings.cjs');

function applyThreatProfile(findings, profile) {
  if (profile !== 'harvest-first') return 0;
  let changed = 0;
  for (const record of findings) {
    const eligible =
      record.verdict === 'confirmed' &&
      record.asset.quantum_status === 'vulnerable' &&
      record.asset.function === 'signature' &&
      !record.severity.adjusted_by_threat_profile &&
      record.severity.level === 'high';
    if (!eligible) continue;
    record.severity.base_level = 'high';
    record.severity.level = 'medium';
    record.severity.adjusted_by_threat_profile = true;
    changed += 1;
  }
  return changed;
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv, ['profile']);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  const profile = args.flags.profile;
  if (args.positional.length !== 1 || !['accelerated', 'harvest-first'].includes(profile)) {
    console.error('Usage: node apply-threat-profile.cjs <findings.json> --profile <accelerated|harvest-first>');
    return 2;
  }
  const file = path.resolve(args.positional[0]);
  let findings;
  try {
    findings = readJson(file);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (validateFindings(findings).length > 0) {
    console.error(`${file} is not valid; run validate-findings.cjs first`);
    return 1;
  }
  const changed = applyThreatProfile(findings, profile);
  if (changed > 0) fs.writeFileSync(file, `${JSON.stringify(findings, null, 2)}\n`);
  console.log(`${file}: threat profile ${profile}, ${changed} record(s) lowered`);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { applyThreatProfile };
