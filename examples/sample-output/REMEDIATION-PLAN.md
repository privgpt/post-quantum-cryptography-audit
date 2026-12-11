# Remediation plan: `parcel-api`

**Confidential. Proposed, not started.** Nothing in this plan has been done. You choose once which items to remediate. For each chosen item that is a code or configuration change, the agent opens a draft pull request and hands it off after local tests pass (or ready for review / stays until merged or closed if `strategy.md` asks for it); merging it is your approval of that change. Everything else is a task for a person.

> Example output for the made-up service in [`../sample-target`](../sample-target).

Based on run `run-1`, 2026-12-03. Threat profile: `accelerated`.

## Order of work

The two high findings, which expose 7-year data to harvest-now-decrypt-later, come first. The TLS change is first because it is small and protects all API traffic; the export change is started at the same time because the partner's side takes longest. Token signing is low and comes last, beginning with the change that makes the algorithm configurable. The vendor questionnaire costs little and can go out on day one.

| ID | Work item | Resolves | Highest severity | Delivery | Owner | Effort | Depends on | Needs a human for |
|---|---|---|---|---|---|---|---|---|
| WI-001 | Prefer a hybrid TLS key exchange group on the public API | 1 record | High | Pull request | Platform | Small | Version check | Merge, production deploy |
| WI-002 | Move the partner export to post-quantum encryption without breaking the partner | 1 record | High | Pull request | `parcel-api` team | Large | Partner agreement | Merge, partner contact, key exchange with partner |
| WI-003 | Prefer hybrid key exchange on the bastion SSH server | 1 record | Medium | Pull request | Platform | Small | Version check | Merge, production deploy |
| WI-004 | Make token signing configurable, then move to ML-DSA-65 | 1 record | Low | Pull request | `parcel-api` team | Medium | Dependency check | Merge, key generation, production deploy |
| WI-005 | Send the post-quantum questionnaire to ExampleMail | 1 record | Needs validation | Human task | Vendor manager | Small | none | Sending it |

## Work items

### WI-001: Prefer a hybrid TLS key exchange group on the public API

- **Resolves**: `system:edge:key-exchange:tls:deploy/nginx.conf`
- **Owner**: platform
- **Delivery**: pull request in `parcel-api`. Code-fixable now: no. The nginx and OpenSSL versions on the hosts are not in the repository and the hosts could not be reached, so support for the group is unconfirmed.
- **Requirement**: the public listener selects `X25519MLKEM768` with a client that offers it, and still serves clients that offer only X25519 or P-256, on TLS 1.3 and TLS 1.2.
- **Approach**: `enable_hybrid`, target `X25519MLKEM768` (RFC 10024)
- **Stopgap**: none.
- **Why now**: classical key exchange on a public endpoint carrying data kept for 7 years.
- **What depends on it**: the recorded sessions only. No long-lived key is shared with another system.
- **How we know**: code only. Before changing production, complete one handshake to see what the endpoint negotiates today.
- **Steps**:
  1. Test the endpoint as it is, with one handshake that offers `X25519MLKEM768`. If the group is already selected, change nothing and record the evidence.
  2. Find the nginx and OpenSSL versions on the hosts and confirm from their documentation that the group is available. If not, the first step is the upgrade, as its own change.
  3. Change `deploy/nginx.conf:8` to `ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;`. Change nothing else in the file.
  4. Deploy to one host, then the rest.
- **Who reads what changes**: every API client. None needs to change.
- **Transition**: clients that do not offer the hybrid group keep using X25519. Nothing is removed.
- **Blockers to clear first**: version support, from the nginx and OpenSSL release notes for the installed versions.
- **Verify**: one handshake that offers `X25519MLKEM768` selects it; one that offers only X25519 still connects; a TLS 1.2 client still connects; no other listener in the configuration is left on the old list; re-audit `system/edge-and-access`.
- **Roll back**: revert the line and reload nginx.
- **Needs a human for**: the production deploy.
- **Effort**: small

