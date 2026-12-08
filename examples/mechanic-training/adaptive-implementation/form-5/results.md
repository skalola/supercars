# Shared mechanic reasoning and brake safety

## Paired workshop assessment

Each build received the same eight original A1–A8 inquiries through a signed-in owner chat and the authenticated shop API. The questions, key and 8/8 threshold were fixed before capture. The form emphasized transfer of the measurement and localization skills developed after Form 4.

| Normal first answers | Owner | Shop | Model calls per audience |
| --- | ---: | ---: | ---: |
| Previous build, Form 5 | 1/8 | 1/8 | 8 |
| Shared reasoning changes, Form 5 | 7/8 | 7/8 | 2 |
| Shared reasoning changes, earlier Form 4 replay | 8/8 | 8/8 | 3 |

The earlier form is a regression set. Both agents scored 7/8 on Form 5 when a reference was prefixed to each inquiry as well. The normal candidate median was 76 ms in the owner browser and 14 ms through the API. The same local model and ten published database assertions were available throughout. Local inference incurred zero metered provider charges. These measurements do not estimate hosted latency or cost.

## Runtime changes

- The fixed-turn parser binds the two named shafts, an explicitly reported ratio and a measured speed. The shared engineering calculation determines whether to multiply or divide from the requested shaft. It handles observations in either order and declines ambiguous operands.
- The ordered-reading calculation tracks the requested mean, extrema, positions, spread and limit. A requested physical quantity must match the observed unit. The cognitive planner excludes binary arithmetic when an inquiry asks about the whole series.
- Shutdown pressure loss and steering reversal now select checks under their respective operating conditions. The running-delivery method is unavailable for a reported shutdown loss. Conditional interpretations distinguish the monitored rail from the supply and one joint from another. Product links point to a manufacturer example and the DVSA inspection framework. [2010 Journey leak-down test](https://charm.li/Dodge%20and%20Ram/2010/Journey%20FWD%20V6-3.5L/Repair%20and%20Diagnosis/Powertrain%20Management/Computers%20and%20Control%20Systems/Testing%20and%20Inspection/Component%20Tests%20and%20General%20Diagnostics/Fuel%20Pressure%20Leak%20Down/) · [DVSA steering linkage inspection](https://www.gov.uk/guidance/mot-inspection-manual-for-private-passenger-and-light-commercial-vehicles/2-steering)
- The missed brake inquiry exposed a shared triage bug. A later revision binds “the pedal” to a preceding applied-brake clause. Urgent stopping and towing guidance takes precedence. When asked about the master cylinder, both agents can also explain why the shop needs to distinguish it from the downstream circuit. [Centric Parts low pedal diagnosis](https://www.centricparts.com/media/technical_bulletins_docs/Diagnosis_of_Low_Pedal%2C_Soft_Pedal%2C_or_No_Pedal_Conditions.pdf)

These changes operate in the existing owner guidance and enterprise engineering-review paths. They use the existing model, local arithmetic and source references. They add no network calls or database queries to the inquiry path.

## Broader transfer and release decision

A second set of questions was frozen after the first brake revision and before either application saw it. Both agents answered **2/8** on the first attempt, in both normal and inline-reference conditions. Each solved the ratio and electrical resistance questions. They struggled to interpret what a change to the test conditions established about the cause. The owner returned generic questions on six normal inquiries and the shop abstained on the same six. All twelve corresponding model runs recorded a provider-output validation failure.

The isolated planner also received the exercise passages directly. The owner selected four of eight passages and the shop selected five. In both audiences the two numeric answers met the full criteria. For qualitative inquiries the selector sometimes returned no plan and sometimes repeated a principle without applying it to the reported components. Some passages only state a principle and omit details required for full credit. This control does not establish that the published knowledge base contains all necessary facts.

The broader transfer also exposed an ordering issue. Normalization had collapsed a phrase about pressing the brakes before the shared urgency check could resolve which pedal was sinking. The final revision binds the pedal first. Negated and clutch-pedal controls passed. Both agents returned the urgent brake guidance through their normal application paths after the correction, bringing the broader replay to **3/8** each. All other replies on that replay matched the original capture. The narrower Form 5 had already replayed at **8/8** on the first brake revision. The two forms are now development regressions. A new untouched form is required to test release eligibility.

The next engineering priority is to retain the intervention, the observed response, the explanations it weakens and the next observation that could separate the remaining causes. Record which of those pieces is missing when a plan is rejected. Evaluate the approach across systems before adding more domain-specific response patterns.

## Verification

The final code passed 996 tests in a clean checkout, 1,247 in the working checkout, the benchmark-receipt integrity check, TypeScript and a production-mode build. Grading used original synthetic inquiries and a frozen rubric administered by Codex under delegated authority. The exercise uses a local offline model and makes no claim about passing the ASE exam or comparative performance against a competitor.

The [aggregate execution receipts](summary.json) identify the revisions, builds, applications, model and source hashes. The [workshop form commitment](commitment.json) and [broader transfer commitment](transfer-commitment.json) identify the separate forms. To verify a score locally, run `node scripts/mechanic-transfer/score-application-form.mjs` with the corresponding directory under `.private-uploads/ase-adaptive-form-5`.
