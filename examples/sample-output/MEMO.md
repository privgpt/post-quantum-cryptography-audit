**Confidential.** Share only with people who need it.

# Where parcel-api relies on cryptography that needs replacing, and what to do first

> Example output for the made-up service in [`../sample-target`](../sample-target).

2026-12-03. Based on audit run `run-1`. The full record is in `REPORT.md` and `findings.json`.

## Takeaways

- **Recorded traffic can be opened later.** Someone who records our API traffic or copies a partner export today could read it once today's public-key cryptography is broken. Both carry customer names, addresses and phone numbers that we keep for 7 years.
- **Nothing is protected yet.** Every use we found relies on the older kind of cryptography that the new standards replace. We found no use of the replacements.
- **We read code, not live systems.** All five findings come from source and configuration files. We tried to look at the running systems, but they could not be reached from where the audit ran, so we have not confirmed what production actually does.
- **Most of the organization was not looked at.** This run covered one product repository. Build and release, and corporate systems such as employee sign-in, email and laptops, were out of scope.

## What we looked at

**Product.** We read the whole `parcel-api` repository. Two things stand out. The nightly export for the carrier partner is locked with a method that a future attacker could undo. Session tokens, which prove a user is signed in, are signed with a key that the code creates once and never replaces. We could not tell which exact version of the token library is installed.

**Build and release.** Out of scope. The repository holds no build, signing or release configuration, so we do not know how releases are signed or published. The platform owner can say.

**Cloud infrastructure.** We read the configuration for the public web endpoint and for the bastion, the one server that operators connect through to reach the others. Both are configured with older key agreement methods only. We did not see the certificate on the public endpoint, because it is not in the repository.

**Corporate systems.** Out of scope. Employee sign-in, email, laptops, chat, documents and the password manager were not looked at. The IT administrator can say what exists.

**Vendors.** One vendor, ExampleMail, receives customer names and addresses in every delivery notification. We found no statement from them about their plans, and we could not reach their service to test it.

## The top risks

### 1. Customer data recorded now can be read later

Two paths carry 7-year customer data outside our control: traffic to the public API, and the nightly export stored in the partner's bucket. An attacker does not need to break anything today. They only need to keep a copy and wait. Each path stands alone: breaking one does not open the other. We know this from code and configuration only.

### 2. Whoever can pose as the bastion reaches every host

The bastion proves its identity to operators with a single long-lived key. If that key could be forged, an attacker could sit between operators and every host behind the bastion. The public API is not affected, because customers do not reach it through the bastion. This is the only key we found that several systems depend on. We know it from configuration only, and the software has no replacement to move to yet.

Session tokens are a smaller concern. They last one hour and, as far as the repository shows, only this API accepts them, so the signing key can be replaced in place when the time comes.

## Action items

### 1. Protect customer data in transit and in the partner export (WI-001, WI-002)

Someone who records API traffic or copies an export file today could read customer data later.

- **Turn on hybrid key agreement for the public API (quick win).** One configuration line, once the platform team confirms the installed web server supports it. Owner: platform.
- **Start the export format change with the partner.** This takes longest because the partner has to change too, so the conversation should start now. The partner must be able to read every file throughout, so their side changes first. Owner: `parcel-api` team.
- **Check production before and after.** Confirm with one connection what the live endpoint negotiates. Owner: platform.

### 2. Make token signing replaceable (WI-004)

Someone who could forge the signing key could sign in as any user. This is the least urgent item, and its first step is cheap.

- **Move the algorithm into configuration.** Today it is written into the code. This step changes nothing for users and can go out as its own pull request. Owner: `parcel-api` team.
- **Find the installed library version.** It decides whether we can switch or need a different library. Owner: `parcel-api` team.
- **Switch to the new signature standard.** Only after the first two are done.

### 3. Tighten operator access (WI-003)

Someone who records operator sessions could read them later, and the bastion's identity key cannot be upgraded yet.

- **Prefer hybrid key agreement on the bastion (quick win).** One configuration line, once the installed version is known. Owner: platform.
- **Keep a list of host keys.** There is no replacement for the bastion's identity key today. A list lets us replace it in one pass when there is.

### 4. Ask the vendor (WI-005)

We send customer data to ExampleMail and know nothing about how they protect it in transit.

- **Send the prepared questionnaire.** It is written and ready. A person sends it; the audit never contacts vendors. Owner: vendor manager.

## What we do not know yet

We have not seen the certificate on the public API, the installed version of the token library, or anything about ExampleMail's service. A platform engineer, a `parcel-api` engineer and the vendor manager can settle these; the exact checks are in `NEEDS-VALIDATION.md`. We also have not looked at build and release or at corporate systems at all.

Nothing has been changed. One decision is open: which items in `REMEDIATION-PLAN.md` to remediate. For each chosen code or configuration item an agent opens a pull request and keeps it going until a person merges or closes it. Key changes, production deploys and vendor contact stay with a person.
