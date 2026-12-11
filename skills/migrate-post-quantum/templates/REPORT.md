**Confidential.** This report maps where cryptography is weakest. Share it only with people who need it.

# Post-quantum cryptography audit: `<system or organization>`

Produced with the `migrate-post-quantum` skill. Run `<run_id>`, `<date>`. Run status: `<complete | incomplete: reason>`. Coverage: `<full | partial: n of m units covered>`.

## 1. Run summary

| | |
|---|---|
| Scope | `<repositories, system areas, vendor groups, ecosystems>` |
| Path | `<work list | thorough: quick, standard or deep>` `<state here if this is a partial pass, and what it left out>` |
| Threat profile | `<accelerated | harvest-first>` `<one sentence on what that means for the ranking>` `<"Smaller keys first" if that ranking option is on>` |
| Start | `<interview: strategy.md | strategy_file: strategy.md>` |
| Live observation | `<off (default) | turned off by <who> | on: what was observed, with which access>` |
| Assumptions | `<the choices the run made without asking, or "none">` |
| Verification | `<gap pass by the lead | independent verifiers | self-review by the agent that wrote the records>` |
| Access | `<what could be seen: repositories, connectors, web search; which areas were documents only>` |
| How facts were established | `<n>` verified live, `<n>` code only, `<n>` stated, `<n>` unchecked (needs validation) |
| Confidentiality lifetimes | `<where they came from, or "not provided: recorded as unknown">` |
| Prior runs used | `<paths or none>` |

## 2. Posture

`<One paragraph in plain words: how much classical public-key cryptography is in use, where the exposure to harvest-now-decrypt-later is, what is already hybrid or post-quantum, and what could not be established.>`

## 3. Counts

| Area | High | Medium | Low | Informational | Needs validation |
|---|---|---|---|---|---|
| Product | | | | | |
| Build and release | | | | | |
| Cloud infrastructure | | | | | |
| Corporate systems | | | | | |
| Vendors | | | | | |

`<For an area that was out of scope or could not be seen, write that in its row instead of zeros.>`

Already hybrid or post-quantum: `<n>` uses. Rejected candidates kept on record: `<n>`.

| Confirmed records | Verified live | Code only | Stated |
|---|---|---|---|
| `<n>` | | | |

"Verified live" means observed on the running system in this run. "Code only" means read in source or configuration and not confirmed on the running system. "Stated" means a document or a person says so and nobody checked.

### Keys and roots that several systems trust

| Key or root | Reach | What falls next | What stays isolated | Finding |
|---|---|---|---|---|
| | `<multiple systems | organization-wide>` | | | `<#>` |

`<Or "None found". If reach is unknown for some records, say how many and point to NEEDS-VALIDATION.md.>`

## 4. Findings

One row per distinct fact. Ranked by band; inside a band, on by default before optional, then confidentiality before signatures, then more relying parties and longer lifetimes.

| # | Severity | Finding | Where | Function | Key size | Evidence | Reach | Control | Approach | Work item |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | `<first place, "+ n more">` | | `<bits, or "not shown">` | `<Verified live | Code only | Stated>` | | | | |

`<Mark severities raised by blast radius with a dagger, and those lowered by the harvest-first profile with an asterisk and their band before. Explain both under the table.>`

`<Word each finding to match its evidence. "Code only": the code or configuration selects it; not confirmed on the running system. "Stated": a document says so.>`

## 5. Top findings in detail

`<Every high record, and at most the ten top-ranked records in total. About 150 words each. Everything else is its row in the table above.>`

### `<title>` (`<severity>`)

- Fingerprint: `<fingerprint>`
- What: `<algorithm, parameters, key size, function, protocol>`
- Evidence: `<Verified live | Code only | Stated>`: `<kind, reference, what it shows>`
- What it protects: `<data or trust, lifetime, who could record or forge>`
- What falls next: `<systems that trust this key or root>`
- What stays isolated: `<and why>`
- Why this severity: `<one sentence from the record>`
- Migration: `<target, approach, steps>` `<Stopgap, labelled as one, if the record has it>`
- Blockers: `<list or none>`

## 6. Already hybrid or post-quantum

`<List, with the evidence label. Only a "Verified live" entry may say the running system negotiates or uses it.>`

## 7. Vendors

| Vendor | Tier | Data | Strongest evidence | Key exchange | Signing | Next step |
|---|---|---|---|---|---|---|

Detail: `VENDOR-STATUS.md`. Questionnaires ready to send: `questionnaires/`.

## 8. Needs validation

`<n>` records need a fact this audit could not establish. The most important:

1. `<title>`: `<missing fact>`. Check: `<exact check or question>`. Who can verify: `<role or team>`.

Detail: `NEEDS-VALIDATION.md`.

## 9. Symmetric and hash notes

`<Only in a thorough run that recorded them: a short list. Otherwise delete this section and say under Coverage that symmetric cryptography and hashing were out of scope.>`

## 10. Coverage

| Area | Units | Status |
|---|---|---|
| Product | | |
| Build and release | | |
| Cloud infrastructure | | |
| Corporate systems | | |
| Vendors | | |

| Status | Units |
|---|---|
| Covered | |
| Partial | |
| Blocked | |
| Deferred | |
| Out of scope | |
| Not applicable | |

`<List every partial, blocked, deferred and out-of-scope unit with its reason. Say what was excluded and why, which helper returned late if any, and what the gap pass or the last coverage critic reported.>`

## 11. Limits

- Configuration read from repositories may differ from what is running. Findings labelled "Code only" were not confirmed on the running system, and findings labelled "Stated" were not checked at all.
- Blast radius lists the systems this audit could see trusting a key. Others may exist.
- Vendor claims were not independently tested unless the evidence is marked as observed.
- The scanner and the agents can miss uses, especially algorithms chosen by library defaults, generated configuration and systems that are not described in source.
- Standards and product support change. Statements about what a version supports are as of the cited date.
- `<Run-specific limits.>`

## 12. Next step

Nothing has been changed. `REMEDIATION-PLAN.md` proposes `<n>` work items, `<n>` of them code-fixable now.

`<Either the one question: "Which should I remediate: all code-fixable items (<IDs>), only some (name the IDs), or none?" Or, when the strategy decided it: "The strategy says to open pull requests for all code-fixable items; that starts now.">`

For each chosen item that is a code or configuration change, I open a draft pull request and hand it off after local tests pass (or ready for review / stay until merged or closed if `strategy.md` asked for it). Merging it is your approval of that change. Key and certificate operations, production changes and vendor contact stay with a person.

A plain-English memo and a short chat summary of this report can be written on request.