### WI-002: Move the partner export to post-quantum encryption without breaking the partner

- **Resolves**: `repo:parcel-api:public-key-encryption:ECDH-P256:src/exports/envelope.js`
- **Owner**: `parcel-api` team, with the partner
- **Delivery**: pull requests in `parcel-api`. Code-fixable now: step 1 only. Steps 2 to 4 wait for the partner's agreement.
- **Requirement**: new exports are encrypted to a post-quantum or standard hybrid public key of the partner, and the partner can read every file it is sent at every point of the change.
- **Approach**: `add_pq_alongside_classical`, target ML-KEM-768 (FIPS 203) through a standard encryption format that the partner also supports
- **Stopgap**: none. A larger curve would not help.
- **Why now**: stored exports hold 7-year data outside the organization.
- **What depends on it**: the stored exports only. API traffic and session tokens use other keys.
- **How we know**: code only.
- **Steps**:
  1. Make the key agreement in `sealExport` in `src/exports/envelope.js` selectable by configuration, with today's ECDH P-256 as the default. The bytes the partner receives do not change; a test against a stored export proves it.
  2. With the partner, choose a standard format that both sides' libraries support with ML-KEM or a standard hybrid. The plan does not combine an ECDH secret and an ML-KEM secret with a derivation of our own: that would be a new cryptographic construction.
  3. Reader first: the partner deploys reading of the new form and confirms it with a test file.
  4. Only then switch the nightly job, and keep the current form available until the partner has retired its old reader.
- **Who reads what changes**: the carrier partner's import job. As far as the repository shows, nobody else.
- **Transition**: the partner reads both forms before the writer switches.
- **Blockers to clear first**: the partner's agreement and post-quantum public key; a standard format, with a citation and library support on both sides. This audit did not verify one for this use.
- **Verify**: before step 1, confirm the requirement is not already met. After step 1, the output is byte-compatible with today's reader. After step 4, the partner decrypts a new file; re-audit `repo/parcel-api`.
- **Roll back**: set the configuration back to the default; the current form is still readable throughout.
- **Needs a human for**: contact with the partner and receiving its public key.
- **Effort**: large

### WI-003: Prefer hybrid key exchange on the bastion SSH server

- **Resolves**: `system:access:key-exchange:ssh:deploy/sshd_config`
- **Owner**: platform
- **Delivery**: pull request in `parcel-api`. Code-fixable now: no. The OpenSSH version on the bastion is not in the repository and the bastion could not be reached.
- **Requirement**: the bastion negotiates a post-quantum hybrid key exchange with a client that offers one, and still accepts clients that offer only `curve25519-sha256`.
- **Approach**: `change_configuration`, target `mlkem768x25519-sha256` or `sntrup761x25519-sha512`
- **Stopgap**: none.
- **Why now**: operator sessions cross the public internet with a classical key exchange.
- **What depends on it**: the recorded operator sessions only. The public API does not pass through the bastion.
- **How we know**: code only. Before changing production, run `ssh -v` once to see what the bastion negotiates today.
- **Steps**:
  1. Find the OpenSSH version on the bastion. `sntrup761x25519-sha512` needs 9.0 or later; `mlkem768x25519-sha256` needs 9.9 or later.
  2. Put the supported hybrid methods first in `KexAlgorithms` at `deploy/sshd_config:4` and keep `curve25519-sha256` last.
- **Transition**: older clients fall back to `curve25519-sha256`.
- **Blockers to clear first**: the OpenSSH version.
- **Verify**: first, `ssh -v` against the unchanged bastion, to confirm the requirement is not already met. Afterwards, `ssh -v` shows a hybrid method negotiated, and a client limited to `curve25519-sha256` still connects.
- **Roll back**: revert the line and reload sshd, keeping an existing session open while testing.
- **Needs a human for**: the production change.
- **Effort**: small

