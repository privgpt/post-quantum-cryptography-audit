# Orchestration: fanning the audit out across agents

Use this file when the audit is too large for one session: many repositories, several system areas, dozens of vendors.

**On the default work list path**, fan-out is simple: the orchestrator maps the scope, then gives each repository to one lead, which runs [WORKLIST.md](WORKLIST.md) with its scoped helper assignments from [RUN-CONTROLS.md](RUN-CONTROLS.md) and returns its ranked records and its ledger unit. Assign each additional area once. Helper E covers build and release. The orchestrator applies the same merge rules across the leads' records (a key that two repositories use is one record listing both), ranks the whole list, validates, and reports. The roles, shared location and failure handling below apply; the unit agents, coverage critic and verifiers do not.

**On the thorough path**, an orchestrator splits the work into one agent per unit, the agents work in parallel, and the orchestrator merges the results, as the rest of this file describes. The phases, the ledger, the record format and the scripts are the same as in a single session. Only who does each step changes.

## Roles

| Role | Does | Writes |
|---|---|---|
| **Orchestrator** (the parent) | Setup interview (or reading provided `strategy.md`), Phase 1, assignment, merging, verification dispatch, Phases 4 and 5, the mandatory remediation approval gate | `run-config.json`, `run-metadata.json`, `scope-map.md`, `coverage-ledger.json`, `findings.json`, `cbom.json`, the reports |
| **Unit agent** | Phase 2 for its unit | Only `units/<unit-dir>/` |
| **Verifier** | Phase 3 for the records it is given | Only `verification/<verifier-id>.json` |
| **Remediation agent** | Phase 6 for one chosen work item: opens the pull request (draft and handed off after local tests pass by default, or stays with it if `strategy.md` asks) | A branch and a pull request in one repository, and `remediation/<item-id>.md` |

One writer per file. Agents never edit the ledger, `findings.json`, another agent's directory, or anything in the audited systems.

## Shared location

All agents need to read `run-metadata.json`, `scope-map.md` and their own ledger entry, and the orchestrator needs to read every unit result. Use whatever the platform provides: a shared directory on one machine, a shared file space synchronized between machines, or files passed in messages. Treat the location as confidential, and never use a public repository, issue or pull request for it.

When agents run on different machines, each needs the skill directory (install the skill, or copy it) and access to the material for its unit only. Unit agents do not ask the human questions. What a unit agent cannot find or see goes into its result as `needs_validation`, `unresolved` or `uncovered`, and the orchestrator decides what to do with it.

Give an agent the narrowest access that lets it do its unit: a repository agent does not need cloud credentials; a vendor agent does not need source code beyond the integration points listed in its brief.

## Splitting the work

Units come from Phase 1 ([DISCOVERY.md](DISCOVERY.md)). One agent per:

- **Repository**: `repo/<name>`. Split monorepos by service or package.
- **System area**: `system/tls-and-certificates`, `system/ssh-and-vpn`, `system/kms-and-secrets`, `system/identity`, `system/signing`, `system/release-channels`, `system/data-at-rest`, `system/ci-cd`, `system/messaging`. Split by provider or environment when an area is large.
- **Corporate system area**: `system/corporate-identity` (employee sign-in), `system/email` (sending domains, DKIM, S/MIME), `system/devices` (laptops, disk encryption, device management and security agents), and `vendor/workforce-tools` for chat, docs, issue tracking, the password manager and HR systems. These use [CORPORATE-SYSTEMS.md](CORPORATE-SYSTEMS.md).
- **Vendor group**: `vendor/infrastructure`, `vendor/identity-and-security`, `vendor/data-processors`, `vendor/developer-tools`, `vendor/communications`, `vendor/business`. Give a single vendor that everything depends on its own unit.
- **Dependency ecosystem**: `deps/npm`, `deps/pypi`, `deps/go`, `deps/cargo`, `deps/maven`, `deps/container-images`.

