#!/usr/bin/env node
'use strict';

/**
 * Exports findings.json as a CycloneDX 1.6 Cryptography Bill of Materials.
 *
 *   node export-cbom.cjs <findings.json> --out <cbom.json> [--name <system name>]
 *
 * Active confirmed records become cryptographic-asset components, one per distinct
 * algorithm, with every place it is used listed under evidence.occurrences.
 * Vendor records are also listed as services. Remediated and unconfirmed
 * records are left out: a CBOM states what is known.
 */

const crypto = require('crypto');
const path = require('path');
const { parseArgs, readJson, runCli, writeJson } = require('./pqm-lib.cjs');
const { validateFindings } = require('./validate-findings.cjs');

const PRIMITIVE = {
  signature: 'signature',
  key_exchange: 'key-agree',
  public_key_encryption: 'pke',
  encryption_at_rest: 'pke',
  symmetric_encryption: 'block-cipher',
  hash: 'hash',
  mac: 'mac',
  other: 'other',
};

const CRYPTO_FUNCTIONS = {
  signature: ['sign', 'verify'],
  key_exchange: ['keygen'],
  public_key_encryption: ['encrypt', 'decrypt'],
  encryption_at_rest: ['encrypt', 'decrypt'],
  symmetric_encryption: ['encrypt', 'decrypt'],
  hash: ['digest'],
  mac: ['tag'],
  other: ['other'],
};

// NIST security categories stated in FIPS 203 and FIPS 204.
/** @type {Array<[RegExp, number]>} */
const PQ_LEVELS = [
  [/ML-?KEM-?512/i, 1],
  [/ML-?KEM-?768/i, 3],
  [/ML-?KEM-?1024/i, 5],
  [/ML-?DSA-?44/i, 2],
  [/ML-?DSA-?65/i, 3],
  [/ML-?DSA-?87/i, 5],
];

function primitiveFor(asset) {
  if (asset.family === 'ML-KEM') return 'kem';
  if (asset.family === 'hybrid' && asset.function === 'key_exchange') return 'combiner';
  if (asset.family === 'symmetric' && asset.function === 'encryption_at_rest') return 'block-cipher';
  return PRIMITIVE[asset.function] || 'unknown';
}

function quantumLevel(asset) {
  if (asset.quantum_status === 'vulnerable') return 0;
  // A hybrid's level depends on its combiner; state one only for a pure FIPS parameter set.
  if (asset.family !== 'ML-KEM' && asset.family !== 'ML-DSA') return undefined;
  const text = `${asset.algorithm} ${asset.parameters || ''}`;
  const hit = PQ_LEVELS.find(([re]) => re.test(text));
  return hit ? hit[1] : undefined;
}

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The readable prefix alone loses case and punctuation. Hash the original tuple.
function reference(parts) {
  const digest = crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
  return `${slug(parts.join('-')).slice(0, 80)}-${digest.slice(0, 24)}`;
}

function occurrence(record, item) {
  const prefix = record.scope.kind === 'repository' && !item.repository ? record.scope.name : item.repository;
  const location = item.kind === 'source' || item.kind === 'config' ? [prefix, item.ref].filter(Boolean).join(':') : item.ref;
  const result = { location };
  if (item.line) result.line = item.line;
  result.additionalContext = `${record.fingerprint}: ${item.description}`;
  return result;
}

