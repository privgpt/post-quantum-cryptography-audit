# Remediation plan: `<system or organization>`

**Confidential. Proposed, not started.** Nothing in this plan has been done. You choose once which items to remediate. For each chosen item that is a code or configuration change, the agent opens a draft pull request and hands it off after local tests pass (or ready for review / stays until merged or closed if `strategy.md` asks for it); merging it is your approval of that change. Everything else is a task for a person.

Based on run `<run_id>`, `<date>`. Threat profile: `<accelerated | harvest-first>`.

## Order of work

`<Two or three sentences on why the items are in this order.>`

| ID | Work item | Resolves | Highest severity | Delivery | Owner | Effort | Depends on | Needs a human for |
|---|---|---|---|---|---|---|---|---|
| WI-001 | | `<n>` records | | `<pull request | human task>` | | | | |

## Work items

### WI-001: `<title>`

- **Resolves**: `<fingerprints>`
- **Owner**: `<repository team | platform | security | vendor manager>`
- **Delivery**: `<pull request in <repository> | human task>`. Code-fixable now: `<yes | no: the blocker that stands>`
- **Requirement**: `<one sentence that can be tested, for example "the public listener negotiates X25519MLKEM768 with a client that offers it, and still serves a classical-only client">`
- **Approach**: `<enable_hybrid | add_pq_alongside_classical | ...>`, target `<algorithm or hybrid, by the name the standard and the installed library use>`
- **Stopgap**: `<none | a larger classical key, labelled "stopgap", and why the target cannot be reached yet>`
- **Why now**: `<exposure and severity in one sentence>`
- **What depends on it**: `<what falls next if this key or root is broken, and what stays isolated>`
- **How we know**: `<verified live | code only | stated>` `<if not live, the check to run before changing production>`
- **Steps**:
  1. `<concrete step, naming the file, setting or system>`
  2. `<...>`
- **Who reads what changes**: `<every service, client, partner and stored item that reads the format, token or protocol; "nobody else" if so>`
- **Transition**: `<how old and new coexist, readers before writers, deployment order, when the classical algorithm is removed>`
- **Blockers to clear first**: `<support to confirm, with where to check>`
- **Verify**: `<first, the test of the unchanged system against the requirement: if it already passes, no change is made. Then how to show the change worked: test, handshake with a classical-only peer as well, re-audit of unit X>`
- **Roll back**: `<how>`
- **Needs a human for**: `<key generation or rotation, production change, vendor contact, risk decision>`
- **Effort**: `<small | medium | large | unknown>`

## Items that are waiting, not work

| Record | Waiting for | Who watches | Review date |
|---|---|---|---|

## Decision

One answer covers the table: all code-fixable items, a list of IDs, or none. Items not chosen are not started.

| ID | Delivery | Code-fixable now | Decision (remediate / defer / reject) | Decided by | Date |
|---|---|---|---|---|---|
| WI-001 | | | | | |
