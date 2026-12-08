# ASE foundation sprint 4 · Matching findings to service decisions

On the same 38-question development form, the owner assistant went from 34 to 36 correct and the partner engineering service went from 27 to 29. Each gained the brake-drum diameter and transmission-fluid temperature items. Neither made an incorrect selection. The question edition, answer key and scorer stayed fixed.

| Inquiry | Finding both agents already produced | Choice both now select |
|---|---|---|
| A5.B.3, brake drum | The 230.4 mm measured diameter is 0.4 mm over the marked maximum. | The measured diameter exceeds its limit. |
| A2.B.12, transmission fluid | The level was checked at 62 °C against a supplied 35–45 °C window. | Repeat the level check in the specified window. |

The measurement interpreter passes the quantity, direction and applicable bound to the shared choice matcher. For a fluid-level recheck it passes the fluid identity available from the procedure, the interval and the temperature unit. This lets either assistant recognize an equivalent choice and reject an option that changes the component, substitutes a repair or specifies a different temperature. The normal workshop answer still explains the finding without requiring answer choices.

## Evidence

Sixteen additional inquiries exercise both application paths with different numbers and wording. They include a drum exactly at its maximum, a flow below its minimum, a Fahrenheit temperature window, options that name the wrong fluid and two equivalent choices in the same question. Both agents withhold a choice when the observation is missing or the alternatives are ambiguous. Run `node --import tsx --test tests/mechanic-service-decisions.test.ts`. [Transfer and ambiguity cases](../tests/mechanic-service-decisions.test.ts)

Run `node --import tsx scripts/ase-choice-audit.ts` to reproduce the 38-item comparison. Across the eight reference checks, adding a relevant reference preserved all eight ordinary replies on each path. With the reference present and essential observations removed, both paths selected zero choices. This is local evidence from an inspected development form. Performance on unfamiliar ASE questions and across all 569 mapped tasks remains unverified.

## Remaining work

The two unanswered owner items depend on missing evidence. The compression readings need a cylinder order, and the starter-feed readings need confirmation that the voltages came from the same loaded event. Keep these abstentions. The partner service has seven additional misses on questions the owner answered. The next sprint should start with the shared measurement logic for guide clearance, bearing clearance and runout, with controls for radial versus diametral clearance and an incomplete revolution. [Item audit](./ase-choice-and-evidence-audit.md)
