# Unlabeled splices and alternate return paths

The owner assistant and partner engineering inquiry service now reuse the same junction calculation for named return wires and straps. The parser records which conductor the voltage probes span independently from which conductor the current clamp surrounds. An incomplete list of return paths permits a direct measurement on a named wire. Deriving its current by subtracting other return currents requires a complete list.

| Developer-written assessment | First attempt per agent | Final replay per agent |
|---|---:|---:|
| Six splice and return-path inquiries | 0/6 on v127 | 6/6 on v129 |
| Six fresh variations after the initial fix | 4/6 on v128 | 6/6 on v129 |

Each form had written scoring criteria before collecting its first replies. Both local entry points received each inquiry in a fresh conversation and used zero provider calls.

The original agents gave generic circuit guidance or abstained. In one note, the blower drew 8 A with 5 A through a braided strap. Once the note established exactly two return paths, the agents attributed the remaining 3 A to the black wire and calculated 80 mΩ from its 0.24 V drop. With two *known* paths and the same readings, they asked for the current in the black wire. [Criteria](./form.json) · [Baseline](./first-v127.json) · [Final replies](./final-v129.json)

On their first attempt at the fresh form, both agents solved a directly measured return, a three-path split, mismatched voltage endpoints and a clarified common feed. They missed a shorthand job card and a pair of readings explicitly taken on the same unnamed wire. On replay, both calculated 80 mΩ on the card and 60 mΩ on the unnamed wire. They kept the latter conductor’s identity open. [Criteria](./transfer-form.json) · [First replies](./transfer-first-v128.json) · [Final replies](./transfer-v129.json)

Regression checks cover short placement replies, wrong-instrument clarifications, incomplete path lists, whole-circuit versus single-wire resistance, earlier readings and zero current. All 24 inquiries from the previous two electrical batches reproduced their prior replies for both agents. The familiar A1–A8 form retained its previously graded 8/8 per agent. The existing multiple-choice audit scored 36/38 per agent. [Familiar workshop replies](../internal-workshop-check-03/replies-v129.json)

Coverage is limited to supported descriptions of steady low-voltage circuits. Averages from intermittent or pulse-width-modulated loads and arbitrary multijunction wiring diagrams remain unevaluated. The reserved blind A1–A8 assessment is pending and Vercel remains on hold.
