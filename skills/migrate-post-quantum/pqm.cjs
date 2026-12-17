#!/usr/bin/env node
'use strict';

const { runCli } = require('./pqm-lib.cjs');
const { runControls } = require('./run-config.cjs');

const scripts = [
  'scan-crypto', 'merge-findings', 'validate-findings', 'validate-coverage-ledger',
  'apply-verification', 'apply-threat-profile', 'export-cbom', 'diff-findings',
];
const controls = ['brief', 'validate-run', 'migrate-config'];

function main([command, ...args]) {
  if (scripts.includes(command)) return require('./' + command + '.cjs').main(args);
  if (controls.includes(command)) return runControls([command, ...args]);
  console.log('Usage: node pqm.cjs <command> [arguments]\n' + [...scripts, ...controls].join('\n'));
  return command && command !== '--help' ? 2 : 0;
}

if (require.main === module) runCli(main);
