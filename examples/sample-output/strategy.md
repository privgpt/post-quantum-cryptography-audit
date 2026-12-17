# Parcel API audit strategy

This fictional interview took place on 2026-12-03. See [run-config.json](run-config.json) for the corresponding controls.

- **Scope.** Check the parcel-api repository, its npm dependencies, the edge and access systems described in deploy/, and the ExampleMail integration. Exclude build and release and corporate systems.
- **Execution.** Allow public documentation and one public DNS lookup for each named endpoint. No other live observation, local builds, package installs or runtime checks.
- **Lifetimes.** Shipment records stay confidential for seven years. Use the data handling policy for other lifetimes. No additional deadlines were given.
- **Delivery.** Ask after reporting. Open only approved draft pull requests and hand them off after local tests pass.
- **Method.** Use the thorough path with the standard profile and independent verification of every record. Use accelerated prioritization, default ranking and hybrid first where supported.
