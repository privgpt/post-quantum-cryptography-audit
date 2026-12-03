# Algorithms, classification and migration targets

This file is the reference every helper, unit agent and verifier works from. Statements here were checked against the primary sources listed at the end. Where a point could not be checked, it says so. Standards, library support and vendor support change; when the installed software or a newer source disagrees with this file, follow the source and record it as evidence.

## Why these algorithms

Public-key cryptography in wide use rests on two mathematical problems: factoring large integers (RSA) and discrete logarithms, in finite fields (Diffie-Hellman, DSA, ElGamal) or on elliptic curves (ECDH, ECDSA, EdDSA, X25519, X448). A large enough quantum computer running Shor's algorithm solves both. NIST's transition report, IR 8547, identifies the quantum-vulnerable standards and the post-quantum standards that replace them, and the NIST post-quantum project states that NIST will deprecate and ultimately remove quantum-vulnerable algorithms from its standards by 2035, with high-risk systems moving much earlier. Read IR 8547 for the per-algorithm schedule; this file does not restate its dates.

In December 2026 a joint statement from ONCD, NSA and CISA said that frontier AI models had produced discoveries that affect the security of some cryptography in use, that this was not assessed to be an immediate and widespread threat, and that infrastructure should be upgraded expeditiously. The statement does not name the affected algorithms. This skill therefore does not claim to know which algorithms are affected or when. It inventories all classical public-key cryptography, which is what the post-quantum standards replace.

## Quantum status

| `quantum_status` | Families | Meaning |
|---|---|---|
| `vulnerable` | `RSA`, `ECDSA`, `ECDH`, `EdDSA`, `X25519`, `X448`, `DH`, `DSA`, `ElGamal` | Classical public-key cryptography. Key size and curve choice do not change this: RSA-4096 and P-521 are in the same class as RSA-2048 and P-256 |
| `hybrid` | `hybrid` | A classical and a post-quantum algorithm combined so that the result holds if either holds, for example X25519MLKEM768 |
| `post_quantum` | `ML-KEM`, `ML-DSA`, `SLH-DSA`, `LMS-XMSS` | A NIST post-quantum standard |
| `symmetric_review` | `symmetric`, `hash` | Not broken by Shor's algorithm, but worth a look in a thorough run: see "Symmetric and hash strength" |
| `not_affected` | `symmetric`, `hash` | Symmetric or hash use at a strength that needs no action |
| `unknown` | any | Not established. Only allowed in `needs_validation` records |

Record the family of the public-key operation, not the certificate or protocol around it. A TLS connection has at least two: the key exchange and the certificate signature. They are separate records with different exposure.

## Function

| `function` | What it is | Typical places | Harvest-now-decrypt-later |
|---|---|---|---|
| `key_exchange` | Two parties agree a session key | TLS, SSH, IKEv2, WireGuard, Noise, Signal-style messaging | **Yes** when an outsider can record the traffic |
| `public_key_encryption` | Data or a key is encrypted to a public key | RSA-OAEP, ECIES, JWE with RSA-OAEP or ECDH-ES, PGP, S/MIME, age, static-RSA key transport in TLS 1.2 and earlier | **Yes** when an outsider can obtain the ciphertext |
| `encryption_at_rest` | Stored data whose key is wrapped by a public key | Envelope encryption with an asymmetric wrapping key, encrypted backups, sealed secrets | **Yes** when the stored ciphertext can leave your control (third-party storage, backups, a breach) |
| `signature` | Authenticity and integrity | Certificates, JWT, SAML, code signing, package signing, commits, firmware, webhooks signed with a public key, DNSSEC, DKIM | Not applicable: recorded signatures do not reveal data. The risk is forgery once the algorithm falls, for as long as the key is trusted |
| `symmetric_encryption`, `hash`, `mac` | AES, ChaCha20, SHA-2, HMAC | Everywhere | Not applicable in the Shor sense |

Tokens and webhooks authenticated with HMAC (for example JWT `HS256`) are symmetric: record them as `not_affected` when they are worth recording at all.

## Exposure

