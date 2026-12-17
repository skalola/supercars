# Paired electrical voltage-drop measurements

Both the consumer assistant and the partner engineering inquiry service now associate each voltage drop with its own branch current, component and measured section. The comparison uses effective resistance at each measured operating point. For example, 0.8 V at 8 A and 0.4 V at 4 A both give 100 mΩ. Those readings alone provide no evidence that cleaning the connection reduced its resistance. [Fluke on Ohm’s law](https://www.fluke.com/en-us/learn/blog/electrical/what-is-ohms-law) · [Fluke on automotive voltage drop](https://www.fluke.com/en/learn/blog/automotive/electrical-automotive-troubleshooting)

| Developer-written assessment | First attempt per agent | Final replay per agent |
|---|---:|---:|
| Six paired circuit inquiries | 0/6 on v123 | 6/6 on v125 |
| Six fresh variations after the initial fix | 4/6 on v124 | 6/6 on v125 |

Criteria were written before collecting each form’s first replies. Each agent started a fresh local conversation for each inquiry. The two entry points share the same comparison logic and used zero provider calls.

The initial failures included missed current changes, a comparison across different circuit sections, and an unloaded zero mistaken for insufficient context. The revised agents retain both readings and ask for the missing current or a loaded measurement at the same endpoints. [Criteria](./form.json) · [Baseline](./first-v123.json) · [Final replies](./final-v125.json)

Both agents initially missed the fresh note that dated each reading against the same repair and the note that gave a blower command without measured current. Both answered these on replay. Separate conversation regressions check reversed narration order, labeled current replies and loaded follow-up readings. [Fresh criteria](./transfer-form.json) · [First replies](./transfer-first-v124.json) · [Final replies](./transfer-v125.json)

The prior 12 steering and A/C comparison replies reproduced exactly. The familiar A1–A8 workshop form also reproduced its previously graded 8/8 replies for each agent. The existing multiple-choice audit remained 36/38 per agent. Both agents met all three existing transfer checks in each of eight domains. [Familiar A1–A8 replies](../internal-workshop-check-03/replies-v125.json)

The current comparison covers reported voltage drops across named low-voltage feed and return sections. Switched waveforms, measurements on a shared path where branch and total currents differ, and changing meter reference points need separate evaluation. The reserved blind A1–A8 assessment remains pending. Vercel remains on hold.
