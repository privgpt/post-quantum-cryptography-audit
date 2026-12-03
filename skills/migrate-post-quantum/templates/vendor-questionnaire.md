# Post-quantum cryptography questionnaire

To: `<vendor name>`, `<security or account contact>`
From: `<organization>`, `<sender name and role, filled in by the sender>`
Date sent: `<filled in by the sender>`
Products and services in use: `<list>`
Endpoints and integrations we use: `<API hosts, SSO, webhooks, SDKs and versions, file exchange>`

We are reviewing our reliance on public-key cryptography that the NIST post-quantum standards replace (RSA, elliptic curve and finite-field Diffie-Hellman), following the guidance to migrate to those standards. Please answer for the specific products and endpoints listed above. Where an answer differs by product, region or plan, please say so. If something is planned, a target date is more useful to us than a general statement.

## 1. Roadmap

1.1 Do you have a published post-quantum cryptography roadmap or statement? Please give the link.
1.2 Have you completed an inventory of quantum-vulnerable cryptography in the services we use?
1.3 Which standards are you migrating to (for example FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA), and to which parameter sets?
1.4 What are your target dates for (a) key exchange and (b) signatures and certificates?

## 2. Data in transit

2.1 Which TLS versions do the endpoints listed above accept?
2.2 Do they support a post-quantum or hybrid key exchange group (for example X25519MLKEM768, RFC 10024)? Since when, and is it on by default or does it need to be enabled?
2.3 If not yet, when?
2.4 Do any connections you make to us (webhooks, callbacks, agents) offer a hybrid key exchange group?
2.5 For internal traffic that carries our data between your systems and to your subprocessors, is post-quantum or hybrid key exchange in use or planned?
2.6 Do you offer other transports to us (SSH/SFTP, VPN, private links)? Which key exchange algorithms do they use?

## 3. Signing and authentication

3.1 Which algorithms and key sizes sign the following, where applicable: webhooks you send us; SAML assertions; OIDC ID tokens and access tokens; API tokens; software, agents, SDKs or container images you distribute to us?
3.2 How are the verification keys distributed and rotated?
3.3 Do you support, or plan to support, post-quantum signature algorithms for any of these (for example ML-DSA in JOSE per RFC 9964)? When?
3.4 Which algorithms do you accept from us for request signing, client certificates, SSH keys, `private_key_jwt` or uploaded public keys?
3.5 What key type and signature algorithm do your endpoint certificates use, and what is your plan for post-quantum certificates?

## 4. Data at rest and key management

4.1 How is our data encrypted at rest, and with which algorithms and key sizes?
4.2 Is any public-key cryptography involved in protecting stored data, backups or exports (for example wrapping data keys with RSA or elliptic curve keys)?
4.3 Do you offer customer-managed keys? Which key types are supported, and are post-quantum key types supported or planned?
4.4 How long do you retain our data and backups after deletion or contract end?

## 5. Subprocessors and supply chain

5.1 Which subprocessors handle our data, and have you asked them these questions?
5.2 Which cryptographic libraries or modules do the relevant services rely on, and are they validated against any standard (for example FIPS 140-3)?

## 6. What we need to do

6.1 Is any action needed on our side to use post-quantum or hybrid options (a setting, a plan, an SDK or agent version, a new endpoint)?
6.2 Who should we contact for follow-up, and how will you tell customers about changes?

Thank you. We would appreciate a reply by `<reply-by date, set by the sender>`.
