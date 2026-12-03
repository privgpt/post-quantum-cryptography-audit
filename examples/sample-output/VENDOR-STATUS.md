# Vendor status: `parcel-api`

**Confidential.** Example output for the made-up service in [`../sample-target`](../sample-target).

| Vendor | Group | Tier | Data it holds or carries | Strongest evidence | Key exchange | Signing | Asked or to ask | Questionnaire |
|---|---|---|---|---|---|---|---|---|
| ExampleMail | communications | 1 | Recipient names and addresses in delivery notifications | None | Not established | Not established | Post-quantum key exchange on the API endpoint, roadmap and dates | `questionnaires/examplemail.md` |

## ExampleMail

- **Why Tier 1**: every notification carries personal data to the vendor's API (`src/mail/client.js:5`, `docs/data-handling.md`).
- **What is known**: the client connects over HTTPS. Nothing else.
- **What is not known**: the TLS versions and key exchange groups the API accepts, whether stored messages are encrypted and how, and whether the vendor has a migration plan.
- **Evidence searched**: no post-quantum statement was found on the vendor's public documentation. The API name did not resolve from where the audit ran, so no handshake was made.
- **Next step**: a person sends the questionnaire. From a network that can reach the endpoint, one TLS 1.3 handshake offering `X25519MLKEM768` would settle the key exchange question.
