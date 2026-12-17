# Discovery

Both audit paths start here. The setup interview (or a human-provided `strategy.md`), "Find it before you ask" and Step 1 (the five areas and the scope) apply to every run. On the default work list path, the ledger then needs only one unit per repository and one per other area, and the rest of the work follows [WORKLIST.md](WORKLIST.md). Steps 2 to 5 in full, with a unit for each system and vendor group, are for the thorough path.

### Phase 1: Build the scope map and the coverage ledger

The parent runs this phase. Its outputs are `run-metadata.json`, `scope-map.md` and `coverage-ledger.json`. Nothing is classified yet; the goal is a complete list of what has to be looked at.

## Before Phase 1: setup interview

Before auditing, always ask the 4 setup questions below together in one message (one question card) and write the answers to `<output-dir>/strategy.md`.

The only case where the interview is skipped is when a human has already provided a `strategy.md` file (for example, an organization policy reused across multiple repositories in a workstream). If no `strategy.md` is provided and no human is available to answer, stop and ask for a `strategy.md` rather than running with assumptions.

**Interview rules:**
- Ask in plain language. Never use internal names (such as area letters like "area G", profile names like "accelerated" or "harvest-first", "work list", or "band") in questions to the user.
- Give one sentence on why each question matters.
- Keep it to these 4 questions so they fit in one question card, and do not reference tables or files the user hasn't seen.
- Accept "skip", "not sure", or silence on any individual question as "use the safe default". Do not ask follow-up questions unless an answer cannot be acted on.

Ask these 4 questions verbatim (or preserving their exact options, defaults, and one-sentence reasons):

1. **What should I check?**
   - Why: Deciding what to include up front keeps the audit focused on what you own and have access to.
   - Just this repo's code and config (default/recommended)
   - This repo plus how it's built and released (CI, code signing)
   - The whole company: cloud accounts, internal tools, vendors (needs you to give access)

2. **I only read files by default. Should I also do any of these?** (pick any, or none)
   - Why: Staying read-only avoids installing packages or touching live servers unless you want deeper checks.
   - Build and run the app on this machine (installs packages, finds more issues)
   - Connect to your live servers to check their encryption settings (read-only)
   - Picking none keeps the audit read-only (default/recommended).

3. **What data has to stay secret the longest, and do you have any deadlines?**
   - Why: Attackers can record encrypted traffic today and decrypt it later, so long-lived data gets fixed first.
   - Examples: "customer health records, 10+ years", "federal contract requires migration by 2027". "Not sure" is fine (default).

4. **What happens after the report?**
   - Why: You always review the findings first; this just sets whether I stop at the report or prepare pull requests when you approve fixes.
   - I show you the findings, you pick what to fix, and I open draft pull requests your team takes over (default/recommended)
   - Report only, no code changes

**How answers map to internal settings:**
- **Q1 (scope across the five areas):**
  - "Just this repo's code and config" (default): `product` (this repository and its dependencies) is in scope; `build_and_release`, `cloud_infrastructure`, `corporate_systems`, and `vendors` are recorded `out_of_scope` in the ledger.
  - "This repo plus how it's built and released": `product` and `build_and_release` are in scope; `cloud_infrastructure`, `corporate_systems`, and `vendors` are recorded `out_of_scope`.
  - "The whole company": all five areas (`product`, `build_and_release`, `cloud_infrastructure`, `corporate_systems`, `vendors`) are in scope, using whatever access the user provides or is already present.
- **Q2 (execution controls):**
  - None selected (default): live observation is off, and local builds and runs (area G) are off (static-only).
  - "Build and run the app on this machine": local builds and runs (area G) are enabled.
  - "Connect to your live servers to check their encryption settings": live observation is enabled (read-only, within hard limits).
- **Q3 (data lifetimes and compliance):** record stated lifetimes and compliance drivers/deadlines in `strategy.md`. If "not sure", take lifetimes from repository docs where available, otherwise record `unknown`. Do not record a compliance requirement the person did not state.
- **Q4 (remediation delivery):**
  - "I show you the findings, you pick what to fix, and I open draft pull requests your team takes over" (default): `ask_after_report`, with `draft` pull requests and `open and hand off` follow-up.
  - "Report only, no code changes": `audit_only`.

