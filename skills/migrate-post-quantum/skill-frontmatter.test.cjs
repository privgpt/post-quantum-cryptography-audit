'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

function frontmatter() {
  const text = fs.readFileSync(path.join(__dirname, 'SKILL.md'), 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(match, 'SKILL.md starts with a frontmatter block');
  return match[1].split('\n');
}

test('SKILL.md frontmatter is plain YAML that skill installers accept', () => {
  const lines = frontmatter();
  const fields = {};
  for (const line of lines) {
    const match = /^([a-z-]+): (.*)$/.exec(line);
    assert.ok(match, `not a simple "key: value" line: ${line.slice(0, 60)}`);
    fields[match[1]] = match[2];
  }
  assert.equal(fields.name, path.basename(__dirname));
  assert.ok(fields.description && fields.description.length <= 1024, 'description is 1 to 1024 characters');
  for (const [key, value] of Object.entries(fields)) {
    // An unquoted YAML value may not contain ": " or " #"; strict parsers reject the first and truncate at the second.
    assert.ok(!/: | #/.test(value), `${key} contains ": " or " #", which breaks an unquoted YAML value`);
    assert.ok(!/^["'>|[{&*!%@`?:-]/.test(value), `${key} starts with a character that has a YAML meaning`);
    assert.ok(!/^(true|false|yes|no|on|off|null|~|[-+]?(\d[\d_]*\.?\d*|\.\d+)(e[-+]?\d+)?|0x[\da-f]+|0o[0-7]+|[-+]?\.(inf|nan))$/i.test(value), `${key} would be read as a boolean, null or number, not text`);
  }
});
