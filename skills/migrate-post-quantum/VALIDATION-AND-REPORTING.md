# Verification, consolidation and reporting

Phases 3 and 4 below belong to the thorough path. On the default work list path the lead merges, rates and ranks as [WORKLIST.md](WORKLIST.md) says, runs its gap pass in place of Phase 3, and then does steps 4 to 7 of Phase 4 (threat profile, ledger, validation, CBOM). Phase 5, reporting, is the same for both paths.

### Phase 3: Verify the records with fresh eyes

After the last merge of Phase 2, the working `findings.json` holds every unit agent's records. The parent now gives records to fresh verifiers that did not work on the unit they check.

What gets verified:

| Profile | Verified |
|---|---|
| `quick` | Every `confirmed` record that is `high`, and every merge conflict |
| `standard` | The above, every `needs_validation` record, and for each unit a sample of the remaining records: at least 5, or all when there are fewer |
| `deep` | Every record |

Never skip verification of `high` records. If a sampled record in a unit is wrong, verify all of that unit's records.

Batch records by unit, at most about 15 per verifier, so the verifier can keep the context in mind. Each verifier receives [ALGORITHMS.md](ALGORITHMS.md), the unit's selected companions, `scope-map.md`, the safety rules, the records, and this prompt. It does not receive another verifier's conclusions.

#### Verifier prompt

```text
You did not write these records. For each one, try to show that it is wrong.
You change nothing in the audited systems, read no secret material, and contact
no vendor. Use read-only live observation, inside the safety rules, only if your
brief enables it (it is off by default).

For every record:
1. Open every evidence item. Confirm the path, line, resource or URL exists and
   shows what the description says. For a document, open the URL and confirm it
   still says it, for the product and endpoint the record names.
2. Establish the algorithm and parameters yourself, from the code, the
   configuration or the documented default of the installed version. Check family,
   function and quantum_status against ALGORITHMS.md.
3. For a confirmed record, check that it is a real use: not a test, fixture,
   comment, dead code or a mention in documentation, and that it is in the unit
   it claims. For a rejected record, check the opposite: that the reason holds
   and no real use hides behind it. A vendor's or project's own documentation
   is valid "document" evidence of what that product does; it is not evidence
   that this system uses it.
4. Check exposure: what the use protects, whether an outsider could record the
   ciphertext, and the data and key lifetimes. A lifetime that is not supported by
   the scope map or a cited document must be "unknown".
5. Check the blast radius: open what the record says trusts the key and confirm
   it does. Look for a system the record missed, and for one it lists that
   has its own key. Reach must be "unknown" when it was not established.
6. Check the evidence level. "live" needs an observation of the running system
   that you can see the command and date for. A record built on a document is
   "stated". Check that the title and description do not claim more than the
   level supports: nothing is "in use" or "absent" on a live system on the
   strength of code or a document.
7. Check severity against the bands in ALGORITHMS.md, including the blast
   radius step, before any threat-profile adjustment. A "high" must fit one of
   the three high cases. Check the one-sentence reason and the key size.
8. Check the migration: the target fits the function, the steps are specific to
   this code or system, and support claims about a library, product or vendor are
   cited or listed as blockers. The target is never a larger classical key, a
   hybrid is one the standard and the installed library define, and the steps
   do not break a party that has not changed yet.
9. Check that the record is on the topic (a public-key use) and states a fact no
   other record in your batch states. If two do, say which to join.
10. For needs_validation: the missing fact is really missing, is decisive, and the
   plan is an exact read-only check or question, with who can run it. If you can
   settle it within the rules, settle it and return the corrected record.
11. Look once around the evidence for a neighbouring use the record missed. Report
   it under "missed"; do not write a record for it.

Return exactly one JSON object and no other text:
{
  "verifier_id": "<your id>",
  "results": [
    { "fingerprint": "...", "decision": "verified" },
    { "fingerprint": "...", "decision": "replace", "reason": "...", "record": { ...complete corrected record... } },
    { "fingerprint": "...", "decision": "reject", "reason": "..." }
  ],
  "missed": [ { "unit": "<coverage_id>", "where": "...", "what": "..." } ]
}
A replacement preserves found_by and also_found_by. Keep the fingerprint unless the locator or algorithm was wrong. A new fingerprint must be unused.
```

The verifier's result is saved as `verification/<verifier-id>.json`. In a single session, follow [ORCHESTRATION.md](ORCHESTRATION.md#single-session-procedure).

