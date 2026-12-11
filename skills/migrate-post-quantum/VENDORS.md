# Vendors and SaaS providers

#### When to use this file

Vendor units, and Phase 1 discovery of the vendor list. A vendor is any outside party whose systems process, store or carry the organization's data, authenticate its users, or sign things it trusts: cloud and hosting providers, identity providers, CI/CD and code hosts, payment and email providers, analytics, support tools, AI and API providers, managed databases, CDNs, registrars and certificate authorities.

Vendors whose product is a tool employees work in (chat, documents, issue tracking, the password manager, HR systems) are audited the same way, in a vendor unit with area `corporate_systems`; see [CORPORATE-SYSTEMS.md](CORPORATE-SYSTEMS.md).

You cannot audit a vendor's internals. You can establish what they publish, what their endpoints negotiate, what they let you configure, and what they tell you when asked.

## Core discipline (include in every agent prompt for this domain)

```
- Do not contact vendors. The audit prepares questionnaires; a human sends them.
- No evidence means needs_validation, not "vulnerable" and not "fine". Most vendors
  will start as needs_validation with the questionnaire as the validation plan.
- Three evidence levels, strongest first: observation (you saw their endpoint
  negotiate it), document (their published page, with URL and
  retrieval date), attestation (their answer to the questionnaire, with name and date).
  A marketing sentence about being "quantum-safe" is a document claim: record exactly
  what it says and which product and endpoint it covers.
- Observation of a vendor endpoint is one ordinary TLS handshake to a public endpoint
  the organization already uses. It is off by default; run it only when live
  observation is enabled in strategy.md (or the unit brief). Nothing
  more: no scanning, no authentication attempts, no other hosts.
- Rank vendors by the data they hold or carry and how long it must stay confidential,
  not by size or spend.
- Read names from secrets managers and environment files, never values.
```

## Finding the vendor list

No single source is complete. Use every one that is available, and record which you used in the unit's `checks`:

| Source | What it shows | How to read it |
|---|---|---|
| SSO and identity provider application catalog | Every SaaS application staff sign in to | Query the identity provider read-only with the access present; otherwise record it as not seen and name who can export it |
| Billing, procurement and expense records | Paid vendors, including ones nobody remembers | Read it through a connector if one is present; otherwise ask for it only in the interview, and record it as not seen |
| Subprocessor list, data processing agreements, security questionnaires already answered | Vendors that handle customer data, with data categories | Public trust pages, contract folders the human provides |
| Dependency manifests and imports | Vendor SDKs and API clients in code | `scan-crypto.cjs` flags crypto libraries only; also search manifests for vendor SDKs |
| Infrastructure configuration | Cloud providers, managed services, Terraform providers, DNS records (MX, TXT, CNAME to third parties), outbound allowlists | Infrastructure repositories |
| Webhook endpoints and integration settings | Inbound and outbound integrations | Routes that receive webhooks, integration configuration |
| Secret and environment variable names | Anything with an API key | Names only, for example `EXAMPLEMAIL_API_KEY` |
| CI/CD workflows | Actions, orbs, plugins, registries, deployment targets | Workflow files |
| Outbound network logs or egress proxy configuration | What production actually talks to | Only if the human provides it |

Add vendors of vendors when a vendor's subprocessor list shows that your data flows onward to a party that matters.

## Grouping and triage

Group vendors so that each unit is a coherent piece of work:

- `vendor/infrastructure`: cloud, hosting, CDN, DNS, managed databases, storage
- `vendor/identity-and-security`: identity provider, SSO, MFA, secrets, certificate authorities, endpoint security
- `vendor/data-processors`: anything that stores or processes customer data or regulated data
- `vendor/developer-tools`: code hosting, CI/CD, registries, observability, error tracking
- `vendor/communications`: email, chat, support, telephony
- `vendor/business`: finance, HR, CRM, analytics

Within a unit, work in tiers:

1. **Tier 1**: holds or carries data with a `long` or `medium` confidentiality lifetime, or authenticates users, or signs something you trust. Full check and a questionnaire.
2. **Tier 2**: holds operational data with a short lifetime. Published statement and endpoint check.
3. **Tier 3**: no sensitive data. Record the vendor, the tier and the reason; no findings needed.

When the data lifetime is unknown, tier the vendor by the most sensitive data it could plausibly hold from what you can see, and mark the tier provisional in the unit result. A tool that sits in the path of a release (code hosting, CI, a package registry) is Tier 1 for signing even when it holds no customer data.