function exportCbom(findings, options = {}) {
  const allConfirmed = findings.filter((record) => record.verdict === 'confirmed');
  const confirmed = allConfirmed.filter((record) => record.remediation_status !== 'remediated');
  const components = new Map();
  for (const record of confirmed) {
    const { asset } = record;
    const identity = [asset.family, asset.algorithm, asset.parameters || '', asset.key_bits ?? null, asset.function];
    const key = JSON.stringify(identity);
    let component = components.get(key);
    if (!component) {
      const algorithmProperties = { primitive: primitiveFor(asset), cryptoFunctions: CRYPTO_FUNCTIONS[asset.function] || ['unknown'] };
      if (asset.parameters) algorithmProperties.parameterSetIdentifier = asset.parameters;
      const level = quantumLevel(asset);
      if (level !== undefined) algorithmProperties.nistQuantumSecurityLevel = level;
      component = {
        type: 'cryptographic-asset',
        'bom-ref': `crypto/algorithm/${reference(identity)}`,
        name: asset.algorithm,
        cryptoProperties: { assetType: 'algorithm', algorithmProperties },
        evidence: { occurrences: [] },
        properties: [
          { name: 'migrate-post-quantum:family', value: asset.family },
          { name: 'migrate-post-quantum:quantum-status', value: asset.quantum_status },
        ],
      };
      components.set(key, component);
    }
    for (const item of record.evidence) component.evidence.occurrences.push(occurrence(record, item));
    component.properties.push(
      { name: 'migrate-post-quantum:fingerprint', value: record.fingerprint },
      { name: `migrate-post-quantum:severity:${record.fingerprint}`, value: record.severity.level },
    );
    component.properties.push({ name: `migrate-post-quantum:evidence-level:${record.fingerprint}`, value: record.evidence_level });
    if (asset.key_bits) component.properties.push({ name: `migrate-post-quantum:key-bits:${record.fingerprint}`, value: String(asset.key_bits) });
    if (record.blast_radius) component.properties.push({ name: `migrate-post-quantum:blast-radius:${record.fingerprint}`, value: record.blast_radius.reach });
    if (asset.protocol) component.properties.push({ name: `migrate-post-quantum:protocol:${record.fingerprint}`, value: asset.protocol });
  }

  const services = new Map();
  for (const record of confirmed.filter((item) => item.scope.kind === 'vendor')) {
    const ref = `vendor/${reference([record.scope.name])}`;
    const service = services.get(ref) || { 'bom-ref': ref, name: record.scope.name, properties: [] };
    service.properties.push({ name: 'migrate-post-quantum:fingerprint', value: record.fingerprint });
    services.set(ref, service);
  }

  const bom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    serialNumber: options.serialNumber || `urn:uuid:${crypto.randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: options.timestamp || new Date().toISOString(),
      tools: { components: [{ type: 'application', name: 'migrate-post-quantum' }] },
      component: { type: 'application', 'bom-ref': 'audited-system', name: options.name || 'audited system' },
      properties: [
        { name: 'migrate-post-quantum:confirmed-records', value: String(confirmed.length) },
        { name: 'migrate-post-quantum:omitted-unconfirmed-records', value: String(findings.length - allConfirmed.length) },
        { name: 'migrate-post-quantum:omitted-remediated-records', value: String(allConfirmed.length - confirmed.length) },
      ],
    },
    components: [...components.values()].sort((a, b) => (a['bom-ref'] < b['bom-ref'] ? -1 : 1)),
  };
  if (services.size > 0) bom.services = [...services.values()];
  const refs = [bom.metadata.component, ...bom.components, ...services.values()].map((item) => item['bom-ref']);
  if (new Set(refs).size !== refs.length) throw new Error('Duplicate CycloneDX bom-ref');
  return bom;
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv, ['out', 'name']);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (args.positional.length !== 1 || !args.flags.out) {
    console.error('Usage: node export-cbom.cjs <findings.json> --out <cbom.json> [--name <system name>]');
    return 2;
  }
  let findings;
  try {
    findings = readJson(path.resolve(args.positional[0]));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  const errors = validateFindings(findings);
  if (errors.length > 0) {
    console.error(`findings are not valid (${errors.length} error(s)); run validate-findings.cjs first`);
    return 1;
  }
  const bom = exportCbom(findings, { name: args.flags.name });
  const out = path.resolve(args.flags.out);
  writeJson(out, bom);
  console.log(`${out}: ${bom.components.length} cryptographic asset(s) from ${bom.metadata.properties[0].value} confirmed record(s)`);
  return 0;
}

if (require.main === module) runCli(main);

module.exports = { main, exportCbom };
