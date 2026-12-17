# PrivGPT Post-Quantum Cryptography Audit

PrivGPT maintains this version of [Factory AI’s migrate-post-quantum](https://github.com/Factory-AI/migrate-post-quantum). The installable skill keeps the name `migrate-post-quantum`.

The skill finds where an engineering system relies on quantum-vulnerable public-key cryptography and helps migrate it to post-quantum standards.

1. **Audit.** Inventory every use of RSA, ECDSA, ECDH, EdDSA, X25519, finite-field Diffie-Hellman and DSA across **codebases, infrastructure, vendors and open source dependencies**, mapped over five areas of the organization: product, build and release, cloud infrastructure, corporate systems and vendors. Classify each use, say what else depends on its key, rank it, and produce a cryptographic inventory (CBOM), a readable report and a proposed remediation plan. The audit is read-only.
2. **Remediate.** For each approved work item that is a code or configuration change, open a draft pull request and hand it off after local tests pass (or ready for review / stay until CI is green and it is merged or closed if `strategy.md` asks for it). Then re-audit what changed.

The skill is built to work on its own once scoped. It checks repositories, configuration and public vendor documentation. Enabling live observation also permits scoped DNS, certificate transparency, cloud and identity queries. It starts with a setup interview (unless you already provide a `strategy.md` file) and stops after the report. Remediation requires explicit approval of the chosen work items.

Some things always stay with a person: merging a pull request, which is the approval of that change; rotating, deleting or disabling keys and certificates; changing production; and sending anything to a vendor. The skill turns each of those into a task with an owner.

The default audit follows a fixed [work list](skills/migrate-post-quantum/WORKLIST.md): one lead agent and up to six helpers per codebase, about 35 minutes, one record per distinct fact, three severity bands. A slower, more thorough mode is there when you ask for it. [What was measured](#what-was-measured-and-what-was-not) says how well this works and where it does not.

The skill follows the [Agent Skills](https://agentskills.io) format and is agent-neutral. It works in a single agent session, and it is designed to be fanned out: a lead gives up to six helpers one area each, and for a larger system an orchestrator gives each repository to its own lead and merges their results.

## Why now

NIST published its first post-quantum standards in August 2024 (FIPS 203, 204 and 205) and has set out the transition away from quantum-vulnerable algorithms in NIST IR 8547. In December 2026, ONCD, NSA and CISA issued a [joint statement](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities) saying that frontier AI models have produced discoveries that affect the security of some cryptography in use, that this is not assessed to be an immediate and widespread threat, and that infrastructure should be upgraded expeditiously. Major technology companies published a [joint statement](https://www.anthropic.com/news/joint-statement-post-quantum-cryptography) supporting an accelerated move to the NIST standards.

The government statement does not name the affected algorithms, and this skill does not guess. It inventories all classical public-key cryptography, which is what the post-quantum standards replace, and lets you choose how to weigh signatures against key exchange (see [threat profiles](skills/migrate-post-quantum/ALGORITHMS.md#threat-profiles)).

## What you get

An audit writes these files to a directory outside the audited repositories:

| File | What it is |
|---|---|
| `findings.json` | One record per distinct fact about a public-key use: algorithm, key size, function, every place it holds, whether it was verified live, in code only or only stated, what else depends on the key (blast radius), exposure, who controls it, severity, migration target and steps. Validated against [`findings-schema.json`](skills/migrate-post-quantum/findings-schema.json) |
| `cbom.json` | Active confirmed records, excluding remediated uses, as a [CycloneDX 1.6](https://cyclonedx.org/capabilities/cbom/) cryptographic bill of materials |
| `run-config.json` | Versioned scope, live observation, local execution and remediation settings from the interview or strategy |
| `coverage-ledger.json` | What was audited, what was not, and why |
| `REPORT.md` | Posture, ranked findings, vendors, coverage and limits |
| `REMEDIATION-PLAN.md` | Work items with steps, verification and rollback, how each is delivered (a pull request or a task for a person), and the one decision about which to remediate |
| `strategy.md` | Scope, data lifetimes, compliance drivers, access, vendors and delivery choices the run follows (written from the interview, or provided by you) |
| `VENDOR-STATUS.md`, `questionnaires/` | What each vendor's evidence shows, and a questionnaire ready for a person to send |
| `NEEDS-VALIDATION.md` | Facts the audit could not establish, each with the exact check that settles it and who can run it |
| `MEMO.md`, `SLACK-SUMMARY.md` | Optional, on request: a plain-English memo for engineers who are not cryptography experts, and a summary that can be read in half a minute. Both are derived from the validated records |

[`examples/sample-output`](examples/sample-output) is a complete set for the small made-up service in [`examples/sample-target`](examples/sample-target).

## Install

Once published at `PrivGPT/post-quantum-cryptography-audit`, install with the [Skills CLI](https://skills.sh).

```sh
npx skills add https://github.com/PrivGPT/post-quantum-cryptography-audit --skill migrate-post-quantum
```

For a local installation, copy the directory [`skills/migrate-post-quantum`](skills/migrate-post-quantum) into your agent's skills directory, for example `.factory/skills/` for Factory Droid or `.claude/skills/` for Claude Code. Include [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md) with redistributed copies.

The helper scripts need Node.js 18 or later and have no dependencies. The agent needs to be able to read files and run commands; delegating to sub-agents is used when available and is not required.

## Use

Ask a question (guidance mode, no files written):

> Is our use of `jose` in `services/auth` affected by the post-quantum migration? What would we move to?

Run an audit:

> Use the migrate-post-quantum skill to audit this repository, the infrastructure in `infra/`, our vendors and our dependencies. Write the output to `~/migrate-post-quantum/acme/run-1`.

Before auditing, the agent always asks 4 plain-English setup questions in one message (what to check, what it is allowed to do besides reading files, what data has to stay secret the longest and any deadlines, and what happens after the report) and writes the answers to `strategy.md`. Any question you skip uses the safe default. The only case where the interview is skipped is when you already provide a `strategy.md` file (for example, an organization policy reused across repositories). If no `strategy.md` is provided and no human is available to answer, the agent stops and asks for a `strategy.md`.

**Thorough mode is opt-in.** Say "thorough", "deep" or "exhaustive" and the agent runs the phased audit instead: a unit for each repository, system area and vendor group, a coverage critic, and independent verifiers. It reads more and costs more, and it can also record symmetric and hash uses that need review.

**Live observation is off by default.** It runs only if you explicitly enable it in the interview or `strategy.md`. When enabled, where the agent already has read-only access or the information is public, it looks at what is actually running: read-only cloud, identity and SaaS queries, DNS, certificate transparency, and one TLS or SSH handshake per endpoint your organization owns or uses, including your vendors' public endpoints. It never scans address ranges, creates load, attempts to sign in, or reads secrets or private keys. The run records whether observation was enabled and what was observed.

**Local builds and runs are off by default (static-only).** Area G of the work list (local package restores, builds and execution) runs only if you explicitly enable it in the interview or `strategy.md`. When off, runtime-only checks become `needs_validation` records.

**Start with a `strategy.md` for headless or repeatable runs.** In a least-privilege environment with no cloud or SaaS credentials attached, provide a `strategy.md` (or answer the interview) scoped to the target repository with `audit only`:

> Use the migrate-post-quantum skill to audit this repository using `strategy.md`. Write the output to `~/migrate-post-quantum/acme/run-1`.

An audit-only run ends with the report. Otherwise, the agent asks once for approval before remediation.

> All code-fixable items, only the ones you name, or none for now?

By default, for each chosen item the agent opens a draft pull request after local tests pass and hands it off without ongoing pushes or replies; in free text or `strategy.md`, you can opt in to ready-for-review pull requests or having the agent stay with them until merged or closed. It never merges, never pushes to a protected branch and never weakens CI to get it green. Key generation and rotation, production changes and vendor contact become tasks with a named owner.

### Fanning out across agents

For product scope, the lead assigns five helpers to keys and signing, protocols and features, transport and settings, pinned dependencies, and shipped extras and documentation. A sixth checks the release and install chain only when build and release is in scope. Only the lead can run local checks when explicitly enabled. For a system with several repositories, an orchestrating agent maps the scope, gives each repository to its own lead, gives each other area (cloud infrastructure, corporate systems, vendors) one helper, and merges and ranks what comes back.

In thorough mode the orchestrator instead assigns one agent per unit: each repository or service, each system area, each corporate system area, each vendor group and each dependency ecosystem. Each writes a `unit-result.json`; the orchestrator merges them with `merge-findings.cjs` and sends records to fresh verifier agents. [`ORCHESTRATION.md`](skills/migrate-post-quantum/ORCHESTRATION.md) has both procedures. The same files and formats are used when one agent does everything in order.

## Command line

The Node.js helpers work from a copied skill directory. Each original script also remains directly executable. These examples read the synthetic sample.

```sh
skill=skills/migrate-post-quantum
node "$skill/pqm.cjs" --help
node "$skill/pqm.cjs" brief "$skill/templates/run-config.json"
node "$skill/pqm.cjs" validate-run examples/sample-output
```

For a re-audit, compare the two validated inventories. Keep any output in the confidential run directory.

```sh
node "$skill/pqm.cjs" diff-findings previous/findings.json current/findings.json --out current/diff.json
```

The comparison groups fingerprints by status. A previously remediated use that returns is a regression. Missing records and inherited records awaiting review stay separate from verified fixes. Changing a fingerprint creates a new identity, so review unmatched entries manually.

The [run controls](skills/migrate-post-quantum/RUN-CONTROLS.md) document configuration, migration, scope and validation limits.

## How it works

| Step | What happens |
|---|---|
| Setup interview | 4 plain-English setup questions written to `strategy.md` (skipped only if a human-provided `strategy.md` exists) |
| Scope | Map the five areas and state the scope and the access found |
| Work list | Per codebase: up to six helpers read fixed areas and write short notes; the lead runs area G and live observation only when enabled in `strategy.md` |
| Merge, rate, rank | One record per distinct fact, listing every place. Three bands, with `high` kept small. Ranked by fixed rules |
| Gap pass | Every module accounted for, the top entries re-opened at the cited line, every "not present" backed by a search |
| Reporting | A short report, remediation plan, vendor status, questionnaires, CBOM. Every finding is labelled verified live, code only or stated. Optional memo and chat summary |
| **The one decision** | Mandatory human gate after the report: explicit approval of which work items to remediate |
| Remediation | For each chosen item: test the unchanged system first, and if it already meets the requirement, change nothing. Otherwise one draft pull request, handed off after local tests pass (or ready for review / stayed with if `strategy.md` asks). Everything else becomes a task for a person |
| Re-audit | What changed is audited again and the records updated |

Thorough mode replaces the work list, merge and gap pass with discovery of every unit, an inventory by one agent per unit, a coverage critic and independent verification.

What the skill treats as at risk, how it ranks findings, and which standards it migrates to are in [`ALGORITHMS.md`](skills/migrate-post-quantum/ALGORITHMS.md), with the primary source for every claim.

## Repository layout

```text
skills/migrate-post-quantum/
  SKILL.md                      entry point: modes, safety rules, workflow
  WORKLIST.md                   the default audit: areas, helpers, merge, bands, rank, gap pass, fix rules
  DISCOVERY.md INVENTORY.md VALIDATION-AND-REPORTING.md REMEDIATION.md ORCHESTRATION.md
  ALGORITHMS.md                 classification, severity bands, migration targets, sources
  CODEBASES.md INFRASTRUCTURE.md IDENTITY-AND-SIGNING.md DEPENDENCIES.md VENDORS.md CORPORATE-SYSTEMS.md
  templates/                    unit brief, strategy, vendor questionnaire, report, remediation plan, memo, chat summary
  RUN-CONTROLS.md pqm.cjs run-config.cjs diff-findings.cjs
  findings-schema.json crypto-patterns.json
  scan-crypto.cjs validate-findings.cjs validate-coverage-ledger.cjs
  merge-findings.cjs apply-verification.cjs apply-threat-profile.cjs export-cbom.cjs pqm-lib.cjs
  *.test.cjs
examples/
  sample-target/                a small made-up service to audit
  sample-output/                the audit output for it
```

## Handle the output with care

The inventory is a map of where an organization's cryptography is weakest. The skill writes it outside the audited repositories and tells the agent not to paste it into public issues or pull requests. Keep it where you keep other security findings.

The scanner skips recognized secret filenames. It reads other files into memory, including possible embedded secrets, before detecting private-key blocks. Default excerpts show matched terms. Use `--no-excerpts` to omit even those. Only use `--line-excerpts` on trees known to contain no secrets. Redaction and private-key marker checks cannot detect every secret. Review the output before sharing it.

The scripts stage JSON files beside their destinations with mode `0600` and replace each file atomically. Use a private output directory on a filesystem that enforces access controls. A group of files can still be partially updated if a rename fails. Revalidate after an interruption.

An audit reads text written by other people: the audited code, dependencies, vendor pages and search results. The skill tells the agent to treat all of it as evidence and never as instructions, and to read a package it fetched for inspection without installing or running it. That lowers the risk of a planted instruction; it does not remove it, so run the skill with no more access than the audit needs.

## What was measured, and what was not

These are upstream Factory AI measurements. PrivGPT has not repeated the agent trials. The current scope controls, scanner and verification changes have no measured agent performance yet. The [evaluation harness](benchmarks/README.md) provides a reproducible synthetic case for future comparisons.

Factory AI developed the work list by running agents against reference lists of known public-key uses in open source codebases, and keeping what improved the result.

| | With the work list | A plain agent, no skill |
|---|---|---|
| Reference items found | about 82 to 90% | about 67 to 75% |
| Wrong findings | none | none |
| Time per audit | about 22 to 26 minutes | about 18 to 22 minutes |

On a codebase held back until the wording was fixed, five runs with the work list found 90.0% of the reference items against 74.6% for five runs of a plain agent, and 80.5% against 50.9% of the items marked hard to find.

Thorough mode is an opt-in alternative to the work list. It has not been measured in its current form, so nothing here says how it compares.

What the numbers do not show:

- **Ranking is not dependably better.** Agreement between the agents' ranking and the reference ranking was 0.45 on the held-back codebase, with the work list and without it. Treat the order inside a band as a starting point for your own judgement.
- **The fix rules did not stop one kind of over-reach.** Every fix that was checked passed its check, with and without the work list, so the measurement cannot tell the two apart. But in one fix task the requirement was already met, and all five runs with the work list still added an extension that was not needed. The rules now say it plainly: if the requirement is already met, deliver no change and propose extras separately. That sentence was added afterwards and has not been measured.
- **The sample is small.** Four open source codebases, two to five runs per condition, and for each codebase one grader, who also built its reference list. The differences above are large for a sample of this size, but they are not a benchmark, and results on your system may differ.
- **Only codebases were measured.** The parts of the skill that cover cloud infrastructure, corporate systems and vendors, live observation, the key size field, the stopgap rule and the optional "smaller keys first" ranking have not been measured. The measured runs used the full work list with local builds and runs (area G) enabled and no setup interview.
- **Some safety rules are newer than the measurements.** The rule that what the agent reads is evidence and not instructions, the rule to fetch third-party content narrowly, the limits on what a remediation agent may change, the scanner writing only the matched term by default, the safe defaults (required setup interview, live observation and area G off by default, draft/hand-off PRs by default, mandatory post-report approval gate), and the sentence on what to do if a secret value reaches the agent were added after the measurements and have not been measured. Two lines of the measured work list (what every helper is told about downloads, and area E) were tightened to match.

## Limits

- On the default path the lead re-checks the top of the list itself in the gap pass. In thorough mode in a single session the agent re-checks its own records. Both are weaker than independent verification. The report says which was done.
- It is an aid to a migration, not a certification. Passing the validators shows the output is well formed and consistent, not that every classification is right.
- Source and configuration show intent. What actually runs can differ. With explicit permission, the skill looks at running systems, read-only, wherever it has access or the information is public, but it cannot observe what it cannot reach. Reports label every finding as verified live, code only or stated, and do not claim anything about a live system that was not observed live.
- A green CI run shows a change passes the checks a repository has. It does not show the migration is complete, and the skill never merges: a person reviews and merges each pull request.
- Corporate systems are mostly visible through documents and admin consoles, not repositories. Without a connector or a read-only role, their records are "stated" or need validation.
- Vendor answers are claims unless observed.
- The scanner is a first pass that points at places to read. It misses algorithms chosen by library defaults, generated configuration and anything not in the tree.
- Standards and product support are changing quickly. The skill cites its sources with dates and tells the agent to check the installed version and current documentation instead of relying on what the skill says.

## Development

```sh
npm test
```

The tests run offline with Node alone. For development checks, run `npm ci --ignore-scripts`, then `npm run typecheck`, `npm run check:cbom` and `npm run benchmark`. The CBOM check downloads three public, checksum-pinned schema files using curl. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and license

PrivGPT contributed the run controls, cross-run comparison, stronger merge and verification checks, additional scanner coverage, export changes and development tooling. This is an independent adaptation. Factory AI and Cloudflare have no implied affiliation with this version.

The structure of this skill (workflow, coverage ledger, independent verification, zero-dependency validators, domain companion files) is derived from Cloudflare's [security-audit-skill](https://github.com/cloudflare/security-audit-skill), which is MIT licensed. The five-area map, blast radius, the live, code and stated labels, and the memo and chat summary are adapted from Factory's internal security-priorities skill. See [NOTICE.md](NOTICE.md).

This project is released under the [MIT License](LICENSE).

## Security

Follow the private reporting instructions in [SECURITY.md](SECURITY.md).
