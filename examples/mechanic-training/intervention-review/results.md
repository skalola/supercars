# Interpreting brake pressure relief and ignition part swaps

Both the owner assistant and the partner agent earned 6/8 on the existing A1–A8 workshop replay, up from 4/8. Only the A5 and A8 replies changed. These are development results from a previously seen form. [Workshop rubric](../workshop-transfer-review/results.md) · [Previous replay](../setup-validity-review/workshop-replay-v139.json) · [Current replay](./workshop-replay-v140.json)

| Workshop inquiry | What both agents concluded |
|---|---|
| A5. A dragging wheel freed immediately when the shop opened that caliper’s bleeder after pedal release. | The result supports retained hydraulic pressure at that wheel. Both a hose restriction and pressure retained farther upstream remain possible. The reply calls for a comparison across the hose before ordering a part. |
| A8. The same misfire moved after a coil and plug were exchanged together. | Either moved part could account for the result. The reply asks the shop to change one part at a time under comparable conditions and track the misfiring cylinder. |

The brake interpretation draws on manufacturer bulletins covering hose restriction and upstream causes of brake drag. The vehicle’s service procedure governs the actual shop test. [Raybestos hose restriction bulletin](https://www.raybestos.com/media/wysiwyg/resources/technical-bulletins/Brake_Hose_Restriction_.pdf) · [Centric brake drag diagnostic bulletin](https://www.centricparts.com/media/technical_bulletins_docs/Brake_Drag_Diagnostic.pdf)

## What the agents could distinguish

Seven development inquiries and their criteria were recorded before the change. Each agent met the full criterion on 1/7 before and 7/7 after. The cases vary the wheel tested, whether the technician reported a result, whether the brake stayed tight, which parts moved, and which cylinder misfired on retest. Only the single-coil case passed at baseline. [Criteria](./probes.json) · [Baseline replies](./consumer-investigation-routing-v139.json) · [Final replies](./consumer-investigation-routing-v140.json)

Both paths use the same local comparison of the action, its location, and the observed result. Regression tests also cover a delayed result, a proposed or negated test, a second repair made during the check, and follow-up evidence after a mismatched test. These paths use zero provider calls. [Shared comparison](../../../modules/mechanic-intelligence/domain/intervention-result.ts) · [Regression tests](../../../tests/mechanic-intervention-evidence.test.ts)

Across 32 earlier workshop inquiries, the recorded replies stayed identical for both agents. The separate choice audit scored 36/38. The two remaining misses on this eight-case form are the A6 loaded blower circuit and the A7 refrigerant mass comparison. Blind A1–A8 performance remains unmeasured, and the Vercel release stays on hold.
