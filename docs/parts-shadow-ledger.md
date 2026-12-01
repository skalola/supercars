# Parts Inquiries shadow ledger

This internal ledger produces draft usage statements. It has no payment or invoice connection. The draft rate card is immutable by version and has no approval to charge.

## Rehearsal

1. Apply the shadow settlement and waiver migrations with `prisma migrate deploy`.
2. Set `PARTS_SHADOW_BILLING_ORGANIZATIONS` to the comma-separated organization IDs approved for shadow rehearsal. Leave it blank for normal deployment. Usage captured by live credentials remains draft-only.
3. For an internal statement, run `npx tsx scripts/parts-shadow-statement.ts ORGANIZATION_ID YYYY-MM` with an authorized `DATABASE_URL`. Optionally append `--include-setup` to model the first month. The period is calendar UTC, and sums include only settled runs using the named draft rate version.

A run pins its draft rate at admission. Terminal settlement uses the run ID as the unique key and keeps tenant, credential, execution environment, outcome, and measured units. It stores no inquiry text or API keys. Failed, cancelled, and expired executions settle as waived. Usage with missing or inconsistent provider totals is marked unknown and excluded. Token reservations are operational safeguards and do not enter the statement.

An authorized operator can waive an entire settlement with `npx tsx scripts/parts-shadow-waive.ts ORGANIZATION_ID RUN_ID OPERATOR "Reason"`. The original settlement remains intact. Retrying the same waiver is safe. The next draft statement excludes the waived units and reports the waiver count for the original run month. Use an operator identifier and keep personal details out of the reason.

## Reporting and reconciliation

- Active organization members can open **Parts Inquiries usage and billing** in the developer console, switch UTC months, and export up to 10,000 settlement rows per month. The CSV retains original units for waived rows and supplies a waiver timestamp. Exclude those rows when reconciling net usage.
- `GET /api/v1/parts/usage?month=YYYY-MM` returns the same usage summary for a live API key explicitly granted `parts:usage:read`. This scope reads billing for the credential’s entire organization. Request a separate reporting key if inquiry execution credentials should only run inquiries. Omitting the month returns the current UTC month.
- Site admins can open **Parts billing**, enter the organization slug, and filter the selected month by run ID or exceptions. The invoice preview can include the draft setup fee. A waiver records the verified operator and reason, then refreshes the statement.

The ceiling shown in a draft statement is illustrative. Production spend enforcement, signed rate cards, partial adjustments, finalized statements, and invoice delivery are remaining activation gates. Organization-specific retention and finance access policy must be agreed before billing becomes collectible.
