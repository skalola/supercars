# ASE foundation sprint 11 · Transmission input and output speed

Both the owner assistant and the partner engineering service now answer the A2 workshop inquiry. A scan frame supplies engine speed of 2,700 rpm, turbine speed of 2,400 rpm and output speed of 1,600 rpm. Both use the two transmission shafts, calculate 1.5:1 and select the listed 1.50:1 option. When only engine and output speeds are supplied, both request a turbine reading from the same frame.

## What failed

The transmission calculator already had the measurement relationship and source. Its question and report readers missed the workshop wording, including the sentence that identified a list of simultaneous scan speeds. The owner fell back to a general system explanation and the partner service abstained. The option selector also lacked a numerical comparison for ratios written with different decimal precision.

The shared calculator now recognizes shaft labels before or after their readings and keeps engine, turbine/input and output channels distinct. It accepts a direct RPM reply when exactly one channel was requested. With only engine speed available, it requests both shaft speeds. Comparing an observed ratio to a commanded gear still requires a settled gear and the applicable range. Choice matching runs after the calculation and requires a unique match.

## Local verification

| Check | Result on each agent |
|---|---|
| Workshop problems with a correct decision | 3/8, previously 2/8 |
| Workshop cases with a targeted missing-evidence question | 3/8, previously 2/8 |
| Correct workshop decisions with the principle supplied | 3/8 |
| Familiar development form | 36/38 |
| Output 1,800 rpm and input 1,350 rpm, supplied in reverse order | 0.75:1 |
| Engine and output recorded, requested turbine reading supplied in a reply | Completed the ratio from turbine and output |
| Conflicting turbine and input readings, a wheel speed substituted for output, a zero divisor or shaft readings from separate frames | Withheld a numerical answer |

The focused tests also cover an unlabeled RPM when both channels are missing, duplicate equivalent choices and a later turn that supplies the comparison range. The full 1,098-test unit suite, TypeScript checking and targeted lint passed. The local partner evaluations used zero provider requests. The frozen benchmark, grading key and blind owner form were preserved.

Run `node --import tsx scripts/ase-transfer-audit.ts` for the workshop form and `node --import tsx scripts/ase-choice-audit.ts` for the familiar form. [Shaft speed regression tests](../tests/transmission-speed-ratio.test.ts) · [Choice-matching tests](../tests/mechanic-exam-choice.test.ts)

Five workshop areas remain. The next candidate is A3 driveline geometry. Test whether both agents identify the two shafts forming the requested universal joint, preserve the direction of each slope and recognize when the other shaft inclination is missing. The current results measure local application behavior on development material. Independent assessment and production validation are still pending.
