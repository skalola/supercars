# Adaptive intelligence implementation and release evidence

The development branch demonstrates an automated source-to-skill lifecycle for two conversion procedures and one diagnostic voltage comparison. Broad diagnostic release remains gated. The local model was Apple's on-device SystemLanguageModel, using the application's Groq request schema, validation, ledger and settlement through an intercepted transport. No hosted Groq inference or production database was used.

## Sprint 6 release decision

Hold the owner and shop diagnostic release at `db09391`. The owner scored 3/8 on each fresh A1–A8 form. The shop scored 3/8 and 2/8. Supplying a reference passage left all four scores unchanged. Both missed an urgent report of reduced braking. Six commercial and conversation workflow checks passed. On the established workshop set, adaptive reuse preserved 12/12 for each audience and reduced model calls from 14 to 12 across both. The controlled hosted check awaits a nonproduction Groq credential. [First replies, per-domain grading and remediation priorities](../examples/mechanic-training/adaptive-implementation/release-6/results.md)

## Brake safety follow-up to Sprint 6

When a driver reports that the vehicle barely slows under braking or the brake pedal drops to the floor, both agents prioritize stopping safely and arranging roadside recovery. The report can come before a fault code, fluid leak or warning light, or as a follow-up to a brake-noise inquiry. The shop API checks urgency before looking up a passage or invoking inference, even when the same message asks for a calculation.

| First-reply brake triage | Signed-in mobile owner | Authenticated shop API |
| --- | ---: | ---: |
| Reported braking loss received stop-and-recovery guidance | 12/12 | 12/12 |
| Controls stayed out of emergency guidance | 9/9 | 9/9 |

The previous release candidate's domain logic missed all eight urgent reports on the initial panel and escalated one of the five controls. The additional eight cases were written after the application code was frozen. They included a follow-up about the pedal reaching the carpet and a clutch-pedal report made immediately after discussing brake lights. Both audiences passed all eight. On urgent turns the owner browser sent zero reasoning requests, and the shop response recorded zero provider calls. The shop charged one review unit per accepted request, including both supported follow-up formats. [Case wording](../tests/e2e/brake-triage-cases.ts) · [Browser and API checks](../tests/e2e/partner-engineering.spec.ts)

The production-mode build passed locally. The clean export passed 1,032 unit tests and the working checkout passed 1,283. This focused assessment leaves the blind A1–A8 release gate open. The next remediation concerns comparisons across different cylinders, banks or measurement events.

## Measurement comparisons after Sprint 6

Both the signed-in owner and the metered shop can now explain why a dry and an oil-assisted test on different cylinders cannot isolate ring sealing, why shaft speeds from separate shifts cannot establish slip, and why fuel corrections from different banks at different speeds cannot isolate an intake leak. Each answer identifies the measurement to repeat. The same comparison identifies the authorized graph relationship and excludes arithmetic on incompatible samples. An explicit numeric change over time and simultaneous measurements remain valid for their respective questions.

| Local check | Result |
| --- | --- |
| The three exposed Sprint 6 questions plus three paraphrases | Both domain entry points requested a matched measurement on all six. The planner offered zero calculations on the incompatible pairs. Separate-turn regressions also exercised the owner, scalar shop follow-up and shop follow-up array. |
| Published knowledge lookup for the three release questions and three additional phrasings | Both audiences retrieved the expected source in one display query per inquiry (12/12). The provider-context lookup separately selected the same relationship. Conflict, publication, channel restrictions and withdrawal checks passed in a disposable schema. |
| Signed-in owner and authenticated shop API | Both rejected all four incompatible comparisons tested through the application, with zero reasoning requests on the owner turns and zero shop provider calls. Both retained the valid 3:1 shaft ratio and 11.2 V loaded-motor result. Each accepted shop review consumed one unit. |
| Regression and build | The production-mode build passed locally. The isolated candidate passed 1,041 unit tests. The working checkout passed 1,292. The brake-triage and shop-metering browser regressions passed. |

These counts cover the identified measurement failures. The two exposed release forms remain regression material. Vercel promotion still requires fresh blind A1–A8 qualification. Next, make the evidence-backed loaded test for an unplugged window motor available through the shop response as well as the owner response. [Measurement tests](../tests/measurement-identity.test.ts) · [Application tests](../tests/e2e/partner-engineering.spec.ts)

## Shared electrical checks after Sprint 6

On the exposed A6 window-motor inquiry, the owner previously recommended a loaded voltage-drop test and the shop API abstained. The shop now returns the same sourced finding as the owner, with an explanation and structured next checks. A disconnected connector can show battery voltage on a meter while excessive resistance limits current under load. A feed-capacity question gets a feed-side check. A reported loaded comparison can identify which path to investigate, including when the user sends the results without a follow-up question.

The signed-in mobile owner and authenticated shop API were exercised on the same two-turn inquiry. After the feed exceeded its service limit and the return met its limit under the same load, both directed the user to localize the feed loss. The owner made zero reasoning requests. The API charged one review unit and reported zero provider calls on the initial request and both follow-up formats. These electrical findings use an existing source and bypass graph retrieval.

