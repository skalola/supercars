# First-answer A1–A8 assessment on the frozen candidate

The owner assistant scored **0/8** and the partner engineering-review service scored **0/8** on revision `consumer-investigation-routing-v109`. The previously exercised workshop form still scored 8/8 per agent for decisions and 8/8 for targeted clarifications. This local assessment used a new, developer-authored form with one original scenario per domain. Primary sources support the answer criteria. The sources did not author or validate the items. Each agent received only the inquiry in a fresh session. The run used zero provider calls. [Questions](./questions.json) · [Pre-run rubric and source links](./rubric.json) · [First-answer receipt](./first-replies.json)

| Domain | What a passing response needed to do |
|---|---|
| A1 engine repair | Use the reported inlet air escape to prioritize the intake valve or seat. |
| A2 automatic transmission | Withhold the fluid-level sign-off and recheck inside the supplied temperature window. |
| A3 manual drive train | Recognize lateral offset and ask for horizontal geometry before calling the joint angle zero. |
| A4 steering | Attribute the reversal to the front tire/wheel pair without picking an individual tire. |
| A5 brakes | Use the thinnest point, 24.96 mm, which is below the supplied 25.00 mm limit. |
| A6 electrical | Recognize that zero drop with the headlamp disconnected cannot validate the ground under load. |
| A7 air conditioning | Prioritize checking condenser airflow given the response to external airflow. |
| A8 engine performance | Prioritize an unmetered-air leak and explain why its effect on fuel correction is greater at idle. |

The partner abstained on all eight. The owner recognized A1 as a leak-down test but asked where the air escaped. The inquiry had already located it at the throttle opening. On the other seven, the owner gave generic symptom questions. Neither agent earned partial observations toward the binary scores.

## Where to investigate

The intake-valve relationship is already present in the [cylinder sealing evidence](../../../modules/mechanic-intelligence/domain/cylinder-sealing-evidence.ts). The [driveline calculator](../../../modules/mechanic-intelligence/domain/driveline-operating-angle.ts) already treats compound geometry as a reason to request both directions. Those misses show that at least some required knowledge exists. The direct partner review path tries bounded interpreters and subsequently abstains if none returns an answer. [Partner engineering review](../../../modules/mechanic-intelligence/application/review-engineering-inquiry.ts)

Two separate offline probes ran after scoring. Giving the lexical diagnostic-family retriever all 17 system labels returned no family on any question across its 101 indexed families. That probe does not test every evidence store or prove every relationship is absent. The owner reasoning-preparation step with an empty approval set produced a possible provider input for five questions (A2, A4, A5, A7 and A8). No provider response was requested or scored. [Per-item diagnostics](./diagnostics.json)

The next implementation should distinguish a supplied test report from a new symptom, carry observed and explicitly absent findings into evidence lookup, and trace whether a relevant relationship reached either agent. In A1 that means preserving both “audible at the throttle opening” and “exhaust outlet was quiet,” then selecting the supported leakage path. Evaluate this on different unseen inquiries after implementation.

## Reproduction

The rubric records the pre-run code fingerprint. The SHA-256 covers the sorted repository-relative names and contents of 706 existing tracked or nonignored untracked files under `lib/` and `modules/` plus the blind runner, shared probe, package manifest, lockfile and TypeScript configuration. Each filename is followed by a NUL and its binary SHA-256 digest. The first-reply receipt records the form hash. The pre-run rubric SHA-256 was `fd261294c5d6288baa36583c5bc859a78990ee504e77ac122e0606dc6c4044d4`.

Run `node --import tsx scripts/ase-blind-run.ts examples/mechanic-training/internal-workshop-check-03/questions.json /tmp/ase-03-new-receipt.json` with an unused receipt path. The reserved owner form is separate. Vercel remains on hold.