**Fixed defaults (do not ask up front; record in `strategy.md` and explain in the report):**
- **Threat profile and ranking:** use `accelerated` and `default` in-band ranking; state this in the report.
- **Hybrid vs. pure post-quantum:** always hybrid first (add the new algorithm alongside the existing one).
- **Audit depth:** standard `worklist` path unless the user's prompt explicitly asks for "thorough", "deep", or "exhaustive".
- **Vendors:** record incidental vendor names as scope gaps and draft questionnaires only when vendors are in scope; do not ask up front.
- **Dependency upgrades:** ask when the user picks fixes after the report, not up front.
- **Pull request mode:** `draft` and `open and hand off` stay the default; a user can still request ready-for-review pull requests or staying with open pull requests in free text or a provided `strategy.md`.

Write the answers and fixed defaults to `<output-dir>/strategy.md` from [templates/strategy.md](templates/strategy.md), record its path and `"start": "interview"` (or `"strategy_file"` if pre-supplied) in `run-metadata.json`, and follow it for the rest of the run.

## Find it before you ask

After setup, look only in approved areas. Use live APIs, DNS and certificate transparency only when live observation is enabled. Apply [the run controls](RUN-CONTROLS.md) to every discovery assignment.

| What you need | Where to look |
|---|---|
| Repositories | The working directory and its remotes, the code host's API for the organization, submodules, deployment manifests and CI workflows that name other repositories |
| Systems and endpoints | Infrastructure-as-code, deployment manifests, read-only cloud APIs (load balancers, certificates, KMS keys, DNS zones), DNS records for the organization's domains, certificate transparency logs for hostnames nobody wrote down |
| Sign-in and corporate tools | The identity provider's read API (applications, signing certificates), DNS records (MX, SPF, DKIM selectors, DMARC), the device management inventory through a connector |
| Vendors | SDKs and API clients in manifests, names of secrets and environment variables, outbound hosts in configuration, the identity provider's application list, the organization's public subprocessor list, each vendor's public documentation, trust center and status page |
| Dependencies | Manifests, lock files, and the package registries for versions, changelogs and release notes |
| Data lifetimes | Retention settings in code and configuration, data handling and privacy documents in the repositories, the public privacy policy |

When you search certificate transparency or any other public service, query by the organization's registered domains only, and do not send it anything that is not already public.

What you still cannot find is not a question for the middle of the run. It is an assumption you record, a `needs_validation` record that names who can verify it, or a unit marked `blocked` with the reason.

## Step 1: Map the five areas and state the scope

Map the organization across five areas. Every unit in the ledger belongs to exactly one, and the ledger must account for all five, so that an area nobody looked at is visible instead of missing.

| Area (`area` in the ledger) | What is in it |
|---|---|
| Product (`product`) | Client apps (CLI, desktop, web, mobile), backend APIs, databases, sandboxes and compute environments, AI and model routing |
| Build and release (`build_and_release`) | Source control, CI build runners, signing keys, release channels (download sites, package registries, extension stores) |
| Cloud infrastructure (`cloud_infrastructure`) | Cloud accounts, secret stores, hosting platforms |
| Corporate systems (`corporate_systems`) | Employee sign-in (SSO), laptops and laptop security agents, email and drive, chat, docs, issue tracking, password manager, HR systems |
| Vendors (`vendors`) | AI and model providers, customer auth, logging and monitoring, billing, data processors |

Settle the setup from `strategy.md` (and safe defaults for any skipped question). Establish what read-only access you have by looking: which repositories you can read, which cloud profiles and tool connectors are present, whether public web search works. Stop if no `strategy.md` is available and no human can answer, or if you have no starting point at all: no repository, no code host organization, no account and no domain.

State the scope in a few short bullets, then carry on:

```text
- Product: <what is in scope, and how I can see it>
- Build and release: <...>
- Cloud infrastructure: <...>
- Corporate systems: <...>
- Vendors: <...>
- Access: <repositories, connectors, web search; live observation off by default or enabled in strategy.md; area G static-only by default or enabled in strategy.md>
- Left out: <areas or systems out of scope, and why>
```