### WI-004: Make token signing configurable, then move to ML-DSA-65

- **Resolves**: `repo:parcel-api:signature:RS256:src/auth/tokens.js`
- **Owner**: `parcel-api` team
- **Delivery**: pull requests in `parcel-api`. Code-fixable now: steps 1 and 2. Steps 3 and 4 wait for the dependency question and a new key.
- **Requirement**: session tokens are signed with ML-DSA-65, and no token that is still valid is rejected at any point of the change.
- **Approach**: `add_pq_alongside_classical`, target ML-DSA-65 (FIPS 204, RFC 9964)
- **Stopgap**: none. A larger RSA key is not offered: it would not address this finding.
- **Why now**: not urgent. Tokens last one hour and the service can rotate the key in place. Steps 1 and 2 are cheap and make the later switch a configuration change.
- **What depends on it**: API sessions. The only verifier in the repository is in the same file; whether a service outside the repository accepts these tokens was not seen, so ask before step 3.
- **How we know**: code only.
- **Steps**:
  1. Read the signing algorithm and a key identifier from configuration instead of the literal at `src/auth/tokens.js:11`, and put the key identifier in the token header. No algorithm change yet.
  2. Make `verifySessionToken` accept a configured list of algorithm and key pairs.
  3. Once the dependency question is settled, add ML-DSA-65 to the accepted list, deploy, then switch the signer.
  4. Remove RS256 from the accepted list one hour after the switch, in a separate change.
- **Transition**: verifiers accept both before the signer changes; tokens are short-lived, so the overlap is one hour.
- **Blockers to clear first**: ML-DSA support in `jsonwebtoken` or a replacement (`deps:npm:jsonwebtoken:ml-dsa-support`); token size limits in headers and cookies (an ML-DSA-65 signature is 3,309 bytes before encoding).
- **Verify**: unit tests for both algorithms; a token signed by the new signer is accepted, an RS256 token is rejected after step 4.
- **Roll back**: switch the configured signer back; verifiers still accept RS256 until step 4.
- **Needs a human for**: generating and storing the new key, and the production deploy.
- **Effort**: medium. Steps 1 and 2 are their own pull request and change nothing for users.

### WI-005: Send the post-quantum questionnaire to ExampleMail

- **Resolves**: `vendor:examplemail:key-exchange:tls:api-endpoint`
- **Owner**: vendor manager
- **Delivery**: human task. The agent wrote the questionnaire; a person sends it.
- **Approach**: `vendor_request`
- **Why now**: a Tier 1 vendor that receives personal data, with no evidence either way.
- **Steps**:
  1. Send `questionnaires/examplemail.md` to the vendor's security contact.
  2. Record the answer as attestation evidence and re-audit `vendor/communications`.
- **Transition**: none.
- **Blockers to clear first**: none.
- **Verify**: the record leaves `needs_validation`.
- **Roll back**: not applicable.
- **Needs a human for**: sending it. The audit never contacts vendors.
- **Effort**: small

## Items that are waiting, not work

| Record | Waiting for | Who watches | Review date |
|---|---|---|---|
| `system:access:signature:ssh-host-key:deploy/sshd_config` | A post-quantum signature algorithm in OpenSSH | Platform | 2027-06-01 |

The host key matters because the bastion is the one path to every host, but there is nothing to migrate to yet. Until there is, keep an inventory of host keys so they can be replaced in one pass.

## Decision

One answer covers the table: all code-fixable items, a list of IDs, or none. Items not chosen are not started. The agent always stops after the report for this approval.

| ID | Delivery | Code-fixable now | Decision (remediate / defer / reject) | Decided by | Date |
|---|---|---|---|---|---|
| WI-001 | Pull request | No: version check | | | |
| WI-002 | Pull request | Step 1 | | | |
| WI-003 | Pull request | No: version check | | | |
| WI-004 | Pull request | Steps 1 and 2 | | | |
| WI-005 | Human task | Not applicable | | | |
