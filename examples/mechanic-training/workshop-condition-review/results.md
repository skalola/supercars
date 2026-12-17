# Workshop test conditions · revision v112

| Local first-reply assessment | B2C owner | B2B engineering |
|---|---:|---:|
| Previously seen workshop comparisons | 6/6 | 6/6 |
| New workshop inquiries with criteria fixed before execution | 5/8 | 5/8 |
| Previously seen workshop form 03, A1–A8 | 8/8 | 8/8 |
| Familiar multiple-choice assessment | 36/38 | 36/38 |

Both agents now recognize the road-camber and cylinder-bank changes missed on the previous six inquiries. When only high-side pressure is reported, they acknowledge the trend and ask for the missing vent temperature. Both previously scored 3/6 on this form. [Previous criteria](../controlled-comparison-review/form.json) · [Rerun](../controlled-comparison-review/replies-v112.json) · [A1–A8 rerun](../internal-workshop-check-03/replies-v112.json)

## Fresh wording

The developer wrote eight new inquiries after implementation, fixed the criteria before running either agent, and graded each first reply against all elements of its criterion. The two services share the comparison logic. Their matching scores represent two integration paths through that logic. [Criteria](./form.json) · [Raw replies](./first-replies.json)

| Inquiry | Both agents | Observation |
|---|---|---|
| Road crown changed | Pass | Retained the reversal and requested a comparison on the same level stretch. |
| LF exchanged with RF | Miss | Neither interpreted the shorthand for the two front wheels. |
| Only outlet temperature recorded | Pass | Acknowledged that it fell and asked for high-side pressure. |
| RPM also changed during the fan test | Pass | Identified the second change and requested a constant-speed comparison. |
| Different banks, raised-speed reading first | Pass | Retained both bank identities and asked for the bank 2 raised-speed reading. |
| B1/B2 scan log | Miss | The partner abstained. The owner asked where a fluid leak was first noticed. |
| Same bank, both speeds recorded | Pass | Calculated the 17 percentage-point reduction and explained the idle effect. |
| No thermometer in the vents | Miss | Neither carried the reported pressure drop forward or asked for outlet temperature. |

The next change should translate common wheel and scan-tool abbreviations into named components and distinguish an explicitly unmeasured value from an absent symptom. A suitable transfer test would use unfamiliar abbreviations in context, reordered observations and at least one ambiguous label that requires clarification.

The runs used the local owner and partner entry points without provider calls. The reserved blind A1–A8 assessment is still pending.
