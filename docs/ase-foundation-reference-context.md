# ASE foundation sprint 2 · Applying references to observations

The owner assistant and commercial engineering service now give the same replies with a supplemental source passage as they give on the original eight Sprint 1 inquiries. On this group both still select four correct choices. The other replies retain their findings or request the missing measurement. The complete development form remains at 34/38 for the owner and 27/38 for the commercial service.

| Fixed development check | Owner | Commercial engineering |
|---|---:|---:|
| Original eight with a relevant passage, correct choices before this sprint | 1/8 | 0/8 |
| Same eight with a relevant passage, correct choices after this sprint | 4/8 | 4/8 |
| Same reply as the ordinary inquiry after adding the passage | 8/8 | 8/8 |
| Choices selected with the passage present and essential observations withheld | 0/8 | 0/8 |

The offline replay compares the eight published prompts with the existing independently authored source summaries, then repeats them with the required observations omitted. Run `node --import tsx scripts/ase-choice-audit.ts` from the repository root. The output includes the edition digest, individual replies, grades and comparison counts. The per-item baseline is recorded in [the Sprint 1 audit](./ase-choice-and-evidence-audit.md).

## Transfer checks

- **Signal independence.** The test supplies an application-specific mapping for two channels. When the reported channels agree and both use one coolant-temperature or wheel-speed sensor, both agents explain why an independent measurement is still needed. Changing the channel, quantity or vehicle applicability removes support for that conclusion. The chapter supplies the general principle. The inquiry supplies the installation-specific mapping. [Adapted ModEL chapter](../examples/engineering-chapters/model-process-control-feedback.json)
- **Shaft speed.** A supplied 3.5-to-1 input/output relationship and a measured 2,450 input rpm give 700 output rpm. The inverse gives 2,450 input rpm. An unrelated shaft pair or a missing speed prevents a selection.
- **Service limits.** Steering and crankcase flow use the same comparison method. At the specified load, 9.25 L/min is 2.75 L/min below a supplied 12 L/min minimum. Switching the component or omitting its name prevents the comparison. A measurement at idle prompts a request for the matching load. A subsequent 10.5 L/min reading under that load gives a 1.5 L/min shortfall.

These are authored transfer checks with caller-supplied values. They do not establish specifications for a production vehicle. Run them with `node --import tsx --test tests/mechanic-inquiry-reference.test.ts`.

## Scope

The shared reasoning path separates the submitted observation, reference and choices before interpreting the case. An unsupported passage can accompany an inquiry without becoming a reading, diagnostic code or vehicle identifier. The existing provider approval path continues to govern which engineering material may be sent to a provider.

The fixed development form and these transfer checks do not establish ASE readiness. The next coverage increment is to exercise command versus measured feedback and loaded-circuit decisions on fresh cases whose source, load and timing differ, then measure transfer separately for each agent.

Local verification passed 1,065 unit tests, TypeScript checking, targeted lint and two Playwright checks. The browser submitted a reference from the owner page and displayed the cited finding. An authenticated synthetic partner received an answer for a matching mapping and an abstention for a different channel, with one request unit per submission and zero provider calls. The local Next.js development server also logged one router initialization error during the browser run. The assertions completed, and production impact has not been tested.
