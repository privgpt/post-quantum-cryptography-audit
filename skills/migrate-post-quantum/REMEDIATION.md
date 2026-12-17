# Remediation

The audit finds and plans. Remediation carries the plan out: for every chosen work item that is a code or configuration change in a repository, an agent opens a pull request (draft and handed off after local tests pass by default, or ready for review / stayed with if `strategy.md` asks for it). Everything that is irreversible or reaches outside the repository stays with a person.

### The one decision

The audit ends with `REMEDIATION-PLAN.md`. The parent then asks one question, once, not per item:

```text
Which work items should I remediate?
1. All code-fixable items (<IDs>)
2. Only these: <you name the IDs>
3. None for now
```

"Code-fixable" means the work item's delivery is a pull request and no blocker in the plan still stands. If any of those items require dependency or runtime upgrades (especially major versions), ask whether to include those upgrades at this point when the human picks which items to remediate, rather than asking up front.

Always stop after the report for explicit human approval of which work items to remediate (unless `strategy.md` chose `audit_only`, in which case the run ends after the report). Record the decision in `run-metadata.json`:

```json
"remediation": { "decision": "all_code_fixable", "work_items": ["WI-001", "WI-003", "WI-004"], "decided_by": "name or handle", "decided_at": "2026-12-10" }
```

For audit-only runs set `decision` to `audit_only`. Otherwise use `ask_after_report` until the human chooses, then `all_code_fixable`, `selected` or `none`.

That decision lets the agent open pull requests. It does not approve any change: **a person merging a pull request is the approval of that change.** Set the `remediation_status` of the records in a chosen item to `approved`, then `in_progress` when the pull request is open.

## What an agent does, and what stays with a person

**The agent does, for a chosen work item:**

- Changes source code, tests, dependency versions and configuration files in a repository, on a new branch.
- Opens a pull request, as a draft by default, or ready for review if the user or `strategy.md` asked for it.
- Opens the pull request after local tests pass and hands it off by default without further pushes or replies. If the user or `strategy.md` asked to stay with open pull requests, gets CI green, fixes failures, answers and applies review comments, resolves conflicts and rebases, until the pull request is merged or closed.
- Writes the change request, runbook or vendor message for a person to carry out or send.

**A person does, always. These become tracked tasks with an owner, never agent actions:**

- Merging.
- Generating, importing, rotating, revoking, deleting or disabling keys and certificates in any real environment, and any HSM or key ceremony.
- Applying changes to production or shared infrastructure (running `apply`, deploying, changing a live load balancer, identity provider or KMS).
- Sending anything to a vendor, customer or partner.
- Accepting a risk.

**Never:**

- Merge, enable auto-merge, or push to a protected or default branch.
- Get CI green by weakening it: no skipping or deleting tests, no disabling checks, no bypassing hooks or branch protection.
- Remove or disable the classical algorithm in the same change that introduces the post-quantum or hybrid one, unless a person explicitly asked for a single switch. Add first, switch second, remove last.
- Weaken a security control to make a migration easier: no disabling certificate verification, no downgrading protocol versions, no accepting unsigned input during a transition.
- Implement a cryptographic algorithm by hand, or pull in an unreviewed implementation. Use the platform's standard library or a maintained, widely used library, and say which and why in the pull request.
- Design your own hybrid. Combining a classical and a post-quantum secret with your own concatenation, key derivation or message layout is a new cryptographic construction. Use a hybrid only as the protocol standard and the installed library define it; if there is none for this format, the item waits, or moves to a format that has one.
- Change a format, protocol or default that another party reads without a path for the parties that have not changed yet. See "Interoperability" below.
- Present a larger classical key (RSA-4096, a bigger Diffie-Hellman group, P-521) as the fix. It may be done as a stopgap when the plan says so, labelled "stopgap" in the title and description, and the record stays open.
- Add something the work item does not ask for. If the requirement is already met, deliver no change.
- Put the audit's findings, the inventory or internal hostnames into a public pull request or commit message. Describe the change, not the weakness map.
- Touch anything outside the chosen work item.
- Change CI, build or release workflow files, unless the chosen work item names that file (for example a release signing step). Never change branch protection, required checks, repository or organization settings, secrets, runners or webhooks.
- Change anything outside the repository: the machine the agent runs on, its system services, packages, shell or SSH configuration, or any shared or production system. A change to a server's configuration is a file in a pull request, applied by a person.

### The four fix rules

