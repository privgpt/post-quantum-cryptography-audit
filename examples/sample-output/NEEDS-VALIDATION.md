# Needs validation: `parcel-api`

**Confidential.** Example output for the made-up service in [`../sample-target`](../sample-target).

These records have no severity. Each one is unchecked: it names the fact that is missing, the check that settles it, who can run it, and the band it would take if confirmed. The sections are grouped by who can verify.

## Platform engineer

### Algorithm of the public API certificate is not established

- Fingerprint: `system:edge:signature:tls-certificate:deploy/nginx.conf`
- Would be: medium if confirmed (a certificate that must stay trusted for months).
- Claimed: the public API presents a certificate whose key and signature algorithms are probably classical.
- Evidence so far: `deploy/nginx.conf:5` points at a certificate file on the host. The certificate is not in the repository.
- Missing fact: the certificate's public key algorithm, signature algorithm, issuer and expiry.
- Check (read-only, from a network that can reach the endpoint; the name did not resolve from where the audit ran):

  ```sh
  openssl s_client -connect api.parcel.example:443 -servername api.parcel.example </dev/null | openssl x509 -noout -text
  ```

  Also ask which certificate authority issues it and how it is renewed.

### Whether `jsonwebtoken` can sign with ML-DSA is not established

- Fingerprint: `deps:npm:jsonwebtoken:ml-dsa-support`
- Would be: low if confirmed (a missing post-quantum option).
- Claimed: the token migration (WI-004) may need a different library.
- Evidence so far: `package.json:8` asks for `^9.0.0`; there is no lock file.
- Missing fact: the resolved version, and whether it supports the `ML-DSA-44`, `ML-DSA-65` or `ML-DSA-87` algorithm names of RFC 9964.
- Check: `npm ls jsonwebtoken` in the deployed build, then read that version's documentation and changelog.

## Vendor manager

### ExampleMail API key exchange is not established

- Fingerprint: `vendor:examplemail:key-exchange:tls:api-endpoint`
- Would be: medium if confirmed (classical-only key exchange on an outbound call).
- Claimed: notifications with personal data travel over a TLS connection whose key exchange is unknown.
- Evidence so far: `src/mail/client.js:5` posts to the vendor API over HTTPS.
- Missing fact: whether the endpoint supports a hybrid key exchange group, and the vendor's plan if not.
- Check: send `questionnaires/examplemail.md`. The endpoint name did not resolve from where the audit ran; from a network that can reach it, a platform engineer can complete one TLS 1.3 handshake that offers `X25519MLKEM768` and record the selected group.
