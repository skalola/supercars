# ASE foundation sprint 12 · Driveline inclinations

The owner assistant and partner engineering service now calculate the front or rear operating angle of a conventional single driveshaft from the two adjoining shaft inclinations. In the workshop case the transmission output descends 2° toward the rear and the driveshaft descends 5°. Both agents return 3°. When given only the driveshaft slope, both request the transmission output slope and direction.

## Why the original inquiry failed

The existing calculation compares two already-measured joint angles. The workshop question supplies shaft inclinations, an end of the driveshaft and a measurement plane. The owner assistant returned a general driveline explanation. The partner service abstained. Supplying the principle as a reference still left both without an answer.

The shared calculation now identifies the two members at the requested joint, expresses their inclinations toward the rear with upward positive, and takes their angular separation when both axes share a vertical plane. The evidence registry links this relationship to shaft articulation and the A3.D.6 review inventory. The measurement establishes geometry only. Interpreting vibration or deciding on an adjustment would require further evidence. Spicer also limits its side-view calculator to geometry without a compound offset. [Spicer operating-angle measurement guidance](https://spicerparts.com/calculators/driveline-operating-angle-calculator)

## Verification

| Local check | Result for each agent |
|---|---|
| Correct workshop decisions | 4/8, previously 3/8 |
| Correct requests for missing observations | 4/8, previously 3/8 |
| Correct workshop decisions with the principle supplied | 4/8 |
| Familiar development form | 36/38 |
| Output rises 1° toward the rear, driveshaft rises 2.75°, pinion falls 1.25° | Front 1.75°, rear 4° |
| Equal inclinations on adjoining shafts in a common plane | 0° |
| Only a side view supplied, or a lateral offset reported | Withheld the numerical result |
| Missing member, then a matching directed inclination supplied | Completed the requested front or rear angle |

The paired tests include reverse viewing direction, signed gauge values, missing sign convention, contradictory readings, unsuitable units and changed ride height. The partner application used zero provider requests. The owner conversation also retained the original reading across two clarifications. [Regression tests](../tests/driveline-operating-angle.test.ts)

Run `node --import tsx scripts/ase-transfer-audit.ts` and `node --import tsx scripts/ase-choice-audit.ts` to reproduce the two local scores on revision `consumer-investigation-routing-v106`. This is a regression set. The separate owner review form remains reserved.

Four workshop areas remain: alignment toe, brake disc thickness, HVAC ambient-dependent performance, and engine misfire rates. Next is A4 rear total toe. Investigate how the existing alignment interpreter reads positive and negative individual toe readings, selects the correct axle and requests the opposite side when one reading is missing.
