# Post-quantum cryptography questionnaire

> Example output for the made-up service in [`../../sample-target`](../../sample-target). The audit writes this file. A person sends it.

To: ExampleMail, security contact
From: Parcel, `<sender name and role, filled in by the sender>`
Date sent: `<filled in by the sender>`
Products and services in use: transactional email API
Endpoints and integrations we use: `https://api.examplemail.example/v1/messages`, called from our backend with a bearer token

We are reviewing our reliance on public-key cryptography that the NIST post-quantum standards replace (RSA, elliptic curve and finite-field Diffie-Hellman), following the guidance to migrate to those standards. Please answer for the specific products and endpoints listed above. Where an answer differs by product, region or plan, please say so. If something is planned, a target date is more useful to us than a general statement.

## 1. Roadmap

1.1 Do you have a published post-quantum cryptography roadmap or statement? Please give the link.
1.2 Have you completed an inventory of quantum-vulnerable cryptography in the services we use?
1.3 Which standards are you migrating to (for example FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA), and to which parameter sets?
1.4 What are your target dates for (a) key exchange and (b) signatures and certificates?

## 2. Data in transit

2.1 Which TLS versions does `api.examplemail.example` accept?
2.2 Does it support a post-quantum or hybrid key exchange group (for example X25519MLKEM768, RFC 10024)? Since when, and is it on by default or does it need to be enabled?
2.3 If not yet, when?
2.4 For internal traffic that carries our messages between your systems and to your subprocessors, and for onward delivery to recipients' mail servers, is post-quantum or hybrid key exchange in use or planned?

## 3. Signing and authentication

3.1 What key type and signature algorithm does the endpoint certificate use, and what is your plan for post-quantum certificates?
3.2 Which algorithms sign the email you send on our behalf (DKIM), and how are those keys rotated?

## 4. Data at rest and key management

4.1 How are our message bodies and recipient data encrypted at rest, and with which algorithms and key sizes?
4.2 Is any public-key cryptography involved in protecting stored data or backups (for example wrapping data keys with RSA or elliptic curve keys)?
4.3 How long do you retain message bodies, logs and backups?

## 5. Subprocessors and supply chain

5.1 Which subprocessors handle our data, and have you asked them these questions?

## 6. What we need to do

6.1 Is any action needed on our side to use post-quantum or hybrid options (a setting, a plan, a new endpoint)?
6.2 Who should we contact for follow-up, and how will you tell customers about changes?

Thank you. We would appreciate a reply by `<reply-by date, set by the sender>`.
