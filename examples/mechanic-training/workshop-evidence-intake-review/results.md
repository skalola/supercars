# Workshop evidence intake and mixed practice, v134

Both local agents recovered all 14 misses from practice form 04. On the fresh form, both answered 2 of 8 questions to the full first-reply criterion. The fresh result is the relevant evidence for release readiness. Vercel remains on hold pending a pass on the reserved blind A1–A8 assessment.

| First-reply assessment | Consumer | Partner |
|---|---:|---:|
| Previous mixed form at v133 | 2/16 | 2/16 |
| Same questions at v134, after implementation | 16/16 | 16/16 |
| Fresh mixed form at v134 | 2/8 | 2/8 |

Each agent received the inquiry alone in a fresh local conversation. Both use the shared mechanic domain. The fresh questions and written criteria were saved before implementation, then graded by the developer against the complete first replies. This small internal assessment provides no independent validation of ASE exam performance. The runs used zero provider calls. [Prior assessment and rubric](../mixed-a1-a8-practice-04/results.md) · [Measurement replay](./measurements-replies-v134.json) · [Workshop replay](./workshop-replies-v134.json) · [Fresh form](./fresh.json) · [Fresh rubric](./rubric.json) · [First replies](./fresh-replies-v134.json)

## What changed

The shared intake can bind a reported measurement and a supplied specification to separate fields. It checks units, component identity and applicable conditions before grading a value. Both agents now distinguish a signed total-toe comparison from a toe-direction question, and a count per second from misfires per revolution. The piston-clearance reply gives the computable result before asking about measurement temperature. Qualitative checks can carry a shift request separately from shaft-speed feedback and a wheel-speed reading separately from actual wheel motion. These local changes add no provider requests or database queries. [Evidence binding](../../../modules/mechanic-intelligence/domain/workshop-evidence-fields.ts) · [Measured limits](../../../modules/mechanic-intelligence/domain/workshop-measured-limits.ts) · [Drivetrain feedback](../../../modules/mechanic-intelligence/domain/workshop-drivetrain-feedback.ts)

## Fresh first replies

| Subject | Both agents | What the reply established or missed |
|---|---|---|
| A1 Engine repair | Pass | Located the oil-filler leak-down finding at the piston, rings or cylinder wall and allowed for normal leakage. |
| A2 Automatic transmission | Miss | Left the 780 kPa Reverse reading ungraded despite the 810 kPa lower limit. |
| A3 Manual drive train | Miss | Did not convert 2,460 rpm into 41 Hz for one vibration cycle per revolution. |
| A4 Suspension and steering | Miss | Did not flag that correcting tire pressures during the wheel exchange confounded the pull comparison. |
| A5 Brakes | Miss | Did not calculate the 0.008 mm spread or the 0.004 mm margin below the supplied maximum. |
| A6 Electrical | Pass | Calculated the nominal 0.125 ms interval and requested actual event-aligned sample timing. |
| A7 Heating and A/C | Miss | Did not recognize the measured 8 °C as the upper boundary of the 4–8 °C range. |
| A8 Engine performance | Miss | Did not compare 0.3 counts/s at cruise with 0.6 counts/s at idle. |

In all six misses the consumer asked a generic symptom question and the partner abstained. The replay demonstrates that the shared path can perform the arithmetic once it recognizes the inputs. Code inspection points to three remaining obstacles. The operation selector still expects specific question wording (A3). Measurements and conditions still depend on clause order and phrasing (A2, A5, A7). References across clauses remain brittle when a note changes a control or refers back to a counter (A4, A8). These are candidate causes. The scoring harness observes replies and does not trace every internal decision.

The next engineering batch should extract the observed quantity, location, operating condition, denominator and requested result independently, then give the existing calculators those fields. Add diagnostics to distinguish missing facts from an unsupported phrasing of facts already present. Evaluate on another frozen form with condition order changes, incomplete reports and conflicting readings.

## Regression verification

The full local suite passed 1,174/1,174. TypeScript, targeted ESLint and the tracked diff whitespace check passed. Both agents produced identical replies to v133 on all eight questions of internal workshop check 03. The existing choice audit scored 36/38. No reserved blind form or production service was used in this assessment.

The fresh form SHA-256 is `8fd0185b579bd3dbbe2967a9cd04a4b8d1a1739b0a20667b1a325f0aff36185e`. The rubric SHA-256 is `d2936dbda40ff2b28208ea4e33de907ec911d36f7e3fec7a9a3c89bc0a6d2449`.
