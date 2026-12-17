'use strict';

const path = require('node:path');
const reference = require('./parcel-api.json');
const { readJson, encodeJson, runCli } = require('../skills/migrate-post-quantum/pqm-lib.cjs');
const { validateFindings } = require('../skills/migrate-post-quantum/validate-findings.cjs');

const ratio = (hits, total) => total ? hits / total : null;

// Match a reference only once. Score classification separately from detection.
function score(findings, areas, ranking) {
  const expected = reference.filter(([kind]) => areas.includes({
    repository: 'product', dependency: 'product', system: 'cloud_infrastructure', vendor: 'vendors',
  }[kind]));
  const candidates = findings.filter((r) => r.verdict !== 'rejected');
  const matched = new Map();
  for (const [kind, ref, line, family, role, verdict, level] of expected) {
    const record = candidates.find((r) => !matched.has(r.fingerprint) && r.scope.kind === kind
      && r.asset.function === role && r.evidence.some((e) => e.ref === ref && e.line === line));
    if (record) matched.set(record.fingerprint, {
      level, correct: record.asset.family === family && record.verdict === verdict
        && (record.severity?.level ?? record.provisional_band) === level,
    });
  }
  let pairs = 0;
  let ordered = 0;
  if (ranking !== undefined) {
    if (!Array.isArray(ranking) || ranking.length !== candidates.length || new Set(ranking).size !== candidates.length
      || !candidates.every((r) => ranking.includes(r.fingerprint))) throw new Error('Rank all non-rejected fingerprints exactly once');
    const levels = ranking.filter((fp) => matched.has(fp)).map((fp) => ['low', 'medium', 'high'].indexOf(matched.get(fp).level));
    for (const [i, level] of levels.entries()) {
      for (const next of levels.slice(i + 1)) {
        if (level === next) continue;
        pairs++;
        if (level > next) ordered++;
      }
    }
  }
  return {
    expected: expected.length, returned: candidates.length, matched: matched.size,
    precision: ratio(matched.size, candidates.length), recall: ratio(matched.size, expected.length),
    classification_accuracy: ratio([...matched.values()].filter((m) => m.correct).length, matched.size),
    cross_band_order_accuracy: ratio(ordered, pairs), comparable_pairs: pairs,
  };
}

function main([dir, rankingFile]) {
  const load = (name) => readJson(path.join(dir, name + '.json'));
  const findings = load('findings');
  if (validateFindings(findings).length) throw new Error('Invalid benchmark findings');
  const config = require('../skills/migrate-post-quantum/run-config.cjs').checkConfig(load('run-config'));
  const meta = load('run-metadata');
  const { model, prompt_version, runtime_seconds, tokens } = meta.benchmark || {};
  process.stdout.write(encodeJson({
    fixture: 'parcel-api', path: meta.path, profile: meta.profile, controls: config,
    model: model ?? null, prompt_version: prompt_version ?? null, runtime_seconds: runtime_seconds ?? null, tokens: tokens ?? null,
    ...score(findings, config.scope, rankingFile ? readJson(rankingFile) : undefined),
  }));
  return 0;
}

if (require.main === module) runCli(main);
module.exports = { score };
