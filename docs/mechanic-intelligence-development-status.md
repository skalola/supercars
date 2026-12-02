# Mechanic Intelligence development status

This status follows the December 2, 2026 consolidation plan. The [diagnostic coverage sprints](mechanic-diagnostic-sprints.md) describe the earlier consumer releases. Development branches require approval before merging or deploying.

| Sprint | Status | Delivered or remaining |
| --- | --- | --- |
| 1. Architecture and consolidation | Verified | Existing profiles now feed one capability policy. A dedicated retailer profile limits server-side parts dispatch, including provider tool proposals. The deterministic consumer can explain mechanics without a VIN and only exposes parts for explicit shopping. |
| 2. Mechanical foundation | In progress | The existing 21 system guides and reviewed knowledge contracts provide the starting coverage. See the system-to-component relationships and inspection coverage as they are verified. |
| 3. Trusted sources | Existing foundation | vPIC resolution, bounded recall staging, the public bulletin index, and scoped reviewed-rule retrieval are implemented. Source rights and independent support still determine use. |
| 4. Diagnostic progression | Existing foundation | The consumer tracks observations during an open chat, including safety escalations and several contradictory checks. Persistence across chats requires verification. |
| 5. Maintenance | Existing foundation | The current evaluator separates documented schedules and due status. Live commercial maintenance needs source-use permission. |
| 6. Orchestration | Existing parts workflow | Groq and provider accounting are working paths for bounded parts pilots. Consumer provider orchestration and evaluation are separate work. |

## Sprint 1 verification

Seven isolated ZIP tests passed. The integrated suite passed 587 unit tests and 42 browser/API tests, plus focused lint and a type-checked production build against the isolated development environment. A direct parts API test verified that a valid credential cannot dispatch a diagnostic request, and a caller cannot set a profile, grants, or tool plan. The rejected requests created no runs. Existing quota, tenant isolation, and developer workflows passed regression tests.

The retained consumer and synthetic retailer scenarios used zero provider calls for this verification. The test runs did not measure live provider latency or diagnostic accuracy. OEM bulletin metadata, scoped source links, and authored educational material are distinct from independently validated diagnoses. No new accuracy claim or commercial approval follows from these tests.

See the [trusted source assessment](mechanic-intelligence-source-assessment.md) for licensing and data dependencies, and the [case-review workflow](mechanic-case-review.md) for independent validation requirements.
