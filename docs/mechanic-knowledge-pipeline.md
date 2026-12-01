# Mechanic knowledge pipeline

The source registry records a publisher, URL, source revision, license, rights approval, permitted channels, and optional organization scope. Reviewed rules map an exact catalog model, year range, optional market, variant and confirmed equipment, and normalized symptom code to a possible cause or inspection. The rule stores where to verify the evidence and a finite review period. The engine returns the reviewed inspection with its evidence. Fitment and commercial decisions remain in the existing parts services.

## Stage public recall references

```sh
node --import tsx scripts/stage-mechanic-recalls.ts Acura RDX 2012
```

The preview queries the existing NHTSA model-year adapter. An explicit `--apply` writes the model-year key, campaign identifiers, adapter version, and check timestamp to the configured database. A matching checkpoint less than 24 hours old skips the network request. An upstream failure leaves the existing checkpoint intact. The bounded source adapter returns at most 25 references, so a staged list is an inventory of references for review. Use the NHTSA VIN recall workflow separately for individual vehicle status. [NHTSA datasets and APIs](https://www.nhtsa.gov/nhtsa-datasets-and-apis) · [NHTSA VIN recall lookup](https://www.nhtsa.gov/recalls)

This importer stages identifiers and vehicle lookup metadata. It does not store bulletin bodies, VINs, or repair instructions. A staging record grants no permission to use the material in a diagnostic rule or a training dataset.

## Publish independently reviewed knowledge

Prepare a private JSON bundle with these sections.

| Section | Required information |
| --- | --- |
| `source` | A stable lowercase `code`, `revision`, publisher `name`, shareable HTTPS `url`, `sourceType`, `license`, `rightsReference`, `organizationId` or null for public scope, and explicitly permitted `approvedUses`. |
| `review` | `author`, independent `reviewer`, `reviewReference`, `reviewedAt`, and `validUntil`. Use timestamps with timezone offsets and retain the actual sign-off. |
| `rules` | Up to 50 entries with `code`, `modelId`, `yearFrom`, `yearTo`, `marketCode` and `variantId` or null, optional equipment requirements as the `equipmentCodes` array, lowercase `symptomCode`, `kind`, `priority`, `title`, `verificationCheck`, and `evidenceLocator`. |

Source types are `OEM`, `SERVICE_PROVIDER`, `PART_MANUFACTURER`, and `TRUSTED_REFERENCE`. Permissions are `CONSUMER_DISPLAY`, `MANUFACTURER_DISPLAY`, `B2B_DISPLAY`, `B2B_API`, and `TRAINING`. Rule kinds are `POSSIBLE_CAUSE` and `SUGGESTED_INSPECTION`. The lookup requires an exact model match and a known year. Rules that require a market, variant, or equipment also require those facts from the caller’s verified vehicle context. Factory equipment fields alone do not qualify as confirmation of installed equipment.

```sh
node --import tsx scripts/import-reviewed-mechanic-knowledge.ts /secure/reviewed-knowledge.json
```

The default command validates the file. After someone verifies the underlying rights and review, a database operator can add `--apply` to publish the source and its rules in one transaction. Replaying the same revision adds no rows. An active revision remains the controlled reference until an operator retires it with a recorded change through database operations. Do not edit a published rule in place. Use a new revision and preserve the earlier record for audit.

## Release gate

The enterprise evaluation route passes the authenticated organization to the Prisma adapter. The mechanic benchmark gate prevents production execution while independently reviewed coverage is pending. Synthetic integration tests call the same deterministic policy and repository directly on an isolated database. OBDb signal definitions and Chrono or Modelica-derived examples remain separate source tracks. Register their exact licenses and reviewed scope before adding them to any approved bundle. The new tables do not mark any make or system as verified.
