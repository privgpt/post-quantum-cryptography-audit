# Unit brief

For a unit agent in a thorough run. On the default work list path, a helper's brief is the list under "What every helper is told" in WORKLIST.md, with its area's paragraph.

Fill in every `<...>` and send the whole brief to the unit agent. The agent cannot see the orchestrator's conversation, so embed the documents; do not just name them.

---

You are auditing one unit of a larger cryptographic inventory, using the `migrate-post-quantum` skill. Find every use of public-key cryptography in your unit, classify each one, and return exactly one unit result file. You change nothing in the systems you audit.

## Your assignment

- Agent ID: `<agent-id>`
- Unit: `<coverage_id>` (`<kind>`), `<name>`
- Area: `<product | build_and_release | cloud_infrastructure | corporate_systems | vendors>`
- What it is: `<description>`
- Start here: `<starting_points>`
- Where the material is: `<absolute path of the repository, or how to reach the system or vendor information>`
- Skill directory: `<skill-dir>`
- Candidates already scanned for this tree: `<path of the shared candidates file, or "none: run the scanner yourself">`
- Your directory, the only place you write: `<output-dir>/units/<unit-dir>/`
- Scope and execution controls: <validated run-config.json and narrower limits from strategy.md>. Only the lead may run area G.
- Live observation: `<off (default) | turned off by <who> | on, read-only, inside the safety rules (except <systems>)>`
- Read-only access for this unit: `<connectors, roles or profiles by name, public DNS, certificate transparency, public web search, or "none: documents only">`
- Questions: do not ask the human anything. Find it, or record it as needs_validation, unresolved or uncovered.
- Profile: `<quick | standard | deep>`

## Ledger entry

```json
<the unit's entry from coverage-ledger.json>
```

## Scope map

<scope-map.md, verbatim>

## Safety rules

<the "Safety rules" section of SKILL.md, verbatim>

## Reference

<ALGORITHMS.md, verbatim>

## Companion guidance

<each selected companion file, verbatim>

## Method

<the "Method" block from INVENTORY.md, verbatim>

## Result

Write `<output-dir>/units/<unit-dir>/unit-result.json` in the shape described in INVENTORY.md ("Unit result contract" and "Record shape", embedded below), then run:

```sh
node <skill-dir>/validate-findings.cjs --unit <output-dir>/units/<unit-dir>/unit-result.json
```

Fix every error it reports. Then reply with one line: the path of the file, the disposition of each unit, and the number of records by verdict. Do not paste the records into your reply.

<the "Unit result contract" and "Record shape" sections of INVENTORY.md, verbatim>

## Prior records for this unit

<records from the prior run's findings.json whose scope.unit is this unit, or "none">
