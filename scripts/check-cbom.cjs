'use strict';

// Development only. Fetch public schemas, never upload the inventory.
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const { exportCbom } = require('../skills/migrate-post-quantum/export-cbom.cjs');
const { confirmed } = require('../skills/migrate-post-quantum/test-fixtures.cjs');
const sample = require('../examples/sample-output/cbom.json');

function schema(name, expected) {
  const url = 'https://raw.githubusercontent.com/CycloneDX/specification/1.6/schema/' + name + '.schema.json';
  const data = execFileSync('curl', ['--fail', '--silent', '--show-error', '--retry', '2', '--max-time', '30', url]);
  assert.equal(createHash('sha256').update(data).digest('hex'), expected, 'Unexpected schema content for ' + name);
  return JSON.parse(data.toString('utf8'));
}

const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
// These internationalized fields do not occur in the exporter's output.
ajv.addFormat('iri-reference', true);
ajv.addFormat('idn-email', true);
ajv.addSchema(schema('spdx', 'baa9d3bd1ed57b6751b0887edead6b5063ff53ff7429cf85d476c6c94af0166e'));
ajv.addSchema(schema('jsf-0.82', '8bae002c25e723db7ee1f26afde680ae1a2b1a8f6b4b4b0fd65dc3becb090aae'));
const validate = ajv.compile(schema('bom-1.6', '3e92dddbc30cf7f6a02b80f0942b1a4cfd4fb1c26f1dfc4310afa9d613cafb93'));
const assets = [
  ['ML-KEM', 'key_exchange'], ['hybrid', 'key_exchange'], ['symmetric', 'symmetric_encryption'],
  ['hash', 'hash'], ['symmetric', 'mac'], ['other', 'other'], ['RSA', 'encryption_at_rest'],
].map(([family, fn], i) => confirmed({
  fingerprint: 'vendor:sample:' + i,
  scope: { kind: 'vendor', name: 'Sample', unit: 'vendor/sample' },
  asset: { family, function: fn, algorithm: family },
}));
for (const bom of [sample, exportCbom(assets), exportCbom([])]) {
  assert.ok(validate(bom), ajv.errorsText(validate.errors));
}
console.log('Sample and generated CBOMs pass the CycloneDX 1.6 schema.');
