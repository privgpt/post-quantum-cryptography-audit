# Infrastructure and systems

#### When to use this file

System units, and repository units that hold infrastructure-as-code, deployment manifests, server configuration, container files or CI/CD workflows. It covers TLS and SSH configuration, certificates, KMS and HSM keys, VPN and tunnels, database and storage encryption, CI/CD secrets and container images.

Token signing, SSO and artifact signing are in [IDENTITY-AND-SIGNING.md](IDENTITY-AND-SIGNING.md). Services run by a provider are also a vendor question: see [VENDORS.md](VENDORS.md).

## Core discipline (include in every agent prompt for this domain)

```
- Configuration in a repository states intent. Record it as "config" evidence. What
  actually runs is established only by observation. When live observation is
  enabled in your brief, do not leave a fact at "code only" when one read-only
  query or handshake settles it. When live observation is off (the default), or
  you have no access, and the difference matters, write a needs_validation record
  with the exact read-only command that settles it and who can run it.
- When you observe: read-only calls only, one handshake per endpoint, no scanning,
  no authentication attempts, only systems the organization owns or uses, and
  record the exact command and date.
- Never export, download, print or copy private keys or secrets. Describe keys by
  identifier, algorithm, size, usage and public fingerprint.
- A managed service's cryptography is partly the provider's. Record which side
  decides each setting (control: configuration or vendor).
- An absent setting means a default applies. Find the default for the installed
  version or the provider's current policy, and cite it. Do not assume.
- A TLS endpoint yields at least two records: key exchange and certificate.
```

## What to look for

**TLS termination**
Load balancers, CDNs, ingress controllers, reverse proxies, API gateways, service mesh, application servers. For each endpoint: minimum and maximum protocol version; key exchange groups offered and preferred; whether a hybrid group such as `X25519MLKEM768` is enabled; whether static-RSA key exchange suites (`TLS_RSA_WITH_...`) are still accepted, which have no forward secrecy; the certificate's key type and size. Named security policies on cloud load balancers bundle these settings: record the policy name and look up what it contains.

A hybrid group needs TLS 1.3 on both sides and a TLS library that implements it. Record the library and version behind the endpoint when you can see it.

Observation, one connection per endpoint, for example with an OpenSSL build that knows the group:

```sh
openssl s_client -connect host:443 -groups X25519MLKEM768 </dev/null
```

A completed handshake that reports the hybrid group is `observation` evidence that the endpoint supports it. A failure only shows that this client and this endpoint did not agree; check the client's own support before concluding anything.

**Internal service-to-service TLS**
Mesh mTLS, database connections, message brokers, caches, internal APIs. Usually `reachability: internal`. Record who issues the certificates and how long they live.

**Certificates and certificate authorities**
Public certificates, private CAs, mesh CAs, client certificates, certificate automation (ACME clients, cert-manager, cloud certificate managers). Record key algorithm, signature algorithm, lifetime and issuer. Short-lived leaf certificates are a small problem; a private root CA with a ten-year lifetime is a long-lived signing root.

**SSH**
Server and client configuration (`KexAlgorithms`, `HostKeyAlgorithms`, `PubkeyAcceptedAlgorithms`), host keys, user keys, deploy keys, bastions, Git over SSH, SFTP. Key exchange and authentication are separate records. Record the OpenSSH version: see the SSH rows in [ALGORITHMS.md](ALGORITHMS.md#hybrid-schemes). Other SSH implementations (libraries, appliances, managed Git hosts) have their own support; check each.

**VPN and tunnels**
IPsec/IKEv2, WireGuard, OpenVPN, vendor mesh VPNs, cloud interconnect VPN. Record the key exchange and the authentication method. For IKEv2, RFC 9370 defines multiple key exchanges; whether a given appliance implements it is for its documentation. WireGuard's key exchange is Curve25519; its documentation (<https://www.wireguard.com/known-limitations/>) describes an optional pre-shared symmetric key as a post-quantum mitigation, so record whether one is configured. VPN traffic crosses the public internet and often carries everything, so these uses rank high.

**KMS, HSM and secrets management**
List keys by identifier, key spec, usage (encrypt/decrypt, sign/verify, key agreement), origin and rotation. Symmetric keys are `not_affected` at 256 bits and usually need no record beyond a count. Asymmetric keys are records: what uses each one, and whether the service offers a post-quantum key spec, which you establish from the provider's current documentation. Also record how secrets reach workloads: sealed or encrypted secret files committed to repositories are public-key encryption at rest, and their ciphertext is as exposed as the repository is.

**Databases, object storage, disks and backups**
Provider-managed encryption at rest is normally symmetric with keys in a KMS; record it once per service as `not_affected` or leave it to the count. Look for the public-key parts: backups or exports encrypted to a PGP, age or RSA key; client-side encryption libraries that wrap data keys with an asymmetric key; replication and backup traffic over TLS or SSH; database TLS settings and certificates. Backups stored with a third party and encrypted to a classical public key are a clear harvest-now-decrypt-later exposure.

**CI/CD**
Secrets encrypted to a repository or organization public key, deploy keys, OIDC federation between the CI provider and clouds (who signs the tokens, with what), registry credentials, runner-to-control-plane TLS, signing steps in pipelines. Much of this is decided by the CI vendor: record the use and the control.

**Container images and base operating systems**
The TLS and SSH libraries inside images decide what the workload can negotiate: OpenSSL, BoringSSL, LibreSSL, GnuTLS, Go's standard library, the JVM, OpenSSH, and their versions. Record the base image and the library versions, and whether system-wide crypto policy files restrict groups or algorithms. Image signatures are in [IDENTITY-AND-SIGNING.md](IDENTITY-AND-SIGNING.md).

**DNS and email**
DNSSEC signing algorithms and MTA TLS settings. DKIM, S/MIME and PGP for the organization's mail are in [CORPORATE-SYSTEMS.md](CORPORATE-SYSTEMS.md); mail the product sends through a provider is also a vendor question.

## Universal moves (apply across the above)

- Build the endpoint list first: every hostname and port that terminates TLS or SSH, from DNS records, ingress and load balancer definitions, read-only cloud APIs and certificate transparency logs for the organization's domains.
- For each setting, find the layer that decides it: provider default, named policy, infrastructure-as-code, a runtime flag, or the library inside the image.
- Compare environments. Staging configured in the repository and production configured by hand is a common gap; say which one you saw.
- For every certificate authority, KMS key and shared certificate, list what trusts it. That list is the record's blast radius.
- Count what you do not record. "214 symmetric KMS keys, not individually recorded" belongs in the unit's `checks`.

## Validation rules (apply before recording ANY finding here)

- The evidence kind is honest: `config` for a file, `observation` for something a read-only command showed, with the command and date (against a running system unless live observation was turned off, and always inside the hard limits), `document` for a provider's page.
- A claim about a default cites the version it applies to.
- No endpoint is called hybrid-capable or not from a single failed handshake.
- No private key, secret value or credential appears anywhere in the result.
- Records name the control: `configuration` when the organization can change it, `vendor` when only the provider can.
