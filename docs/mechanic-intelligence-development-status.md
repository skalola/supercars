# Mechanic Intelligence development status

This status follows the December 2, 2026 consolidation plan. The [diagnostic coverage sprints](mechanic-diagnostic-sprints.md) describe the earlier consumer releases. Development branches require approval before merging or deploying.

| Sprint | Status | Delivered or remaining |
| --- | --- | --- |
| 1. Architecture and consolidation | Verified | Existing profiles now feed one capability policy. A dedicated retailer profile limits server-side parts dispatch, including provider tool proposals. The deterministic consumer can explain mechanics without a VIN and only exposes parts for explicit shopping. |
| 2. Mechanical foundation | Verified foundation | The 21 system guides now have contract-backed component, possible failure and inspection relationships for 15 representative systems. The consumer uses the linked inspection as its general starting check. |
| 3. Trusted sources | Existing foundation | vPIC resolution, bounded recall staging, the public bulletin index, and scoped reviewed-rule retrieval are implemented. Source rights and independent support still determine use. |
| 4. Diagnostic progression | Existing foundation | The consumer tracks observations during an open chat, including safety escalations and several contradictory checks. Persistence across chats requires verification. |
| 5. Maintenance | Existing foundation | The current evaluator separates documented schedules and due status. Live commercial maintenance needs source-use permission. |
| 6. Orchestration | Existing parts workflow | Groq and provider accounting are working paths for bounded parts pilots. Consumer provider orchestration and evaluation are separate work. |

## Sprint 1 verification

Seven isolated ZIP tests passed. The integrated suite passed 587 unit tests and 42 browser/API tests, plus focused lint and a type-checked production build against the isolated development environment. A direct parts API test verified that a valid credential cannot dispatch a diagnostic request, and a caller cannot set a profile, grants, or tool plan. The rejected requests created no runs. Existing quota, tenant isolation, and developer workflows passed regression tests.

The retained consumer and synthetic retailer scenarios used zero provider calls for this verification. The test runs did not measure live provider latency or diagnostic accuracy. OEM bulletin metadata, scoped source links, and authored educational material are distinct from independently validated diagnoses. No new accuracy claim or commercial approval follows from these tests.

See the [trusted source assessment](mechanic-intelligence-source-assessment.md) for licensing and data dependencies, and the [case-review workflow](mechanic-case-review.md) for independent validation requirements.

## Sprint 2 verification

588 unit tests passed with focused lint and TypeScript checking. The component map uses original general summaries tied to existing system sources and omits model-specific specifications. The links describe systems and possible faults, with no independently verified repair outcomes. [ASE study guide](https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025_V2.pdf#page=4) · [NHTSA EV and hybrid system reference](https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles)
