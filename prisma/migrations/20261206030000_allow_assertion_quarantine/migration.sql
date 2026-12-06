-- Automated publication retains conflicting evidence for re-evaluation.
ALTER TABLE "MechanicAssertion"
  DROP CONSTRAINT "MechanicAssertion_status_check",
  ADD CONSTRAINT "MechanicAssertion_status_check"
    CHECK (status IN ('PENDING','APPROVED','PUBLISHED','REJECTED','SUPERSEDED','QUARANTINED'));

-- Human approvals still require a distinct reviewer. A machine-published edition
-- records its verifier in the receipt and must never be credited to a technician.
ALTER TABLE "MechanicAssertion"
  DROP CONSTRAINT "MechanicAssertion_check",
  ADD CONSTRAINT "MechanicAssertion_check" CHECK (
    status NOT IN ('APPROVED','PUBLISHED') OR (
      "reviewedAt" IS NOT NULL AND (
        (reviewer IS NOT NULL AND reviewer <> author) OR
        (status = 'PUBLISHED' AND reviewer IS NULL AND affirmed AND scope = 'general' AND
          CASE WHEN author IN ('policy:workshop-relationships-v1', 'policy:civilian-principles-v1', 'policy:engineering-units-v1')
            THEN COALESCE(("reviewNote"::jsonb ->> 'policy') = author
              AND "reviewNote"::jsonb @> '{"conflict":false,"technicianConfirmed":false}'
              AND ("reviewNote"::jsonb ->> 'locator') = locator, FALSE)
          WHEN author = 'policy:objective-conversion-v2'
            THEN COALESCE(predicate = 'EXPLAINED_BY' AND "reviewNote"::jsonb @> '{"version":1,"operation":"convert","repairAuthorization":false}'
              AND "reviewNote"::jsonb ?& ARRAY['evidenceId','experience','regressionInputs'], FALSE)
          ELSE FALSE END)
      )
    )
  );