- **`harvest_now_decrypt_later`**: `yes` when the use protects confidentiality and someone outside the organization could record the ciphertext now (public internet, partner links, third-party storage). `no` when the ciphertext never leaves a boundary you control, with the reason. `unknown` when you cannot tell. `not_applicable` for signatures, hashes and MACs.
- **`data_lifetime`**: how long the protected data must remain confidential, or how long signatures must remain trusted. `ephemeral` (minutes to days), `short` (under 1 year), `medium` (1 to 10 years), `long` (over 10 years), `unknown`. Take it from the scope map or from documentation. Do not invent it.
- **`key_lifetime`**: how long the key is in use or trusted. A root certificate, a code-signing key or a firmware verification key is usually `long`.
- **`reachability`**: `public`, `partner`, `internal`, `local`, `unknown`.

## Control

Who can make the change:

- `first_party`: your code chooses the algorithm.
- `configuration`: a setting on software you operate chooses it.
- `dependency`: a library or base image chooses it, and you must upgrade or replace it.
- `vendor`: a provider chooses it, and you can only ask, configure what they offer, or move.
- `unknown`: you established the use but not who decides the algorithm. Add a `needs_validation` record for that question and link it with `related`.

## Blast radius

What depends on the key, certificate authority or signing root: what falls next if it is broken, and what stays isolated. Every `confirmed`, `vulnerable` record has one.

- **`reach`**: `single_system` when one system relies on it. `multiple_systems` when several systems, services or repositories trust the same key or root. `organization_wide` when most of the organization does, as with an employee sign-in signing key, a private root certificate authority or the key that signs every release. `unknown` when you could not establish who trusts it; say what you would need to see.
- **`what_falls_next`**: the systems, by name, that would accept a forged signature or expose their traffic. Required when the reach is wide.
- **`stays_isolated`**: what is not affected, and why (a separate key, a separate trust store, a second factor that does not depend on this key).
- **`rationale`**: how you established it: which trust stores, verifier configurations or sign-in settings you read.

Look for master keys, the ones that open several systems. Typical ones: a private certificate authority that issues for every internal service; the identity provider's signing key; a token-signing key shared between services; a code, package or image signing key that every installation trusts; a device management service that can push to every laptop; a deploy key or CI identity that reaches every environment; a mail domain where password resets land.

Reach is about trust, not about how many places the algorithm name appears. Twenty services that each have their own key are twenty single-system records.

## Severity bands

