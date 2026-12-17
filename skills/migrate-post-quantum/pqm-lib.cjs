'use strict';

// Shared helpers for the migrate-post-quantum scripts. No dependencies.

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const SCHEMA_VERSION = 1;
const AREAS = ['product', 'build_and_release', 'cloud_infrastructure', 'corporate_systems', 'vendors'];
const CHECK_METHODS = new Set(['scanner', 'source', 'config', 'observation', 'document']);
const isAuthor = (record, id) => record.found_by === id || (Array.isArray(record.also_found_by) && record.also_found_by.includes(id));

const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const FINGERPRINT = /^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$/;
const AGENT_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const PRIVATE_KEY = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/;

function readJson(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile()) throw new Error(`${file}: not a regular file`);
  if (stat.size > MAX_INPUT_BYTES) throw new Error(`${file}: larger than ${MAX_INPUT_BYTES} bytes`);
  let text = fs.readFileSync(file, 'utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${file}: invalid JSON`);
  }
}

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

// Interprets the JSON Schema keywords used by findings-schema.json:
// type, enum, const, pattern, minLength, minimum, minItems, items,
// properties, required, additionalProperties.
function checkSchema(schema, value, where, errors) {
  const actual = typeOf(value);
  if (schema.type) {
    const allowed = [].concat(schema.type);
    const ok = allowed.includes(actual) || (actual === 'integer' && allowed.includes('number'));
    if (!ok) {
      errors.push(`${where}: expected ${allowed.join(' or ')}, got ${actual}`);
      return;
    }
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${where}: ${JSON.stringify(value)} is not one of ${schema.enum.join(', ')}`);
  }
  if ('const' in schema && value !== schema.const) {
    errors.push(`${where}: must be ${JSON.stringify(schema.const)}`);
  }
  if (actual === 'string') {
    if (schema.minLength !== undefined && value.trim().length < schema.minLength) {
      errors.push(`${where}: must not be empty`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${where}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
    }
  }
  if ((actual === 'integer' || actual === 'number') && schema.minimum !== undefined && value < schema.minimum) {
    errors.push(`${where}: must be at least ${schema.minimum}`);
  }
  if (actual === 'array') {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${where}: needs at least ${schema.minItems} item(s)`);
    }
    if (schema.items) value.forEach((item, i) => checkSchema(schema.items, item, `${where}[${i}]`, errors));
  }
  if (actual === 'object') {
    const props = schema.properties || {};
    for (const key of schema.required || []) {
      if (!(key in value)) errors.push(`${where}: missing "${key}"`);
    }
    for (const [key, child] of Object.entries(value)) {
      if (Object.hasOwn(props, key)) checkSchema(props[key], child, `${where}.${key}`, errors);
      else if (schema.additionalProperties === false) errors.push(`${where}: unknown field "${key}"`);
    }
  }
}

function findPrivateKeys(value, where, errors) {
  if (typeof value === 'string') {
    if (PRIVATE_KEY.test(value)) errors.push(`${where}: contains private key material; remove it and rotate the key`);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => findPrivateKeys(item, `${where}[${i}]`, errors));
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (PRIVATE_KEY.test(key)) errors.push(`${where}: field name contains private key material`);
      else findPrivateKeys(child, `${where}.${key}`, errors);
    }
  }
}

// All CLI JSON output passes the same check, including stdout and side files.
function encodeJson(value) {
  const errors = [];
  findPrivateKeys(value, 'output', errors);
  if (errors.length) throw new Error('Output contains private key material');
  return JSON.stringify(value, null, 2) + '\n';
}

/** Stage each file privately beside its destination before replacing any file.
 * Rename is atomic per file. A group of renames is not a transaction.
 * @param {Array<[string, unknown]>} entries
 */
function writeJsonFiles(entries) {
  const staged = new Map();
  try {
    for (const [file, value] of entries) {
      const destination = path.resolve(file);
      if (staged.has(destination)) throw new Error('Duplicate output path');
      const text = encodeJson(value);
      const tmp = path.join(path.dirname(destination), `.pqm-${randomUUID()}.tmp`);
      const fd = fs.openSync(tmp, 'wx', 0o600);
      staged.set(destination, tmp);
      try {
        fs.writeFileSync(fd, text);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
    }
    for (const [file, tmp] of staged) fs.renameSync(tmp, file);
  } finally {
    for (const tmp of staged.values()) fs.rmSync(tmp, { force: true });
  }
}

function writeJson(file, value) {
  writeJsonFiles([[file, value]]);
}

function runCli(main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

function isRelativePath(ref) {
  if (typeof ref !== 'string' || ref.length === 0) return false;
  if (ref.startsWith('/') || ref.startsWith('~') || /^[A-Za-z]:[\\/]/.test(ref)) return false;
  return !ref.split(/[\\/]/).includes('..');
}

function parseArgs(argv, valueFlags = [], switches = []) {
  const positional = [];
  const flags = Object.create(null);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (Object.hasOwn(flags, name)) throw new Error(`Duplicate option --${name}`);
    if (valueFlags.includes(name)) {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`--${name} needs a value`);
      flags[name] = argv[++i];
    } else {
      if (!switches.includes(name)) throw new Error(`Unknown option --${name}`);
      flags[name] = true;
    }
  }
  return { positional, flags };
}

module.exports = {
  AREAS,
  CHECK_METHODS,
  SCHEMA_VERSION,
  encodeJson,
  isAuthor,
  runCli,
  writeJson,
  writeJsonFiles,
  AGENT_ID,
  FINGERPRINT,
  PRIVATE_KEY,
  checkSchema,
  findPrivateKeys,
  isRelativePath,
  parseArgs,
  readJson,
  typeOf,
};
