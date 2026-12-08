# Service test validity

Both local agents recovered A2 and A4 on the existing eight-case workshop form. Each now earns **4/8 on replay**, up from 2/8 at v137. The original first attempt on this form remains 0/8.

| Case | What changed |
|---|---|
| A2 automatic transmission | Both agents retained the two simultaneous mismatches. The supplied fill sheet specified 35–45 °C and engine idling. The reported check used 22 °C and engine off. The advice is to repeat the level check before clearing fluid level as a cause. |
| A4 suspension and steering | Both recognized that the measured axial play came from a hanging suspension while the limit applied with the lower arm supported at the specified point. They deferred the verdict on the joint. |

The remaining four misses are brake drag after pressure relief (A5), loaded blower circuit losses (A6), refrigerant mass shortfall (A7), and a simultaneous coil-and-plug exchange (A8). A1 and A3 retained their passing replies. [Original form and rubric](../workshop-transfer-review/results.md) · [Final replay](./workshop-replay-v139.json)

## Transfer checks

The developer wrote four charging questions and their criteria before editing the reader and saved both agents' baseline replies. Only inquiry text was sent to each local entry point. The cases exercise a targeted capability, with a charging-voltage reader in scope. These are internal development checks. They do not establish broad automotive or ASE performance. [Questions and criteria](./transfer.json) · [Baseline replies](./consumer-investigation-routing-v137.json) · [First implementation replies](./consumer-investigation-routing-v138.json) · [Final replies](./consumer-investigation-routing-v139.json)

| Each agent | v137 baseline | v138 first run | v139 replay |
|---|---:|---:|---:|
| Charging-voltage setup, full criterion | 0/4 | 3/4 | 4/4 |

On v138 both agents requested measured RPM for the idle-only report. The first reply omitted the supplied idle observation, so it received partial credit and zero points under the full criterion. The remaining three replies correctly rejected an engine-off reading, requested missing RPM, and recognized a matching speed without declaring the alternator healthy. The final version explicitly retains the known observation when asking for the missing one.

Three additional development probes used two fully named pump tests and a deliberately unrelated steering-rack test. The same comparison code handled all three for both agents without a pump-specific reader. The third probe asked for a record from the correct test. These probes were authored during development and are scored separately. [Probe criteria](./named-tests.json) · [First replies](./named-consumer-investigation-routing-v138.json) · [Final replies](./named-consumer-investigation-routing-v139.json)

## Implementation and verification

The shared comparison separates the procedure's requirements from the completed measurement. It compares engine state, RPM, fluid temperature and suspension support, using the conditions and limits supplied in the inquiry. A missing condition produces a focused question. A conflict requires another check. A matched setup alone does not identify a failed part. The reader accepts a follow-up for a missing condition and requires a correctly named test record if the first record describes a different procedure. It uses the existing local agent paths and adds no database queries, provider calls or dependencies. [Shared implementation](../../../modules/mechanic-intelligence/domain/service-test-setup.ts) · [Regression tests](../../../tests/service-test-setup.test.ts)

All 1,186 local tests, TypeScript, targeted ESLint and the tracked whitespace check passed. Both agents retained identical replies on the other 32 previously evaluated workshop inquiries. The choice audit remained at 36/38.

The reserved blind assessment was not opened. Vercel remains on hold. The next diagnostic batch is the intervention comparison in A5 and A8.
