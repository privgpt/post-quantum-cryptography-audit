'use strict';

// Shared record builders for the script tests.

function confirmed(overrides = {}) {
  return {
    fingerprint: 'repo:api:jwt-signing:RS256:src/auth/tokens.js',
    verdict: 'confirmed',
    title: 'Session tokens signed with RSA-2048',
    scope: { kind: 'repository', name: 'api', unit: 'repo/api' },
    asset: { family: 'RSA', algorithm: 'RSASSA-PKCS1-v1_5 with SHA-256', parameters: '2048-bit', key_bits: 2048, function: 'signature', protocol: 'JWT', quantum_status: 'vulnerable' },
    evidence: [{ kind: 'source', ref: 'src/auth/tokens.js', line: 12, description: "jwt.sign with algorithm 'RS256'" }],
    evidence_level: 'code',
    blast_radius: { reach: 'single_system', what_falls_next: [], stays_isolated: ['Other services issue their own tokens'], rationale: 'Only this API verifies these tokens.' },
    exposure: { harvest_now_decrypt_later: 'not_applicable', data_lifetime: 'short', key_lifetime: 'long', reachability: 'public', rationale: 'Tokens last one hour; the key is not rotated.' },
    control: 'first_party',
    severity: { level: 'medium', rationale: 'Signature use with a long-lived key.' },
    migration: { target: ['ML-DSA-65'], approach: 'add_pq_alongside_classical', steps: ['Make the algorithm configurable'], effort: 'medium', references: ['FIPS 204', 'RFC 9964'] },
    remediation_status: 'open',
    confidence: 'high',
    found_by: 'agent-repo-api',
    ...overrides,
  };
}

function needsValidation(overrides = {}) {
  return {
    fingerprint: 'vendor:examplemail:tls-key-exchange:api-endpoint',
    verdict: 'needs_validation',
    title: 'ExampleMail API key exchange is not established',
    scope: { kind: 'vendor', name: 'ExampleMail', unit: 'vendor/communications' },
    asset: { family: 'unknown', algorithm: 'unknown TLS key exchange', function: 'key_exchange', protocol: 'TLS', quantum_status: 'unknown' },
    evidence: [{ kind: 'source', ref: 'src/mail/client.js', line: 4, description: 'Client posts message bodies to the vendor API' }],
    blockers: ['Live observation was turned off for this run, and the vendor publishes no statement'],
    validation_plan: ['Send the vendor questionnaire', 'With live observation on, run one handshake offering X25519MLKEM768'],
    found_by: 'agent-vendors',
    ...overrides,
  };
}

function rejected(overrides = {}) {
  return {
    fingerprint: 'repo:api:hash:sha1:src/cache/key.js',
    verdict: 'rejected',
    title: 'SHA-1 used for cache keys',
    scope: { kind: 'repository', name: 'api', unit: 'repo/api' },
    evidence: [{ kind: 'source', ref: 'src/cache/key.js', line: 3, description: "createHash('sha1') over a URL" }],
    reason: 'Not a security use: the digest only names a cache entry.',
    found_by: 'agent-repo-api',
    ...overrides,
  };
}

function unit(overrides = {}) {
  return {
    coverage_id: 'repo/api',
    kind: 'repository',
    area: 'product',
    name: 'api',
    starting_points: ['.'],
    companions: ['CODEBASES.md'],
    status: 'planned',
    agent_id: null,
    reviewed: [],
    checks: [],
    result_fingerprints: [],
    unresolved: [],
    ...overrides,
  };
}

function unitResult(overrides = {}) {
  return {
    unit_result_version: 1,
    agent_id: 'agent-repo-api',
    units: [
      {
        coverage_id: 'repo/api',
        disposition: 'covered',
        reviewed: ['src/auth/tokens.js'],
        checks: [{ method: 'source', description: 'Read every scanner candidate in src/', result: 'One RSA signing use' }],
        unresolved: [],
      },
    ],
    findings: [confirmed()],
    uncovered: [],
    ...overrides,
  };
}

module.exports = { confirmed, needsValidation, rejected, unit, unitResult };
