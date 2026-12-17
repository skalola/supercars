# Interpreting measurements in shop language

Both local agents scored **4/8** on the first presentation of this developer-authored form. The questions and scoring criteria were saved after the implementation and before the run. Each agent answered A1, A3, A5 and A7 correctly. The partner abstained on the other four items. The owner asked for general symptoms or battery-post voltage. [Questions](./questions.json) · [Grading criteria](./grading.json) · [First replies](./first-replies.json)

| Domain | Result on the new form | What the reply established or missed |
|---|---|---|
| A1 engine repair | Pass | The 0.060 mm piston clearance exceeded the supplied range. |
| A2 automatic transmission | Miss | The agent needed to ask for the shifter position to choose the D or R row. |
| A3 manual drive train | Pass | The 75 Hz vibration was three cycles per propeller-shaft revolution. |
| A4 suspension and steering | Miss | The axle was named once for both side readings. The declared sign convention and the two readings were sufficient. |
| A5 brakes | Pass | The largest sampled diameter was 0.01 mm below the stated maximum. |
| A6 electrical | Miss | The meter reference and both simultaneous relay readings were in the inquiry. It contained enough information for a 0.5 V drop. |
| A7 air conditioning | Pass | The 85 °F row allowed 56 °F at the vent. The actual reading met that limit by 2 °F. |
| A8 engine performance | Miss | One numbered cylinder had two windows under matched conditions. Its count increased while its rate halved. |

## Comparison with the previous form

On revision `consumer-investigation-routing-v108`, both agents also scored **8/8** on the original shop-language form that guided development, up from **0/8**. Its first run and rubric are preserved. [Original results](../internal-workshop-check-01/results.md) · [Repeat replies](../internal-workshop-check-01/replies-v108.json)

The shared interpretation path now binds a number and unit to a named location in either spoken order. The calculation uses that location and the stated conditions. For example, the disc comparison selects the smallest thickness, while the drum comparison selects the largest inside diameter. A gear name attached to a service-chart limit cannot establish the actual selector position.

The next development target is retaining context across clauses. The parser needs to carry an axle, cylinder, meter reference or table heading forward when it has a single clear referent and ask for clarification when multiple interpretations remain. Neither agent received the reserved owner form. These results cover the local application paths without a live model provider.
