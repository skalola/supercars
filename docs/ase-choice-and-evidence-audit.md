# ASE foundation sprint 1 · Choice delivery and evidence use

The frozen v95 consumer replay selected 30 correct options across the 38 original development questions, with eight unanswered. The v96 consumer replay selected 34 correct options, with four unanswered. All 30 previously correct selections were preserved. The commercial engineering application service selected 27 correct options on the same form, with 11 unanswered. Neither path selected an incorrect option.

## Method

The v95 selections and SHA-256 of the question edition are in `examples/mechanic-training/ase-choice-baseline-v95.json`. Reproduce the comparison with `node --import tsx scripts/ase-choice-audit.ts`. The command refuses a changed edition and emits the per-item replies, options, sources and subject scores. Both local paths receive only the public inquiry. The audit reads the answer key when grading. The strict scorer is unchanged.

Each of the eight original misses was replayed four ways on both paths: an open workshop question, the published multiple-choice prompt, the same prompt with one researcher-selected reference, and the choices with the required observations removed. The reference arm prefixes a short passage from the repository's existing evidence to the stem. It tests the ability to use supplied prose through today's inquiry interface. It does not test a database search, source ranking, live Groq, authentication or billing. No OEM example supplies a substitute numerical limit for the case.

| Original miss | Ordinary owner / shop choice | Finding |
|---|---|---|
| A1.A.9 · Compression | — / — | Both identify the third reading as lowest. The sheet omits cylinder order. In a separate follow-up identifying the rows as cylinders 2, 4, 1 and 3, both correctly identify cylinder 1. The keyed cylinder 3 requires an unstated ordering. |
| A2.B.12 · Transmission fluid level | — / — | Both prescribe repeating the level check inside the specified temperature window. The supported action and the paraphrased option still need a shared representation. |
| A2.C.20 · Clutch pack clearance | C / C | Both bind the signed excess and its unit to the choice at the listed precision. |
| A3.C.12 · Repetition rate | D / D | The solver relates 500 events/min to 500 carrier rpm because the prompt supplies one event per turn. A two-event control rejects rpm as an equivalent. |
| A3.E.7 · Backlash | A / A | Both express exceeding the maximum as being above the supplied range. |
| A5.B.3 · Brake drum | — / — | Both calculate 0.4 mm above the maximum. The phrasing about exceeding a named diameter limit still lacks a structured match. |
| A6.B.11 · Starter feed | — / — | The reported terminal readings differ by 0.8 V. Both qualify the path-loss interpretation until the timing is known. After explicit confirmation that the readings were simultaneous under the same load, both return a signed drop of 0.8 V. |
| A8.D2.2 · Command versus feedback | B / B | Both bind the result to a unitless option when the question explicitly requests percentage points. |

With ordinary prompts, both paths selected four correct choices on the eight. With a reference prefixed as prose, the owner path selected one and the shop path selected zero. All eight commercial reference probes abstained. With required observations withheld, neither path selected any of the eight options. These comparisons use previously inspected questions. They cannot estimate performance on fresh questions or establish that source retrieval is accurate.

The commercial service also missed seven items that the consumer replay answered. They cover guide clearance, bearing clearance, converter slip, runout, charging-path measurement, catalyst monitor readiness and freeze-frame meaning. Its engineering operation handles a narrower set of inquiries than the owner assistant.

## Next acceptance check

Pass observations, reference principles and answer choices to the reasoning layer as distinct inputs. Replay the same eight with and without the reference, verifying that ordinary calculations survive the addition of relevant context. Add a fresh cross-system case where the reference supplies a necessary principle, plus a mismatched reference that must be ignored. Score those cases separately from this fixed exam and from workshop requests for missing measurements.
