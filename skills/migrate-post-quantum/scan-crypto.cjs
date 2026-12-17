#!/usr/bin/env node
'use strict';

/**
 * First-pass scanner. Lists places in a directory tree that mention
 * cryptographic algorithms, libraries or configuration, so an agent knows
 * where to read. A match is a candidate location, never a finding: the agent
 * must read each one in context and classify it.
 *
 *   node scan-crypto.cjs <directory> [--out <candidates.json>]
 *        [--include-vendored] [--max-per-file <n>] [--max-file-bytes <n>]
 *        [--line-excerpts | --no-excerpts]
 *
 * It walks the working tree, including files git does not track. Files that
 * usually hold secrets (.env, *.tfvars, *.tfstate, private key files and
 * keystores) are reported by name and never opened. In other files a private
 * key block is reported by location only.
 *
 * By default a candidate's text is only the cryptographic term that matched
 * (for example "RS256" or "jsonwebtoken"), never the rest of the source line,
 * to limit how much source text reaches the output. --no-excerpts omits
 * even that. --line-excerpts is an opt-in for trees the user has said hold no
 * secrets: it adds the matched line, with long tokens and values assigned to
 * secret-looking names redacted. That redaction is best effort.
 */

const fs = require('fs');
const path = require('path');
const { parseArgs, runCli, encodeJson, writeJson } = require('./pqm-lib.cjs');

const config = require('./crypto-patterns.json');

const PRIVATE_KEY_BEGIN = /-----BEGIN ([A-Z0-9 ]+ )?PRIVATE KEY-----/;
const PRIVATE_KEY_END = /-----END ([A-Z0-9 ]+ )?PRIVATE KEY-----/;
const LONG_TOKEN = /[A-Za-z0-9+/_=-]{40,}/g;
const EXCERPT_LENGTH = 200;
const UNOPENED_KEY_FILE = /(\.(key|p12|pfx|jks|keystore)|(^|\/)id_(rsa|dsa|ecdsa|ed25519))$/;
const SECRET_FILE = /(^|\/)(\.env(\.[^/]*)?|\.npmrc|\.netrc|\.pypirc|\.htpasswd|[^/]*\.tfvars(\.json)?|[^/]*\.tfstate(\.backup)?|credentials(\.json)?|secrets?\.(ya?ml|json|env|toml|xml))$/;
const SECRET_NAME = '[A-Za-z0-9_.-]*(?:secret|token|passw(?:or)?d|passphrase|pwd|api[_-]?key|signing[_-]?key|cert[_-]?key|account[_-]?key|shared[_-]?access[_-]?key|credential|private[_-]?key)[A-Za-z0-9_.-]*';
const QUOTED_SECRET = new RegExp(`(${SECRET_NAME}["']?\\s*[:=]\\s*)(["'])[^"']{4,}\\2`, 'gi');
const XML_KEY_VALUE_SECRET = new RegExp(`(<[^>]*\\b(?:key|name)\\s*=\\s*(["'])${SECRET_NAME}\\2[^>]*\\bvalue\\s*=\\s*)(["'])[^"']{4,}\\3`, 'gi');
const XML_VALUE_KEY_SECRET = new RegExp(`(<[^>]*\\bvalue\\s*=\\s*)(["'])[^"']{4,}\\2([^>]*\\b(?:key|name)\\s*=\\s*(["'])${SECRET_NAME}\\4)`, 'gi');
const BARE_SECRET = new RegExp(`(${SECRET_NAME}\\s*[:=]\\s*)[^\\s"',;]{4,}`, 'gi');
const CONFIG_FILE = /\.(env|ini|ya?ml|toml|properties|conf|cfg|config|xml|json|sh|bash|zsh)$|(^|\/)Dockerfile[^/]*$/;
const KEY_FILE = /(\.(pem|key|crt|cer|der|p12|pfx|jks|keystore|pub)|(^|\/)id_(rsa|dsa|ecdsa|ed25519))$/;

const compiled = config.patterns.map((pattern) => ({ ...pattern, re: new RegExp(pattern.regex) }));

function globToRegExp(glob) {
  return new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
}

const manifestMatchers = Object.entries(config.manifests).flatMap(([ecosystem, names]) =>
  names.map((name) => ({ ecosystem, re: globToRegExp(name) })),
);

const libraryMatchers = Object.fromEntries(
  Object.entries(config.libraries).map(([ecosystem, names]) => [
    ecosystem,
    names.map((name) => ({
      name,
      re: new RegExp(`(^|[^A-Za-z0-9_.@-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-z0-9_.-])`, ['pypi', 'nuget', 'cpp', 'swift'].includes(ecosystem) ? 'i' : ''),
    })),
  ]),
);