These come from the [work list](WORKLIST.md#fix-step) and apply to every work item. Copy them into the remediation agent's brief.

1. **Test the unchanged product against the requirement on every supported runtime first. If it already meets it, deliver no change and show the evidence.** A runtime or library upgrade may already have brought the hybrid or the option the item asks for. Then the deliverable is the evidence (the command, its output, the versions), no pull request is opened, and the records are updated at re-audit. If you think an extra is worthwhile, such as a new setting or a stricter default, propose it separately as a note for a person. Do not put it in the change. In one measured fix task every run added an extension where no change was needed; this rule exists because of that.
2. **Change only what the requirement names.** No refactoring on the way, no extra options, no unrelated dependency updates.
3. **Test beyond the default**: algorithms outside the default list, classical-only peers, upgraded and current releases together. A change that works between two up-to-date ends and breaks an older client is not done.
4. **Apply the change everywhere the mechanism is configured; check that an older protocol version does not bypass it.** A hybrid group set on one listener and not on the second, or a TLS 1.2 path that never reaches the new setting, leaves the finding open.

### Interoperability

A change to anything another party reads (a token, a signed or encrypted file format, a wire protocol, a published key) must not break the parties that have not changed yet.

- Find every reader first: other services, deployed clients, partners, stored data. Name them in the pull request.
- Readers before writers. Make every reader accept the new form alongside the old, release that, and only then switch the writer. These are separate pull requests.
- Version the format, so a reader can tell old from new, and keep reading the old form until the last old item has expired.
- If a reader is outside the organization (a partner, a customer's integration), the switch is a human task agreed with that party. The agent's part is the reader-side change and making the algorithm configurable, with the current behaviour as the default.
- Use the post-quantum or hybrid mode that the format's standard and the installed library define. If the format has none, do not invent one: record `wait_for_ecosystem`, or propose a move to a format that has one as its own work item.
- Test old writer with new reader, new writer with new reader, and show what an old reader does with the new form.

### Phase 6: Implement the chosen work items

One remediation agent per pull request. Each receives the work item, its records, [ALGORITHMS.md](ALGORITHMS.md), the relevant companion and these rules. Do not ask before each step; the rules above are the limits.

For each item:

1. **Re-read the evidence and test the unchanged system.** Code moves. Confirm every record in the item still describes the current state, and test the unchanged product against the requirement (fix rule 1). If a record no longer applies, drop it from the item and say so in `remediation/<item-id>.md`. If the whole requirement is already met, stop here: write the evidence and open nothing.
2. **Check that the target is reachable now.** Confirm from the installed versions and their documentation that the library, runtime, product or provider supports the target algorithm or hybrid. Clear each `migration.blockers` entry with evidence. If a blocker stands, do not open a speculative pull request: do the part that does not depend on it (often the change that makes the algorithm configurable), and record the rest as waiting, with what it waits for.
3. **Design the transition, not just the end state.** Write down, in the pull request description:
   - what changes for producers and for consumers, and in which order they deploy;
   - how old and new coexist (dual verification, both keys published, hybrid group preferred with classical fallback);
   - how stored data, issued tokens and deployed clients that still use the old algorithm are handled, and until when;
   - size and performance effects, with the limits you checked (header sizes, column widths, handshake size);
   - how to roll back.
4. **Make the algorithm configurable** where the code allows it, with a safe default, instead of replacing one hard-coded name with another.
5. **Make the smallest change that completes the step.** One step of the transition per pull request: for example "accept ML-DSA and RSA signatures" is one change; "sign with ML-DSA" is the next.
6. **Test.** Add or update tests that fail without the change: a round trip with the new algorithm, acceptance of the old one during the transition, rejection of algorithms that are not allowed. Run the repository's own tests and linters before pushing, and follow the repository's contribution rules (branch names, commit and title format, templates).
7. **Open the pull request**, as a draft by default (or ready for review if `strategy.md` or the user requested it). The description states the work item ID, what changed, the transition order, how it was tested, how to roll back, and what a person must still do (key generation, deployment order, configuration in other systems).
8. **Hand off or stay with the pull request**: by default, record in `remediation/<item-id>.md` that the pull request was handed off after local tests passed. If the user or `strategy.md` asked the agent to stay with open pull requests until merged or closed:
   - **CI.** Watch the checks. When one fails, read the log, fix the cause and push. If the failure has nothing to do with the change, re-run it once; if it fails again, say so in a comment with the evidence, and do not change unrelated code to hide it.
   - **Review comments.** Answer every comment. Apply the change, or reply with the reason you are not changing anything, then resolve the thread. A comment that needs a product or risk decision is named as such and left open for the reviewer.
   - **Conflicts.** When the base branch moves and the pull request conflicts or falls behind, rebase or merge the base in, as the repository prefers, and re-run the tests.
   - **Keep the description true** as the change evolves.
   - **Waiting.** When everything is green and nothing is unanswered, the pull request waits for a person. Check back on whatever schedule the platform offers. If the platform cannot schedule a return, say in `remediation/<item-id>.md` exactly what is pending, and resume when asked.
   - **The end.** Merged: record it and go to Phase 7. Closed without merging: record the reason, set the records back to `open` or `blocked`, and do not reopen it.
9. **Write and keep current `remediation/<item-id>.md`** in the output directory: what was done, the pull request link and its state, what is waiting on a person, and what remains.

If a work item turns out to need more than the plan described, finish the part the plan covers and add the rest to `REMEDIATION-PLAN.md` as a new work item. Stop and ask only if going on would mean an action from the "a person does" list.

### Human tasks

Each work item, or part of one, that a person must do is a tracked task: what to do, the owner by role, what it unblocks, and the runbook, change request or message the agent prepared. List them in `REMEDIATION-PLAN.md` and in `remediation/<item-id>.md`. Create tickets in an issue tracker only when the strategy says to and names the tracker.

### Common patterns

These are starting points. Check each against the installed software.

| Finding | Usual path |
|---|---|
| TLS endpoint without a hybrid group | Ensure TLS 1.3 is enabled; upgrade the TLS library or proxy to a version with the hybrid group; add the hybrid group first in the preference list and keep the classical groups; verify with one handshake; watch for clients or middleboxes that fail on larger handshakes |
| Outbound client that does not offer a hybrid group | Upgrade the runtime or TLS library; remove pinned curve lists; verify against an endpoint known to support it |
| SSH key exchange | Upgrade OpenSSH to a version with a post-quantum hybrid key exchange; remove restrictive `KexAlgorithms` lists or add the hybrid method first; host and user keys stay classical until the ecosystem offers post-quantum signatures |
| JWT or other signed token | Make the algorithm and key set configurable; publish the new key alongside the old; make every verifier accept both; switch the signer; retire the old key after the longest token lifetime; check token size limits |
| Data encrypted to a public key (backups, envelopes, PGP, JWE) | Find who reads the format. If the format has a standard post-quantum or hybrid mode that the installed library offers: readers accept both first, then the writer switches, with a version marker. If it has none: do not build one; make the algorithm configurable and record what is awaited. Existing ciphertext: whether to re-encrypt is a decision for a person, because old copies an outsider already holds stay exposed. Record that honestly |
| Asymmetric KMS or HSM key | Check the provider's documentation for post-quantum key specs; creating the new key and moving users to it is a human task; the code change is making the key identifier and algorithm configurable |
| Certificates and private CAs | Leaf certificates follow what the issuer offers. For a private CA, plan a new hierarchy rather than editing the old one; this is a human-led project and the agent's part is the inventory and the configuration changes |
| Code and artifact signing | Add a second signature with the new algorithm where the format allows it; update verifiers first; long-lived embedded verification keys need a product decision |
| Library default | Test first: the installed version may already negotiate the hybrid, and then no change is needed. Otherwise set the algorithm explicitly, or upgrade to a version whose default is acceptable |
| Vendor-controlled use | Enable the vendor's option if one exists; otherwise the work item is the questionnaire, a tracked request and a review date |
| No standard or implementation yet | `wait_for_ecosystem`: record what is awaited, who watches for it, and a review date. Reduce exposure meanwhile if possible: shorter key and credential lifetimes, less data over that path |

### Phase 7: Re-audit

After changes are merged and deployed, or at the review date:

1. Re-run the units that the work items touched, as a scoped run with the previous output directory as the prior run.
2. For each record in the work item:
   - The vulnerable use is gone, or replaced by a hybrid or post-quantum use that a fresh agent confirmed: set `remediation_status: remediated` with `remediation_evidence` naming the change and how it was verified, and add the new `hybrid` or `post_quantum` record. Use live observation (if enabled in `strategy.md`) to confirm what the running system now does, and label the evidence accordingly.
   - Only part of the transition is done (for example, both algorithms accepted, signer not yet switched): keep `in_progress`.
   - The change exists only on a branch or in a pull request: not remediated.
3. Reopen any previously remediated use that returned. Review every record marked `carried_forward` and clear that flag after checking its status. Validate the run and re-export the CBOM.
4. Run `node <skill-dir>/diff-findings.cjs <prior>/findings.json <current>/findings.json --out <current>/diff.json`. Report regressions and missing evidence separately from verified fixes. Update the reports.

A record is `remediated` because someone verified the new state, not because a pull request was merged.

### Remediation in a multi-agent workstream

The orchestrator assigns chosen work items the way it assigned units, with a brief containing the item, its records and the rules above. **One agent owns each pull request to the end**: the agent that opened it is the one that fixes its CI, answers its reviews and rebases it, and no other agent pushes to its branch. Each agent writes only to its branch and to `remediation/<item-id>.md`. The orchestrator updates `findings.json`, tracks the human tasks and their owners, and schedules the re-audit.
