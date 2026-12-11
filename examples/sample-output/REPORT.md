**Confidential.** This report maps where cryptography is weakest. Share it only with people who need it.

# Post-quantum cryptography audit: `parcel-api`

> This is example output for the made-up service in [`../sample-target`](../sample-target). It shows the shape of a real report. A real one is written outside the audited repository and is not published.

Produced with the `migrate-post-quantum` skill. Run `run-1`, 2026-12-03. Run status: `complete`. Coverage: partial, 1 of 4 audited units fully covered, and 2 of the 5 areas out of scope (see section 9).

## 1. Run summary

| | |
|---|---|
| Scope | Product: repository `parcel-api` and ecosystem `npm`. Cloud infrastructure: system area `edge-and-access` (public TLS endpoint, bastion SSH). Vendors: group `communications`. Build and release, and corporate systems: out of scope |
| Path | Thorough, `standard` profile, because the request asked for independent verification of every record. The default is the work list |
| Threat profile | `accelerated`: the severity bands as written. Ranking: default |
| Start | Interview: `strategy.md` |
| Live observation | Enabled in `strategy.md`. Public DNS only: `api.parcel.example` and `api.examplemail.example` returned no address from where the audit ran, so no handshake could be made. Nothing was observed live; every system fact comes from files in the repository |
| Assumptions | Scope taken from the request: the repository, the systems its `deploy/` directory describes, its vendors and its dependencies. Operator session lifetime recorded as unknown, because `docs/data-handling.md` does not give one |
| Verification | Independent: one verifier that wrote none of the records checked all eight |
| Access | The `parcel-api` repository and public web search. No cloud or tool connectors |
| How facts were established | 0 verified live, 5 code only, 0 stated, 3 unchecked (needs validation) |
| Confidentiality lifetimes | `docs/data-handling.md` in the repository. Where it is silent, the lifetime is recorded as unknown |
| Prior runs used | None |

## 2. Posture

Every public-key use found in the code and configuration is classical: nothing in the repository selects hybrid or post-quantum cryptography. None of this was confirmed on the running systems, because the endpoint names did not resolve from where the audit ran. Two uses expose shipment records, which are kept for 7 years, to harvest-now-decrypt-later: the TLS key exchange configured for the public API and the encrypted export sent to the carrier partner. Those are the two high findings. The rest is medium or low: operator access through the bastion, and one-hour session tokens. Three facts could not be established without looking at running systems or asking a vendor. Build and release and corporate systems were not looked at.

## 3. Counts

| Area | High | Medium | Low | Informational | Needs validation |
|---|---|---|---|---|---|
| Product | 1 | 0 | 1 | 0 | 1 |
| Build and release | Out of scope | | | | |
| Cloud infrastructure | 1 | 2 | 0 | 0 | 1 |
| Corporate systems | Out of scope | | | | |
| Vendors | 0 | 0 | 0 | 0 | 1 |

Already hybrid or post-quantum: 0 uses.

| Confirmed records | Verified live | Code only | Stated |
|---|---|---|---|
| 5 | 0 | 5 | 0 |

"Verified live" means observed on the running system in this run. "Code only" means read in source or configuration and not confirmed on the running system. "Stated" means a document or a person says so and nobody checked.

### Keys and roots that several systems trust

| Key or root | Reach | What falls next | What stays isolated | Finding |
|---|---|---|---|---|
| Bastion SSH host key | Multiple systems | Operator sessions to every host behind the bastion: someone who can pose as the bastion sits in the path to all of them | The public API endpoint, which clients reach through nginx and not through the bastion | 4 |

The hosts behind the bastion are not listed in the repository, so they are not named. The reach is not organization-wide, so the finding stays in its band.

## 4. Findings

One row per distinct fact. Ranked by band; inside a band, on by default before optional, then confidentiality before signatures, then more relying parties and longer lifetimes.

| # | Severity | Finding | Where | Function | Key size | Evidence | Reach | Control | Approach | Work item |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | High | Public API accepts only classical TLS key exchange groups | `deploy/nginx.conf:8` + 1 more | Key exchange | 256 | Code only | Single system | Configuration | Enable hybrid | WI-001 |
| 2 | High | Partner shipment export is encrypted with ECDH on P-256 | `src/exports/envelope.js:8` + 1 more | Public-key encryption | 256 | Code only | Single system | First party | Add post-quantum alongside classical | WI-002 |
| 3 | Medium | Bastion SSH is limited to a classical key exchange | `deploy/sshd_config:4` | Key exchange | 256 | Code only | Single system | Configuration | Change configuration | WI-003 |
| 4 | Medium | Bastion SSH host key is Ed25519 | `deploy/sshd_config:3` | Signature | 256 | Code only | Multiple systems | Dependency | Wait for ecosystem | Waiting |
| 5 | Low | Session tokens are signed with RSA (RS256) | `src/auth/tokens.js:11` + 1 more | Signature | Not shown | Code only | Single system | First party | Add post-quantum alongside classical | WI-004 |

No severity was raised by blast radius, and the `accelerated` profile changes none. Under `harvest-first` nothing would change either: neither high finding is a signature.

Every finding here is "Code only". Read each title as "the code or configuration selects this"; none was confirmed on the running system. The RSA key size for session tokens is not in the repository; it is decided where the key is provisioned.

## 5. Top findings in detail

### Public API accepts only classical TLS key exchange groups (high)

