# Strategy: `<organization>`

Written from the interview on `<date>` with `<who answered>` (or provided as a policy file). The run follows this file. Anything left blank uses the safe default named in brackets.

## 1. Scope (Q1: What should I check?)

| Area | In or out | What is in it | Notes |
|---|---|---|---|
| Product | `<in>` | | |
| Build and release | `<out>` | | |
| Cloud infrastructure | `<out>` | | |
| Corporate systems | `<out>` | | |
| Vendors | `<out>` | | |

[Default: `Product` (this repository's code, config, and dependencies) in scope; all other areas recorded `out_of_scope` unless selected in Q1 or named in a provided `strategy.md`.]

## 2. Execution controls (Q2: I only read files by default. Should I also do any of these?)

- Live observation: `<off | on | on except these systems>` [Default: off.]
- Local builds and runs (area G): `<off (static only) | on>` [Default: off (static only).]
- Read-only credentials and connectors the agent may use: `<names, never secrets>` [Default: whatever is already present in the environment when whole-company scope is selected.]

## 3. Data lifetimes and deadlines (Q3: What data has to stay secret the longest, and do you have any deadlines?)

| Data | Where it lives or travels | How long it must stay confidential |
|---|---|---|
| | | |

- Compliance drivers or deadlines: `<Regulations, customer commitments or contract terms that set a date or a required algorithm, with the source. Or "none named".>`

[Default: taken from documentation where it exists, otherwise recorded as unknown.]

## 4. Remediation (Q4: What happens after the report?)

- Delivery: `<ask after the report | audit only>` [Default: ask after the report. The agent always stops after the report before opening any pull request.]
- Dependency and runtime upgrades needed to reach a target: `<ask when picking fixes after the report>` [Not asked up front; confirmed when the user picks fixes.]

## Fixed defaults (not asked up front; state in the report; overridable here or in free text)

- Threat profile: `accelerated`
- Ranking: `default` (`smaller_keys_first` only breaks ties inside a severity band)
- Hybrid or pure post-quantum where both are possible: `hybrid first`
- Audit path: `work list` (about 35 minutes per codebase; `thorough: quick, standard or deep` only if explicitly requested in the prompt or here)
- Vendors that matter most: `ranked by the audit from what it finds` (agent lists vendors found and drafts questionnaires)
- Pull request mode: `draft`
- Pull request follow-up: `open and hand off`
- Repository conventions the pull requests must follow: `<follow the repository's own contribution guide, or list reviewers/branch naming here>`
- Tracker for human tasks: `list them in the plan only`
