# Workshop measurement and diagnostic question assessment

Both agents earned 7/8 on their first attempt after the shared evidence changes. Baseline v134 scored 1/8 on the same form. A separate fix to interpreting first-person questions brought the replay to 8/8 at v136.

| Assessment | Consumer | Partner |
|---|---:|---:|
| Previous 16 measurement and workshop questions, final replay | 16/16 | 16/16 |
| Previous eight-question form, v134 → v136 | 2/8 → 8/8 | 2/8 → 8/8 |
| New eight-question form, baseline v134 | 1/8 | 1/8 |
| New form, first evaluation of the implementation at v135 | 7/8 | 7/8 |
| Same form after investigating A6, v136 | 8/8 | 8/8 |

The questions and criteria were written before implementation by the developer doing the work. Each agent received the inquiry alone, in a fresh local conversation. The developer graded complete first replies against the fixed rubric. This eight-question form deliberately exercises the targeted skills. Both agents share diagnostic code. ASE readiness still requires a separate blind evaluation. [Questions](./form.json) · [Rubric](./rubric.json) · [Baseline replies](./first-v134.json) · [First implementation replies](./first-v135.json) · [Post-fix replay](./replay-v136.json) · [Previous form replay](./prior-replay-v135.json)

## What the agents did on the new form

| Subject | First implementation result for both agents |
|---|---|
| A1 engine repair | Identified both reported cylinder leakage paths and called for separate verification. Baseline already passed. |
| A2 automatic transmission | Asked which selector position was engaged during the pressure test. The gauge value alone fits one row but cannot establish which gear was selected. |
| A3 manual drive train | Converted 1,440 driveshaft rpm into 24 Hz at one pulse per revolution. |
| A4 suspension and steering | Identified the wheel exchange and toe adjustment as simultaneous changes. Requested a comparison with toe held constant. |
| A5 brakes | Calculated 0.022 mm rotor thickness variation, 0.004 mm above the supplied limit. |
| A6 electrical | Missed that the voltage capture had ended before the symptom. The consumer asked a generic symptom question and the partner abstained. |
| A7 air conditioning | Kept the 12 °F observation separate from the 6–10 °C reference and requested confirmation in °C, which the rubric allowed. |
| A8 engine performance | Converted the cruise window from minutes and compared 0.2 counts/s at cruise with 0.4 counts/s at idle. |

Changing only “Can I rule out” to “Can this recording rule out” made both v135 agents correctly request an event-aligned recording. A6 failed at question recognition. Revision v136 accepts first-person exclusion questions and still requires a reported voltage capture. Only A6 changed on the new form after this correction.

## Implementation and verification

The shared measurement reader binds locations and operating conditions independently of their placement around a reading. The evidence binder distinguishes missing fields, unsupported clauses, ambiguous fields and unconfirmed observations. The comparison can request a missing reference or reading and use a subsequent reply. Time-normalized comparisons keep the identity of the counter and the duration and operating point of each window. A repair recommendation is unnecessary for these arithmetic checks.

On v136 all 1,178 local tests passed. TypeScript, targeted ESLint and the tracked whitespace check passed. The existing choice audit scored 36/38. All 24 earlier practice replies per agent matched the graded v135 replay after the final A6 fix. These assessments used local entry points and zero provider calls. Vercel remains on hold.

The remaining release work is broader transfer testing and the reserved blind A1–A8 assessment. A fresh assessment should vary systems and tasks as well as phrasing, and include insufficient evidence and competing explanations. The current results measure a focused subset of mechanic reasoning.