For `confirmed` records with `quantum_status: vulnerable`. These are the bands of the [work list](WORKLIST.md#rate), in the same words. There are three, and the top one is meant to stay small. Where the request or `strategy.md` has its own severity guide, that guide wins; these rules cover what it leaves open.

**`high`.** Keep this band small.

- Classical-only key exchange or public-key encryption protecting the product's main traffic or stored data, in the default configuration on the runtime the default install uses.
- A secret encrypted only to a classical public key on a link with no other encryption, when the default configuration does this.
- The product's own long-lived signing keys and trust anchors that many parties pin or install and cannot replace without acting themselves, in generally available features. Behind a preview flag: medium at most.

**`medium`.**

- Either of the first two high cases when it needs a non-default setting, optional component or particular deployment.
- Transport that prefers a hybrid by default but can fall back; classical-only key exchange on secondary links (database, cache, mail, directory, cluster, outbound calls).
- Signatures, credentials and certificates that must stay trusted for months or years, and signing keys that relying parties cache but can rotate in place.
- Verification of downloads and upgrades; third parties' signing keys in the supply chain.
- A key weaker than the product's current default that is still in use: medium at least, and above other keys of its purpose.

**`low`.**

- Short-lived authentication and signatures: logins, session and access tokens, handshake authentication, user keys.
- A missing post-quantum option; a non-default setting value that removes a hybrid or enables a classical-only mode.
- Key-generation commands, build-time checksum verification.

**`informational`.** Already `hybrid` or `post_quantum`.

Adjustments:

- A hard-coded algorithm does not raise severity.
- A second fact is rated by the line that fits it, not by the record beside it.
- Something that cannot be observed (traffic terminated outside the product, an external service, administrator-supplied keys) is a `needs_validation` record. Rate it by the data it would carry and whether the default path uses it, and write that band in `provisional_band`. It is never first only because it is unknown, and it ranks below confirmed records of its band.
- The algorithm name alone decides nothing. Most signature uses are `medium` or `low`. If more than a handful of records are `high`, re-read the three high cases.

State the reason in one sentence in `severity.rationale`, naming the line of the band that fits.

For an organization rather than a product, read "the product" as the system the record belongs to, "the default configuration" as how it is deployed today, and "many parties" as the systems and people that trust the key.

### Blast radius

Then apply the blast radius. A `low` record whose reach is `multiple_systems` or `organization_wide` becomes `medium`. A `medium` record becomes `high` only when the reach is `organization_wide`. Set `severity.raised_by_blast_radius: true` and say in the rationale which band the rules gave and what the reach is. Nothing goes above `high`; among records in the same band, the wider reach is listed first. A reach of `unknown` raises nothing: add a `needs_validation` record for the question instead.

### Rank

Every record of a higher band ranks above every record of a lower one. Inside a band: on by default before optional (`on_by_default`); then confidentiality before signatures; then more relying parties and longer lifetimes; confirmed before unconfirmed; in-tree before outside the tree.

**Optional: smaller keys first.** When the strategy sets `ranking: smaller_keys_first`, add one tie-break after "on by default before optional": among records of the same role, the smaller `asset.key_bits` ranks first. It never moves a record across bands, it is off by default, and the report says when it is on.

### Key size

Record the key size of every confirmed vulnerable use in `asset.key_bits`: the modulus in bits for RSA, Diffie-Hellman and DSA, the curve size for elliptic curves (256 for P-256, X25519 and Ed25519). Use `null` when the evidence does not show it, and say where the size is decided.

Key size does not make a classical algorithm safe against the attack this audit is about. RSA-4096, a larger Diffie-Hellman group and P-521 are all still `vulnerable`. So:

- Never name a larger classical key as a migration target. `validate-findings.cjs` rejects a target that names only classical algorithms.
- Where the post-quantum or hybrid target cannot be reached yet and a larger key is still worth having, put it in `migration.stopgap` with the reason, and write "stopgap" wherever a report mentions it. A stopgap does not change the record's status: it stays open.

### Threat profiles

The run's `threat_profile` is recorded in `run-metadata.json` and stated in the report.

- **`accelerated`** (default): the bands as written. They already put long-lived signing keys and trust anchors that many parties pin at `high`, next to default-path confidentiality, which is the view that signatures cannot simply wait. The December 2026 statements describe advances on an unknown timeline; this is a prioritization choice, not a fact about any algorithm.
- **`harvest-first`**: for an organization that wants confidentiality strictly first. `confirmed`, `vulnerable` records with `function: signature` at `high` are lowered to `medium`. A lowered record keeps `severity.base_level: "high"` and gets `adjusted_by_threat_profile: true`; its rationale is not changed. This matches long-standing guidance: harvest-now-decrypt-later makes confidentiality urgent today, and signatures must be migrated before forgery becomes practical.

The lead or parent applies the profile once, with `apply-threat-profile.cjs`, after the records are merged. Under `accelerated` the script changes nothing.
## Migration targets

| Use | Target | Standard |
|---|---|---|
| Key exchange, key encapsulation, public-key encryption | **ML-KEM**, in three parameter sets: ML-KEM-512, ML-KEM-768, ML-KEM-1024, in order of increasing security strength and decreasing performance | FIPS 203 |
| Signatures, general purpose | **ML-DSA**: ML-DSA-44, ML-DSA-65, ML-DSA-87 | FIPS 204 |
| Signatures, conservative choice based only on hash functions | **SLH-DSA** (based on SPHINCS+). Larger and slower signatures than ML-DSA | FIPS 205 |
| Signatures for firmware and software where the signer can manage state safely | **LMS**, **XMSS** and their multi-tree variants. The signer must never reuse a one-time key, which constrains backup and clustering | NIST SP 800-208 |

Also selected by NIST and not yet final standards when this file was written: **HQC**, a key-encapsulation mechanism chosen in March 2025 as a backup to ML-KEM, built on different mathematics; and **Falcon** (to be named FN-DSA), a signature scheme. Check the NIST post-quantum project page for their current status before recommending either.

Which parameter set to choose is a policy decision for the organization. ML-KEM-768 and ML-DSA-65 are the sets most protocol profiles in the list below use; some policies, for example NSA's CNSA 2.0 for national security systems, require specific larger sets. Name the policy when you follow one.

Post-quantum keys, ciphertexts and signatures are larger than their classical counterparts. An ML-DSA-65 public key is 1,952 bytes and its signature 3,309 bytes (RFC 9964, section on key sizes), where an Ed25519 signature is 64 bytes. Check size limits in tokens, headers, cookies, database columns, QR codes, DNS records and hardware before proposing a change.

### Hybrid schemes

A hybrid combines a classical algorithm with a post-quantum one so that the result is secure if either is. It is the common way to deploy post-quantum key exchange today, because it protects against harvest-now-decrypt-later without betting everything on newer algorithms.

| Protocol | Hybrid option | Source |
|---|---|---|
| TLS 1.3 | Key exchange groups `X25519MLKEM768` (code point 4588, 0x11EC), `SecP256r1MLKEM768`, `SecP384r1MLKEM1024` | RFC 10024, built on RFC 9954 |
| SSH | Key exchange methods `mlkem768x25519-sha256`, `mlkem768nistp256-sha256`, `mlkem1024nistp384-sha384` | RFC 10042 |
| SSH (OpenSSH) | `sntrup761x25519-sha512`, default since OpenSSH 9.0. `mlkem768x25519-sha256` added in 9.9 and the default since 10.0. From 10.1, the client warns when a connection does not use a post-quantum key exchange | OpenSSH post-quantum page |
| IKEv2 / IPsec | Multiple key exchanges in one negotiation | RFC 9370 |

Points that follow from these documents:

- The TLS hybrid groups are defined for TLS 1.3. An endpoint or client limited to TLS 1.2 cannot use them, so "enable TLS 1.3" is often the first migration step.
- A hybrid key exchange protects confidentiality. It does nothing for the certificate's signature, which is a separate record.
- The OpenSSH page states that it has post-quantum key agreement but no post-quantum signature algorithm yet. SSH host keys and user keys therefore stay classical for now; record them, with the ecosystem as the blocker.
- **Use the hybrid the protocol or library defines. Do not design one.** Recommend a hybrid only by the name the standard or the installed library gives it. Combining a classical and a post-quantum shared secret by hand (your own concatenation, key derivation or message layout) is a new cryptographic construction, and this skill never proposes or writes one. Where the format in use has no standard hybrid or post-quantum option that the installed library offers, the approach is `wait_for_ecosystem`, or a move to a format that has one, agreed with whoever consumes it.

### Signatures in protocols and formats

| Where | Post-quantum option | Source |
|---|---|---|
| JWT, JWS, COSE | `ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87` as `alg` values, with key type `AKP` | RFC 9964 |
| X.509 certificates and CRLs | ML-DSA algorithm identifiers | RFC 9881 |
| X.509 public keys for key encapsulation | ML-KEM algorithm identifiers | RFC 9935 |

Whether a given certificate authority, browser, identity provider, cloud KMS, HSM or signing service offers these is not something this file can state. It changes quickly. Check the provider's current documentation and the installed version, and record what you found as `document` or `observation` evidence. If you cannot check, list it under `migration.blockers`.

### Approaches

| `migration.approach` | Use when |
|---|---|
| `enable_hybrid` | The software supports a hybrid option and it only needs turning on or preferring |
| `add_pq_alongside_classical` | Signatures and data formats: publish and accept both, switch the producer, then retire the classical one |
| `replace_with_pq` | A closed system where both ends change together |
| `upgrade_dependency` | A newer version of the library, runtime or base image provides the target |
| `change_configuration` | A setting on a system you operate |
| `vendor_request` | Only the vendor can change it: ask, track the answer, set a date |
| `increase_symmetric_strength` | A `symmetric_review` record |
| `retire` | The use is not needed |
| `wait_for_ecosystem` | No standard or implementation exists yet. Name what you are waiting for and how you will notice |
| `accept_risk` | Only as the human's decision, never proposed as the default |

Whatever the approach, prefer changes that also make the algorithm configurable. A system that can change algorithms through configuration is cheaper to migrate the next time.

## Symmetric and hash strength

Shor's algorithm does not apply to symmetric ciphers and hash functions. Grover's algorithm gives at most a quadratic speed-up for brute-force search, which is why larger symmetric keys are sometimes recommended. NIST's post-quantum security categories use AES-128 as the reference for category 1, and the NIST post-quantum FAQ says NIST has not announced plans to deprecate AES-128. Stricter policies set their own minimums; check the one that applies to the organization.

Symmetric cryptography and hashing are off the topic of a default (work list) run: they are not recorded there, and the report says so in one line. Record them only in a thorough run, or when the request asks for them. Then record as `symmetric_review`, at `low` or `medium` by what is protected and for how long:

- Symmetric keys shorter than 128 bits, and DES, 3DES and RC4 anywhere. These are weak for classical reasons and belong in the report.
- MD5 or SHA-1 used for signatures, certificates, integrity of untrusted data or password storage.
- AES-128 or other 128-bit keys protecting `long`-lifetime data, when the organization's policy asks for 256-bit keys. If there is no such policy, mention it once in the report instead of recording every use.

Do not record: SHA-1 or MD5 used as a non-security checksum or cache key (dismiss, or `rejected` if it will keep being raised), and AES-256, ChaCha20-Poly1305, SHA-256 and stronger.

## Primary sources

| Topic | Source |
|---|---|
| ML-KEM | NIST FIPS 203, published 13 August 2024: https://csrc.nist.gov/pubs/fips/203/final |
| ML-DSA | NIST FIPS 204, published 13 August 2024: https://csrc.nist.gov/pubs/fips/204/final |
| SLH-DSA | NIST FIPS 205, published 13 August 2024: https://csrc.nist.gov/pubs/fips/205/final |
| Transition schedule | NIST IR 8547, final, October 2026: https://csrc.nist.gov/pubs/ir/8547/final |
| Project status, HQC, Falcon | https://csrc.nist.gov/projects/post-quantum-cryptography and https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption |
| Symmetric reference levels | NIST post-quantum FAQ: https://csrc.nist.gov/projects/post-quantum-cryptography/faqs |
| LMS and XMSS | NIST SP 800-208: https://csrc.nist.gov/pubs/sp/800/208/final |
| TLS 1.3 hybrid key exchange | RFC 9954: https://datatracker.ietf.org/doc/rfc9954/ and RFC 10024: https://datatracker.ietf.org/doc/rfc10024/ |
| SSH hybrid key exchange | RFC 10042: https://datatracker.ietf.org/doc/rfc10042/ and https://www.openssh.com/pq.html |
| IKEv2 multiple key exchanges | RFC 9370: https://www.rfc-editor.org/rfc/rfc9370.html |
| ML-DSA in JOSE and COSE | RFC 9964: https://datatracker.ietf.org/doc/rfc9964/ |
| DKIM signing algorithms | RFC 6376: https://www.rfc-editor.org/rfc/rfc6376.html and RFC 8463: https://www.rfc-editor.org/rfc/rfc8463.html. This file cites no post-quantum standard for DKIM because none was verified |
| S/MIME | RFC 8551: https://www.rfc-editor.org/rfc/rfc8551.html. This file cites no post-quantum standard for S/MIME because none was verified |
| ML-DSA and ML-KEM in X.509 | RFC 9881: https://www.rfc-editor.org/rfc/rfc9881.html and RFC 9935: https://datatracker.ietf.org/doc/rfc9935/ |
| CNSA 2.0 | NSA advisory: https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF (linked, not restated here) |
| CBOM format | CycloneDX 1.6: https://cyclonedx.org/docs/1.6/json/ and https://cyclonedx.org/capabilities/cbom/ |
| December 2026 statements | https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities and https://www.anthropic.com/news/joint-statement-post-quantum-cryptography |
