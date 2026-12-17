# Inventory

This file is the inventory phase of the thorough path, which is opt-in. The default audit follows [WORKLIST.md](WORKLIST.md) instead. The record shape and the evidence rules further down apply to both paths.

### Phase 2: Find and classify every cryptographic use

The parent assigns each `planned` unit to one unit agent, sets the unit to `in_progress` with the agent's ID, and creates `units/<unit-dir>/`. Closely related small units may share an agent. No unit is left unassigned silently: a unit that cannot be reached is `deferred` with a reason.

Assign in this order when a budget or time limit applies: (1) units that carry or store the data with the longest confidentiality requirement; (2) internet-facing systems; (3) signing roots and identity; (4) gaps from prior runs; (5) the rest, by `coverage_id`.

## Unit agent prompt

Every unit agent receives, in this order:

1. The role: "You are auditing one unit of a larger cryptographic inventory. Find every use of public-key cryptography in your unit, classify each one, and return exactly one unit result file. You change nothing."
2. `scope-map.md`, verbatim.
3. The unit's ledger entry.
4. The safety rules from [SKILL.md](SKILL.md#safety-rules), verbatim, the read-only access the agent has, and whether live observation is enabled or off (default).
5. [ALGORITHMS.md](ALGORITHMS.md), verbatim.
6. The selected companion files, verbatim.
7. The method and the result contract below, verbatim.
8. The paths: skill directory, the unit's own directory, and where the audited material is.
9. Prior records for this unit, when there are any.

[templates/unit-brief.md](templates/unit-brief.md) is this prompt as a fill-in template.

#### Method (include in every unit agent prompt)

```text
## How to audit your unit

1. FIRST PASS. If your unit has a source tree, run:
     node <skill-dir>/scan-crypto.cjs <tree> --out <unit-dir>/candidates.json
   If your brief names a candidates file the parent already made for this tree,
   use it instead of scanning again, and read only the candidates in your unit:
   a repository unit takes the code, a system unit takes deployment, CI and
   release files, a dependency unit takes manifests and lock files.
   Read the summary, including the "Not read" line. Review stats.long_line_files
   and report gaps from skipped long lines. The candidates are places to
   read. They are not findings, and a clean scan is not a clean unit. Few
   candidates in a tree that talks to the network or publishes releases means
   the cryptography is delegated (to a runtime, a library default, a hosted
   service), not that there is none: step 3 is then most of the work.

2. READ EVERY CANDIDATE IN CONTEXT. Open the file. Decide what the code or
   configuration does: which algorithm, which parameters, for what purpose, with
   whose key, protecting what data. Follow wrappers to the call that picks the
   algorithm. Dismiss a candidate only with a reason (test fixture, comment,
   documentation, word match), and count what you dismissed.

3. LOOK WHERE THE SCANNER CANNOT. Check the companion files' lists. Typical
   misses: algorithms chosen by a library default, configuration generated at
   deploy time, values that come from environment variables, managed services
   whose settings are not in the tree, binary keystores, and anything the code
   reaches over the network.

4. CLASSIFY each use with ALGORITHMS.md: family, algorithm, parameters, function,
   protocol, quantum status. Then exposure: is confidential data protected by it,
   could an outsider record the ciphertext, how long must the data stay secret,
   how long does the key live, and the key size in bits (null when the evidence
   does not show it). Whether the default configuration uses it. Then control:
   who can change it. Then severity from the three bands; most signature uses
   are medium or low, and high is for the three cases the bands name. If the
   scope map does not say how long the data must stay
   confidential, use "unknown" and say so in the rationale; do not invent a
   lifetime. If you can establish the use but not who relies on it or who can
   change it, record the use as confirmed with the unknown parts marked
   "unknown", and add a separate needs_validation record, linked with
   "related", for the question that would settle them.

5. TRACE THE BLAST RADIUS of each vulnerable use. Ask what depends on this key,
   certificate authority or signing root: what falls next if it is broken, and
   what stays isolated. Look for master keys that open several systems. Read
   the verifiers, trust stores and sign-in settings you can reach, and use the
   scope map's list of shared keys. Record reach, what_falls_next,
   stays_isolated and how you established it. A key or root that several
   systems trust can rank one level above the same use confined to one system;
   the blast radius step in ALGORITHMS.md says when. If the answer lies outside your unit, the reach is
   "unknown": say what you would need to see.

6. PROPOSE THE MIGRATION for each vulnerable use: the target, the approach, the
   concrete steps for this code or system, the blockers, the effort. Check that
   the installed library or product version supports the target before you name
   it; if you could not check, list that as a blocker. Name only a hybrid the
   standard and the library define, never one of your own design. Never name a
   larger classical key as the target; if one is worth doing meanwhile, put it
   under "stopgap". If another party reads what would change, say who, and
   put readers before writers in the steps.

7. DECIDE THE VERDICT AND LABEL THE EVIDENCE.
   - confirmed: you read the evidence and it establishes the use.
   - needs_validation: a specific fact is missing (a deployed setting, a vendor's
     answer, a key's algorithm you may not look up). Name the fact and the exact
     read-only check or question that settles it. No severity. First try to
     settle it yourself: a read-only query, a DNS lookup, one handshake, the
     vendor's public documentation. Use needs_validation for what is left.
   - rejected: a candidate that looked like a use and is not, worth recording so
     nobody repeats it. Most dismissed candidates do not need a record.
   Every confirmed record states its evidence_level:
   - live: a read-only observation of the running system.
   - code: source, configuration or local material, not the running system.
   - stated: a public document, an internal document or someone's answer.
   Never write that a control or an algorithm is in use, or absent, on a live
   system unless you observed it live. If you only checked code, say so: "the
   configuration selects", not "the server negotiates". For a needs_validation
   record, name who can verify the missing fact.

8. RECORD POSITIVES. Hybrid and post-quantum uses are confirmed records with
   severity informational. Stay on the topic: tests, fixtures and general
   security hygiene are not records. Symmetric and hash uses are recorded only
   where ALGORITHMS.md says they need review.

9. STAY IN YOUR UNIT. If you find something that belongs to another unit, or to
   no unit, list it under "uncovered" with where you saw it. Do not audit it.

10. NEVER read, print or store private keys or secret values. Never change
   anything. Never contact a vendor. Live observation is off by default; run it
   only if your brief enables it, stay inside its hard limits (read-only, one
   handshake per endpoint, no scanning, no sign-in attempts, only systems the
   organization owns or uses) and record the exact command and date as evidence.

Fingerprint: <kind>:<scope-name>:<function-or-protocol>:<algorithm>:<locator>
using only letters, digits and . _ : / @ + -. Kinds are repo, system, vendor,
deps. The locator is a path, resource name or endpoint. Do not include line
numbers, your agent ID, the verdict or the severity. The same use must get the
same fingerprint from any agent in any run. A fingerprint is an identifier, not
a description: once a prior record exists for a use, keep its fingerprint even
if you now know the algorithm it called "unknown", or the algorithm changed.
When one use spans several places, use the place that chooses the algorithm.

One record per distinct fact. Two observations are separate records only when
they differ in the key, the role, the code or setting that makes the choice, or
the severity. Twenty call sites of one helper are one record for the helper.
Ten connections that take the same library default are one record that lists
the ten destinations as evidence.
```

## Unit result contract

The agent writes exactly one file, `units/<unit-dir>/unit-result.json`, and validates it before finishing:

```sh
node <skill-dir>/validate-findings.cjs --unit <output-dir>/units/<unit-dir>/unit-result.json
```

```json
{
  "unit_result_version": 1,
  "agent_id": "agent-repo-billing-api",
  "units": [
    {
      "coverage_id": "repo/billing-api",
      "disposition": "covered",
      "reviewed": ["src/", "deploy/", "package.json"],
      "checks": [
        { "method": "source", "description": "Ran scan-crypto.cjs; read all 41 candidates", "result": "6 uses recorded, 35 dismissed (tests, comments, word matches)" },
        { "method": "source", "description": "Searched for algorithm choices passed through configuration", "result": "JWT algorithm comes from src/config.ts, default RS256" }
      ],
      "unresolved": []
    }
  ],
  "findings": [],
  "uncovered": [
    { "kind": "vendor", "name": "ExamplePay", "reason": "SDK imported in src/pay.ts; not in the vendor list", "starting_points": ["src/pay.ts"] }
  ],
  "notes": []
}
```

- Every assigned `coverage_id` appears exactly once in `units`.
- `disposition` is `covered` (everything in the unit was examined), `partial` (some of it was, and `unresolved` says what was not and why) or `blocked` (nothing useful could be done, and `unresolved` says why).
- `checks[].method` is `scanner`, `source`, `config`, `observation` or `document`.
- A `partial` unit still lists what it did review and check. A unit with nothing to show is `blocked`.
- `findings` holds records in the shape of [findings-schema.json](findings-schema.json). `found_by` is the agent's ID and `scope.unit` is one of its units.
- The file contains no secrets and no absolute paths under a home directory.

A result that fails validation is not merged. The parent returns the errors to the agent, or reassigns the unit.

## Record shape

See [findings-schema.json](findings-schema.json) for the full contract. A confirmed record:

```json
{
  "fingerprint": "repo:billing-api:jwt-signing:RS256:src/auth/tokens.ts",
  "verdict": "confirmed",
  "title": "Session JWTs signed with RSA-2048 (RS256)",
  "scope": { "kind": "repository", "name": "billing-api", "unit": "repo/billing-api" },
  "asset": { "family": "RSA", "algorithm": "RSASSA-PKCS1-v1_5 with SHA-256", "parameters": "2048-bit", "key_bits": 2048, "function": "signature", "protocol": "JWT", "quantum_status": "vulnerable" },
  "evidence": [{ "kind": "source", "ref": "src/auth/tokens.ts", "line": 41, "description": "jwt.sign(..., { algorithm: 'RS256' })" }],
  "evidence_level": "code",
  "on_by_default": true,
  "blast_radius": {
    "reach": "multiple_systems",
    "what_falls_next": ["billing-api", "admin-console and reports-service, which verify the same tokens with this key"],
    "stays_isolated": ["Customer single sign-on, which uses the identity provider's own key"],
    "rationale": "Read the JWKS URL configured in each service that verifies session tokens."
  },
  "exposure": { "harvest_now_decrypt_later": "not_applicable", "data_lifetime": "short", "key_lifetime": "long", "reachability": "public", "rationale": "Tokens expire in 1 hour; the signing key has no rotation schedule." },
  "control": "first_party",
  "severity": { "level": "medium", "rationale": "Low by the bands (short-lived session tokens); raised one level because three services trust this key.", "raised_by_blast_radius": true },
  "migration": {
    "target": ["ML-DSA-65"],
    "approach": "add_pq_alongside_classical",
    "steps": ["Make the signing algorithm configurable", "Publish an ML-DSA key in the JWKS", "Verify both during rollout", "Switch signing", "Retire the RSA key"],
    "blockers": ["Confirm the JOSE library version in every verifier supports ML-DSA"],
    "effort": "medium",
    "references": ["FIPS 204", "RFC 9964"]
  },
  "remediation_status": "open",
  "confidence": "high",
  "found_by": "agent-repo-billing-api"
}
```

Per verdict:

| Field | `confirmed` | `needs_validation` | `rejected` |
|---|---|---|---|
| `asset`, `evidence`, `found_by` | required | required (`unknown` values allowed in `asset`) | `evidence` and `found_by` required |
| `exposure`, `control`, `severity`, `remediation_status`, `confidence` | required | no `severity` | no `severity`, no `exposure` |
| `evidence_level` | required, and it must match the evidence | optional | not allowed |
| `blast_radius` | required when `quantum_status` is `vulnerable` | optional | not allowed |
| `migration` | required when `quantum_status` is `vulnerable` or `symmetric_review` | optional | not allowed |
| `blockers`, `validation_plan` | not allowed | required | not allowed |
| `provisional_band` | not allowed | optional: the band it would take if confirmed | not allowed |
| `asset.key_bits` | required when `quantum_status` is `vulnerable` (null when not shown) | optional | optional |
| `on_by_default` | optional, used for ranking | optional | not allowed in practice |
| `reason` | not allowed | not allowed | required |

For observation flags on checks and evidence follow [RUN-CONTROLS.md](RUN-CONTROLS.md).

Evidence kinds: `source` (repository-relative path and line), `config` (path or resource identifier), `observation` (what a read-only command showed, with `method` holding the exact command, `observed_at`, and `live`), `document` (a public URL and retrieval date), `internal_document` (an internal runbook, wiki page, architecture document or ticket: its title or location in `ref`, and the date you read it), `attestation` (who answered and when).

`observation` covers two cases, told apart by `live`. A command against a running system (a handshake, a cloud describe call, a DNS query, a read through a tool connector) has `"live": true`; it is allowed only when the run enabled live observation, and it stays inside the hard limits in [SKILL.md](SKILL.md#safety-rules). A read-only command against material you were already given, such as `git cat-file -p <tag>` to see a signature header, has `"live": false, "local_execution": false`; put the object or resource it read in `ref`. Never run a command that fetches from a remote, contacts a key server or invokes a signing key.

The `evidence_level` follows from the evidence, and the validator checks it:

| `evidence_level` | The record has | What the report may say |
|---|---|---|
| `live` | at least one observation with `"live": true` | "is in use", "the endpoint negotiates" |
| `code` | source, config or a local observation, and no live observation | "the code selects", "the configuration sets"; not confirmed on the running system |
| `stated` | only `document`, `internal_document` or `attestation` evidence | "the runbook says", "the vendor states" |

An internal document can be out of date, and nothing in it has been checked. A record that rests on one is `stated`, and a fact that matters should also get a `needs_validation` record naming who can verify it.

## Merging and the coverage critic

When the unit agents have finished, the parent runs:

```sh
node <skill-dir>/merge-findings.cjs <output-dir>/units --out <output-dir>/findings.json \
  --ledger <output-dir>/coverage-ledger.json
```

This writes the working `findings.json`, records each unit's outcome in the ledger, writes `uncovered.json`, and writes `merge-conflicts.json` when two agents disagree about the same fingerprint (exit code 3). Conflicts go to Phase 3.

Then the parent launches one fresh **coverage critic**. It receives `scope-map.md`, the ledger and `uncovered.json`, may read the audited material, and writes nothing. It returns:

```json
{
  "missing_units": [{ "kind": "system", "name": "backups", "reason": "deploy/backup.yml encrypts to a PGP key; no unit covers backups", "starting_points": ["deploy/backup.yml"] }],
  "reopen": [{ "coverage_id": "repo/billing-api", "reason": "infra/ directory holds Terraform that the unit's reviewed list does not include" }],
  "stop": false
}
```

The critic checks: each of the five areas has units that match what the scope map says is in it, or an `out_of_scope` unit with a real reason; repositories, systems, vendors and ecosystems named in the scope map or in `uncovered.json` that have no unit; units marked `covered` whose `reviewed` list leaves out part of the unit; units with zero records where the scope map says cryptography is in use; vendors found in code but absent from the vendor units; `partial` units whose unresolved part could be done now.

The parent adds accepted units as `planned` and reopens the units the critic named. To reopen a unit: rename its `unit-result.json` (for example to `unit-result.wave-1.json`) so the merge no longer reads it, and reset the ledger entry to `planned` with `agent_id` null and `reviewed`, `checks`, `unresolved` and `result_fingerprints` empty. Give the new agent the earlier result as prior records, so it keeps the fingerprints. Then validate the ledger, run another wave and merge again; the merge rebuilds every unit's `result_fingerprints` from the records it finds.

How many critic rounds to run depends on the profile; see the table in [SKILL.md](SKILL.md#profiles-thorough-runs-only). When time or budget ends first, every untouched unit is `deferred` with the reason and the report says so.
