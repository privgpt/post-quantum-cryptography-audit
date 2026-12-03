**Confidential.** Share only with people who need it.

# `<Plain title: what the reader will learn, for example "Where we rely on cryptography that needs replacing, and what to do first">`

`<date>`. Based on audit run `<run_id>`. The full record is in `REPORT.md` and `findings.json`.

<!--
Who this is for: smart engineers who are not cryptography experts.
Length: about 1,000 to 1,500 words.
Style: plain English, active voice, short sentences, no em dashes. Say the
real-world impact before the technical term, and explain a term the first time
you use it.
Before writing: agree the outline (the takeaways, the top risks and the
workstreams) with the person who asked for the memo.
Source: only validated records in findings.json and the coverage ledger. The
memo never adds a finding and never changes a severity.
-->

## Takeaways

- **`<Three or four words that carry the point>`.** `<One or two sentences. Lead with what could happen, then the cause.>`
- **`<...>`.** `<...>`
- **`<...>`.** `<...>`

`<Three or four bullets. Say for each whether it was verified on the live system, seen only in code or configuration, or stated in a document.>`

## What we looked at

**Product.** `<One short paragraph: client apps, backend APIs, databases, compute environments, model routing. What relies on cryptography that needs replacing, and what is already fine.>`

**Build and release.** `<Source control, CI runners, signing keys, release channels.>`

**Cloud infrastructure.** `<Cloud accounts, secret stores, hosting platforms.>`

**Corporate systems.** `<Employee sign-in, laptops, email, chat, documents, password manager, HR systems.>`

**Vendors.** `<Model providers, customer sign-in, logging, billing, data processors.>`

`<If an area was out of scope or could not be seen, say so in its paragraph. Do not leave it out.>`

## The top risks

`<Two or three. Commit to the top risks instead of telling the team to fix everything. For each: what could happen in plain words, what depends on it (what falls next and what stays isolated), how sure we are (verified live, code only, or stated), and why it outranks the rest.>`

### 1. `<Risk, as a plain sentence>`

`<One short paragraph.>`

### 2. `<...>`

## Action items

`<Three to five workstreams, ordered by impact. Each maps to work items in REMEDIATION-PLAN.md; give the IDs.>`

### 1. `<Workstream name>` (`<WI-001, WI-004>`)

`<One plain sentence on the failure path this closes: who could do what, to what.>`

- **`<Action label>`.** `<What to do, and who owns it.>`
- **`<Action label>` (quick win).** `<Mark easy configuration fixes this way.>`
- **`<Action label>`.** `<...>`

`<Two to four bullets per workstream.>`

## What we do not know yet

`<Two or three sentences: the most important unchecked facts and who can check each. Point to NEEDS-VALIDATION.md.>`

Nothing has been changed. Work starts on the items chosen in `REMEDIATION-PLAN.md`, as pull requests that a person merges.
