# ASE foundation sprint 6 · Converter slip and charging-path voltage drop

On the same 38-question development form, the partner engineering service moved from 32 to 34 correct. The owner assistant retained 36 correct. The two new partner selections were the measured converter slip and the charging circuit segment. Both paths recorded zero incorrect selections.

| Inquiry | Finding | Evidence boundary |
|---|---|---|
| A2.A.18 · Converter slip | With engine and turbine speeds of 2,000 and 1,840 rpm in one reported pair, signed slip is 160 rpm. The excess over the supplied 40 rpm maximum is 120 rpm under the stated locked command and stable gear. | Separate scan frames do not establish instantaneous slip. A bare command does not establish a clutch failure. |
| A6.C.6 · Charging circuit | The alternator output stud and battery positive post bound the segment. The reported values differ by 0.7 V. | The endpoints identify the segment. Interpreting the difference as loaded path loss also requires comparable timing and a common reference. |

Before this sprint, the owner assistant reported 260 rpm from an engine reading in one frame and a turbine reading in the next. Both agents now request a same-frame pair. A complete retest replaces the original readings. Confirming the timing of two previously unqualified readings can complete the inquiry. A generic timing confirmation cannot reconcile a report that explicitly names different frames.

The charging checks reverse the order of the terminals, change the direction of the voltage difference, move the ground probe and change the amount quoted in the question. Both agents can name the measured segment while qualifying the timing. When asked for a confirmed numeric drop, they request the missing timing. [Shared regression checks](../tests/mechanic-slip-charging-inquiries.test.ts)

## Reproduction

Run `node --import tsx scripts/ase-choice-audit.ts` for the assessment and `node --import tsx --test tests/mechanic-slip-charging-inquiries.test.ts` for the transfer checks. The edition and scorer are unchanged. All eight existing reference checks preserved each agent’s ordinary reply, and neither agent selected a choice when the observations were withheld.

The two remaining partner-only misses on this form concern catalyst monitor readiness and freeze-frame interpretation. The two additional questions unanswered on both paths still require cylinder order or simultaneous starter-terminal measurements. Performance on unfamiliar questions and the wider 569-task inventory remains unverified. [Previous sprint](./ase-foundation-dimensional-measurements.md)

Local verification passed 1,081 unit tests, TypeScript checking, targeted lint and two Playwright checks. The owner browser displayed the calculated slip and excess. Four authenticated partner requests each consumed one request unit and made zero provider calls. During the browser check, the Next.js development console logged a router action before initialization. Both assertions and the final rerun passed. Production impact remains unverified.
