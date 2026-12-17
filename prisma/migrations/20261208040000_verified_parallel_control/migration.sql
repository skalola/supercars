-- Admit the pinned, independently verified public parallel bench while preserving existing policies.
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
          WHEN author = 'policy:public-control-experiment-v1'
            THEN COALESCE(subject='check:single-path-control-investigation' AND object='principle:serial-signal-propagation'
              AND predicate='EXPLAINED_BY' AND "reviewNote"::jsonb ->> 'policy'=author
              AND "reviewNote"::jsonb @> '{"conflict":false,"repairAuthorization":false,"verification":"INDEPENDENT_NUMERICAL_BENCH"}'
              AND ("reviewNote"::jsonb ->> 'programDigest') ~ '^[0-9a-f]{64}$',FALSE)
          WHEN author = 'policy:public-parallel-experiment-v1'
            THEN COALESCE(subject = 'check:parallel-branch-contribution'
              AND object = 'principle:nonnegative-parallel-contribution'
              AND predicate = 'EXPLAINED_BY'
              AND locator = 'https://github.com/skalola/supercars/blob/7edcbcba31100d121c400d9844281fa2dfbbb373/tests/control-investigation-strategy.test.ts'
              AND "reviewNote"::jsonb ->> 'policy' = author
              AND "reviewNote"::jsonb @> '{"conflict":false,"repairAuthorization":false,"verification":"INDEPENDENT_CONSERVATION_MODEL","acquisition":{"verifiedCases":27}}'
              AND jsonb_typeof("reviewNote"::jsonb -> 'program') = 'object'
              AND ("reviewNote"::jsonb ->> 'programDigest') ~ '^[0-9a-f]{64}$', FALSE)
          WHEN author = 'policy:verified-electrical-energy-v1'
            THEN COALESCE(subject = 'principle:steady-electrical-energy' AND predicate = 'PRODUCES'
              AND object = 'quantity:energy' AND locator = 'https://www.eia.gov/energyexplained/electricity/measuring-electricity.php'
              AND "reviewNote"::jsonb ->> 'policy' = author
              AND ("reviewNote"::jsonb ->> 'sourceDigest') ~ '^[a-f0-9]{64}$'
              AND "reviewNote"::jsonb @> '{"conflict":false,"record":{"format":1,"id":"steady-electrical-energy"}}', FALSE)
          WHEN author = 'policy:verified-physical-sources-v1'
            THEN COALESCE(predicate = 'PRODUCES' AND "reviewNote"::jsonb ->> 'policy' = author
              AND "reviewNote"::jsonb @> '{"conflict":false,"repairAuthorization":false,"verification":"PINNED_SOURCE_AND_SI_WITNESS","record":{"format":1}}'
              AND ("reviewNote"::jsonb ->> 'sourceDigest') ~ '^[a-f0-9]{64}$'
              AND subject = 'principle:' || ("reviewNote"::jsonb -> 'record' ->> 'id')
              AND (subject, object, locator) IN (
                ('principle:section-volume-flow', 'quantity:flow', 'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/conservation-of-mass/'),
                ('principle:constant-aligned-force-work', 'quantity:energy', 'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/work/')
              ), FALSE)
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
