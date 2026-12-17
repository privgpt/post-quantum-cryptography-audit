# Contributing

PrivGPT welcomes contributions including corrections, new detection patterns, coverage of more platforms, and reports of where the skill led an agent wrong.

## Ground rules

1. **Cite a primary source for every technical claim.** A statement about an algorithm, a standard, a protocol code point or what a product version supports needs a link to the standard, the RFC or the vendor's own documentation, and the date you read it. Add it to the source table in `ALGORITHMS.md` or next to the claim. If you could not verify something, say so in the text or leave it out. Blog posts and summaries are not sources.
2. **Prefer instructions that age well.** Product support for post-quantum algorithms changes monthly. Tell the agent where to check and what to record instead of writing "version X supports Y" into the skill, unless the source is a standard or a stable project page.
3. **Never include real findings.** Examples and tests use made-up systems. Do not add output from an audit of a real organization, and do not add keys, tokens or internal hostnames.
4. **Keep the audit read-only and the human actions human.** Changes that let the skill modify systems during an audit, go beyond read-only observation, contact vendors, handle secret material, merge its own pull requests, or touch keys, certificates or production will not be accepted.
5. **Keep the scripts dependency-free.** The installed skill runs with Node.js 18 or later. Keep development tools outside the skill directory and list them only in devDependencies.

## Common changes

**A new scanner pattern.** Add it to `crypto-patterns.json` and add a case to `scan-crypto.test.cjs` showing a line it must match and a similar line it must not. Patterns produce candidates for an agent to read, so favour recall, but check the pattern against a real repository for noise.

**A new library in the manifest list.** Add the package name under its ecosystem in `crypto-patterns.json`.

**A companion file for a new domain** (for example mobile, embedded or blockchain). Follow the shape of the existing companions: "When to use this file", "Core discipline", the places to look with what to record for each, "Universal moves" and "Validation rules". Link it from `SKILL.md`, `INVENTORY.md` and the companion table in `DISCOVERY.md`.

**A change to the findings format.** Update `findings-schema.json`, the rules in `validate-findings.cjs`, the tests, `INVENTORY.md`, and the sample output. Formats are a contract between agents, so prefer adding optional fields to changing existing ones.

## Before you open a pull request

```sh
npm test
```

This runs the script tests and validates `examples/sample-output` against the validators and against the files in `examples/sample-target`. If you changed how the skill behaves, try it on `examples/sample-target` with an agent and say in the pull request what you saw.

For a pull request to PrivGPT, include the regression case and the commands you ran. Check the development tools with the following commands.

```sh
npm ci --ignore-scripts
npm run typecheck
npm run check:cbom
npm run benchmark
```

The schema check uses curl and verifies pinned SHA-256 hashes for the [CycloneDX 1.6 schemas](https://github.com/CycloneDX/specification/tree/1.6/schema). Review upstream changes before changing a pin. The benchmark scores the checked-in synthetic example. For a fresh agent run follow [the evaluation procedure](benchmarks/README.md).

Preserve the Factory AI and Cloudflare notices in LICENSE and NOTICE.md when redistributing the project. Write documentation in plain, direct sentences. The skill is read by agents and by the people who supervise them.

## Reporting problems

Open an issue for bugs and wrong or outdated statements, with the source that shows the correct one. For security problems in the skill itself, see [SECURITY.md](SECURITY.md).
