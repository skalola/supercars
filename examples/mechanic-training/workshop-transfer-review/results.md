# Transfer assessment across eight workshop decisions

Each agent earned **0/8 on the first form at v136**. The consumer gave relevant partial guidance on three cases. The partner abstained on all eight. A shared change to retrieving diagnostic checks recovered two cases for each agent, for **2/8 on the v137 replay**. This practice result leaves the release gate closed.

The form and grading criteria were written before either agent ran. Each inquiry was sent alone to the local consumer and partner entry points. One point required every element of the first-reply criterion; appropriate safety advice was also recorded separately. This developer-authored sample uses one case per domain and does not estimate an ASE exam score. [Original form](./form.json) · [Frozen criteria](./rubric.json) · [First replies](./first-v136.json) · [Post-change replies](./replay-v137.json)

| Domain | First replies and remaining work |
|---|---|
| A1 Engine repair | The consumer appropriately advised stopping for the oil-pressure warning. The partner abstained. Both now retain the warning and request a mechanical pressure comparison against the engine specification at the reported hot-idle condition. |
| A2 Automatic transmission | The consumer asked where a fluid leak was seen. The note described a level check. Both missed its two invalid conditions. In an unscored control, both recognized the same 22 °C measurement outside a 35–45 °C window when the question was narrowed to temperature. Both still need to compare all supplied prerequisites, including engine state. |
| A3 Manual drive train | The consumer proposed localizing wheel-end noise but omitted the competing final drive. The partner abstained. Both now explain why the same road speed in different gears cannot isolate a bearing and retrieve the shop check covering both locations. |
| A4 Suspension and steering | Both missed that suspension loading differed from the supplied ball-joint procedure. Comparing 0.9 mm directly with 0.6 mm would have been invalid. The inspection setup must match before interpreting a limit. |
| A5 Brakes | Both missed the immediate change after pressure relief. The reply should distinguish evidence of retained hydraulic pressure from evidence localizing its source. A specific hose failure remains unverified. |
| A6 Electrical | The consumer recognized a loaded-circuit issue but requested the meter locations already in the note. The partner abstained. Both missed that the return lost more voltage and that 12.6 − 0.2 − 2.1 leaves 10.3 V across the motor. |
| A7 Heating and A/C | Neither computed the 220 g shortfall. Under the supplied complete-recovery assumption, the mass difference alone establishes neither leak location nor compressor health. |
| A8 Engine performance | Neither answered the simultaneous coil-and-plug exchange. In an unscored control with explicit cylinder labels and shorter phrasing, both recognized that moving both parts prevents isolating one. The control still did not expressly recommend varying one component at a time. |

## What changed in retrieval

When a user names competing causes and asks how to distinguish them, the shared reader can now match the candidate IDs against the checks already attached to the relevant diagnostic family. It requires one check covering all recognized alternatives. The first two connected families are lubrication warnings and rolling driveline noise. They can return an inspection step before the user supplies a DTC or an exact model. A shop still needs the vehicle-specific limits and procedure. [Shared reader](../../../modules/mechanic-intelligence/domain/candidate-comparison.ts) · [Oil-pressure evidence](../../../modules/mechanic-intelligence/domain/lubrication-network-evidence.ts) · [Driveline evidence](../../../modules/mechanic-intelligence/domain/driveline-chassis-evidence.ts)

The next batch should compare required and observed test conditions across A2 and A4, then test that capability on another system with different wording. A5 and A8 need reasoning about what changed during a test and which causes remain possible. A6 and A7 need arithmetic bound to physical quantities and an explanation of what those calculations establish. The A2 and A8 controls confirm partial existing coverage. For A4, A5 and A7, source coverage still needs a focused audit before deciding what to ingest.

The temperature window and joint limit in the form are supplied case facts. In actual service, transmission level procedures vary with the unit and the joint inspection method depends on its design. [ZF fluid-level reference](https://aftermarket.zf.com/en/aftermarket-portal/knowledge-hub/transmission-oil-check/) · [MOOG ball-joint inspection reference](https://www.moogparts.com/content/dam/marketing/North-America/moog/pdf/did-you-know/english/DYK09_103_En.pdf)

## Verification

Both agents retained their prior replies on all 32 earlier workshop questions. The choice audit scored 36/38. The local suite passed 1,181/1,181 tests. The practice runs used zero provider calls. The reserved blind assessment remains sealed and Vercel remains on hold.

Form SHA-256 `a6c0e87f519302b6c927cd78bc05fc2733cff3071e7a5646620e0e44c0a0029f`. Rubric SHA-256 `615463d67f6187987b1b93e5b71a39ef41eddf401a355e6ef7b4c83a3af4c470`.
