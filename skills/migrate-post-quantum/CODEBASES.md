# Codebases

#### When to use this file

Every repository unit. It covers cryptography that first-party source code selects or calls: key generation, signing, verification, encryption, key agreement, and the protocol clients and servers the code configures.

Use [IDENTITY-AND-SIGNING.md](IDENTITY-AND-SIGNING.md) as well when the repository issues or verifies tokens, integrates SSO, or signs artifacts. Use [INFRASTRUCTURE.md](INFRASTRUCTURE.md) when it holds deployment or infrastructure configuration. Library versions and defaults belong to [DEPENDENCIES.md](DEPENDENCIES.md); the repository unit records how the repository uses them.

## Core discipline (include in every agent prompt for this domain)

```
- Read the call that selects the algorithm, not the import. An import of a crypto
  library proves nothing about which algorithm is used.
- Follow configuration to its source. An algorithm passed as a variable is decided
  where the variable is set: a constant, a config file, an environment variable, a
  default inside a library. Record that place.
- A default is a choice. If the code calls a library without naming an algorithm,
  find the default for the installed version and record it, with the library
  documentation or source as evidence. If you cannot find it, use needs_validation.
- Tests, fixtures, examples and documentation are not production uses. Dismiss them,
  unless a test key or certificate is also used outside tests.
- Generated and vendored code is in scope only when the repository ships it. Say
  which it is.
- One record per use. A helper used from many places is one record at the helper.
```

## What to look for

**Key generation and key loading**
Calls that create or import asymmetric keys: `generateKeyPair`, `rsa.GenerateKey`, `ecdsa.GenerateKey`, `ec.generate_private_key`, `KeyPairGenerator.getInstance`, `EVP_PKEY_keygen`, WebCrypto `generateKey` and `importKey`. Record the algorithm, the size or curve, where the key is stored and how long it lives.

**Signing and verification**
Token signing, request signing, webhook signatures, license files, update manifests, document signatures. Note both sides: a verifier that accepts only one algorithm is a migration constraint even when another service does the signing.

**Public-key encryption and key wrapping**
RSA-OAEP, RSA PKCS#1 v1.5 encryption, ECIES, sealed boxes, JWE with `RSA-OAEP` or `ECDH-ES`, PGP and age encryption of files, envelope encryption where a data key is wrapped by a public key. Find out what is encrypted and where the ciphertext goes: these are the uses most exposed to harvest-now-decrypt-later.

**Key agreement in application code**
ECDH or X25519 used directly: end-to-end encryption, device pairing, custom secure channels, Noise or Signal-style protocols. A custom protocol has no upstream to add a hybrid for you; the migration is first-party design work.

**TLS and SSH clients and servers configured in code**
`tls.Config`, `SSLContext`, `https.Agent`, `createServer` options, gRPC credentials, database drivers with TLS options, SSH client libraries. Record pinned versions, cipher suites, curves or groups, and pinned certificates or public keys. A pin to a classical key or to a specific curve list blocks a hybrid even when the peer supports one.

**Hard-coded algorithm identifiers in data formats**
Algorithm names or numeric identifiers stored in databases, files, message headers or API contracts: `alg` fields, key type columns, fixed-length signature or key columns, protocol version bytes. These decide how hard the migration is. Record fixed sizes that a larger key or signature would overflow.

**Embedded keys and certificates**
Public keys, certificates and trust stores committed to the repository or compiled into the product, including update-verification keys. Record the algorithm and what trusts it. A committed private key is a separate, urgent problem: record its path, do not open it, and tell the human.

**Blockchain and wallet code**
secp256k1 and Ed25519 signatures fixed by an external network. Record them; the migration target is decided by that network, so the approach is usually `wait_for_ecosystem`.

## Universal moves (apply across the above)

- After reading the scanner candidates, search for the repository's own wrappers (`crypto`, `security`, `auth`, `keys`, `signing`, `tls` in file and symbol names) and read them in full.
- List every environment variable and config key that carries an algorithm, key or certificate, and find where each is set for production. If production values are not in the repository, that is a `needs_validation` record or an item for the system unit.
- For each use, ask what else must change at the same time: other services, clients in the field, stored data, partners.
- Check the language runtime version. Whether the standard library offers ML-KEM or ML-DSA depends on it; cite the runtime's documentation for the installed version.

## Validation rules (apply before recording ANY finding here)

- You opened the file and the line you cite, and the line shows the use you describe.
- The algorithm and parameters come from the code or from the documented default of the installed version, not from the name of a variable.
- You stated what the use protects. If you cannot, lower your confidence and say so.
- The migration target is something the code's language and library can reach, or the blocker says what is missing.
- No record cites a test, a fixture or documentation as a production use.
