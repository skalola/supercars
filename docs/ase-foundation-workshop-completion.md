# ASE foundation sprint 13 · Workshop comparisons

The owner assistant and partner engineering API use the same local measurement calculations. The workshop form, answer key and scorer retain their original editions. The four new or extended comparisons use evidence from the inquiry.

| Area | Calculation | Evidence that can change the answer |
|---|---|---|
| A4 alignment | Add signed left and right individual toe on the requested axle. Interpret the sum using the instrument's sign convention. | The opposite wheel reading or the declared convention. [John Bean alignment manual](https://www.snaponequipment.com/common/documentation/op-manuals/john-bean/wheel-aligners/ccd_jbc_om_ccd_aligners_082306.pdf#page=49) |
| A5 brakes | Compare the lowest measured thickness with the discard thickness for that disc in matching units. | The applicable disc marking or service specification. [Brembo minimum disc thickness](https://www.bremboparts.com/europe/en/support/car/maintenance/minimum-brake-disc-thickness-212337) |
| A7 air conditioning | At the stated settings, select the supplied maximum for the measured ambient air temperature. Compare the center vent with that row. | Ambient temperature, outlet temperature or an applicable chart row. All numerical limits come from the inquiry. [HELLA A/C testing guidance](https://www.hella.com/techworld/uk/technical/car-air-conditioning/car-air-conditioning/) |
| A8 engine performance | Divide each misfire count by revolutions in its window and compare rates for the same cylinder at matched load and speed. | A different window length can reverse the apparent trend. Manufacturer monitor thresholds require separate evidence. [Ford OBD monitor overview](https://www.fordservicecontent.com/ford_content/catalog/motorcraft/OBDSM1602_HEV.pdf#page=21) |

## Local assessment

| Check | Owner | Partner |
|---|---:|---:|
| Correct workshop decisions | 8/8, previously 4/8 | 8/8, previously 4/8 |
| Targeted missing-observation questions | 8/8, previously 4/8 | 8/8, previously 4/8 |
| Correct decisions with the principle supplied | 8/8 | 8/8 |
| Familiar development form | 36/38, two unanswered | 36/38, two unanswered |

Both entry points also handled changed units and values, zero counts, reversed observation order and follow-up measurements. For example, three misfires in 150 revolutions followed by six in 600 revolutions gave half the original rate. The measurements describe a trend and do not identify a failed part. These local checks used zero provider calls. [Measurement regressions](../tests/workshop-measurement-comparisons.test.ts)

Reproduce the workshop scores with `node --import tsx scripts/ase-transfer-audit.ts` and the familiar scores with `node --import tsx scripts/ase-choice-audit.ts`. Revision `consumer-investigation-routing-v107` is the candidate for owner-keyed blind assessment. Vercel release remains on hold pending that assessment.
