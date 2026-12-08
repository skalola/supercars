# Can the agents apply eight familiar principles to fresh workshop language?

The owner assistant and partner API each earned **0/8 on first replies** to an internally authored set of reworded inquiries. Each then earned **8/8 on controls** based on the previously supported sentence structures. Both runs used candidate v141 locally. This check measures sensitivity to phrasing across eight familiar decisions. The owner-keyed blind assessment remains pending.

| Domain | What the owner assistant did on the fresh inquiry | What both agents recovered with the control |
|---|---|---|
| A1 | Recognized the oil-pressure warning and gave appropriate stop advice. Omitted the requested diagnostic check. | Requested mechanical oil pressure at hot idle and comparison with the engine limits. |
| A2 | Asked when the symptom occurred. | Identified the below-range fluid temperature and the stopped engine. |
| A3 | Asked about operating conditions already described. | Explained the shared road-speed dependency and requested noise localization. |
| A4 | Asked about starting, idling or driving. | Required the supported lower-arm setup before interpreting play. |
| A5 | Asked about driving symptoms. | Distinguished retained pressure from proof of a restricted hose. |
| A6 | Recognized a blower circuit test but asked again for meter locations and load. | Identified the feed-side loss and calculated 11.1 V at the motor. |
| A7 | Asked why the user suspected a leak. | Calculated a 160 g shortfall while withholding leak location and compressor attribution. |
| A8 | Asked what happened when starting or driving. | Recognized that both swapped parts remained candidates and requested a one-at-a-time retest. |

The partner API abstained on all eight fresh inquiries. Grading required a complete first reply under the same prewritten criteria for both arms. The [fresh inquiries](./form.json) and [rubric](./rubric.json) were recorded before capturing the [first replies](./first-v141.json). The [controls](./controls.json) were constructed afterward to investigate those failures. They use the prior form's wording with corresponding readings and locations and were graded against the same rubric. A1 reuses the previous positive control. Several other pairs also differ in sentence order or background detail. This comparison cannot isolate one particular word as the cause. [Control replies](./control-v141.json)

The matching numerical controls show that the supported calculation path can handle the changed values. An effective next change would preserve who measured what, at which location and under which conditions across alternate wording before invoking the existing comparison. For example, the A6 question already names the battery posts, both motor terminals and the operating load. Requesting them again discards available evidence. Evaluate that change on fresh language as well as the unchanged controls.

The form SHA-256 is `a619ac01bbff2c72c96ed08a6d20c7de9bacbe22d61541de5d41b5a57419fa2e`. The rubric SHA-256 is `98a18e58062a38b222b885aad9d2e51e11405a3912b84a30989baf4c18af2f15`. Each agent received only the inquiry in a fresh local conversation. The runs used zero provider calls. No candidate code changed and Vercel remains on hold.
