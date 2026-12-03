'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { applyThreatProfile } = require('./apply-threat-profile.cjs');
const { validateFindings } = require('./validate-findings.cjs');
const { confirmed, needsValidation } = require('./test-fixtures.cjs');

const exchange = () =>
  confirmed({
    fingerprint: 'system:edge:tls-key-exchange:X25519:lb',
    asset: { family: 'X25519', algorithm: 'X25519', key_bits: 256, function: 'key_exchange', protocol: 'TLS 1.3', quantum_status: 'vulnerable' },
    exposure: { harvest_now_decrypt_later: 'yes', data_lifetime: 'medium', rationale: 'Public endpoint' },
    severity: { level: 'high', rationale: 'Main traffic.' },
  });

test('accelerated leaves the bands as they are', () => {
  const findings = [confirmed({ severity: { level: 'high', rationale: 'Trust anchor.' } }), confirmed({ fingerprint: 'repo:api:b' }), exchange()];
  assert.equal(applyThreatProfile(findings, 'accelerated'), 0);
  assert.deepEqual(findings.map((r) => r.severity.level), ['high', 'medium', 'high']);
});

test('harvest-first lowers high signatures to medium, once, and nothing else', () => {
  const root = confirmed({ severity: { level: 'high', rationale: 'Trust anchor.' } });
  const medium = confirmed({ fingerprint: 'repo:api:b' });
  const low = confirmed({ fingerprint: 'repo:api:c', severity: { level: 'low', rationale: 'Short-lived.' } });
  const findings = [root, medium, low, exchange(), needsValidation()];
  assert.equal(applyThreatProfile(findings, 'harvest-first'), 1);
  assert.deepEqual(findings.map((r) => r.severity && r.severity.level), ['medium', 'medium', 'low', 'high', undefined]);
  assert.equal(root.severity.base_level, 'high');
  assert.equal(root.severity.adjusted_by_threat_profile, true);
  assert.equal(root.severity.rationale, 'Trust anchor.');
  assert.equal(medium.severity.adjusted_by_threat_profile, undefined);
  assert.equal(applyThreatProfile(findings, 'harvest-first'), 0);
  assert.deepEqual(validateFindings(findings), []);
});