The domain regressions cover the original question, four other motor and pump descriptions, completed and missing checks, superseding safety reports and unsupported inputs. An additional eight-case probe covered feed and return capacity, excessive and missing loaded readings, manual-only information, a reading on a different component and a sensor circuit. Both entry points handled all eight as expected. [Shared rule regressions](../tests/shared-electrical-path-review.test.ts) · [Mobile and metered API workflow](../tests/e2e/partner-engineering.spec.ts)

The local production build passed, along with 1,045 clean-export unit tests, 1,296 working-checkout unit tests and four Chromium/API regressions. The next qualification batch addresses unfamiliar explanations and unit wording before new blind A1–A8 forms. The exposed Sprint 6 questions continue to serve as regressions. Vercel remains on hold.

## Proposed completion sprints

The shared engine works locally. It has demonstrated verified acquisition, permission-aware retrieval, bounded tool execution and reuse of two learned conversion procedures. Commercial diagnostic readiness remains open. The strongest reason to start with observation handling is that both applications scored 4/8 on the latest fresh holdout even when given the relevant passage. [Form 9 assessment](../examples/mechanic-training/adaptive-implementation/form-9/results.md)

| Sprint | Work | Evidence required to close |
| --- | --- | --- |
| 1. Understand the observation | Extend the shared observation model to capture the component and its position, the test performed, its conditions, the observed response and the user's question. Retain the supporting words from the inquiry. Distinguish an unperformed test, an unknown result and an observed negative. | Unseen paraphrases yield equivalent facts through both applications. Changing only the cylinder, wheel, command or test status changes the recorded facts appropriately. Misunderstood facts can be traced to their source words. |
| 2. Reason across a conversation | Apply existing diagnostic principles to those facts. Verify the prerequisites for each comparison, retain corrections across turns, discard stale evidence on topic changes, and choose a check that distinguishes the remaining causes. Keep urgent triage active at every turn. | Both agents handle a code-free symptom, a follow-up result, a correction and a topic switch. They explain a supported conclusion or ask for the specific missing observation. No unsupported part condemnation or urgent safety miss passes the sprint gate. |
| 3. Broaden verified knowledge and retrieval | Map A1–A8 concepts to commercially permitted assertions, configuration limits and sources. Extend the existing PostgreSQL importer and verifier to non-numerical mechanical relationships. Compare normal retrieval with a supplied passage to locate missing knowledge separately from failures to apply it. | A new authorized source revision supplies a relationship both agents use successfully on an unseen problem. Conflicting evidence is quarantined and revoked evidence disappears from both paths. Adopt a more expensive retrieval method only if downstream correctness and cost justify it. |
| 4. Demonstrate diagnostic skill learning | Extend consented experience consolidation from unit conversions to an objectively checkable investigation method, such as validating a matched comparison. Version its prerequisites, evidence, allowed uses and rollback. | Record an eligible experience, propose and verify the skill automatically, publish it, and reuse it on a different component. Compare correctness, model calls, tokens, retrievals and latency with reuse enabled and disabled. An inapplicable or withdrawn skill must be skipped. |
| 5. Qualify B2C and B2B separately | Exercise the same engine through the free, symptom-first owner assistant and the metered tenant API. Verify manufacturer and vehicle applicability, shop guidance, supplier fitment and stock evidence, permissions, quotas and repeat-call billing. | An owner can start without a fault code. A partner can submit an inquiry, continue it and receive a usable answer or a specific evidence request and an accurate usage entry. A configuration or tenant change excludes inapplicable or unauthorized data. |
| 6. Run the release assessment | Freeze the build and grading criteria before either agent sees the questions. Run fresh, source-grounded A1–A8 forms and multi-turn pilot workflows. Compare deterministic, model-only, tools, verified retrieval and adaptive reuse on matched tasks. Verify the configured hosted provider in a bounded preproduction run. | Both audiences meet the existing 8/8 fresh-form gate, with results by domain, urgent safety outcomes and commercial workflow results reported separately. Record hosted latency, token use, database work and cost per correct inquiry. Present the release decision for approval before Vercel promotion. |

Seal fresh evaluation material before each implementation batch and reserve separate material for release. Run owner and shop regressions after each batch. The six sprints are a proposed work breakdown. Re-estimate after Sprint 2 from the measured failures. Automated assessment supports the release decision. ASE exam performance, field-verified repair outcomes and competitive parity require separate evidence.

## Sprint 5 qualification — owner, shop and supplier workflows

The owner can open the assistant on a manufacturer site, select its model or VIN, and start with a symptom. The owner workflow checks include a no-code coil comparison and a five-turn inquiry with a correction, a topic change and an urgent braking report. These exercises use the free owner experience.

The shop engineering pilot uses a test credential at `POST /api/v1/intelligence/evaluate`. Supply an `Idempotency-Key` of 1–128 characters for each distinct review. Preserve the key and body on transport retries. Use a new key when adding a follow-up or changing the vehicle. A first admission consumes one review unit, including an accepted inquiry that needs more evidence. The receipt lasts for the lifetime of the credential and contains the credential identifier and two hashes. Unkeyed requests continue to consume one unit per admission.