"How I can see it" is one of: source, a read-only connector or role, documents only, or not at all. It decides the evidence level the records can reach, so say it now. An area with no access is still listed.

## Step 2: Enumerate what is in each area

Launch discovery agents in parallel when the platform allows it. They read and report; they do not write files. Each returns facts with their source, and the area each item belongs to.

**Agent 1a: Repositories**

```text
List every repository in scope. For each: name, primary languages, what it deploys
or publishes, whether it holds infrastructure or CI/CD configuration, and its
dependency manifests and lock files (path and ecosystem). Note repositories that
are referenced (submodules, deployment manifests, CI workflows) but were not given
to you. Do not open files that hold secrets.
```

**Agent 1b: Systems**

```text
From infrastructure-as-code, deployment manifests, CI/CD workflows, container
files, runbooks and architecture documents, list every system that terminates,
initiates or stores cryptographically protected data. Group them into areas:
- TLS termination, load balancers, CDNs, service mesh, certificates and their issuers
- SSH, bastions, VPN and tunnels
- KMS, HSM and secrets management
- Identity: identity provider, SSO, SAML and OIDC configuration, token issuers
- Signing: code, artifact, container image, package, commit and firmware signing
  (release workflows, publishing steps and workload identity count, even when no
  algorithm is named in the file)
- Data at rest: databases, object storage, backups, disk encryption
- CI/CD: runners, deploy keys, secrets, registries
- Messaging: brokers, queues and webhooks
For each: where it is defined (repository and path), who operates it (us, a cloud
provider, a vendor), and whether its real configuration is visible in source or
needs observation.
```

**Agent 1c: Vendors**

```text
Build the vendor list using the sources in VENDORS.md ("Finding the vendor list").
For each vendor: what it does for us, what data it holds or carries, how we connect
to it (API, SDK, SSO, webhook, agent), and the evidence that it is in use. Group
vendors as VENDORS.md describes. Do not contact any vendor.
```

**Agent 1d: Dependency ecosystems**

```text
List every package ecosystem in use across the repositories in scope (npm, PyPI,
Go modules, crates, Maven/Gradle, RubyGems, NuGet, container base images, OS
packages). For each: the manifests and lock files, and whether a lock file exists.
Do not classify libraries yet.
```

**Agent 1e: Corporate systems**

```text
List the systems the organization's own people work in, using the sources in
CORPORATE-SYSTEMS.md ("Universal moves"): employee sign-in (SSO), email and its
sending domains, laptops with their disk encryption, device management and
security agents, the password manager, chat, documents and drive, issue
tracking, HR systems. For each: what it holds, how people sign in to it, who
runs it, and how it can be seen in this run (connector, read-only role,
document, nothing). Do not sign in as a person and do not open mailboxes,
messages, documents, vault entries or personnel records.
```

Add an agent for anything these five do not cover, for example hardware, mobile applications, or embedded devices.

## Step 3: Write `scope-map.md`

Keep it under about 1,500 words. It is given to every unit agent, so it must be short and exact.

1. What the system is and what data it protects, with the longest confidentiality requirement you were told or found (for example "customer source code, indefinitely"; "payment records, 7 years"). If nobody could say, write "unknown" and list it as a question for the human.
2. The five areas, one short paragraph each: what is in it, what is in scope, and how it can be seen in this run.
3. Repositories, with one line each.
4. System areas, with where each is defined and who operates it.
5. Vendor groups, with the vendors in each.
6. Ecosystems.
7. Keys and roots that discovery already shows several systems trust (a private certificate authority, the SSO signing key, a release signing key). Unit agents use this list for blast radius.
8. What is out of scope and why.
9. The threat profile, the access you have, and whether live observation and local builds (area G) are off (default) or enabled.
10. Gaps from prior runs that this run takes on.

## Step 4: Seed `coverage-ledger.json`

The ledger is a JSON array of units, sorted by `coverage_id`. It is the audit's coverage claim.

One unit per:

| Kind | `coverage_id` | Split further when |
|---|---|---|
| `repository` | `repo/<name>` | `deep` profile or a monorepo: `repo/<name>/<package-or-service>` |
| `system` | `system/<area>` | An area spans providers or environments: `system/tls-and-certificates/aws` |
| `vendor` | `vendor/<group>` | A group has more than about 8 vendors, or one vendor carries the most sensitive data: `vendor/data-processors/<vendor>` |
| `dependency` | `deps/<ecosystem>` | An ecosystem has many unrelated lock files |

`coverage_id` is lowercase letters, digits, `.`, `_` and `-`, with `/` between parts. It never contains an agent name, a wave number or a status.

Each unit also names its `area`. The kind says how a unit is audited; the area says where it sits on the map.

| Area | Typical units |
|---|---|
| `product` | `repo/<service>`, `system/identity` (customer sign-in), `system/data-at-rest`, `system/messaging`, `deps/<ecosystem>` |
| `build_and_release` | `repo/<build-tooling>`, `system/ci-cd`, `system/signing`, `system/release-channels` |
| `cloud_infrastructure` | `repo/<infrastructure>`, `system/tls-and-certificates`, `system/ssh-and-vpn`, `system/kms-and-secrets` |
| `corporate_systems` | `system/corporate-identity`, `system/email`, `system/devices`, `vendor/workforce-tools` (chat, docs, issue tracking, password manager, HR) |
| `vendors` | `vendor/<group>` for the providers behind the product |

A unit that serves two areas takes the one where most of its trust sits; say so in its `description`. A `vendor` unit has area `vendors`, or `corporate_systems` when the vendors in it are the tools employees work in. No other kind has area `vendors`.

All five areas need at least one unit. For an area that is not audited, add one unit with status `out_of_scope` or `not_applicable` and the reason in `unresolved`, for example `system/corporate-systems` with "Not in scope for this run: the owner asked for the product only".

```json
{
  "coverage_id": "repo/billing-api",
  "kind": "repository",
  "area": "product",
  "name": "billing-api",
  "description": "Node.js API that issues invoices",
  "starting_points": ["."],
  "companions": ["CODEBASES.md", "IDENTITY-AND-SIGNING.md"],
  "prior_status": "none",
  "status": "planned",
  "agent_id": null,
  "reviewed": [],
  "checks": [],
  "result_fingerprints": [],
  "unresolved": []
}
```

- `starting_points`: paths, resource names or vendor names where the unit agent begins.
- `companions`: the companion files whose "When to use this file" matches what discovery found. Repository units always get `CODEBASES.md`. Select a companion because discovery found its subject, not because a word appears.
- `prior_status`: `none`, `new`, or the unit's status in the prior run.

### Unit states

| Status | `agent_id` | `reviewed` and `checks` | `unresolved` |
|---|---|---|---|
| `planned` | null | empty | empty |
| `in_progress` | set | empty | empty |
| `covered` | set | both non-empty | empty |
| `partial` | set | both non-empty | non-empty: what was not examined and why |
| `blocked` | set | may be empty | non-empty: the blocker |
| `deferred`, `out_of_scope`, `not_applicable` | null | empty | non-empty: the reason |

Agent IDs match `^[a-z0-9][a-z0-9_-]{0,63}$`.

Dependencies appear twice by design: a repository unit records how the repository uses a library; the ecosystem unit records the library's version, its defaults and whether it offers a post-quantum option. They are linked with `related`, see [DEPENDENCIES.md](DEPENDENCIES.md).

## Step 5: Validate

```sh
node <skill-dir>/validate-coverage-ledger.cjs <output-dir>/coverage-ledger.json
```

The validator fails a ledger that has no unit for one of the five areas. Fix every error before assigning work. Then tell the human the unit list with counts per area and per kind, and name anything you could not enumerate. This is the last cheap moment to correct the scope.

Carry on into Phase 2. If discovery found repositories, systems or vendors beyond what you stated in Step 1, add them when they belong to the organization and the strategy does not exclude them, and say that you did. A person who wants a narrower run can say so at any time; units not yet started are then marked `out_of_scope`.