Say exactly how far each check got. These are different outcomes and the report keeps them apart:

- **searched, nothing found**: you looked for a published statement; record where and when.
- **not searched**: the run did not allow outside lookups, or you ran out of budget.
- **not observed**: a handshake would settle it and live observation was turned off, or the endpoint could not be reached.

Without observation, the Tier 2 endpoint check becomes a `needs_validation` record whose plan is the exact handshake to run.

## What to check for each vendor

**Published post-quantum position**
A roadmap, a blog post, a trust-center entry or documentation stating which products and endpoints support post-quantum or hybrid key exchange, since when, whether it is on by default, and what is planned with dates. Record the URL and retrieval date. Record absence too: "no public statement found on \<date\>, searched \<where\>".

**Transport: what their endpoints negotiate**
For each endpoint you send data to (API hosts, upload hosts, SSO endpoints, webhook targets on your side that they call): TLS versions and whether a hybrid group is negotiated. One handshake per endpoint, as in [INFRASTRUCTURE.md](INFRASTRUCTURE.md). The record is `key_exchange`, `control: vendor`, with the data that flows over it deciding the severity. Remember that your side must offer the hybrid group too: a vendor that supports it does not help if your client runtime does not. Link to the dependency record for the runtime.

**Certificates**
Key type and signature algorithm of the certificates their endpoints present. This is a signature record, lower in urgency than key exchange.

**Signing they do that you verify**
Webhook signatures (algorithm, key distribution, rotation), SAML assertions and OIDC ID tokens from identity providers, signed tokens their SDK verifies, signed software or agents you install from them, signed URLs. Record the algorithm and whether you have any setting for it.

**Signing and encryption you do for them**
API request signing with your private key, client certificates, `private_key_jwt`, SSH keys registered with them, PGP keys for file exchange, customer-managed or bring-your-own keys in their KMS integration. These are yours to migrate, within what they accept: record the accepted algorithms from their documentation.

**Encryption at rest and key management**
What they state about encryption of your data at rest, whether keys are symmetric and where they live, and whether customer-managed keys are offered. Provider-side symmetric encryption is normally `not_affected`; note it in `checks`. The public-key parts are key wrapping and any export or backup encryption.

**SDKs and agents**
The version of their SDK or agent you run, the TLS stack it uses (its own or the runtime's), and whether a newer version is needed for post-quantum key exchange. Belongs with the dependency unit; link it.

**Contract and compliance**
Whether the contract, DPA or security addendum says anything about cryptographic standards or migration timelines, and the renewal date, which is the natural moment to ask for commitments. Record facts from documents the human provides; do not interpret legal terms.

## Records

Typical vendor records:

- `confirmed`, `hybrid`, `informational`: "ExampleCDN edge negotiates X25519MLKEM768", from an observation or their documentation for the product in use.
- `confirmed`, `vulnerable`: "ExampleIdP signs SAML assertions with RSA-2048", from the metadata file in your repository.
- `needs_validation`: "ExampleMail API key exchange not established", with blockers ("no public statement; the endpoint is not reachable from where the audit ran") and the validation plan ("send questionnaire; one handshake to api.examplemail.test:443 from a network that can reach it").

Fingerprint: `vendor:<vendor>:<function-or-protocol>:<algorithm-or-unknown>:<endpoint-or-product>`.

For every Tier 1 and Tier 2 vendor without sufficient evidence, the parent writes `questionnaires/<vendor>.md` from [templates/vendor-questionnaire.md](templates/vendor-questionnaire.md), filled in with the vendor's name, the products in use and the specific endpoints and integrations found. Keep the sections that apply to how you use the vendor and delete the rest: a short questionnaire about the real integration gets better answers than the full template. The human decides whether and how to send it. When an answer comes back, record it as `attestation` evidence in the next run.

## Validation rules (apply before recording ANY finding here)

- Each record names the vendor product and endpoint or integration it applies to. "Vendor X is quantum-safe" is not a record.
- Every `document` evidence item has a URL and retrieval date, and the description quotes or closely paraphrases what the page says, including its limits.
- No vendor is `confirmed` in either direction without `observation`, `document` or `attestation` evidence, or configuration in your own repositories.
- The unit result lists the sources used to build the vendor list and the sources that were not available.
- Nothing was sent to any vendor.