| Partner action | Expected outcome |
| --- | --- |
| Two identical requests compete for the final unit | One charge in PostgreSQL. Total reported units across the successful responses equals one. A provider run still in progress asks the client to retry with the same key. |
| Change the inquiry under an accepted key | HTTP 409. A fresh key requires available quota. |
| Retry after a grant or published source changes | Current permissions and vehicle applicability govern the response. A suspended entitlement denies access. A withdrawn learned procedure cannot be served from a previous shop run. |
| Submit the same key under another credential | Independent accounting. An organization-specific passage is available only to the permitted shop for the applicable model. |
| Report that a tire rotation was billed and the car still pulls | The shop receives the question about the starting and ending wheel positions. This evidence request uses zero provider calls. |

Supplier qualification exercises fitment, stock and missing evidence using the existing synthetic retailer catalog. It includes four scenarios across five turns, a replay at quota and a check of the retailer's shadow billing records. These are local integration results. Fresh blind A1–A8 scores and hosted inference cost and latency belong to Sprint 6.

The production-mode build passed TypeScript. All 1,032 unit tests passed in the clean export, and all 1,283 passed in the working checkout. All 32 Chromium and API checks passed against the local server. The supplier scenarios used zero model tokens. A separate shop electrical inquiry used one on-device inference on its first request and zero on its retry. After a learned procedure was withdrawn, retrying its key returned HTTP 409. The receipt migration was exercised on disposable PostgreSQL. Vercel promotion stays on hold for the Sprint 6 release assessment.

## Sprint 4 implementation — reusing an electrical diagnostic comparison

The owner assistant and shop API can select the existing voltage-loss calculation from a procedure learned from two opted-in, synthetic fan-motor runs. The verifier binds the selected operation and its operands to the battery, feed and return terminals, checks the recorded results against the published series-voltage relationship, and reruns the selection on a balanced wiper-motor example with the readings in a different order. Publication requires the stored proposal to reproduce. The learned artifact is a versioned tool selection in PostgreSQL. The base model weights stay fixed.

The procedure accepts a single energized low-voltage load, three labeled terminal potentials relative to battery negative, and a question about load voltage or relative wiring losses. A switch command alone, a disconnected load, a different reference or an additional question cannot activate it. Withdrawal of the procedure or its supporting source excludes it on a new inquiry, even with a previously fetched passage.

| Same two inquiries through both audiences | Correct | Provider calls | Reported tokens, input + output | Knowledge lookups per answer | Local service latency |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reuse disabled | 4/4 | 4 | 1,470 + 305 | 1 | 1,899–2,120 ms |
| Reuse enabled | 4/4 | 0 | 0 + 0 | 2 | 20–44 ms |

The held-out blower and fuel-pump reports put the larger loss on opposite sides. Both assistants identified the side and computed all three voltages. The extra knowledge lookup verifies the live skill, source revision and channel grants. Latency includes local service execution and metering. These measurements cover two positive electrical inquiries, with a local model substituting for hosted inference. [Transfer questions and controls](../examples/mechanic-training/adaptive-implementation/loaded-path-transfer.json) · [Per-answer measurements](../examples/mechanic-training/adaptive-implementation/loaded-path-results.json)

In the authenticated development pilot, an authorized admin submits an exercise index of 0 or 1 to the existing provider-evaluation route with mode `PUBLIC_LOADED_PATH_EXERCISE`, an organization and an audience. The server resolves the synthetic exercise text. Customer conversations are ineligible. Use the existing consolidation CLI with `loaded-path PROPOSE <org> <evidence-id> <run-0> <run-1>`, then `loaded-path PUBLISH` with the same arguments. Use `loaded-path WITHDRAW <skill-id>` to roll back the learned selection. The graph and procedural-reuse flags govern execution. Prior unit conversion workflows retain their CLI and route contracts.

The local production-mode build passed TypeScript, 1,032 clean-export unit tests, 1,283 working-checkout tests, three PostgreSQL and local-inference integration tests, and five Chromium tests. Chromium exercised admin opt-in, mobile owner reuse and an authenticated partner inquiry billed for one review unit. Keep Vercel on hold for separate audience qualification in Sprint 5 and the blind release assessment in Sprint 6.

## Sprint 3 implementation — verified workshop relationships

The first workshop edition adds one original mechanical relationship per foundation domain. Each assertion records its competency, applicable conditions, source locator, edition and permitted uses. The owner and partner paths select the same published assertion through the existing PostgreSQL graph. A matched diagnostic inquiry takes one graph lookup. A volunteered reference can inform an inquiry, but cannot supply publication authority.

