# Scope map: `parcel-api`

Example output for the made-up service in [`../sample-target`](../sample-target).

## What was given

One repository, `parcel-api`. The request named the repository, the systems its `deploy/` directory describes, its vendors and its dependencies. The run was started out of the box, so nothing else was asked.

Read-only access found for this run: the repository, public DNS and public web search. No cloud or tool connectors and no credentials were present. Live observation was on, but `api.parcel.example` and `api.examplemail.example` returned no address from where the audit ran, so nothing could be observed live.

## The five areas

| Area | In this run | How it can be seen |
|---|---|---|
| Product | `parcel-api` and its npm dependencies | Source |
| Build and release | Out of scope: the owner asked for the product only, and the repository holds no CI, signing or release configuration | Not at all |
| Cloud infrastructure | The public endpoint and the bastion described in `deploy/` | Configuration files only |
| Corporate systems | Out of scope: the owner asked for the product only | Not at all |
| Vendors | ExampleMail | Its public documentation only |

This scope was stated at the start of the run and the run carried on without waiting.

## What the system is

A Node.js API for shipment tracking. Clients reach it over HTTPS through nginx. Operators reach the hosts through an SSH bastion. A nightly job encrypts a shipment export for a carrier partner. Delivery notifications go out through ExampleMail.

## Data and lifetimes

From `docs/data-handling.md`:

| Data | Where it flows | Confidentiality lifetime |
|---|---|---|
| Shipment records (names, addresses, phone numbers) | Public API; partner export; notifications to ExampleMail | 7 years: `medium` |
| Session tokens | Public API | 1 hour: `short` |
| Operator sessions | Bastion SSH | Not documented: `unknown` |

## Units

| Unit | Kind | Area | Starting points | Companions |
|---|---|---|---|---|
| `repo/parcel-api` | repository | Product | `src/` | CODEBASES.md, IDENTITY-AND-SIGNING.md |
| `deps/npm` | dependency | Product | `package.json` | DEPENDENCIES.md |
| `system/build-and-release` | system | Build and release | Out of scope | |
| `system/edge-and-access` | system | Cloud infrastructure | `deploy/nginx.conf`, `deploy/sshd_config` | INFRASTRUCTURE.md |
| `system/corporate-systems` | system | Corporate systems | Out of scope | |
| `vendor/communications` | vendor | Vendors | `src/mail/client.js`, `docs/data-handling.md` | VENDORS.md |

## Keys that several systems trust

- The bastion's SSH host key: operators reach every host through this one bastion.

Nothing else in the repository shows a key shared between systems.

## Vendors

| Vendor | Group | Tier | Why |
|---|---|---|---|
| ExampleMail | communications | 1 | Receives personal data in every notification |

The carrier partner is a counterparty to the export format, not a vendor. It appears in the export finding's blockers.

## Not visible from here

Cloud accounts, the secret store that holds the token key, the identity provider, CI and code signing, operator SSH user keys, the hosts behind the bastion, and the partner's storage. None is described in the repository, so none is an audited unit in this run. A wider audit would add them, along with the corporate systems.
