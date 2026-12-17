# Isolated vehicle configuration evaluation

The offline runner builds a configuration journal from a trusted, owner-scoped export of existing repository records. It does not open a database connection, change the vehicle workspace, or serve fitment decisions.

The import file contains `vehicle` with its existing identity and baseline powertrain fields, an optional `profile`, plus optional arrays `installedParts`, `modifications`, and `serviceRecords`. Use the existing Prisma field names and include `vehicleId` on every child record. An installation can include its catalog `part` with `id`, `name`, `partNumber`, `oemPartNumber`, and `brand.name`. Use an authorized export and keep both inputs and journals outside Git.

```sh
node scripts/vehicle-configuration/run.mjs import records.json revision-1.json
node scripts/vehicle-configuration/run.mjs revise revision-1.json revision-2.json reviewed-change.json
node scripts/vehicle-configuration/run.mjs show revision-2.json 1
node --test scripts/vehicle-configuration/configuration.test.mjs
```

The factory section records the identity baseline as stored on the vehicle. Its status is `RECORDED_BASELINE` because legacy attributes may lack authoritative factory attestation. It does not populate installed slots. Installations from existing rows and unlinked modification notes remain owner-reported with unresolved slots. A linked note adds provenance to the matching installation. Service records stay separate, and profile mileage is retained with its source. Other operating conditions remain unknown in this slice.

The change file has `expectedRevision` and `change`. Use the latest journal as input and a fresh output file. The runner refuses to overwrite a journal. Its revision check compares against the input journal, so a caller must select the current head. There is no shared concurrent head or automatic review service.

Supported reviewed changes:

- `REPLACE` takes an explicit current `targetId`, new `id`, `slot`, `effectiveAt`, `part`, and `evidenceId`.
- `RECORD_INSTALLATION` takes the same fields except `targetId`. Competing installations for one slot remain disputed rather than using the newest claim.
- `MODIFY` takes replacement fields plus a reviewed description. Omit the part only if the existing resolved identity is unchanged.
- `REMOVE` takes `targetId`, `effectiveAt`, and `evidenceId`.
- `DISPUTE` takes `targetId` and `evidenceId`.
- `ROLLBACK` takes an earlier `revision` and `evidenceId`. It appends a revision restoring the earlier installed view while preserving later disputes concerning any restored record.

For a reviewed installation, provide a resolved catalog ID or a manufacturer and part number. A nonempty review reference links the decision to its review record; the caller must verify its authority. The prototype does not promote existing records into verified client fitment claims.

## Commercial integration checkpoint

Run the isolated composition, component controls and commercial safety negatives using the existing TSX runner:

```sh
node --conditions=react-server --import tsx --test scripts/vehicle-configuration/*.test.mjs
```

- `fitment.mjs` consumes authorized, current source revisions and independently normalized facts. A verified positive binds to the exact vehicle and configuration revision. Supersession and interchange only nominate candidates. Companion, mechanical, electrical, software, and numeric limits are checked explicitly. Numeric tests use already canonicalized units. No Math.js or Z3 calls were needed.
- `jobs.mjs` resolves maintenance or confirmed repairs against a reviewed installed assembly and revision-bound authority. A replacement recommendation requires scoped confirmation. Required dependencies block an incomplete basket. Optional items remain separate.
- `impact.mjs` traverses typed dependency edges and gates cross-revision reuse with a scoped evidence digest. Unknown scope requires revalidation. It does not alter an existing confirmed order or booking. The private proposal path submits references for review, with an external ownership check. Tenant-specific and global strategy publication continue through the existing workflow.
- `commerce.mjs` composes the existing enterprise credential and scope checks, VIN resolver, physical safety guard, and quote preparation. The fixture adapter scopes records by principal tenant, allowed manufacturer, and vehicle. The independent safety verifier binds the remote draft action to its recorded observation and runs a publication check. Direct fitment, a complete required basket and current stock evidence are required. Quote lines are returned as blocked internal draft material. A separate authenticated write-scoped step applies a reviewed configuration change to the isolated journal.
- Both authenticated fixture paths use synthetic catalog, reviewed job, and inventory adapters. A factory brake configuration and a different modified electric-drive configuration use the same application logic. The fixture paths make zero provider calls. A stale result is withheld after the reviewed update. No live auth route, database writes, supplier contact, payment, or commercial release was exercised.

### Architectural review gate

Independent synthetic controls covered direct fitment, replaced assemblies, stale and contradictory evidence, foreign-scope access, and dependency revalidation. These controls establish deterministic behavior with typed fixture evidence. Actual catalog coverage, product and job accuracy, live safety, and adaptive benefit remain unmeasured.

To complete commercial qualification, supply an authorized tenant-scoped vehicle and installed configuration, exact OEM or supplier application and companion records, independently reviewed job requirements and installation evidence, fresh inventory and price records, and a test shop or retailer workflow. Then run the authenticated routes against an isolated database with billing and external execution disabled and have the outcomes independently scored. Keep the current knowledge and strategy stores. Both original broad assessments remain unopened.

The integration test run passed 1,645 tests, including 47 vehicle-configuration controls, with the existing React server condition and fast-check cache enabled. Three separately held synthetic controls passed. Repository-wide TypeScript checking still reports existing RouteContext generation and implicit-any issues outside this slice.
