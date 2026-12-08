# ASE foundation sprint 7 · Monitor readiness, freeze frames and EVAP sealing

The owner assistant and the partner engineering API now have the same outcomes on the fixed 38-question development form. Each selected 36 correct choices and left two unanswered. The partner gained A8.D3.4 and A8.E.1. The question edition, answer key and scorer stayed fixed.

| Item | Verified result |
|---|---|
| A8.D3.4 · Catalyst monitor readiness | Both select that the supported, incomplete monitor has yet to finish. A status of complete or unsupported gives a different finding. Readiness alone does not diagnose a catalyst or verify an EVAP valve seal. |
| A8.E.1 · Fault-event records | Both identify freeze-frame data as the record associated with the fault event. Given a stored 2,210 rpm and a live 790 rpm, both select the value for the time asked about. When two fault codes have separate frames, the requested code selects the record. |
| A8.D4.3 · Physical sealing check | Both already answered this item correctly before the sprint. An additional test verified a vent-valve retest with the power state reported first. Both request the missing test conditions before accepting a no-flow result. |

Earlier sprint reports mislabeled A8.D3.4 as an EVAP sealing check. The item IDs and scores above come from replaying the checked-in form. The shared OBD interpreter uses the existing public EPA references for the meaning of each scan record. Each vehicle reading must come from the inquiry. [EPA readiness guidance](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P1002KRN.TXT) · [EPA description of stored scan data](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100KPTW.TXT)

## Verification

- Run `node --import tsx scripts/ase-choice-audit.ts` for the fixed form and its reference controls. A supplied reference preserved all eight ordinary replies in each agent. Neither selected an option on those eight with essential observations withheld.
- Run `node --import tsx --test tests/mechanic-obd-inquiries.test.ts` for the transfer checks. These vary record order, time, fault code, units, valve power and test isolation. They also check missing, conflicting and negated evidence.
- All 1,086 unit tests, TypeScript checking and targeted lint passed. Playwright verified the stored RPM in the mobile owner interface and five authenticated requests to the local partner endpoint. Each request used one request unit and made zero provider calls. The local Next.js browser console logged the recurring router initialization error during the passing run. Its production impact remains unverified.

## Next validation

The two unanswered questions still lack cylinder order or confirmation that starter voltages were captured together under load. Keep the original form frozen. The next evaluation should use previously unseen, independently graded A1–A8 questions, with mechanics' decisions and requests for missing evidence scored separately. The project owner can grade the set using the cited sources before either agent receives it.

The local coverage inventory lists 105 of 569 tasks with a partial primary evidence candidate and 464 needing a primary source mapping. These are acquisition counts. They do not measure correct answers or ASE exam readiness. Use the new evaluation to prioritize source acquisition and determine which misses come from missing knowledge, retrieval, or reasoning.
