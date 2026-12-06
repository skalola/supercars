-- Admit the versioned matched-load verifier and preserve all prior review policies.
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
          WHEN author = 'policy:loaded-path-v1'
            THEN COALESCE(subject = 'check:matched-loaded-voltage-path' AND predicate = 'EXPLAINED_BY' AND object = 'principle:series-voltage-balance'
              AND "reviewNote"::jsonb @> '{"version":1,"operation":"loaded_path","repairAuthorization":false}'
              AND "reviewNote"::jsonb ?& ARRAY['evidenceId','edition','prerequisites','regression']
              AND "reviewNote"::jsonb @> '{"program":{"operation":"loaded_path","operands":["battery","feed","return"]}}'
              AND jsonb_array_length("reviewNote"::jsonb -> 'experience') = 2, FALSE)
          WHEN author = 'policy:objective-conversion-v2'
            THEN COALESCE(predicate = 'EXPLAINED_BY' AND "reviewNote"::jsonb @> '{"version":1,"operation":"convert","repairAuthorization":false}'
              AND "reviewNote"::jsonb ?& ARRAY['evidenceId','experience','regressionInputs'], FALSE)
          ELSE FALSE END)
      )
    )
  );
