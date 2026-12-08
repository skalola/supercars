# ASE foundation sprint 3 · Operating conditions and feedback

We recorded ten prompts and their expected decisions before changing either assistant. Each pair changes one fact. A reply earned credit for the correct finding or for asking for the specific missing observation. A generic request for more information earned zero.

| Change between prompts | Owner before | Partner before | Owner after | Partner after |
|---|---:|---:|---:|---:|
| Wiper feed measured at 4 A or at zero current | 0/2 | 0/2 | 2/2 | 2/2 |
| Washer pump return measured at the specified current or a lower current | 0/2 | 0/2 | 2/2 | 2/2 |
| Terminal voltages recorded simultaneously or at different times | 2/2 | 0/2 | 2/2 | 2/2 |
| Independent wastegate feedback from the same sweep or the next sweep | 0/2 | 0/2 | 2/2 | 2/2 |
| Independent blend door position or a display repeating the command | 1/2 | 1/2 | 2/2 | 2/2 |
| **Total** | **3/10** | **1/10** | **10/10** | **10/10** |

Both assistants use the same calculations. A service limit enters as a caller-supplied condition. The measured component, path and current must match before the assistant compares voltage drop. A new measurement can complete that comparison. The general diagnostic principle comes from the existing electrical source registry. The test values are illustrative. [Electrical source registry](../modules/mechanic-intelligence/domain/electrical-circuit-sources.ts)

The feedback comparison distinguishes a measured position from a command repeated on a second display. Feedback explicitly recorded during a different sweep prompts a request for the position during the original command. A single matching observation establishes agreement at that instant. It leaves actuator response time and the cause of an intermittent fault open.

## Verification and scope

Run `node --import tsx --test tests/mechanic-inquiry-reference.test.ts` to replay the cases through owner conversation replay and the partner engineering application service. The suite also changes units, components, word order, measurement provenance and follow-up readings. These development tests exercise supported wording using local deterministic execution. They do not measure natural-language coverage across the 569 tasks, live provider performance or an official ASE exam result. [Fixed prompts and expected decisions](../examples/mechanic-training/operating-condition-transfer-v1.json)

The separate 38-question development form remains at 34 correct for the owner and 27 for the partner. All eight previous reference checks preserve the ordinary reply on both paths. With essential observations withheld, neither assistant selects a choice on those eight. Reproduce with `node --import tsx scripts/ase-choice-audit.ts`.

The next sprint should test decision wording across systems. The brake-drum and transmission-fluid cases already produce the supported finding or next action, but neither assistant selects the equivalent option. Use fresh paraphrases that change the component, limit, or required test condition to check that matching an option preserves the mechanical meaning. [Prior item findings](./ase-choice-and-evidence-audit.md)