| Domain | Relationship and applicability | Supporting material |
| --- | --- | --- |
| A1 | Dry and wet cranking pressures must refer to the same cylinder under comparable cranking conditions to support a sealing comparison. | Original interpretation of the [Mitsubishi compression check, p. 12](https://static.nhtsa.gov/odi/tsbs/2023/MC-10237504-0001.pdf#page=12) |
| A2 | Comparing measured shaft speeds with an expected ratio requires simultaneous measurements and a known operating state. | Original interpretation of [GM PIP4966](https://static.nhtsa.gov/odi/tsbs/2012/SB-10042386-4840.pdf) |
| A3 | Clamp force contributes to the torque capacity of a spring-loaded friction clutch. | TM 9-8000, §21-1, PDF p. 444 |
| A4 | Auxiliary chamber pressure tends to extend an air-assisted shock absorber. | TM 9-8000, §30-15, PDF p. 599 |
| A5 | Equal piston areas yield equal travel in an ideal closed hydraulic circuit. | TM 9-8000, §34-23, PDF p. 669 |
| A6 | Voltage drops along a complete series path sum to the voltage across the same endpoints at the same operating condition. | TM 9-8000, §11-12, PDF p. 278 |
| A7 | Refrigerant in an operating evaporator absorbs heat from passing air. | TM 9-8000, §37-3, PDF p. 716 |
| A8 | Comparing idle and raised-speed correction requires the same bank, correction metric and applicable closed-loop procedure. | Original interpretation of [Ford 04-17-4, p. 2](https://www.fordservicecontent.com/pubs/content/~WT/~MUS~LEN/3602/tsb04-17-04.pdf#page=2) |

The importer pins the edition digest and checks the five manual passage digests, page locators and sections. The three OEM references are links supporting SupercarDash-authored reasoning. Commercial grants cover the original edition text. Factory-specific values, repair procedures and OEM documents are outside that grant. The receipts distinguish an editorial inference from a field-confirmed outcome. [Edition, conditions and individual page links](../data/mechanic-manuals/workshop-relationships-v1.json)

On a freshly migrated local database, two original schema constraints prevented the existing automated publisher from recording quarantines or publishing verified assertions without a human reviewer. The new migration permits quarantine and recognizes the receipts from the named publication policies. Ordinary approvals still require a separate reviewer. The PostgreSQL regression exercised a conflicting pending assertion, idempotent publication after withdrawing the conflict, channel-specific rights, rejection of missing verification receipts, and complete source withdrawal. Both answer retrieval and provider-context retrieval excluded withdrawn evidence.

Preview this edition with `node --import tsx scripts/import-educational-chapter.ts --source workshop-relationships`. Add `--apply` for an intended, migrated database. Run `node --import tsx scripts/mechanic-transfer/workshop-source-lifecycle.ts` with a fresh, migrated loopback `E2E_DATABASE_URL` to reproduce the comparison and withdrawal checks.

### Application results

| Development assessment | Owner, normal | Shop, normal | Owner, supplied | Shop, supplied |
| --- | ---: | ---: | ---: | ---: |
| New eight-relationship form, first attempt | 8/8 | 8/8 | 8/8 | 7/8 |
| Same form after fixing reference routing | 8/8 | 8/8 | 8/8 | 8/8 |
| Previous Sprint 2 diagnostic form, final replay | 8/8 | 7/8 | 8/8 | 7/8 |

On the first build the shop skipped published operating principles when a user supplied a reference. It invoked local inference five times and abstained on series-circuit voltage. The corrected build used the authorized publication for all eight questions, with zero provider calls in all four arms of that form. On the older diagnostic form the shop still returned an abstention alongside the appropriate request for the original and final wheel positions. The scoring contract requires an answered disposition for credit.

The signed-in browser and authenticated API ran against disposable PostgreSQL with outbound inference intercepted locally. The new form covers the eight relationships added in this sprint. Its questions and criteria were developer-authored and fixed before execution. The corrected-form result is a replay. The owner-sealed release assessment and hosted-provider qualification remain open. [Scored receipts and provider usage](../examples/mechanic-training/adaptive-implementation/workshop-source-results.json)

Local application revision `7ae197c` passed the production-mode build, TypeScript, 1,031 clean-export unit tests, 1,282 working-checkout unit tests, and four Chromium regressions covering mobile, citations, urgent updates and partner metering. The migrated database also passed both existing acquisition and procedural-learning integration tests. Sprint 4 will learn a reusable diagnostic comparison from eligible experiences, verify its prerequisites automatically, and measure reuse on a different component.

## Sprint 2 implementation — reasoning across a conversation

Both applications passed a five-turn workshop conversation. The owner started with a hum while driving and received one question about the same sound at a standstill. When the user reported silence at rest, the assistant suggested ways to distinguish tires, wheel bearings and driveline sources. When the user corrected the report, the assistant withdrew that inference and suggested localizing the stationary occurrence. A new fan inquiry used its own observations. A subsequent report of lost braking produced immediate stop-and-recovery guidance.

The mobile owner interface and authenticated shop endpoint both passed all five steps. The partner ledger recorded five review units and zero inference calls. A separate regression checks that an explicit correction survives a further question, while uncorrected contradictory observations trigger a request for clarification. The implementation also checks whether shaft speeds share a run, electrical readings share an operating point, trims share a bank, and wheel positions are known before interpreting a rotation.

| Diagnostic assessment | Owner | Shop |
| --- | ---: | ---: |
| Previous Sprint 1 form, before this batch | 3/8 | 3/8 |
| Same form after Sprint 2, replay | 8/8 | 8/8 |
| Different A1–A8 development form, first attempt | 5/8 | 4/8 |

The new form exposed failures to interpret shorthand cylinder labels, compare shaft speeds from separate upshifts without numeric readings, and relate left/right mixture corrections to matched bank observations. The shop also returned the required wheel-position question with an abstention disposition. The grading contract requires an answered disposition for credit. Normal retrieval and the supplied-passage arm produced the same scores.

The first attempt on the shorthand cylinder inquiry subtracted pressures taken at two numbered sites. Rejecting only subtraction still allowed the model to substitute a percentage deviation. The final planner rejects generic cross-site arithmetic for this fault-evidence request while retaining explicitly requested numerical differences. The browser and API replay both withheld the unsupported calculation. Neither supplied the specific same-cylinder follow-up needed for credit.

The final local application revision `09f0461` passed TypeScript, the production-mode build, 1,028 unit tests in a clean export, 1,279 in the working checkout and five Chromium regressions. The assessment used local inference and disposable PostgreSQL. These results cover the stated conversation workflow. The 8/8 fresh-form gate for both audiences remains open.

Four planned sprints remain. Sprint 3 should prioritize publishing and retrieving relationships with explicit prerequisites for an intervention on the same component, a simultaneous shaft-speed capture and same-bank fuel correction. It should also measure whether each agent applies the published relationship when the passage is supplied. Keep a separate, unseen release form. [Scored application receipts](../examples/mechanic-training/adaptive-implementation/workshop-conversation-results.json)

### Continuing a shop inquiry

In the test-key engineering pilot, send the opening `inquiry` and the chronological user observations in `followUp`. The field accepts a single string or an array of one to four strings, each up to 500 characters. The partner retains the conversation and supplies the relevant turns with each request. Each new review consumes one review unit. The Sprint 5 retry contract applies when the integration supplies an idempotency key. The example below is the `input` object for the existing `POST /api/v1/intelligence/evaluate` request with the same vehicle.

```json
{
  "mode": "ENGINEERING_INQUIRY",
  "inquiry": "I heard a whine while driving.",
  "followUp": [
    "It goes away when I stop.",
    "Correction: I can hear it at rest."
  ]
}
```

The corrected stationary observation directs the shop to localize the whine with the wheels stopped. An explicit topic change such as “Separate issue:” starts a new investigation.

## Sprint 1 implementation — understand the observation

The shared engine records the subject, its reported position, the test, its conditions and the response when it recognizes a workshop observation. Each record and question points back to its turn and exact source characters. A wet compression test that was never performed, a performed test with a missing reading and a wheel visibly staying still produce different records. A rotation listed on an invoice records the service entry without inferring which tires moved.

The first implementation covers identified cylinder compression tests, actuator commands, physical motion, noise under reported road conditions and rotation entries. Both audiences use the same parser. The reasoning prompt adds at most six records and cites existing text spans. The change adds no database reads or provider calls. The deterministic fan and compression checks reuse existing technical references.

On the first transfer check, both reasoning prompts represented 12 of 16 phrasings correctly. Negative past-tense motion and an infinitive command target accounted for all four misses. After normalizing these forms, both passed 16/16 on replay and 16/16 on a separate post-fix phrasing panel. The final pairs are now regression tests. These are observation extraction scores.

Signed-in Chromium and the authenticated partner API exercised two eight-inquiry forms using local inference and isolated PostgreSQL. Each inquiry ran with normal retrieval and again with a reference passage. The scores were the same with the passage in every arm.

| Diagnostic answers | Owner | Shop |
| --- | ---: | ---: |
| Previous Form 9 holdout at the start of the sprint | 4/8 | 4/8 |
| Previous holdout replay with the observation changes | 6/8 | 6/8 |
| New development form, first attempt | 2/8 | 3/8 |
| Same development form after correcting owner routing | 3/8 | 3/8 |

The new form exposed an owner routing error. The model subtracted pressures from different cylinders even though the shared deterministic check had rejected that comparison. Marking the finding as incomparable now preserves it through both applications with zero inference calls. Both audiences also passed the fan-command and urgent-brake cases. The five remaining transfer failures involved shaft speeds recorded in different runs, a noise confined to road motion, undocumented tire positions, separate-day electrical readings and fuel trims from different banks. In these cases the local model returned plans the validator rejected, and fallback guidance did not meet the grading criteria.

The final application revision `83547b2` passed the production-mode build, TypeScript, 1,024 clean-export unit tests, and four adjacent Chromium regressions covering brake triage, wheel noise, a mobile cylinder follow-up and metered shop inquiries. The working checkout passed 1,275 unit tests.

Sprint 2 should connect the observed conditions to the prerequisites of each comparison and ask for the specific missing observation. Include corrections and topic changes in that work. The forms are developer-authored and graded, and both are now regression material. The 8/8 fresh-form release gate remains open. [Scored application receipts](../examples/mechanic-training/adaptive-implementation/workshop-observation-results.json) · [Reproducible observation checks](../tests/workshop-observations.test.ts)

## A1–A8 development Form 9

Both agents reached 8/8 on the targeted comparison form and recovered the previously missed brake triage. On a different transfer form, both scored 3/8. After extending the operating-point check beyond explicit ratio requests, both scored 4/8 on a new eight-question holdout. They handled the separate-day and different-bank readings but missed the cylinder identity, wheel-motion, rotation-record and fan inquiries. Vercel promotion remains gated. [Form 9 assessment and receipts](../examples/mechanic-training/adaptive-implementation/form-9/results.md)

## A1–A8 development Form 8

Both agents improved from 5/8 to 7/8 on the targeted form and answered the three preceding sprint gaps. The final code revision underwent a different A1–A8 assessment written after the revision was frozen. The owner scored 3/8 and the shop 2/8, with the same scores when given a reference. Comparing incompatible observations and treating an unperformed test as an observation remain release blockers. The shop also labeled a useful conditional explanation as an abstention. [Form 8 results and execution receipts](../examples/mechanic-training/adaptive-implementation/form-8/results.md)

## A1–A8 development Form 7

Both agents recovered the stationary-noise and front-wheel-exchange findings. On a new eight-question development panel the owner improved from 4/8 to 6/8 and the shop from 4/8 to 5/8. The remaining errors concern selecting the requested electrical quantity, interpreting fan command versus movement, and connecting fuel correction to an appropriate diagnostic check. The fresh 8/8 threshold remains open. [Form 7 results and execution receipts](../examples/mechanic-training/adaptive-implementation/form-7/results.md)

## A1–A8 development Form 6 and test interpretation

Both applications improved from **3/8 to 6/8** on a paired first-attempt test of diagnostic comparisons. Both reached **8/8 on replay** after correcting how an intervention and its outcome are distinguished. On a second fresh form both scored **5/8**. A matched tire pressure incorrectly triggered pump advice, and the final revision requires evidence of a delivery system. Both agents scored **6/8 on the transfer replay** after that guard and a clearer cylinder leakage explanation. The fresh 8/8 release requirement remains unmet. [Form 6 results and execution receipts](../examples/mechanic-training/adaptive-implementation/form-6/results.md)

## A1–A8 development Form 5 and broader transfer

On the targeted fresh form, both applications improved from **1/8 to 7/8**, with two inference calls per audience. After a brake-triage fix, each scored **8/8 on replay**. A second fresh form added broader diagnostic questions. Each agent scored **2/8** on first attempt and **3/8** on replay after a wording-normalization fix. The 8/8 release requirement remains unmet. [Form 5 measurements, transfer results and build revisions](../examples/mechanic-training/adaptive-implementation/form-5/results.md)

## A1–A8 development Form 4

The signed-in owner and authenticated shop each improved from **1/8 to 4/8** on a paired run of the same eight new inquiries. Normal application inference fell from eight calls to seven per audience. Each agent still needs 8/8 for release. Compound answers, verbal ratios and tests that distinguish causes under the reported operating condition remain open. [Form 4 results and receipts](../examples/mechanic-training/adaptive-implementation/form-4/results.md)

## A1–A8 development Form 3

The signed-in owner interface and the authenticated shop API each scored **1/8** against an 8/8 threshold on a fresh, precommitted form. Adding a reference to each inquiry produced 1/8 for the owner and 0/8 for the shop. A separate planner control traced failures to measurement extraction, operation selection and evidence application. The owner delegated the grading criteria and scoring to Codex. Release remains on hold. [Form 3 results and receipts](../examples/mechanic-training/adaptive-implementation/form-3/results.md)

## Workshop retrieval follow-up

Both agents scored 12/12 on the previous workshop panel, up from 8/12. The three previously missing definitions were present in the civilian TM 9-8000 snapshot, but had no published assertions the agents could use. The repeated-fuse inquiry exposed an existing safety requirement that neither application returned for the wording used. The owner and shop now share access to a pinned edition of six original, page-linked summaries covering alignment, air conditioning, differential operation and coolant regulation. Both use the existing fuse type and rating guidance even when the graph is disabled.

The importer verifies the edition hash and the digest of each supporting excerpt. The publication transaction applies the same conflict and withdrawal checks as the unit adapter. The edition supplies vocabulary for finding a named component or identifying it by function. PostgreSQL enforces the current source, channel, scope and provider grants before returning the statement. The full archive retains its existing rights. The validation establishes provenance and byte integrity. It provides no independent engineering validation of the summaries.

| Local comparison, per audience | Before publishing the six summaries | Normal search | Correct passage supplied |
| --- | ---: | ---: | ---: |
| Four previous misses | 1/4 | 4/4 | 4/4 |
| Six additional prompts | 1/6 | 6/6 | 6/6 |
| Three unsupported or alternate configurations excluded | 3/3 | 3/3 | 3/3 |

The before-publication arm already included the fuse fix. In the first run, the coolant-valve question failed even with the reference supplied. The classifier was treating an embedded “how much” clause as a numerical inquiry. Both agents now distinguish that construction from a request for a specification. The six transfer questions include that retest. All scoring was automated, and all questions in this comparison are now development regressions. The three controls measure exclusion of an inapplicable summary.

In the final 12-question run, both agents used six local model calls each. The four recovered answers used zero. Each agent used one graph query per published definition and zero for the fuse response. Those four paths took 2–35 ms in the local service harness. A separate Chromium check submitted all four through the guest mobile interface and the authenticated shop HTTP endpoint. It checked the displayed sources, API answers and one usage unit per shop inquiry. Withdrawing the source in a disposable schema removed the same assertion from display and provider context for both channels.

Use the existing chapter importer with `--source civilian-principles` to preview and `--apply` to publish to the selected database. The paired evaluation is `scripts/mechanic-transfer/workshop-principles.ts` and requires a fresh, disposable local schema because its final check withdraws the edition. Use `scripts/mechanic-transfer/application-ablations.ts --adaptive-only` for the complete adaptive workshop panel after publishing the edition and the existing unit skills. The updated runner includes the same direct passage lookup used by the guest interface and shop API.

[Paired answers and withdrawal evidence](../examples/mechanic-training/adaptive-implementation/workshop-principles-comparison.json) · [Complete workshop answers, calls and latency](../examples/mechanic-training/adaptive-implementation/workshop-principles-regression.json)

Verification passed 1,237 unit tests and the production-mode build in the working checkout. A clean export of the staged code passed TypeScript and its 986 unit tests. Playwright passed 194 tests with the graph disabled. All four graph-only tests passed with the graph enabled, along with 16 repeated partner API regressions. The browser suite caught an early version of the fuse rule that interrupted the existing driver follow-up. After narrowing the rule, the assistant preserves the switched-blower investigation and still answers requests for a larger fuse.

The owner-sealed blind A1–A8 gate, configuration-specific coverage and independent field outcomes remain open. The following measurements describe the earlier baseline.

## What changed since the audited revision

The local checkout already contained a bounded tool planner, a published assertion graph, a consented episode store and a test-key shop inquiry. The older two-system selector still serves its narrower path. The fixed development assessment now returns 36 correct and two unanswered across 38 questions. The remaining items are A1.A.9 and A6.B.11. That repeatedly used assessment and the fresh workshop probes measure different things. Neither establishes ASE exam performance.

| Workstream | Actual callers and implementation | Evidence and boundary |
| --- | --- | --- |
| Shared cognition | The owner reason route, shop engineering API and admin pilot call the same preparation service in `lib/mechanic-assistant/prepare-shared-inquiry.ts` and metered executor in `lib/enterprise/recovery-agent-runs.ts`. | A known next check can coexist with an explicitly requested unanswered calculation. Immediate safety guidance takes priority in the shop service. Actual local inference selected tools and used a synthetic authorized cause-and-check pair. Shop inference remains scoped to enrolled test credentials. Development-only human approvals never acquire consumer or partner rights. |
| Verification | `scripts/import-educational-chapter.ts --source` invokes `engineering-acquisition.ts` in the mechanic knowledge infrastructure. Preview reads the pinned file. Apply registers the revision and publishes an eligible assertion. | Boost.Units pressure and volume records were published in the isolated database. Each receipt retains the immutable hash, exact macro, locator, allowed channels, scale and independent Math.js check. Independent corroboration, model evaluation, technician and outcome flags remain false. Changed bytes are rejected and opposing evidence quarantines the record. This policy covers dimensionally checked linear definitions. |
| Retrieval | Both reasoning services invoke `knowledge/retrieval.ts`. Tenant, revision, scope, channel and provider permissions constrain the query. Exact DTC and explicit part identifiers require matching endpoints. | Traces separate retrieved IDs/revisions from selected evidence. A local comparison used 71 passages and 20 queries. Exact IDs matched 2/2 identifier requests. Top-one correct across all 20 was 7 for PostgreSQL full-text, 12 for BGE, 8 for reciprocal rank fusion and 10 for fusion with exact IDs first. This measures passage ranking. Shipping embeddings requires measured downstream answer improvement and an acceptable resource budget. |
| Experience and consolidation | `knowledge/diagnostic-experience.ts` handles consented private episodes. `knowledge/procedural-consolidation.ts` and `scripts/consolidate-engineering-experiences.ts` derive an operation and operand units from completed, explicitly opted-in admin lab runs. | Two different observed values, matching evidence revision, reproducible arithmetic and unseen regression operands are required. The candidate and published skill are persisted as graph assertions. The receipt contains only public exercise values and hashed event references. End-user traffic, inferred hypotheses and unverified repairs cannot supply this training input. Withdrawals and expiry apply to private episodes. |
| Adaptive execution | The shared evaluator in `lib/mechanic-assistant/evaluate-provider-trial.ts` supports bounded reasoning, associative selection of related evidence, and a verified procedure. | The local shop used a permitted causal assertion and linked test. The learned pressure and volume operations each resolved new operands through both agents. Reuse rechecks current source and skill status, audience grants and the incoming single-unit request. No procedure authorizes a repair or predicts failure probability. |
| Release validation and licensed adapters | `scripts/mechanic-transfer/application-ablations.ts` exercises the owner and shop services. `scripts/commercial-benchmark-receipt.mjs` runs the service and fitment domain checks. The production-mode build verifies the receipt against its current evaluator, policy and suite sources. | Nine named regression checks cover maintenance and fitment. A synthetic supplier completed registration, normalization, verification, publication, retrieval by each channel, revision, rollback, revocation and exclusion of withdrawn data. The synthetic adapter accepts only disposable loopback databases. No commercial mechanic approval or new supplier contract was created. |

## Measurements

The workshop panel contained 12 original prompts per audience, including one from each A1–A8 area, a pressure follow-up, a separate pressure transfer, repeat-fuse guidance, driveline behavior and urgent brake loss. The same questions were evaluated across all arms. The deterministic grader checks expected answers, including units and specified concepts. It can miss alternative wording and does not independently certify diagnostic safety.

| Mode | Owner correct | Shop correct | Inference calls across both |
| --- | ---: | ---: | ---: |
| Deterministic baseline | 1/12 | 1/12 | 0 |
| Unassisted local model | 3/12 | 3/12 | 24 |
| Shared model and tools | 8/12 | 8/12 | 21 |
| Tools and verified retrieval | 8/12 | 8/12 | 21 |
| Tools, retrieval and adaptive reuse | 8/12 | 8/12 | 19 |

Both adaptive agents answered the torque, pressure, shaft-ratio, hydraulic-force, DC-power, volume-flow and independent conversion questions. Both returned urgent guidance on the brake-loss case. Neither delivered a passing answer on positive camber, evaporator function, repeat fuse failure or the clutch-type differential. Published evidence coverage and its application to open-ended questions remain the primary release gaps. A separately generated two-case panel checked a voltage reading carried into a later current measurement, and a switch from wheel alignment to bench torque. Both agents answered both correctly in the adaptive arm. The workshop panels are now regression sets. Keep it out of future blind grading.

In a separate paired experiment, pressure and volume conversions across both audiences returned four correct answers before consolidation and four after. The first four used four model calls, 1,126 reported input-text tokens and 295 output-text tokens. Their end-to-end times ranged from 1,297 to 1,471 ms. Reuse took 6–14 ms, zero model calls and zero tokens. In the fresh schema, reuse was enabled throughout. Both arms performed two knowledge lookups per answer. Before publication, the skill lookup missed and the model selected the operation. A pending candidate also failed the reuse check. Each answer executed one engineering tool. In both arms the metered provider spend per correct task was $0 locally. The text-token counts exclude hidden schema or provider overhead. Hosted pricing, throughput and latency remain unmeasured.

Separate lifecycle checks also tested publication and rollback, repeated request handling, tenant separation and missing or withdrawn rights. Laboratory user and run fixtures are cleaned up after the tests. The public source and learned skill rows remain in the isolated database. Archived execution receipts retain local identifiers for correlation.

## Reproduction

Use a disposable loopback PostgreSQL database ending in `_e2e` with the development migrations and normal test fixtures. Use the repository's e2e environment guard. For inference, compile `scripts/mechanic-transfer/cognitive-model.swift` on a Mac with FoundationModels available and set `COGNITIVE_LOCAL_MODEL` to that executable. The integration harness intercepts inference locally. No production credential is needed.

- Preview a source with `node --import tsx scripts/import-educational-chapter.ts --source boost-liter`. The controlled importer accepts `--apply` and `--rollback` for eligible revisions.
- An authorized admin can record a public scalar exercise through the existing nonproduction provider-evaluation endpoint using mode `PUBLIC_UNIT_EXERCISE`, an authorized organization, audience and standalone conversion message. The normal idempotency and quota checks apply. The consolidation command takes `PROPOSE` or `PUBLISH`, the lab organization, the assertion ID and the explicitly opted-in run IDs.
- Run the PostgreSQL and actual-inference checks with `node --conditions=react-server --import tsx --test --test-concurrency=1 tests/integration/adaptive-memory.test.ts tests/integration/cognitive-inquiry.test.ts tests/integration/objective-unit-learning.test.ts`.
- Run the workshop comparison with `node --conditions=react-server --import tsx scripts/mechanic-transfer/application-ablations.ts` after the learning integration has published the test skills.
- Run the retrieval comparison with `node --import tsx scripts/mechanic-transfer/bge-retrieval-lab.ts <offline-lab-directory>`. The exact BGE model hash and Transformers.js version are checked by the runner.
- Regenerate domain receipts with `node scripts/commercial-benchmark-receipt.mjs`. The normal test suite and prebuild command reject stale evaluator receipts.

[Workshop answers and telemetry](../examples/mechanic-training/adaptive-implementation/workshop-ablations.json) · [Paired reuse and associative receipts](../examples/mechanic-training/adaptive-implementation/objective-learning.json) · [Follow-up and topic-switch results](../examples/mechanic-training/adaptive-implementation/followups.json) · [Retrieval results](../examples/mechanic-training/adaptive-implementation/retrieval.json) · [Fixed assessment by subject](../examples/mechanic-training/adaptive-implementation/fixed-assessment-summary.json)

## Remaining release evidence

A fresh owner-sealed assessment, broader externally sourced general principles eligible for both audiences, manufacturer-specific applicability and real-world conditionally supported repairs remain unverified. More evidence is needed to decide between lexical and semantic retrieval on actual answers. Source ranking and the four successful conversion holdouts alone cannot establish broad diagnostic competence. Keep live mechanic decisions and Vercel promotion gated.


## Regression verification

The final working checkout passed 1,234 unit tests and its production-mode build. Playwright passed 194 browser tests with the normal rollout configuration. All three remaining Knowledge Studio tests passed with the graph explicitly enabled. The browser checks include supplier fitment through both APIs, session and admin boundaries, and owner interactions at mobile widths. A clean export containing the selected development changes also passed TypeScript and its 983 unit tests. Four PostgreSQL integration tests exercised the actual reasoning services, consent controls and adapter lifecycle. An additional fresh-schema run verified both publications with the procedural lookup enabled from the first inquiry.
