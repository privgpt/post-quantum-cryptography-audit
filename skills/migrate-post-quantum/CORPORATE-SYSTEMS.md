# Corporate systems

#### When to use this file

Units in the `corporate_systems` area: the systems the organization's own people work in, as opposed to the product it ships. It covers employee sign-in (SSO), email and its signing, laptops with their disk encryption and device management, the password manager, chat, documents and drive, issue tracking and HR systems.

These systems are often left out of a cryptographic inventory because little of them is in a repository. They belong in it because they hold the keys to everything else: a person who can sign in as any employee, read any mailbox or push software to every laptop does not need to attack the product.

Protocol detail for SSO, SAML and OIDC is in [IDENTITY-AND-SIGNING.md](IDENTITY-AND-SIGNING.md). Tools run by a provider are also a vendor question: use the method in [VENDORS.md](VENDORS.md) for them.

## Core discipline (include in every agent prompt for this domain)

```
- Most of what you learn here is stated, not seen. An internal runbook, an admin
  console screenshot someone pasted into a document, or a vendor's page is a claim.
  Record it as "internal_document", "document" or "attestation" evidence, and the
  record's evidence_level is then "stated". Do not write that a control is in use,
  or absent, on a live system unless you observed it live.
- Use the read-only access that is already present: a connector to a tool, a
  read-only admin role, public DNS. Look before you ask. Never sign in as a
  person, never try credentials, never open a
  mailbox, a chat channel, a document or an HR record to look at its content. You
  are auditing settings and key types, not reading the organization's data.
- Never read, print or store private keys, recovery keys, vault contents or
  passwords. Record that a key exists, its type and size, who holds it and what
  trusts it.
- For every key or root you find, ask what else falls if it does. Corporate
  systems are where master keys live: write the blast radius for each one.
- Name who can verify each unchecked fact: the IT administrator, the security
  team, the mail administrator, or the vendor.
- Do not contact a vendor, and do not change any setting.
```

## What to look for

**Employee sign-in (SSO)**
The identity provider that employees use to reach everything else. Record the algorithm and lifetime of the key that signs SAML assertions or OIDC tokens, which applications trust it, and how employees prove who they are to it (passwords, passkeys and security keys, device certificates). Passkeys and security keys use public-key signatures; record them as a use whose algorithm the authenticator and the identity provider choose. The identity provider's signing key is usually the widest-reaching key in the organization: every application that accepts its assertions falls with it. See [IDENTITY-AND-SIGNING.md](IDENTITY-AND-SIGNING.md) for what to record about SAML and OIDC.

**Email signing: DKIM**
A DKIM key signs outgoing mail for a domain, and receivers use it to decide whether mail really came from that domain. RFC 6376 defines the `rsa-sha1` and `rsa-sha256` signing algorithms; RFC 8463 adds `ed25519-sha256`. All three rest on classical public-key cryptography, so every DKIM key is a `vulnerable` signature use. For each sending domain and selector, record the key type and size, who holds the private key (the organization or a mail provider signing on its behalf), and whether keys are rotated. The public key is published in DNS under `<selector>._domainkey.<domain>`; reading it is an observation of a running system and needs the live-observation authorization.

This skill has not verified any published post-quantum standard for DKIM. Do not name a migration target that you cannot cite. The honest migration today is usually `wait_for_ecosystem` or `vendor_request`, with "no standardized target yet" as the target, the missing standard as a blocker, and shorter rotation as a mitigation in the steps.

Think about what a forged signature would buy: mail that passes the domain's checks, which matters most where email is itself a credential (password resets, approval flows, invoices).

**Email signing and encryption: S/MIME and PGP**
S/MIME uses X.509 certificates for signatures and for encrypting message keys to recipients (RFC 8551). PGP does the same with its own key format. Record whether either is in use, for whom, the key types, and who issues the certificates. Encrypted mail that is stored or has crossed the internet is a harvest-now-decrypt-later exposure for as long as its content matters. This skill has not verified a published post-quantum standard for S/MIME; treat a migration target the same way as for DKIM.

**Mail transport**
TLS between mail servers and to the mail provider. It is the provider's setting when a provider runs the mail; record it as a vendor fact with its evidence.

**Laptops: disk encryption**
Full-disk encryption (for example FileVault, BitLocker, LUKS) encrypts the disk with symmetric keys, which is not what this audit is about. The public-key parts are around it: how recovery keys are escrowed and to what they are encrypted, and how a device proves its state to the management service. Establish these from the product's documentation for the version in use, and record them. Do not record the disk cipher itself beyond one `not_affected` note.

**Laptops: device management and security agents**
The management service (MDM) and security agents can install software and change settings on every laptop. Record: how devices are enrolled and what certificate identifies them, what signs the configuration and software they accept, and the TLS between agent and service. Most of this is the vendor's choice. The reach is what matters: whoever can forge what these agents trust reaches every laptop.

**Password manager**
Record how vaults are shared between people and devices, which normally needs public-key encryption of vault keys, and what the vendor documents about it. Encrypted vault data held by the vendor is long-lived ciphertext outside the organization: establish the harvest-now-decrypt-later answer from the vendor's published security design, and mark it `unknown` if they do not publish one. A password manager is a master key by design: list what the vaults open.

**Chat, documents and drive, issue tracking, HR systems**
For each tool: how employees sign in (through SSO or separately), the TLS to it, any end-to-end or customer-managed-key encryption option and whether it is turned on, signed webhooks and API tokens that connect it to other systems, and exports or backups that leave the tool. Record what kind of data it holds and for how long it matters; HR records and legal documents have long confidentiality lifetimes. Almost all of this is `control: vendor`.

**Corporate network**
Office and remote-access VPN, Wi-Fi authentication with certificates, and any internal certificate authority that issues device or user certificates. The protocol detail is in [INFRASTRUCTURE.md](INFRASTRUCTURE.md); record here which corporate systems trust that authority.

## Universal moves (apply across the above)

- Start from the list of tools, not from code. Sources: the identity provider's application list, the device management inventory, finance or procurement records, internal onboarding documents, and DNS records for the organization's domains (MX, SPF, DKIM selectors, DMARC).
- For each tool, write one line: what it holds, how people sign in, who runs it, and how you can see it (connector, read-only role, document, nothing).
- Follow the sign-in chain. If chat, documents and the password manager all sign in through the identity provider, the identity provider's signing key reaches all of them. If password resets go to email, the mail domain reaches all of them too.
- Separate the three levels as you go: what you observed on the live system, what a configuration export or repository shows, and what a document or a person says.
- A corporate tool with no reachable evidence is a `needs_validation` record or a `blocked` unit that names who can check, not an omission.

## Validation rules (apply before recording ANY finding here)

- Every record's `evidence_level` matches its evidence. A record built on an internal document is `stated`, however confident the document sounds.
- No sentence says a control or algorithm is in use, or absent, on a live system without live observation.
- Every confirmed vulnerable record has a `blast_radius` that names what trusts the key, and what does not.
- No migration target is named for DKIM or S/MIME without a cited standard and product support.
- No mailbox, message, document, vault entry or personnel record was opened, and no secret appears in the result.
- Each unchecked fact names who can verify it.