function manifestEcosystem(fileName) {
  const hit = manifestMatchers.find((matcher) => matcher.re.test(fileName));
  return hit ? hit.ecosystem : null;
}

const isLockFile = (fileName) => /lock|\.sum$|shrinkwrap|^Package\.resolved$/.test(fileName);

const MATCH_LENGTH = 60;

function excerpt(line, relative, options, matched) {
  if (options.noExcerpts) return '[excerpt omitted]';
  if (!options.lineExcerpts) {
    // Only the term the fixed pattern matched: crypto vocabulary, not file content.
    return `[match] ${matched.trim().replace(LONG_TOKEN, '[redacted]').slice(0, MATCH_LENGTH)}`;
  }
  let text = line
    .trim()
    .replace(QUOTED_SECRET, '$1[redacted]')
    .replace(XML_KEY_VALUE_SECRET, '$1[redacted]')
    .replace(XML_VALUE_KEY_SECRET, '$1[redacted]$3');
  if (CONFIG_FILE.test(relative)) text = text.replace(BARE_SECRET, '$1[redacted]');
  return text.replace(LONG_TOKEN, '[redacted]').slice(0, EXCERPT_LENGTH);
}

function* walk(root, options, stats) {
  const stack = [''];
  const ignored = new Set(options.includeVendored ? ['.git'] : config.ignore_directories);
  while (stack.length > 0) {
    const relative = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(path.join(root, relative), { withFileTypes: true });
    } catch {
      stats.unreadable += 1;
      continue;
    }
    entries.sort((a, b) => (a.name < b.name ? 1 : -1));
    for (const entry of entries) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) {
        stats.skipped_symlinks += 1;
      } else if (entry.isDirectory()) {
        if (ignored.has(entry.name)) stats.ignored_directories.push(child);
        else stack.push(child);
      } else if (entry.isFile()) {
        yield child;
      }
    }
  }
}

