'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { exportCbom } = require('./export-cbom.cjs');
const { confirmed, needsValidation, rejected } = require('./test-fixtures.cjs');

const options = { serialNumber: 'urn:uuid:00000000-0000-4000-8000-000000000000', timestamp: '2026-12-03T00:00:00.000Z', name: 'example' };

test('exports confirmed records as CycloneDX 1.6 cryptographic assets', () => {
  const bom = exportCbom([confirmed(), needsValidation(), rejected()], options);
  assert.equal(bom.bomFormat, 'CycloneDX');
  assert.equal(bom.specVersion, '1.6');
  assert.equal(bom.components.length, 1);
  const [component] = bom.components;
  assert.equal(component.type, 'cryptographic-asset');
  assert.equal(component.cryptoProperties.assetType, 'algorithm');
  assert.deepEqual(component.cryptoProperties.algorithmProperties, {
    primitive: 'signature',
    cryptoFunctions: ['sign', 'verify'],
    parameterSetIdentifier: '2048-bit',
    nistQuantumSecurityLevel: 0,
  });
  assert.deepEqual(component.evidence.occurrences[0], {
    location: 'api:src/auth/tokens.js',
    line: 12,
    additionalContext: "repo:api:jwt-signing:RS256:src/auth/tokens.js: jwt.sign with algorithm 'RS256'",
  });
  assert.equal(bom.metadata.properties[1].value, '2');
});

test('groups uses of one algorithm and keeps every fingerprint', () => {
  const second = confirmed({ fingerprint: 'repo:web:jwt-signing:RS256:lib/token.js', scope: { kind: 'repository', name: 'web', unit: 'repo/web' } });
  const bom = exportCbom([confirmed(), second], options);
  assert.equal(bom.components.length, 1);
  assert.equal(bom.components[0].evidence.occurrences.length, 2);
  const fingerprints = bom.components[0].properties.filter((p) => p.name === 'migrate-post-quantum:fingerprint').map((p) => p.value);
  assert.deepEqual(fingerprints, [confirmed().fingerprint, second.fingerprint]);
});

test('maps post-quantum and hybrid assets and lists vendors as services', () => {
  const kem = confirmed({
    fingerprint: 'system:edge:tls:mlkem',
    scope: { kind: 'system', name: 'edge', unit: 'system/tls' },
    asset: { family: 'ML-KEM', algorithm: 'ML-KEM-768', function: 'key_exchange', quantum_status: 'post_quantum' },
    severity: { level: 'informational', rationale: 'Already post-quantum' },
  });
  const hybrid = confirmed({
    fingerprint: 'vendor:examplecdn:tls:hybrid',
    scope: { kind: 'vendor', name: 'Example CDN', unit: 'vendor/infrastructure' },
    asset: { family: 'hybrid', algorithm: 'X25519MLKEM768', function: 'key_exchange', protocol: 'TLS 1.3', quantum_status: 'hybrid' },
    evidence: [{ kind: 'observation', ref: 'cdn.example.com:443', description: 'Negotiated X25519MLKEM768', method: 'openssl s_client -groups X25519MLKEM768', observed_at: '2026-12-03', live: true }],
    evidence_level: 'live',
    severity: { level: 'informational', rationale: 'Already hybrid' },
  });
  const bom = exportCbom([kem, hybrid], options);
  const byName = Object.fromEntries(bom.components.map((c) => [c.name, c.cryptoProperties.algorithmProperties]));
  assert.equal(byName['ML-KEM-768'].primitive, 'kem');
  assert.equal(byName['ML-KEM-768'].nistQuantumSecurityLevel, 3);
  assert.equal(byName.X25519MLKEM768.primitive, 'combiner');
  assert.equal(byName.X25519MLKEM768.nistQuantumSecurityLevel, undefined);
  assert.deepEqual(bom.services.map((s) => s.name), ['Example CDN']);
  assert.equal(bom.components.find((c) => c.name === 'X25519MLKEM768').evidence.occurrences[0].location, 'cdn.example.com:443');
});

test('carries the evidence level and blast radius of each record', () => {
  const bom = exportCbom([confirmed()], options);
  const value = (name) => bom.components[0].properties.find((p) => p.name === `migrate-post-quantum:${name}:${confirmed().fingerprint}`).value;
  assert.equal(value('evidence-level'), 'code');
  assert.equal(value('blast-radius'), 'single_system');
});

test('keeps stable unique references for similar components and vendors, excluding historical uses', () => {
  const records = ['2048-bit', '2048 bit'].map((parameters, i) => confirmed({
    fingerprint: 'vendor:' + i, asset: { ...confirmed().asset, parameters },
    scope: { kind: 'vendor', name: i ? 'Example-CDN' : 'Example CDN', unit: 'vendor/cloud' },
  }));
  records.push(confirmed({ fingerprint: 'old', remediation_status: 'remediated', remediation_evidence: 'Removed' }));
  const bom = exportCbom(records, options);
  const refs = (value) => [...value.components, ...value.services].map((c) => c['bom-ref']).sort();
  assert.equal(new Set(refs(bom)).size, 4);
  assert.deepEqual(refs(bom), refs(exportCbom(records.reverse(), options)));
  assert.equal(bom.metadata.properties[2].value, '1');
  assert.ok(!JSON.stringify(bom).includes('"old"'));
});
