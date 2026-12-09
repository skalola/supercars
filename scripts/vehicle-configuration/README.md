# Isolated vehicle configuration evaluation

The offline runner builds a configuration journal from a trusted, owner-scoped export of existing repository records. It does not open a database connection, change the vehicle workspace, or serve fitment decisions.

The import file contains `vehicle` with its existing identity and baseline powertrain fields, plus optional arrays `installedParts`, `modifications`, and `serviceRecords`. Use the existing Prisma field names and include `vehicleId` on every child record. An installation can include its catalog `part` with `id`, `name`, `partNumber`, `oemPartNumber`, and `brand.name`. Use an authorized export and keep both inputs and journals outside Git.

```sh
node scripts/vehicle-configuration/run.mjs import records.json revision-1.json
node scripts/vehicle-configuration/run.mjs revise revision-1.json revision-2.json reviewed-change.json
node scripts/vehicle-configuration/run.mjs show revision-2.json
node --test scripts/vehicle-configuration/configuration.test.mjs
```

The factory section records the identity baseline as stored on the vehicle. Its status is `RECORDED_BASELINE` because legacy attributes may lack authoritative factory attestation. It does not populate installed slots. Installations from existing rows and unlinked modification notes remain owner-reported with unresolved slots. A linked note adds provenance to the matching installation. Service records stay separate, and operating conditions remain unknown in this slice.

The change file has `expectedRevision` and `change`. Use the latest journal as input and a fresh output file. The runner refuses to overwrite a journal. Its revision check compares against the input journal, so a caller must select the current head. There is no shared concurrent head or automatic review service.

Supported reviewed changes:

- `REPLACE` takes an explicit current `targetId`, new `id`, `slot`, `effectiveAt`, `part`, and `evidenceId`.
- `RECORD_INSTALLATION` takes the same fields except `targetId`. Competing installations for one slot remain disputed rather than using the newest claim.
- `DISPUTE` takes `targetId` and `evidenceId`.
- `ROLLBACK` takes an earlier `revision` and `evidenceId`. It appends a revision restoring the earlier installed view while preserving later disputes concerning any restored record.

For a reviewed installation, provide a resolved catalog ID or a manufacturer and part number. A nonempty review reference links the decision to its review record; the caller must verify its authority. The prototype does not promote existing records into verified client fitment claims.