function scanFile(root, relative, options, stats) {
  const full = path.join(root, relative);
  const size = fs.statSync(full).size;
  if (size > options.maxFileBytes) {
    stats.skipped_large.push(relative);
    return [];
  }
  const buffer = fs.readFileSync(full);
  if (buffer.subarray(0, 8192).includes(0)) {
    stats.skipped_binary += 1;
    return [];
  }
  const fileName = path.basename(relative);
  const ecosystem = manifestEcosystem(fileName);
  const lockFile = ecosystem !== null && isLockFile(fileName);
  const lines = buffer.toString('utf8').split(/\r?\n/);
  const candidates = [];
  const perPattern = new Map();
  const librariesSeen = new Set();
  let inPrivateKey = false;

  const push = (candidate) => {
    const count = (perPattern.get(candidate.pattern) || 0) + 1;
    perPattern.set(candidate.pattern, count);
    if (count <= options.maxPerFile) candidates.push(candidate);
    else stats.suppressed += 1;
  };

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (inPrivateKey) {
      if (PRIVATE_KEY_END.test(line)) inPrivateKey = false;
      return;
    }
    if (PRIVATE_KEY_BEGIN.test(line)) {
      inPrivateKey = !PRIVATE_KEY_END.test(line);
      push({
        pattern: 'private-key-material',
        family: 'unknown',
        hint: 'Private key stored in the tree. Record its presence and location only; do not open, copy or print it',
        file: relative,
        line: lineNumber,
        text: '[redacted: private key block]',
      });
      return;
    }
    if (ecosystem) {
      const manifestLine = ecosystem === 'swift' ? line.replace(/\.git(?=["'\s]|$)/g, '') : line;
      for (const library of libraryMatchers[ecosystem]) {
        if (librariesSeen.has(library.name) || !library.re.test(manifestLine)) continue;
        librariesSeen.add(library.name);
        candidates.push({
          pattern: 'crypto-library',
          family: 'unknown',
          hint: `Cryptographic library in a ${ecosystem} manifest; check the resolved version and how it is used`,
          ecosystem,
          library: library.name,
          file: relative,
          line: lineNumber,
          text: excerpt(line, relative, options, library.name),
        });
      }
    }
    // Lock files repeat every transitive package; only library names are useful there.
    if (lockFile) return;
    if (line.length > 4000) {
      stats.skipped_long_lines += 1;
      if (!stats.long_line_files.length || stats.long_line_files.at(-1) !== relative) stats.long_line_files.push(relative);
      return;
    }
    for (const pattern of compiled) {
      const match = pattern.re.exec(line);
      if (match) {
        push({ pattern: pattern.id, family: pattern.family, hint: pattern.hint, file: relative, line: lineNumber, text: excerpt(line, relative, options, match[0]) });
      }
    }
  });
  return candidates;
}

function scan(root, options = {}) {
  const settings = {
    includeVendored: Boolean(options.includeVendored),
    maxPerFile: options.maxPerFile || 8,
    maxFileBytes: options.maxFileBytes || 2 * 1024 * 1024,
    noExcerpts: Boolean(options.noExcerpts),
    lineExcerpts: Boolean(options.lineExcerpts) && !options.noExcerpts,
  };
  const stats = { secret_files_not_opened: [], files_scanned: 0, skipped_binary: 0, skipped_symlinks: 0, skipped_large: [], skipped_long_lines: 0, long_line_files: [], ignored_directories: [], unreadable: 0, suppressed: 0 };
  const candidates = [];
  for (const relative of walk(root, settings, stats)) {
    stats.files_scanned += 1;
    if (KEY_FILE.test(relative)) {
      candidates.push({
        pattern: 'key-or-certificate-file',
        family: 'unknown',
        hint: 'Key, certificate or keystore file. Identify its algorithm from public metadata; never open or copy a private key',
        file: relative,
        line: 1,
        text: '[file name match]',
      });
    }
    if (SECRET_FILE.test(relative) || UNOPENED_KEY_FILE.test(relative)) {
      stats.secret_files_not_opened.push(relative);
      continue;
    }
    try {
      candidates.push(...scanFile(root, relative, settings, stats));
    } catch {
      stats.unreadable += 1;
    }
  }
  candidates.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
  const byPattern = {};
  const files = new Set();
  for (const candidate of candidates) {
    byPattern[candidate.pattern] = (byPattern[candidate.pattern] || 0) + 1;
    files.add(candidate.file);
  }
  return {
    scanner: 'migrate-post-quantum/scan-crypto',
    note: 'Candidate locations only. Read each one in context before recording anything. Absence of a match is not evidence of absence.',
    options: settings,
    stats,
    summary: { candidates: candidates.length, files_with_candidates: files.size, by_pattern: byPattern },
    candidates,
  };
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv, ['out', 'max-per-file', 'max-file-bytes'], ['include-vendored', 'no-excerpts', 'line-excerpts']);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (args.positional.length !== 1) {
    console.error('Usage: node scan-crypto.cjs <directory> [--out <candidates.json>] [--include-vendored] [--max-per-file <n>] [--max-file-bytes <n>] [--line-excerpts | --no-excerpts]');
    return 2;
  }
  const root = path.resolve(args.positional[0]);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    console.error(`${root}: not a directory`);
    return 2;
  }
  for (const flag of ['max-per-file', 'max-file-bytes']) {
    if (flag in args.flags && (!Number.isSafeInteger(Number(args.flags[flag])) || Number(args.flags[flag]) < 1)) {
      throw new Error(`--${flag} needs a positive integer`);
    }
  }
  const result = scan(root, {
    includeVendored: args.flags['include-vendored'],
    maxPerFile: Number(args.flags['max-per-file']) || undefined,
    maxFileBytes: Number(args.flags['max-file-bytes']) || undefined,
    noExcerpts: args.flags['no-excerpts'],
    lineExcerpts: args.flags['line-excerpts'],
  });
  if (args.flags.out) {
    writeJson(args.flags.out, result);
    console.log(`${result.summary.candidates} candidate location(s) in ${result.summary.files_with_candidates} file(s); ${result.stats.files_scanned} file(s) scanned. Written to ${path.resolve(args.flags.out)}`);
    for (const [pattern, count] of Object.entries(result.summary.by_pattern).sort()) console.log(`  ${pattern}: ${count}`);
    const { stats } = result;
    console.log(`Not read: ${stats.secret_files_not_opened.length} secret or key file(s), ${stats.skipped_binary} binary, ${stats.skipped_large.length} too large, ${stats.skipped_symlinks} symlink(s), ${stats.unreadable} unreadable, ${stats.ignored_directories.length} ignored director(ies). ${stats.skipped_long_lines} long line(s) skipped by general patterns. ${stats.suppressed} repeat match(es) suppressed. Details are under "stats".`);
  } else {
    process.stdout.write(encodeJson(result));
  }
  return 0;
}

if (require.main === module) runCli(main);

module.exports = { main, scan };
