# ASE foundation sprint 9 · Binding workshop measurements to components

Both the owner assistant and the partner engineering service now calculate diametral bearing clearance from the original workshop wording that failed in sprint 8. Both can keep one reading, request the other and complete the calculation in the next turn. Valve guides and stems use the same observation reader.

| Local evaluation | Before, each agent | After, each agent |
|---|---:|---:|
| Fixed development form, correct choices | 36/38 | 36/38 |
| Sprint 8 workshop form, correct decisions | 0/8 | 1/8 |
| Sprint 8 incomplete cases, targeted questions | 0/8 | 1/8 |
| Correct decisions with a supplied principle | 0/8 | 1/8 |

The improvement in each row of the workshop assessment comes from A1. The sprint 8 form is now a regression measure. The independent owner review form is still reserved for grading.

## Reproducible behavior

- Given an installed main bearing measuring 61.094 mm inside and a mating journal measuring 61.031 mm outside, both agents return 0.063 mm. Reversing the order of the statements preserves the result.
- With just the installed bearing reading of 48.068 mm, both ask for the mating journal diameter. Either a labeled reading or the direct reply “48.003 mm” completes the calculation at 0.065 mm.
- Given a 6.982 mm valve stem, both request the guide bore. A follow-up measurement of 7.030 mm gives 0.048 mm.
- Conflicting journal readings, an inside reading on a journal, a different component, incompatible units and a hypothetical measurement prevented a numerical conclusion in the regression checks.

The reader attaches the component, measured surface, value, unit, reported setup and supporting clause to each accepted diameter. The existing calculation consumes the pair after validation. A bare numeric follow-up must include a unit and correspond to one missing surface. An explicit correction cannot complete a pair with an older measurement. No provider calls or database reads are needed for this calculation.

## Verification and next scope

Run `node --import tsx scripts/ase-transfer-audit.ts` to reproduce the workshop results on revision `consumer-investigation-routing-v103`. Run `node --import tsx scripts/ase-choice-audit.ts` for the fixed form. The paired behavior checks are in [the dimensional inquiry suite](../tests/mechanic-dimensional-inquiries.test.ts). All 1,089 unit tests, TypeScript checking and targeted lint passed locally.

Seven workshop decisions and their seven missing-evidence questions remain unresolved on each agent. The next priority is the loaded relay circuit in A6. Capture which terminal, reference and load condition each path recognizes, then verify the same inference on a different circuit. This sprint measured local application behavior. Independent grading and production validation remain outstanding.
