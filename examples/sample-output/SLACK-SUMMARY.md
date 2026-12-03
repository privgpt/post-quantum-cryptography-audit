> Example output for the made-up service in [`../sample-target`](../sample-target). A person posts this; the skill never posts.

**Post-quantum audit: parcel-api**

**Bottom line**
- Exposure: customer data recorded today on two paths could be read later, and nothing is protected against that yet.
- Confidence: all five findings come from code and configuration; the live systems could not be reached, so none was checked live.

**Top risks**
- Recorded customer data: API traffic and the partner export carry 7-year data that can be copied now and opened later (code only).
- Bastion identity: one key stands between operators and every host (code only).
- Lower: session tokens are signed with an older algorithm, but they last one hour and the key can be replaced in place (code only).

**What to do first**
- Public API: turn on hybrid key agreement, one configuration line (quick win).
- Partner export: start the format change with the partner now; their reader changes first, so no file becomes unreadable.
- Token signing: move the algorithm into configuration so it can be replaced.

**Not checked yet**
- Build and release, and corporate systems: out of scope for this run; the platform owner and the IT administrator can say what exists.
- ExampleMail: no evidence either way; the vendor manager sends the prepared questionnaire.

Full report and plan: the run's output directory, for people with access.

---

Thread reply:

- 5 confirmed findings (2 high, 2 medium, 1 low), 3 open questions.
- Covered: one product repository, its public endpoint and bastion configuration, one vendor, one dependency list. Two of five areas were out of scope.
- One verifier that wrote none of the records checked all eight.
- Work items: WI-001 (public API), WI-002 (partner export), WI-003 (bastion), WI-004 (token signing), WI-005 (vendor questionnaire). One decision is open: which of these to remediate. Chosen code items become pull requests that a person merges.