- Fingerprint: `system:edge:key-exchange:tls:deploy/nginx.conf`
- What: ECDHE with X25519 or P-256 (256-bit curves), TLS 1.2 and 1.3.
- Evidence: Code only: `deploy/nginx.conf:8` (`ssl_ecdh_curve X25519:prime256v1`) and `:7`. What the running endpoint negotiates was not observed.
- What it protects: all API traffic, including shipment records kept for 7 years, on the public internet where it can be recorded.
- What falls next: nothing beyond the recorded sessions. What stays isolated: the partner export and the bastion.
- Why this severity: classical-only key exchange protecting the product's main traffic, in the configuration the repository deploys.
- Migration: first test whether the endpoint already selects `X25519MLKEM768` (RFC 10024); if it does, change nothing. Otherwise prefer it and keep X25519 and P-256 as the fallback.
- Blockers: the nginx and OpenSSL versions on the hosts are not recorded in the repository.

### Partner shipment export is encrypted with ECDH on P-256 (high)

- Fingerprint: `repo:parcel-api:public-key-encryption:ECDH-P256:src/exports/envelope.js`
- What: ECDH on P-256 between a fresh sender key and the partner's static public key; the shared secret keys AES-256-GCM through HKDF-SHA-256.
- Evidence: Code only: `src/exports/envelope.js:8` and `:10`.
- What it protects: the nightly export of shipment records, kept for 7 years and stored in a bucket the partner controls.
- What falls next: nothing beyond the stored exports. What stays isolated: API traffic and session tokens.
- Why this severity: classical-only public-key encryption protecting stored customer data, on the default path.
- Migration: the partner reads this format, so nothing the partner reads changes until the partner can read a new form. Make the key agreement configurable with today's output unchanged; agree with the partner a standard format that both sides' libraries support with ML-KEM (FIPS 203) or a standard hybrid; the partner's reader goes first. The plan does not combine an ECDH secret and an ML-KEM secret with a derivation of its own.
- Blockers: the partner's agreement and post-quantum public key. No standard format has been chosen: this audit did not verify one for this use.

## 6. Already hybrid or post-quantum

None found in code or configuration.

## 7. Vendors

| Vendor | Tier | Data | Strongest evidence | Key exchange | Signing | Next step |
|---|---|---|---|---|---|---|
| ExampleMail | 1 | Recipient names and addresses in notifications | None | Not established | Not established | Send the questionnaire (WI-005) |

Detail: `VENDOR-STATUS.md`. Questionnaires ready to send: `questionnaires/`.

## 8. Needs validation

3 records need a fact this audit could not establish:

1. Algorithm of the public API certificate (would be medium if confirmed): the certificate is not in the repository. Check: from a network that can reach the endpoint, read the certificate from one handshake with `api.parcel.example:443`. Who can verify: a platform engineer.
2. ExampleMail API key exchange (would be medium): no vendor statement found. Check: send the questionnaire; one TLS 1.3 handshake offering `X25519MLKEM768`. Who can verify: the vendor manager, and a platform engineer for the handshake.
3. Whether `jsonwebtoken` can sign with ML-DSA (would be low): the resolved version is unknown. Check: `npm ls jsonwebtoken` in the deployed build, then that version's documentation. Who can verify: a `parcel-api` engineer.

Detail: `NEEDS-VALIDATION.md`.

## 9. Coverage

| Area | Units | Status |
|---|---|---|
| Product | `repo/parcel-api`, `deps/npm` | Covered; partial |
| Build and release | `system/build-and-release` | Out of scope |
| Cloud infrastructure | `system/edge-and-access` | Partial |
| Corporate systems | `system/corporate-systems` | Out of scope |
| Vendors | `vendor/communications` | Partial |

- `system/edge-and-access` is partial: the endpoint names did not resolve, and the nginx, OpenSSL and OpenSSH versions on the hosts are not recorded in the repository.
- `vendor/communications` is partial: no public statement from ExampleMail was found.
- `deps/npm` is partial: there is no lock file, so the resolved `jsonwebtoken` version is unknown.
- `system/build-and-release` and `system/corporate-systems` are out of scope: the owner asked for the product only. The platform owner and the IT administrator can say what exists.
- Excluded as off the topic: symmetric cryptography and hashing, including SHA-1 used to name cache entries in `src/cache/key.js`.

The coverage critic reported nothing new after the first pass. It noted that operator SSH user keys, the secret store that holds the token key, and the partner's storage are not described anywhere in the repository.

## 10. Limits

- Configuration read from repositories may differ from what is running. Every finding in this report is labelled "Code only" and was not confirmed on the running system.
- Blast radius lists the systems this audit could see trusting a key. Others may exist.
- Vendor claims were not independently tested unless the evidence is marked as observed.
- The scanner and the agents can miss uses, especially algorithms chosen by library defaults, generated configuration and systems that are not described in source.
- Standards and product support change. Statements about what a version supports are as of the cited date.
- Only one repository was in scope.

## 11. Next step

Nothing has been changed. `REMEDIATION-PLAN.md` has 5 work items. Four are delivered as pull requests in `parcel-api`; two of those have steps that can start now (WI-002 step 1, WI-004 steps 1 and 2), and two wait on a version check (WI-001, WI-003). One is a task for a person (WI-005).

One decision is open: which work items to remediate. The choices are all code-fixable items, a list of IDs, or none for now. For each chosen item an agent first tests the unchanged system against the requirement, and if a change is needed opens a draft pull request and hands it off after local tests pass (or ready for review / stays with it if `strategy.md` asks). Merging, key generation, production deploys and vendor contact stay with a person.

A plain-English memo and a short chat summary of this report are in `MEMO.md` and `SLACK-SUMMARY.md`.
