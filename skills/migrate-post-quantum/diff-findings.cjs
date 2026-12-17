#!/usr/bin/env node
'use strict';

const path = require('path');
const { parseArgs, readJson, runCli, encodeJson, writeJson, SCHEMA_VERSION } = require('./pqm-lib.cjs');
const { validateFindings } = require('./validate-findings.cjs');

/** Compare stable fingerprints. Disappearance alone cannot prove a fix. */
function diffFindings(previous, current) {
  const remaining = new Map(previous.map((r) => [r.fingerprint, r]));
  const groups = {
    discovered: [], still_present: [], remediated: [], already_remediated: [],
    regressions: [], needs_validation: [], rejected: [], missing: [], carried_forward: [],
  };
  for (const record of current) {
    const fp = record.fingerprint;
    const before = remaining.get(fp);
    remaining.delete(fp);
    const wasFixed = before?.verdict === 'confirmed' && before.remediation_status === 'remediated';
    if (record.carried_forward) groups.carried_forward.push(fp);
    else if (record.verdict !== 'confirmed') groups[record.verdict].push(fp);
    else if (record.remediation_status === 'remediated') (wasFixed ? groups.already_remediated : groups.remediated).push(fp);
    else if (wasFixed) groups.regressions.push(fp);
    else if (before?.verdict === 'confirmed') groups.still_present.push(fp);
    else groups.discovered.push(fp);
  }
  groups.missing = [...remaining.keys()];
  const counts = {};
  for (const [name, items] of Object.entries(groups)) {
    items.sort();
    counts[name] = items.length;
  }
  return { schema_version: SCHEMA_VERSION, counts, groups };
}

function main(argv) {
  const { positional, flags } = parseArgs(argv, ['out']);
  if (positional.length !== 2) throw new Error('Usage: node diff-findings.cjs <previous.json> <current.json> [--out <diff.json>]');
  if (flags.out && positional.some((file) => path.resolve(file) === path.resolve(flags.out))) {
    throw new Error('Choose a diff output separate from both inventories');
  }
  const [previous, current] = positional.map(readJson);
  const errors = [...validateFindings(previous, 'previous'), ...validateFindings(current, 'current')];
  if (errors.length) {
    console.error(errors.slice(0, 10).join('\n'));
    return 1;
  }
  const diff = diffFindings(previous, current);
  if (flags.out) writeJson(flags.out, diff);
  else process.stdout.write(encodeJson(diff));
  return 0;
}

if (require.main === module) runCli(main);
module.exports = { main, diffFindings };
