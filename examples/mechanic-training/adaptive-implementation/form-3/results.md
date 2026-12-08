# Form 3 · First replies from the owner and shop applications

**Both agents scored 1/8 with normal search. Each needed 8/8.** The prior 12/12 workshop regression and this fresh eight-question assessment measure different things. Release remains on hold.

| Condition | B2C owner | B2B shop |
| --- | ---: | ---: |
| Normal application search | 1/8 | 1/8 |
| Reference included in the application inquiry | 1/8 | 0/8 |
| Cognitive planner control with empty evidence | 1/8 | 1/8 |
| Cognitive planner control with the reference passed directly as evidence | 0/8 | 1/8 |

Only normal search counts toward the threshold. The questions, key hash and 8/8 thresholds were committed in `d3e4b3d` before inference. The test used the signed-in owner interface in Chromium and the authenticated shop engineering API on a production-mode local build of `b7d6058`. All 1,868 tracked source files in the export matched that commit. Each owner inquiry started a fresh chat. The shop used an enrolled test credential and its sandbox vehicle. The database held ten active public assertions. The model was Apple's on-device SystemLanguageModel using the application's Groq adapter through an intercepted local transport.

Across the two application conditions, all 16 shop requests returned HTTP 200 and consumed one usage unit apiece. The ledger recorded 32 model calls, 10,558 input-text tokens and 2,481 output-text tokens across both audiences. Median end-to-end capture latency was 1.84 seconds, including browser settling for owner replies. Metered provider spend was $0. These totals exclude calibration and the 32 separate offline control calls. Hosted Groq performance remains unmeasured.

## What the controls established

Both agents answered the transmission ratio in normal search. The other responses exposed gaps in measurement interpretation, selection of the requested calculation, component explanations and diagnostic follow-through. On an electrical question both calculated a voltage difference but omitted the measurement needed to distinguish the two possible paths. On a series of readings with a shared trailing unit, both lost observations and used a limit as an operand. The hydraulic tool library supports force from pressure and area, but lacks the inverse operation needed by this form.

For each of the eight questions in both audiences, shared preparation produced identical observation text with and without the inline reference. Deterministic review can use certain supplied references, while provider preparation uses normalized observations. Six owner cases entered the cognitive selector and two entered the broader system selector. The shop used the cognitive selector in all eight. Eight runs per application condition recorded a provider-output validation issue.

The separate planner control inserted the original passage into the planner's evidence input. It used the same selector, validator and presenter, skipped application routing, and made no database writes. Owners selected four of eight passages; shops selected five. Some replies repeated a relevant principle alongside an incorrect operation. One alignment reference described the viewing plane but omitted the sign convention, so that item cannot establish what a complete passage would achieve.

Codex authored the original cases and graded them against the frozen criteria under delegated authority. This was one question per domain with no independent technician grading. The strongest next engineering increment is to preserve measurement roles and units, validate that the chosen operation yields the requested quantity, and check whether each part of the inquiry is answered. Test those changes on independent examples before freezing another form.

## Reproduction

The [aggregate results and private-receipt hashes](summary.json), [questions](questions.json) and [pre-run commitment](seal.json) are versioned. Answer-level records, the grading key and individual marks stay in the local private assessment directory. To verify the original score, run `node scripts/mechanic-transfer/score-application-form.mjs .private-uploads/ase-adaptive-form-3` from the repository root.

For a development replay, build a clean export of the pinned commit, populate an isolated loopback database with the approved knowledge and unit skills, and set the E2E variables and `COGNITIVE_LOCAL_MODEL`. Run `node --import tsx scripts/mechanic-transfer/capture-application-form.ts FORM_DIR BUILT_CANDIDATE_DIR NEW_PRIVATE_RECEIPT_PATH`. Replays of this form are development regressions.