Every unit carries one of the five areas of [DISCOVERY.md](DISCOVERY.md#step-1-map-the-five-areas-and-state-the-scope) in `area`, and all five areas appear in the ledger, audited or not.

Sizing: a unit should be something one agent can finish with full attention. If a unit agent returns `partial` because the unit was too big, split the remainder into new units instead of asking the same agent to continue.

Small organizations can combine: one agent for all repositories under a few thousand files, one for the systems of each area, one for vendors, one for dependencies. That is the `quick` profile.

## Procedure

1. **Orchestrator: discovery.** Run the setup interview (or read a human-provided `strategy.md`; stop if neither is available). Map the five areas, state the scope and your access, run the rest of Phase 1, validate the ledger and post the unit list.
2. **Orchestrator: scan shared trees once.** When several units read the same tree (a repository, the systems its deployment files describe, its dependency manifests), run `scan-crypto.cjs` once, save the result in the output directory, and name that file in each of those units' briefs. Each unit reads only the candidates that belong to it.
3. **Orchestrator: assign.** For each unit, choose an agent ID (`agent-repo-billing-api`), set the unit to `in_progress` with that ID, create `units/<unit-dir>/`, and start the agent with a brief built from [templates/unit-brief.md](templates/unit-brief.md). The brief embeds everything the agent needs; do not assume it can see this conversation.
4. **Unit agents: inventory.** Each follows the method in [INVENTORY.md](INVENTORY.md), writes `unit-result.json`, validates it with `validate-findings.cjs --unit`, and reports back one line: the path, the disposition, and the counts.
5. **Orchestrator: merge.** When agents have reported:

   ```sh
   node <skill-dir>/merge-findings.cjs <output-dir>/units --out <output-dir>/findings.json \
     --ledger <output-dir>/coverage-ledger.json
   ```

   The merge can be run repeatedly as results arrive. It rewrites `findings.json` from all unit results each time, so do not hand-edit `findings.json` until all units are in.
6. **Orchestrator: coverage critic and further waves.** As in [INVENTORY.md](INVENTORY.md#merging-and-the-coverage-critic). New units from `uncovered.json` and the critic get new agents.
7. **Orchestrator: verification.** Start fresh verifiers as in [VALIDATION-AND-REPORTING.md](VALIDATION-AND-REPORTING.md). A verifier must not be an agent that worked on the unit it verifies.
8. **Orchestrator: consolidate and report.** Phases 4 and 5.
9. **The one decision.** The orchestrator presents the plan and always stops for explicit human approval of which work items to remediate (unless `strategy.md` set `audit_only`).
10. **Remediation fan-out.** For each chosen work item, one remediation agent per pull request, following [REMEDIATION.md](REMEDIATION.md). By default it opens a draft pull request after local tests pass and hands it off (or stays with it until merged or closed if `strategy.md` asks). Work a person must do becomes a tracked task with an owner. The orchestrator tracks status in `findings.json` and re-runs the affected units afterwards.

## Why results merge cleanly

- **One record shape.** Every agent writes records that pass the same validator.
- **Stable fingerprints.** A fingerprint is built from scope, function, algorithm and locator. Two agents that find the same use produce the same fingerprint, and the merge keeps one record with both sets of evidence and lists the second agent under `also_found_by`.
- **Conflicts are surfaced.** If two agents classify the same fingerprint differently, the merge leaves it out of `findings.json`, writes both versions to `merge-conflicts.json` and exits with code 3. A fresh verifier settles it; the orchestrator corrects the losing unit result (or records the decision) and merges again.
- **The merge is repeatable.** It rebuilds `findings.json` and each unit's fingerprint list from the unit results every time, so a re-run unit that dropped or renamed a record leaves nothing stale.
- **Blast radius crosses units.** A unit agent records what it can see of who trusts a key, and marks the reach `unknown` when the answer lies in another unit. In Phase 4 the orchestrator, which sees every unit, completes it.
- **Cross-unit links, not duplicates.** A repository agent records how code uses a library; the ecosystem agent records the library and its defaults; a vendor agent records the vendor's endpoint. They are different records with different fingerprints, linked with `related`. The orchestrator adds the links in Phase 4.
- **Uncovered items flow back.** Anything an agent notices outside its unit goes in `uncovered`, and the orchestrator turns it into a unit. Agents do not wander.
- **The ledger is the single coverage claim.** Only the orchestrator changes it, through the merge script.

## Failure handling

- **An agent does not return.** Leave its unit `in_progress`, start a new agent with a new ID, and set the unit's `agent_id` to the new ID before merging.
- **A unit result fails validation.** It is not merged. Return the errors to the agent, or reassign.
- **An agent exceeded its unit.** Records whose `scope.unit` is not one of the agent's units fail validation. Have it move them to `uncovered`.
- **An agent changed something.** Stop the run, tell the human exactly what changed, and revert only with their agreement.
- **Out of time or budget.** Mark untouched units `deferred` with the reason, set `run_status` to `incomplete`, and report what was and was not covered.

## Single-session procedure

With no way to start other agents, the parent plays every role in sequence. The files and formats do not change.

1. Run Phase 1. Scan each distinct tree once and reuse the candidates for every unit that reads it.
2. Work through the units one at a time, in the priority order of [INVENTORY.md](INVENTORY.md). Use a different agent ID per unit (`agent-repo-<name>`, `agent-systems`), write each `unit-result.json` under its own unit directory and validate it. You already hold the scope map, ALGORITHMS.md and the companions, so do not re-embed them into a brief for yourself; re-read a companion's validation rules before you close its unit.
3. Merge. Then do the coverage critic's checks yourself as a separate pass: read only `scope-map.md`, the ledger and `uncovered.json`, and answer the critic's questions in INVENTORY.md.
4. Verify as a separate pass after all units are merged. For each record, open the evidence again from the file, not from memory, and work through the verifier prompt. Write the result as `verification/self-review-1.json` with `verifier_id` `self-review-1`, and apply it with `apply-verification.cjs`.
5. Set `"verification": "self_review"` in `run-metadata.json`. The report's run summary must say that the records were re-checked by the agent that wrote them and were not independently verified.
6. Consolidate and report as usual.

A self-review catches wrong line numbers, misread code and slips in applying the severity bands. It does not catch a misunderstanding the agent still holds. Where the platform offers any fresh context (a sub-agent, a new session, a second person), use it for the `high` and `critical` records at least, and record `independent` only if every required record was verified that way.
