# ASE foundation sprint 10 · Loaded voltage drop across an accessory component

Both the owner assistant and partner engineering service now answer the workshop relay problem. With the blower running and both terminal voltages measured together against battery negative, 12.1 V at the input and 10.9 V at the switched output gives a 1.2 V drop. If only the input is supplied, both ask for the switched output voltage under those same conditions. Neither infers that the relay needs replacement.

## What failed

The shared terminal calculation recognized battery-to-device paths. Its terminal reader expected labels before values, and the engineering entry point passed only single-segment reports through that calculation. The workshop report named two ends of a relay, put each value before its label, and stated the blower load in a separate sentence. The owner returned a general blower explanation and asked about facts already supplied. The partner service abstained.

The shared calculation now binds input and output to a named relay, switch or fuse. It accepts either terminal order and either label order, and checks the reference, load and timing before subtracting. A clarification or new capture goes through the same checks. Source-backed guidance and the signed calculation run locally.

## Verification

| Check | Result for each agent |
|---|---|
| Workshop form, correct decisions | 2/8, up from 1/8 |
| Workshop form, asked for the decisive missing observation | 2/8, up from 1/8 |
| Workshop form, correct with the principle supplied | 2/8, up from 1/8 |
| Familiar development form | 36/38 |
| Washer-pump fuse, output listed first at 11,950 mV and input at 12.31 V | 0.36 V |
| Reversed potential on a switch, input 12.03 V and output 12.21 V | −0.18 V |
| Follow-up giving only the requested fuse output | Correct signed drop while retaining the original input |
| Conflicting reference points, repeated input, wrong component or a later reading | Withheld the numerical result |

The tests exercise the owner conversation and partner application service, including zero provider requests on the partner path. The 1,093-test unit suite, TypeScript check and targeted lint passed. The two forms can be replayed with `node --import tsx scripts/ase-transfer-audit.ts` and `node --import tsx scripts/ase-choice-audit.ts`. [Paired regression tests](../tests/mechanic-shop-service-checks.test.ts)

Six workshop decisions and their companion questions remain unresolved. The next candidate is A2 transmission speed ratio. Trace which shaft each reading is assigned to, whether the readings describe one held gear, and whether the existing ratio calculation is selected. This workshop form is now a regression set. The independent owner review form remains reserved.
