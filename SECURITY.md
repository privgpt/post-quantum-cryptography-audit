# Security

## Reporting a problem in this skill

If you find a way the skill or its scripts could cause harm, for example leaking secret material into output, changing something during an audit, merging or touching keys or production, or mishandling crafted input, please report it privately by email to <security@factory.com>. Please do not open a public issue for it.

Wrong or outdated cryptographic guidance is not secret: open a normal issue with the source that shows the correct statement.

## Do not report your audit results here

The output of this skill describes where your organization's cryptography is weakest. Never attach `findings.json`, `cbom.json` or a report from a real system to an issue or pull request in this repository.

## What the skill is designed not to do

- It does not read, print or store private keys, passwords or tokens.
- It does not change anything during an audit.
- Live observation and local builds and runs (area G) are off by default. When explicitly enabled in the setup interview or `strategy.md`, live observation is read-only and inside fixed limits: no load, no scanning of address ranges, no authentication attempts, only systems the organization owns or uses.
- It does not contact vendors, beyond one ordinary TLS handshake with a public endpoint the organization already uses (when live observation is enabled).
- It opens draft pull requests and hands them off after local tests pass by default (or ready for review / stays with them if `strategy.md` asks), only after explicit human approval of the chosen work items, and it never merges them or pushes to protected branches.
- It does not rotate, delete or disable keys or certificates, or change production configuration. Those steps are handed to a person.

An agent is not a guarantee. The read-only limit is an instruction to the agent, so enforce it yourself: run the skill with credentials that are read-only, protect your default branches, and review every remediation pull request as you would any other.
