# PrivGPT post-quantum audit prompt

Open your AI agent at the root of the repository you want to audit. Paste the prompt below. It assumes the PrivGPT audit toolkit is in a sibling directory named `post-quantum-audit`. If you cloned it elsewhere, adjust the skill path on the first line.

## Prompt

```text
Read and follow the PrivGPT audit skill at ../post-quantum-audit/skills/migrate-post-quantum/SKILL.md.

Perform a thorough post-quantum cryptography audit of the current repository (./).
Use the repository directory name for <repo-name> in the output path.
Write all results to ~/audits/<repo-name>/run-1/.

Review the following areas where applicable.
- All applications, services and shared packages
- Authentication, JWT signing and verification, and API security
- TLS, HTTPS and database connections
- Kubernetes, Docker and other infrastructure configuration
- CI/CD, artifact signing and the software supply chain
- Third-party dependencies, vendors and AI providers
- Data encryption, key storage and key management

Use static analysis only. Do not install dependencies, build or run the project,
or query live infrastructure. Do not open secret files or private keys.
Do not modify the repository. Record anything you cannot verify from static
evidence in NEEDS-VALIDATION.md.

Produce the audit report and proposed remediation plan, then stop.
Do not apply fixes or open pull requests.
```

Unless you provide a `strategy.md` file, the skill asks four setup questions before starting. For a repository named `privgpt`, the results go to `~/audits/privgpt/run-1/`. Use a new run directory for each subsequent audit to preserve earlier results.

## Expected results

| File | Contents |
|---|---|
| `REPORT.md` | Executive summary, ranked risks and coverage limits |
| `findings.json` | Detailed cryptographic inventory with supporting evidence |
| `cbom.json` | CycloneDX cryptographic bill of materials |
| `REMEDIATION-PLAN.md` | Proposed migration steps and verification checks |
| `VENDOR-STATUS.md` | Third-party readiness and gaps in available evidence |
| `NEEDS-VALIDATION.md` | Open questions and the checks needed to resolve them |
