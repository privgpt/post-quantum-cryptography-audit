# Examples

- [`sample-target/`](sample-target): a small made-up service, `parcel-api`, with a handful of deliberate cryptographic uses.
- [`sample-output/`](sample-output): what an audit of it produces. Start with [`REPORT.md`](sample-output/REPORT.md), then [`REMEDIATION-PLAN.md`](sample-output/REMEDIATION-PLAN.md).

The sample output shows a run on the thorough path, with four unit agents and one verifier, because that path exercises every file and script. A default work list run writes the same `findings.json`, ledger and reports, with helper notes under `units/` in place of unit results and no `verification/` directory.

| File | Written by |
|---|---|
| `strategy.md`, `run-config.json`, `run-metadata.json`, `scope-map.md`, `coverage-ledger.json` | The parent, in Phase 1 |
| `units/<unit>/unit-result.json` | One unit agent each, in Phase 2 |
| `verification/verifier-1.json` | A verifier, in Phase 3 |
| `findings.json`, `uncovered.json`, `missed.json`, `cbom.json` | The parent, with `merge-findings.cjs`, `apply-verification.cjs`, `apply-threat-profile.cjs` and `export-cbom.cjs`, in Phases 2 to 4 |
| `REPORT.md`, `REMEDIATION-PLAN.md`, `VENDOR-STATUS.md`, `NEEDS-VALIDATION.md`, `questionnaires/` | The parent, in Phase 5 |
| `MEMO.md`, `SLACK-SUMMARY.md` | The parent, on request, after Phase 5 |

In real use the output directory is outside the audited repository and is confidential. It is in this repository only because the target is invented.

Things worth noticing in the sample:

- Three of the eight records are `needs_validation`, not findings: the audit could not see the certificate, the vendor or the resolved dependency version, and says exactly what would settle each and which band each would take.
- Only two of the five findings are high: the two that expose 7-year customer data on the default path. The signature findings are medium and low.
- The SHA-1 cache key in the target is not a record. It is off the topic, and the report says so in one line.
- Every confirmed record carries its key size, or says that the repository does not show it.
- The export work item does not prescribe a combination of algorithms of its own design, and changes nothing the partner reads until the partner can read the new form.
- Each work item states a requirement that can be tested, and starts by testing the unchanged system against it.
- The run started from a setup interview: `run-metadata.json` records the start, the access that was found, what live observation looked at, and the assumptions the run made.
- Every finding is labelled "Code only". Live observation was enabled in `strategy.md`, but the made-up endpoint names do not resolve, so nothing was observed live and the report never says what the running systems do.
- The remediation plan says how each work item is delivered (a pull request or a task for a person) and which steps can start now, and ends with the one decision that is still open.
- The ledger has a unit for each of the five areas. Build and release and corporate systems are `out_of_scope`, with the reason and who could check, so the gap is visible.
- The bastion host key has a blast radius of several systems, and the report names what falls next. It stays medium, because the reach is not organization-wide.
- Three of the four audited units are `partial`, each with its reason. The run is complete, but it does not claim to have seen what it could not.
- The memo and the chat summary carry no fingerprints or file paths, name two top risks instead of five findings, and say that nothing was checked live.
- The SSH host key is listed as waiting, not as work, because the software has no post-quantum option yet.

`sample-output.test.cjs` keeps the sample honest: it replays the CLI workflow, compares the consolidated records and CBOM, and checks that every evidence reference points at a real line in `sample-target`.
