# Identity, tokens and signing

#### When to use this file

Units that issue or verify tokens, integrate single sign-on, sign or verify webhooks, or sign anything that others trust: code, artifacts, container images, packages, commits, firmware, documents. These are almost all signature uses, so harvest-now-decrypt-later does not apply; what matters is how long the signing key is trusted and how many parties must change together.

## Core discipline (include in every agent prompt for this domain)

```
- For every signature, identify three things: who signs, who verifies, and where the
  verifier gets the key. Migration has to move all three.
- Record key lifetime and rotation. A signing key with no rotation path is the finding.
- Symmetric signing (HMAC) is not a public-key use. Do not record HS256-style tokens
  or HMAC webhooks as vulnerable.
- Algorithm negotiation matters: note whether verifiers accept a list of algorithms
  or exactly one, and whether keys are discovered (JWKS, metadata) or pinned.
- Encrypted tokens and assertions (JWE, encrypted SAML assertions) are public-key
  encryption, and are exposed to harvest-now-decrypt-later. Record them separately
  from the signature.
- The identity provider is usually a vendor. Record what you configure and what only
  they can change.
```

## What to look for

**JWT, JWS and other signed tokens**
Session tokens, access tokens, ID tokens, service-to-service tokens, signed URLs, license keys. Record the `alg` (`RS256`, `PS256`, `ES256`, `EdDSA`), key size or curve, token lifetime, where the public keys are published (JWKS endpoint, static configuration), and every verifier. RFC 9964 defines ML-DSA for JOSE and COSE; whether each library and identity provider in use supports it is a blocker to check, not to assume. Post-quantum signatures make tokens several kilobytes larger: note header, cookie and URL size limits on the path.

**OIDC and OAuth**
ID token and access token signing algorithms, `private_key_jwt` and mTLS client authentication, request object signing, the provider's JWKS, token encryption. Workload identity federation (CI to cloud, cluster to cloud) is OIDC too: record the issuer and its signing algorithm.

**SAML**
Signature method on assertions and responses (for example `rsa-sha256`), the certificates exchanged in metadata and their lifetimes, assertion encryption (key transport algorithm), and who can change each side. SAML certificates are often valid for many years and exchanged by hand: record the expiry and the rotation procedure. The author of this file did not verify a published standard for post-quantum algorithms in XML Signature; treat SAML migration as `wait_for_ecosystem` or `vendor_request` unless you find and cite one.

**Webhooks and API request signing**
Inbound and outbound. HMAC with a shared secret is symmetric. Public-key webhook signatures (RSA, ECDSA, Ed25519) and signed API requests are records; the algorithm is usually decided by the sender, so inbound webhooks are `control: vendor`.

**Passwordless and device credentials**
WebAuthn and passkeys, client certificates, device attestation. The algorithms are negotiated between authenticators, browsers and the relying party's allow-list. Record the allow-list in your code or identity provider.

**Code, artifact and package signing**
Release signing keys, platform code signing (Apple, Windows, Android), container image signatures, provenance attestations, package registry signatures, signed commits and tags, update frameworks. Record the key's algorithm, where it lives (HSM, KMS, a file, a vendor), its lifetime, and what verifies it. Release workflows often name no algorithm at all: a publishing step that uses workload identity, a registry's own attestation, or a hosted signing service. Record what the workflow asks for and who performs the signature, and treat the algorithm as the hosting vendor's to state. For commits and tags, the local repository shows whether they carry signatures and of what kind without verifying anything: `git cat-file -p <commit-or-tag>` prints the signature header. Do not run commands that verify signatures against a keyring or fetch keys. Anything a shipped product verifies with an embedded key deserves particular attention: old versions in the field keep trusting that key.

**Firmware and boot**
Secure boot keys, firmware update verification, measured boot. Verification keys fixed in hardware cannot be migrated in place. NIST SP 800-208 (LMS, XMSS) and FIPS 205 (SLH-DSA) are the hash-based options to evaluate; stateful schemes need a signer that can never reuse a one-time key.

**PKI you operate**
Internal certificate authorities, mesh identity, device certificates. Record the hierarchy, each CA key's algorithm and lifetime, and the issuing software.

## Universal moves (apply across the above)

- Draw the trust path for each signing key: signer, key storage, distribution of the public key, verifiers, and the oldest verifier still in use.
- Find fixed-size fields and limits that a larger signature or key would break: database columns, HTTP header limits, cookie limits, QR codes, hardware slots.
- Check that verifiers reject algorithms they do not expect. Adding a second algorithm must not open algorithm confusion; note the current behaviour.
- Note where dual signing or dual publishing is possible (two keys in a JWKS, two signatures on an artifact), since that is the usual migration path.

## Validation rules (apply before recording ANY finding here)

- The record says who signs, who verifies and where the key comes from.
- HMAC and other symmetric constructions are not recorded as vulnerable.
- Key lifetime is stated, or recorded as unknown with a `needs_validation` plan when it decides the severity.
- A proposed post-quantum algorithm for a token or certificate names the standard and lists verifier support as a blocker until checked.
- Signature and encryption on the same token or assertion are separate records.
