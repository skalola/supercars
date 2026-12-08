# ASE foundation sprint 5 · Guide clearance, bearing clearance and flywheel runout

The partner engineering service gained three correct answers on the fixed 38-question development form, moving from 29 to 32. The owner assistant retained 36 correct. Previously, the partner service abstained on each of these inquiries even though the owner path already contained the calculations.

| Inquiry | Finding returned by both application paths |
|---|---|
| Valve guide and stem | A 6.11 mm bore and a 6.00 mm stem give 0.11 mm diametral clearance. That is 0.03 mm above the supplied limit of 0.08 mm. |
| Bearing and journal | A 52.06 mm bearing ID measured with the cap installed and a 52.01 mm journal give 0.05 mm diametral clearance. |
| Flywheel indicator | A complete revolution with readings from −0.04 to +0.05 mm gives 0.09 mm total indicated runout. |

The shared measurement code binds each reading to its component and unit. The limit used for an excess must apply to the same measurement. Both paths request the applicable radial measurement convention when a question asks for a radial gap. For runout, the observed sweep must cover the full revolution. A full-turn requirement printed alongside a service limit cannot supply that observation. A follow-up can supply a new pair of readings without reusing an extreme from the first attempt. [Shared measurement implementation](../modules/mechanic-intelligence/domain/paired-measurement.ts)

Before this change, an owner replay returned 0.05 mm for a bearing with its cap removed and 0.10 mm total runout for a quarter-turn sweep. Both inquiries now request the relevant measurement. Regression cases also cover mixed units, missing or mismatched limits, signed negative extrema, an indicator reset, duplicate answer choices and incomplete follow-ups. [Regression checks](../tests/mechanic-dimensional-inquiries.test.ts)

## Reproduction and limits

Run `node --import tsx scripts/ase-choice-audit.ts` for the fixed form and `node --import tsx --test tests/mechanic-dimensional-inquiries.test.ts` for the paired checks. The edition and grading criteria are the same as Sprint 4. Neither agent chose an incorrect answer. Both preserved all eight answers in the reference comparison and selected zero choices when the required observations were withheld.

All 1,077 unit tests passed, along with TypeScript and targeted lint checks. A Playwright test issued four authenticated requests to the local partner endpoint using a disposable PostgreSQL database. The guide calculation, bearing calculation, partial-sweep abstention and completed retest each consumed one request unit and made zero provider calls. [Authenticated API check](../tests/e2e/partner-engineering.spec.ts)

These results cover locally authored questions. Performance on unfamiliar ASE questions and across the full 569-task inventory remains unverified. The four remaining partner-only gaps on this form cover converter slip, charging-path measurement, catalyst monitor readiness and freeze-frame interpretation. The two inquiries unanswered by both agents still need cylinder order or confirmation of simultaneous loaded terminal measurements. [Previous sprint](./ase-foundation-service-decisions.md)
