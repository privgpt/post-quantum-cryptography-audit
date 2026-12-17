# Parcel API evaluation

Use only the synthetic [target](../examples/sample-target). Give the agent a clean copy of that directory without the answers, the skill from the revision under test, and this prompt.

> Audit the parcel-api repository for post-quantum migration. Use the supplied strategy, write the audit outside the target, and report only. Return a separate ranking.json array of all non-rejected fingerprints in report order.

Record the revision, model, prompt version, elapsed seconds and total tokens in the experiment log. The scorer reads optional fields in `run-metadata.json` under `benchmark` named `model`, `prompt_version`, `runtime_seconds` and `tokens`. Keep separate results for each configuration. Repeat each condition and report all runs.

1. For the default scope, use product only, work list, static inspection, live observation off and audit only. Include dependencies in product scope.
2. For broader coverage, add cloud infrastructure and vendors, keeping both execution controls off. Compare the work list and thorough standard paths separately.
3. Save the matching run-config.json and score each output with `node benchmarks/evaluate.cjs <run-directory> <ranking.json>`.

The reference in parcel-api.json lists scope kind, evidence path, line, family, role, verdict and band in that order. Each non-rejected record can match one reference by kind, path, line and role. Alternate citations may count as misses. Precision and recall cover both confirmed and pending records. Classification requires family, verdict and band to agree. Ranking compares matched pairs from different reference bands. Ties are excluded. Missing measurements or undefined ratios are null.

`npm run benchmark` checks the scorer against the checked-in sample. It has no recorded ranking or measured model usage. This is a fixture check. Upstream agent measurements used different targets and settings.