**Merge conflicts.** For each entry in `merge-conflicts.json`, give both versions to one verifier, which returns a single `replace` record. The parent then corrects the unit result that lost, noting the verifier's decision in that unit's `notes`, and merges again until there are no conflicts.

`apply-verification.cjs` checks every verifier result before applying any. A malformed result is discarded and the batch is given to a new verifier. It is not repaired by hand.

### Phase 4: Consolidate

The parent, and only the parent, now edits `findings.json`:

0. **Join duplicates.** `merge-findings.cjs` joins records with the same fingerprint. Records from different units that state the same fact are still separate at this point. Apply the [merge rules](WORKLIST.md#merge-one-entry-per-distinct-fact): two records stay separate only when they differ in the key, the role, the code or setting that makes the choice, or the severity. Otherwise keep one, move the other's evidence into it, and delete the other. Drop records that are off the topic unless the request asked for them.
1. **Apply verifier decisions.**

   ```sh
   node <skill-dir>/apply-verification.cjs <output-dir>/findings.json <output-dir>/verification
   ```

   `verified` sets `verified_by`. `replace` substitutes the verifier's record and sets `verified_by`. `reject` turns the record into a `rejected` record that keeps the fingerprint, title, scope, evidence and `found_by`, drops everything else, and carries the verifier's reason. The script refuses a verifier that wrote the record it verifies, and two verifiers that disagree. It lists the replacements that changed the family or function, or raised the severity to `high`: give those to a second fresh verifier and apply its result the same way. It writes the verifiers' `missed` items to `missed.json`.
2. **Handle `missed.json` and uncovered items.** Each becomes a new or reopened unit and goes through Phase 2, or is recorded as `deferred` with the reason.
3. **Link related records** with `related`: a repository's use of a library and the library's dependency record; a client and the vendor endpoint it calls; a TLS endpoint's key exchange and its certificate; a signer and its verifiers in other repositories.

   **Complete the blast radius** where a unit agent could not see past its unit. The parent sees every unit: for each key, certificate authority or signing root, collect the records in other units that verify with it or trust it, and update `reach`, `what_falls_next` and `stays_isolated`. If that changes a reach from `single_system` or `unknown` to a wide one, apply the blast radius step and have the changed record verified.
4. **Apply the threat profile**, once:

   ```sh
   node <skill-dir>/apply-threat-profile.cjs <output-dir>/findings.json --profile accelerated
   ```

   With `accelerated`, the default, the script changes nothing: the bands already rate signing keys that many parties pin as `high`. With `harvest-first`, confirmed vulnerable signature records at `high` move down to `medium`, keep `base_level: "high"` and are marked `adjusted_by_threat_profile`. It is safe to run again.
5. **Update the ledger**: each unit's `result_fingerprints` must list exactly the fingerprints of the records whose `scope.unit` is that unit.
6. **Validate.**

   ```sh
   node <skill-dir>/validate-findings.cjs <output-dir>/findings.json
   node <skill-dir>/validate-coverage-ledger.cjs <output-dir>/coverage-ledger.json --findings <output-dir>/findings.json
   ```

   Fix every error. Validator success proves format and consistency only.
7. **Export the CBOM.**

   ```sh
   node <skill-dir>/export-cbom.cjs <output-dir>/findings.json --out <output-dir>/cbom.json --name "<system name>"
   ```

   `cbom.json` is a CycloneDX 1.6 document. Each distinct algorithm is a `cryptographic-asset` component; each place it is used is an entry under `evidence.occurrences`, and each record's fingerprint is kept as a property so the CBOM traces back to `findings.json`. Only active `confirmed` records are exported. Remediated records remain in the audit history. The count of omitted records is in the metadata. Vendors with confirmed records also appear under `services`.

After this step, do not run `merge-findings.cjs` over `findings.json` again in this run: it rebuilds the file from the unit results and would discard the consolidation. If a late unit result arrives, merge it into a separate file, have its records verified, add them to `findings.json`, and then repeat steps 3 to 7 (links, threat profile, ledger, validation, export). The threat profile script skips records it already adjusted.

Follow [RUN-CONTROLS.md](RUN-CONTROLS.md) and run `node <skill-dir>/pqm.cjs validate-run <output-dir>` with the proposed status before reporting. Set `run_status` to `complete` only when every unit has a final status, every record that required verification has `verified_by` (thorough path) or the gap pass is done (work list path), there are no open conflicts, and all validators pass. Otherwise set `incomplete` with the reason.

### Phase 5: Report

Derive every report from the validated `findings.json` and ledger. The prose never changes a verdict, a severity or a blocker. Use the templates.

#### Keep it short

A report that is too long does not get read. The limits:

- The ranked findings table comes straight after the summary, one row per record, highest first.
- Detail sections only for `high` records, and for at most the ten top-ranked records in total. Each detail section is at most about 150 words. Everything else is its table row; the evidence is in `findings.json`.
- No section for something the run did not look at. Symmetric and hash notes appear only in a thorough run that recorded them.
- A larger classical key appears only with the word "stopgap" next to it.
- As a guide, `REPORT.md` for one codebase stays under about 1,500 words plus its tables.

#### Say how each fact was established

Every finding in every report carries one of these labels, taken from the record:

| Label | Record | Meaning |
|---|---|---|
| Verified live | `confirmed`, `evidence_level: live` | Observed on the running system during this run |
| Code only | `confirmed`, `evidence_level: code` | Read in source, configuration or local material. Not confirmed on the running system |
| Stated | `confirmed`, `evidence_level: stated` | A public document, an internal document or someone's answer says so. Not checked |
| Unchecked | `needs_validation` | Not established. The report names the check and who can run it |

Never claim that a control or an algorithm is in use, or absent, on a live system unless it was observed live. If only code was checked, say so in the sentence that makes the claim. The run summary gives the count of confirmed records at each level, so a reader can see at once how much of the report rests on live observation.

#### `REPORT.md` ([templates/REPORT.md](templates/REPORT.md))

1. **Run summary**: whether the run started with an interview or a provided `strategy.md`, scope, path (work list or thorough, with the profile), threat profile and ranking option (explaining the fixed defaults used, such as `accelerated` profile, hybrid-first migration target, and draft/hand-off pull requests when not overridden), what was observed live and with which access (or that live observation was off), whether area G local builds were off (static-only, default) or enabled, the assumptions the run made, whether verification was the work list's gap pass, independent or a self-review, source of the confidentiality lifetimes, prior runs used. Run status and coverage are separate facts: a run can be `complete` (every phase finished, validators pass) while units are `partial`. State both. A `quick`, scoped, budget-limited or incomplete run says in its first paragraph that it is partial and what it left out.
2. **Posture in one paragraph**: where the organization stands, in plain words.
3. **Counts**: records by severity and by area (product, build and release, cloud infrastructure, corporate systems, vendors); confirmed records by evidence level; how many are already hybrid or post-quantum; how many are `needs_validation`. Then the keys and roots that several systems trust, each with what falls next.
4. **Findings table**, ranked by band and then by the [rank rules](ALGORITHMS.md#rank): on by default before optional, confidentiality before signatures, more relying parties and longer lifetimes, confirmed before unconfirmed. Mark the ones raised by blast radius and the ones lowered by the `harvest-first` profile, with their `base_level`. Columns: rank, severity, title, where (the first place and a count of the others), function, key size, evidence label, reach, who controls it, proposed approach.
5. **Detail for each `high` record, and at most the ten top-ranked records in total**: what it is, the evidence and its label, what it protects, what falls next and what stays isolated, which line of the bands puts it where it is, and the migration with its blockers and any stopgap, labelled.
6. **Already hybrid or post-quantum**: a short list.
7. **Vendors**: a summary table; the detail is in `VENDOR-STATUS.md`.
8. **Needs validation**: count and the three most important; the detail is in `NEEDS-VALIDATION.md`.
9. **Symmetric and hash notes**, only in a thorough run that recorded them. Otherwise one line under coverage: they were out of scope.
10. **Coverage**: the five areas with the status of each, units by status from the ledger, every `partial`, `blocked`, `deferred` and `out_of_scope` unit with its reason, what was excluded and why, any helper that returned late, and what the gap pass or the coverage critic last reported.
11. **Limits**: what this audit cannot show. Always include: configuration in repositories may differ from what runs; vendor claims were not independently tested unless marked as observed; the scanner and the agents can miss uses; standards and product support change.
12. **Next step**: the mandatory human gate. Point to `REMEDIATION-PLAN.md` and ask once for explicit approval of which work items to remediate, with "all code-fixable items" as an option (unless `strategy.md` set `audit_only`).

The confidentiality notice is the first line of the report, above the title, as in the template.

#### `REMEDIATION-PLAN.md` ([templates/REMEDIATION-PLAN.md](templates/REMEDIATION-PLAN.md))

A proposal. Nothing in it has been done. Group records into work items a team can pick up, each with an ID (`WI-001`), the fingerprints it resolves, the owner type (a repository team, platform team, security team, vendor manager), its delivery (a pull request in a named repository, or a task for a person) and whether it is code-fixable now, the approach, concrete steps, how to verify, how to roll back, effort, dependencies on other work items, and what needs a human (key ceremonies, production changes, vendor contact). Order them:

A work item states its requirement in one sentence that can be tested, because remediation starts by testing the unchanged system against it. It names every reader of any format or protocol it changes, and never proposes a hybrid of its own design or a larger classical key as the fix; a stopgap is labelled as one.

1. Confidentiality uses exposed to harvest-now-decrypt-later with long-lived data.
2. Changes that fix many records at once: a runtime, base image or TLS library upgrade; a shared load balancer policy; a common token library.
3. Keys and roots with a wide blast radius, then other long-lived signing roots.
4. Algorithm agility work that later items depend on.
5. Vendor requests, which cost little to start and take long to finish.
6. Everything else, by severity.

End with the decision table: one row per work item, its delivery, whether it is code-fixable now, and an empty decision column. The human answers once, for the whole table.

#### `VENDOR-STATUS.md`

One row per vendor: group, tier, what data it holds or carries, strongest evidence (observed live, documented, attested, none), status of key exchange, status of signing, what was asked or should be asked, the questionnaire path. Then one short section per Tier 1 vendor.

#### `NEEDS-VALIDATION.md`

For each `needs_validation` record: what is claimed, the evidence so far, the exact missing fact, and the read-only check or question that settles it, with who can run it. No severities; where a record has a `provisional_band`, give it as "would be medium if confirmed" and order by it. Group the checks by who can run them, so a platform engineer or vendor manager can clear a batch at once.

#### `questionnaires/<vendor>.md`

From [templates/vendor-questionnaire.md](templates/vendor-questionnaire.md), one per Tier 1 and Tier 2 vendor that lacks sufficient evidence. The audit writes them. A human sends them.

Keep the reports proportional to the evidence. A clean unit is reported as clean, with what was checked. Do not invent low-severity findings to fill a table.

### Optional: a plain-English memo and a chat summary

`REPORT.md` is the complete record. Two shorter outputs sit on top of it for people who will not read it. Write them only when the human asks, after Phase 5, and only from validated records: they never add a finding, change a severity or drop a caveat about how a fact was established. They are confidential like the rest of the output. The skill does not post or send them; a person does.

#### `MEMO.md` ([templates/MEMO.md](templates/MEMO.md))

For smart engineers who are not cryptography experts. About 1,000 to 1,500 words.

- Plain English, active voice, short sentences, no em dashes. Put the real-world impact before the jargon, and explain a term the first time it appears.
- Agree the outline with the human first: the takeaways, the top risks and the workstreams. Then write.
- **Takeaways**: three or four bullets, each led by a few bold words.
- **What we looked at**: the surface by area, one short paragraph for each of the five areas, including the ones that were out of scope or could not be seen.
- **The top risks**: two or three. Commit to the top risks instead of telling the team to fix everything. Say for each what falls next and what stays isolated.
- **Action items**: three to five workstreams ordered by impact. Each opens with one plain sentence on the failure path, then two to four bullets with bold action labels. Mark easy configuration fixes "(quick win)". Each workstream names the work items in `REMEDIATION-PLAN.md` it stands for.

#### `SLACK-SUMMARY.md` ([templates/SLACK-SUMMARY.md](templates/SLACK-SUMMARY.md))

Something a reader can scan in 20 to 30 seconds. No preamble. Short bold headers. Bullets in the form "Label: one sentence". Move the details to a thread reply.

#### Final check for the memo and the summary

Before handing either over, read it once against this list:

1. **No overclaiming.** What was verified live is kept apart from what was seen only in code and from what a document states. Nothing is said to be in use, or absent, on a live system without live observation.
2. **No jargon walls.** A reader who does not know what a key exchange is can follow every paragraph.
3. **No raw-research clutter.** Strip fingerprints, evidence tags, internal file paths and tool output. Work item IDs stay, because the reader needs them to choose work.
4. **No "fix everything" lists.** Two or three risks, three to five workstreams.
5. **No premature tooling.** Do not recommend buying or building a tool before the reader knows what problem it would solve.
6. **Same facts as the report.** Every statement traces to a validated record, and the severities match.
