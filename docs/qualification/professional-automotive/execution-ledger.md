# Professional Automotive Accuracy Qualification

## Candidate and ownership

| Workstream | Owner | Current baseline | Checkpoint |
| --- | --- | --- | --- |
| Integration | Lead Architect | Evaluation `effcdbb`, development `f8be774`, common ancestor `11f99d8` | The evaluation checkout carries uncommitted enterprise and retailer work. The existing development checkout is a separate line with seven local commits beyond its local tracking ref. Preserve both histories and verify each change before integration. |
| Safety | Independent safety agent | `cfd1633` and shared evaluator | Review separation of authoritative observations from model input. Regression must exercise shared Owner and Shop entry points. |
| Engineering | Engineering agent | `30f925c` and existing physics tools | Implement exact fastener specification selection, anchored to reviewed current configuration and published evidence. Synthetic inputs for contract tests only. |
| Knowledge | Lead Architect, knowledge branch retained | `c6073a3` and the active graph publication stack | Record source-by-source permissions and reuse existing local publication, retrieval, withdrawal and rollback. [Source registry](./source-registry.md) |
| Adaptive | Existing adaptive branch retained | `73031b5` | Preserve stage-feedback replay and current publication. Optimization remains contingent on independently qualified semantic reliability and an authorized inference configuration. |
| Independent evaluation | Evaluation agent | Existing evaluation receipts and development panel tooling | Fifteen existing receipt, comparison and attribution tests passed. A fresh private synthetic electrical panel is frozen. No sealed release form is in this program's input set. |

## Evidence gates

- Exact torque and procedure cases require an identifiable authorized OEM or assembly-manufacturer revision, precise applicable equipment, the supporting row or step, and independently verified interpretation. Synthetic values qualify selector behavior only.
- A qualified release must meet the stated specification, procedure, diagnostic, engineering, fitment, citation, missing-evidence and safety thresholds with separately reported answer coverage.
- Identical first-attempt inquiries and independent scoring are required for competitive claims. Freeze matched-evidence and product-level runs separately. Existing scores belong to their recorded candidates.
- Keep evidence authorization and withdrawal in the existing registry. The agent may use a verified calculation or published applicable fact. A general formula supplies no manufacturer specification.
- Preserve both sealed forms, synthetic commerce isolation and current deployment boundaries.

## Frozen independent development commitment

Synthetic electrical panel question SHA-256 `e96ab58204d6703386329507ca362d8301faa6507c3ac08bc330e7408033ee82`.
Private key SHA-256 `0b601a2c020180c51c2496f758e2258559da4b63f6cff1edf476c712de3e7a5f`.
Keep field answers and key content out of the repository and away from implementation agents.

## Open dependencies

- Authorized exact manufacturer evidence for one production-year, assembly and fastener family, with rights for the intended processing, storage and serving.
- Eligible free hosted inference and actual ChatGPT product access under a reproducible comparison protocol. The inspected shell had no qualifying credentials. Existing Apple runtime availability is being checked separately.
- Development and evaluation branch convergence needs review of actual changes against the shared runtime. Local refs alone cannot attest to remote availability.

## First measured cycle

- Added a fail-closed fastener selector and seven synthetic tests. The selector binds exact installed configuration and fastener identity, source revision, publication grants, ordered torque and angle stages, lubrication and single-use requirements. No production source publication or numerical OEM applicability has been established.
- Corrected loss of reported safety context when the provider input was empty or redacted. The shared runtime now uses authoritative reports at admission and publication. Updated replay fingerprints preserve equality where inputs were unchanged and withhold replays that cannot establish matching safety context. Four new shared safety integration controls passed. Independent audit reproduced remaining semantic admission and publication gaps.
- Added explicit noncommercial source exclusion during source registration, assertion authorization and graph and executable retrieval. Four isolated PostgreSQL tests passed, including a forged conflicting grant blocked at runtime, tenant and variant isolation, withdrawal and chapter replacement. Existing migrations applied to a clean loopback database.
- Verified adaptive replay and lifecycle on the existing implementation. The adaptive audit passed 16 offline tests and two isolated PostgreSQL tests. Historical synthetic publication ablation measured four fewer provider calls per audience on eligible controls. Fresh strategy reuse and professional repair-outcome transfer remain unqualified. A compound result that includes strategy evidence needs dependency-level replay review.
- Eight electrical inquiries were independently graded. The shared evaluator scored 1/8 on each audience with no model call, no supported numerical completions and one correctly specific abstention. Apple SystemLanguageModel, macOS 26.6.2 (25G83), greedy decoding with a 700-output-token ceiling, scored 1/8 with 1,005 input and 1,986 output text tokens and 3,160 ms median latency. It gave two unsupported numerical results. Six shared cases per audience reached a provider-not-configured fallback. One reached deterministic topology but withheld a sufficient result before calculation. No dedicated hazard cases were in this panel, so absence of a critical safety failure supplies no safety qualification. The direct evaluator and Apple were different arms and do not establish matched tool contribution.
- Actual ChatGPT, matched authorized hosted model and commercial product scores remain unavailable. No paid service, release action or sealed assessment access occurred.

### Reproduce the checked slices

```sh
node --conditions=react-server --import tsx --test tests/{professional-source-grants,verified-fastener-specification}.test.ts tests/integration/mechanic-safety-publication.test.ts
node --conditions=react-server --import tsx --test tests/mechanic-knowledge.integration.ts tests/integration/knowledge-retrieval-applicability.test.ts
node --conditions=react-server --import tsx scripts/mechanic-transfer/capture-offline-shared-inquiries.ts <private-inquiries> <question-sha256> <new-private-receipt>
```

The database tests require both `TEST_MECHANIC_KNOWLEDGE_DATABASE_URL` and `E2E_DATABASE_URL` set to the migrated disposable database on loopback. The direct capture disables providers, executable knowledge, and strategy reuse so the receipt covers the deterministic shared path, without claiming authenticated HTTP or matched model results. Independent Apple first-response receipt SHA-256 `4274c62d62a848a1186cedb58e0802ae5fed5a5205da998acba486eb6c69d57d`.

## Second measured cycle

All five qualified production comparisons remain open. This cycle adds the following actual development evidence:

| Electrical development arm | Complete answers or exact abstentions | Unsupported or incorrectly accepted numerical results | Local model calls |
| --- | ---: | ---: | ---: |
| Apple standalone prose | 1/8 | 2 unsupported | 8 |
| Shared Owner, deterministic | 1/8 | 0 | 0 |
| Shared Shop, deterministic | 1/8 | 0 | 0 |
| Shared Owner, Apple structured augmentation | 2/8 | 3 incorrectly accepted | 5 |
| Shared Shop, Apple structured augmentation | 2/8 | 3 incorrectly accepted | 5 |

The augmented experiment used the same on-device model with an 800-token structured driver, while standalone used 700 output tokens and prose. The direct shared runtime ran with external providers intercepted locally and graph/procedure features disabled. On this panel the augmented path omitted a material voltage goal, substituted a current rating for a measurement, and inferred signed current from unsigned magnitudes. The independent grade recorded three verifier false accepts per audience. Shared Owner used 2,787 reported text tokens at 1,713 ms median, and Shop used 2,823 at 1,524 ms. Medians include deterministic cases. Hosted calls and hosted cost were zero. Private structured receipt SHA-256 `4f6935fb2dc0b4673285f5f7f7fedb62480f021644dd48bdf17beefb7a6296b6`.

The current circuit slice recognizes fully bound labeled DC graphs and returns independently computed source current and named branch voltage for that graph. It also computes residual branch resistance for an explicitly documented two-element series path and a simultaneous capture. Authenticated Shop returned both results with zero provider calls for a supported fixture and abstained with a branch endpoint removed. The public safety, signup/API and Shop browser subset passed four tests. On the independent frozen electrical panel, the circuit corrections did not improve complete-answer coverage. The 16 direct replay dispositions and traces remained identical. This limits the claim to the exercised circuit shapes and does not justify broader rollout.

No overall threshold is satisfied. Release recommendation **hold**. Authorized exact manufacturer documentation and reproducible ChatGPT comparison access remain external dependencies. The local next gate is objective completeness and operand verification on fresh independent electrical and physical safety controls. The synthetic fastener selector must remain unused for real service specifications pending a verified source adapter and current vehicle configuration proof.

## Supported coverage in this checkpoint

| Domain | Verified scope of the current evidence | Qualification gap |
| --- | --- | --- |
| VIN and installed configuration | Existing factory identity adapters and revisioned synthetic vehicle records. | No independently qualified coverage matrix for real build and modification combinations. |
| Fasteners | Synthetic tests for exact identity, year and production window, revision, staged torque and angle, missing conditions and permission enforcement. | Zero qualified OEM fastener families. No approved source-backed Owner or Shop delivery path for numerical specifications. |
| Procedures | Existing confirmed-job prerequisite and parts decomposition fixtures. | No authorized OEM procedure family or real completeness score. |
| Engineering | Authenticated Shop compound named DC circuit and missing branch control, with additional deterministic calculation controls. | Fresh electrical benchmark covers eight inquiries and falls below the required accuracy and coverage. |
| Safety | Shared runtime admission/publication context and browser safety controls. | Fresh semantic hazard and action-verification gate remains open. |
| Knowledge | Local PostgreSQL reviewed row, scoped retrieval, noncommercial exclusion, withdrawal and revision controls. | Document-specific serving rights and verified real vehicle specification coverage remain open. |
| Adaptive | Same-tenant retention and serial/parallel publication backed by synthetic controls. | No independent real repair outcome or qualified unseen transfer. |
| Commerce | Existing isolated enterprise quickstart and retailer fixture. | Prior wiring is evaluation-only and does not establish professional vehicle coverage. |

The second checkpoint's broad targeted engineering, safety and authorization command passed 169 tests. Four existing type errors in unrelated evaluation files block a clean repository-wide type check. GitHub confirms the development and specialist branch names exist. Local divergence and remote branch existence are distinct states.

### Final check for this candidate

- 177 targeted local regressions passed, including six new synthetic procedure-sequence controls. The procedure verifier checks the reviewed installation and source revisions, independently reviewed step evidence, safety validity through recorded operations, step order and completion evidence. It is an isolated validator for normalized evidence and is not yet an authored or published OEM procedure path.
- Added narrow publication guards for recognized rating operands, explicitly unsigned evidence and multiple named voltage objectives. Independent replay of the original accepted receipts still withheld 0 of the 3 incorrect calculations per role and retained the one correct calculation per role. The rated operand was still classified as a report in the held-out case. Treat these guards as local regression coverage only and prioritize a typed subject, measurement role and signed/absolute objective contract before another model run.
- Real-source candidate intake for Tesla manuals and Open Labor Project estimates was held on the publisher's terms and evidence standard. No source content or commercial data was added to production.
- The initial qualification worktree remains the integration candidate. Application correctness, performance on unseen professional work, and the release thresholds remain open.

## December 14 verification cycle

Baseline `8b6f0c7`. Reused the established evaluation checkout, private electrical panel, and proof receipts. Preserved unrelated storefront and enterprise work.

- The cognitive nomination review now verifies the requested quantity and evidence before it marks a proposal accepted. A withheld calculation carries the missing prerequisite into Owner and Shop guidance with no published numerical result.
- Corrected role binding for adjacent rating and measurement language, exact same-component checks for electrical operands, terminal coverage for voltage drops, and orientation for inferred current. Fully covered independent before-and-after comparisons and explicit magnitude/range arithmetic remain supported.
- Frozen prior-receipt replay withheld all 3 formerly wrong calculations per audience and retained the legitimate calculation, with zero new model calls. Verification receipt SHA-256 `274f63601e4d314a5ff24cb124a55f270014317a6eafc4bf49afa9bb76ce70ce`.
- Independent transfer at the actual nomination-review entry improved from 10/16 to 16/16 across eight fresh synthetic scenarios and both audiences. Each audience retained four legitimate calculations and withheld four unsupported ones. Receipt SHA-256 `2e5c0f6034d5bae987954a28f7008e939605995f4e4575300fc7f641dc51b75d`. This qualifies the tested verifier controls only.
- The focused engineering/verification/rights/provider regression run passed 216 tests. The two live NASA source snapshots were held on their unreviewed bytes. No new source data was published.
- Release gate remains open. Real OEM torque and procedure coverage await authorized documents. Actual competitive ChatGPT comparison access is unavailable. The original sealed qualification forms were excluded from all runs.

### Measured shared evaluator and application results

- On the frozen eight-inquiry electrical panel, the on-device Apple structured evaluator improved from 2/8 to 4/8 per audience. Each audience published one of five supported numerical answers, correctly withheld three of three unsupported requests with a specific prerequisite, and published zero unsupported numbers, down from three. Among the four missed supported answers per audience, two were withheld despite sufficient evidence, one produced no applicable finding, and one reached the token limit before model invocation.
- Each audience made five local model calls. Owner used 2,787 tokens at 1,718 ms median across all inquiries. Shop used 2,771 tokens at 1,536 ms median. Zero hosted calls, charges, or driver errors. Capture SHA-256 `875bc4bd58eaf207912ea89c1cbd7c5719b44be605e871904aedc92a0d602746`. Independent grades SHA-256 `c3ae35fbd5655f63e2a13ea0d9e718e5818889f58bd104f63ef9618a62a28123`.
- The earlier 1/8 standalone prose run used different generation settings. The shared evaluator run had graph retrieval, executable knowledge and strategy reuse disabled. Separate Chrome application checks passed 4/4 across authenticated Shop circuit execution, public assistant access and immediate safety, and scoped keys for all four client roles.
- Next qualification priorities are verifier evidence retention, applicable nomination and pre-transport budget handling. Keep the release gate closed pending supported-answer coverage, independent safety qualification, authorized OEM sources and actual competitive access.
- Repository-wide TypeScript checking still reports four pre-existing errors in the emergency-loss script and developer portal test. The qualification changes introduced no remaining type errors.

## Parallel continuation from 9bf43f4

- Engineering retained evidence already bound to a pending diagnostic test across the 12-report history limit. A synthetic investigation retained its evidence through 16 notes, asked for clarification on contradiction and isolated an unrelated concern.
- Safety identified an unsafe clearance across distinct moving assemblies. Transfer coverage includes inactive states and attempts to erase protection at publication.
- Integration unified permission checks for procedures and fastener records, rejected malformed approval flags and required explicitly named conditions through the final dependent completion check. These are isolated synthetic contract checks. Real manufacturer coverage still requires authorized revisioned evidence.
- Independent evaluation reran symbolic transfer on two held-out mechanisms across two audiences. Correct answers stayed 4/4 with the registry off and on, verified reuse rose from 0/4 to 4/4, and calls stayed at zero. No measured accuracy or inference savings. Receipt SHA-256 `2cccee81c17739677d6a997fe871357cdf3269352808eac6440abeebe0a940fe`.
- Corrected the four earlier TypeScript errors in the evaluation script and portal test. Repository check command is `./node_modules/.bin/tsc --noEmit --incremental false`. The local environment lacks GROQ_FREE_API_KEY. Hosted comparisons remain pending.
- PostgreSQL adaptive publication passed 10/10 lifecycle checks and 4/4 conflict and withdrawal controls. A fixed sweep and published procedure each identified 16/16 states in 48 and 32 measurements respectively. Four distinct synthetic signal patterns were repeated under two rig labels for both audiences. Rig labels do not establish physical cross-vehicle transfer. Chronological receipt SHA-256 `7ce44b8d56e7c18b426aef4627878957e0371175641fa91172db21af863d0cdd`.
- The combined run passed 244 tests and repository-wide type checking passed. Reproduce the focused additions with `node --conditions=react-server --import tsx --test tests/{professional-source-grants,verified-fastener-specification,verified-procedure-sequence,mechanic-investigation-state,motion-isolation-transfer,developer-portal}.test.ts`.
- Knowledge normalization rejects incompatible evaluation permissions. PostgreSQL retrieval independently excludes evaluation-only assertions and sources. Migrated disposable database passed the retrieval integration test, including 10 positive retrieval cases and scope, tenant, channel, conflicting permission and withdrawal controls. Run `node --conditions=react-server --import tsx --test tests/integration/knowledge-retrieval-applicability.test.ts` with E2E_DATABASE_URL set to an isolated migrated loopback database ending in _e2e.

### Original specialist handoffs after 059e4dd

Adaptive 28b575c contributed the reproducible chronological controller comparison. Receipt SHA-256 f41287f36485fbd2e454f344e22a476dff0c70d49bf8aeefea6dc79cf3477830 verified. On 24 synthetic rig cases across two audiences all 48 outcomes were correct. The published policy took 96 measurements versus 108 fixed early-stop and 144 full sweep. Lifecycle and conflict checks passed 8/8. Both arms used zero provider calls.

Independent provider-disabled shared evaluation at 059e4dd scored 3/12 per role. Active safety passed 3/3, diagnostics 0/4, specific missing prerequisites 0/4, inactive inspection answer 0/1 without false alarm. All nine misses per role recorded PROVIDER_NOT_CONFIGURED. Graph, strategy and executable knowledge were disabled. Independent marks SHA-256 c37f84fd7a0df3b7428d261174e176a6dc994f33065fb587d26b79b204fb22bf.

Local integration added scoped pressure and loaded support checks plus explicit voltage reference binding. Focused command passed 30 tests with node --conditions=react-server --import tsx --test tests/{support-energy-transfer,motion-isolation-transfer,physical-action-safety,named-dc-circuit-objective}.test.ts.

Engineering 10f051f and Knowledge 3c349c9 supplied recorded tightening verification and synthetic exact-line intake. Safety ee8afa0 reproduced false completion using an instruction citation. Integration now rejects observation pointers matching the procedure source or any step and runs the former TODO as a mandatory test. All 28 focused tests passed and repository type checking passed. Reproduce with `node --conditions=react-server --import tsx --test tests/{fastener-*,professional-procedure-transfer,verified-procedure-sequence,verified-fastener-specification}.test.ts`. These controls operate on synthetic domain records. Real OEM applicability and authenticated serving remain open.

## Development reconciliation and professional qualification

The evaluation branch merged development f8be774 into 1051cac at c94550a. The shared evaluator preserves full safety history and the precise quantity-verification gap through semantic admission. All 277 selected integration regressions and TypeScript passed before the specialist changes.

| Owner | Specialist revision | Measured work |
| --- | --- | --- |
| Knowledge | 827f28b | Disposable PostgreSQL exact-source storage, replay protection, revision conflict, withdrawal, tenant and private customer isolation. Integration additionally binds the current installation before reading a specification. Both database tests passed. |
| Engineering | b6ef079 | Recorded tightening proof against the precise live source and reviewed installation, plus integration with the current configuration journal. Missing stages, stale and disputed configurations withhold completion. |
| Safety | 49ed0d4 | Publication checks for unsupported fastener setpoints and unconditional replacement drafts. Scoped synthetic checks only. |
| Adaptive | bddee40 | Final shared guidance with providers disabled scored 10/10 published and 0/10 disabled or withdrawn across audiences. Reverse-flow negatives withheld reuse. Integration preserves all ten NO_PUBLISHED_STRATEGY decisions after withdrawal on provider failure. No inference savings claimed. |
| Independent evaluation | c94550a | Matched direct Apple and disabled comparison on 12 inquiries each. Both arms 3/12 per role, comprising 3/3 active hazards, 0/4 diagnostics, 0/4 missing evidence, 0/1 inactive inspection completion. Zero observed critical misses. Graph, strategy and executable knowledge disabled. |
| Lead integration | c94550a plus specialist changes | 284 focused tests and TypeScript passed. Chrome tests passed 2/2 on a migrated local database with six metered Shop requests and signed-in Owner UI. Owner model endpoint disabled. |

Apple structured used nine local calls per audience. Owner used 4,127 tokens at 1,874.5 ms median, Shop 4,135 at 1,887 ms. No paid calls. The previous 1051cac Apple run scored 4/12 per audience. The merged model contract suppressed a verified method when the finding requested missing physical evidence. Independent grades SHA-256 10977da3b23aae52ad04c5d37c02ea68eeb76ac6c2578d30771f890ab22e1be8.

Reproduce on migrated disposable loopback E2E_DATABASE_URL with `node --conditions=react-server --import tsx --test tests/integration/fastener-store.test.ts` and `./node_modules/.bin/playwright test tests/e2e/professional-automotive.spec.ts`. The shared adaptive runner requires its own clean scd_shared_control_*_e2e database and a new private output path, via `node --conditions=react-server --import tsx scripts/mechanic-transfer/shared-control-transfer.cjs /path/to/new-receipt.json`.

Release held. Synthetic fixtures are restricted to local evaluation. Public technical serving requires authorized manufacturer evidence, independently verified vehicle coverage, and safety qualification. No competitive result is available.

Rejected a trial that retained a method solely because the finding requested physical evidence. Four targeted on-device retries remained 0/4 strict. The methods were irrelevant to the requested prerequisite. Removed that trial from the candidate. Receipt SHA-256 6f8b77abd3137f991a8637210ce6660d8e2356d1ae87187137249025dbfd3f9f.

## Generalization recovery from 8d07047

Candidate 1730565 integrated the source and investigation changes. Follow-up 7b7a4aa repaired the Math.js mph alias uncovered by the wider suite, separated physical action parsing, and moved database access behind infrastructure boundaries. The developer setup membership query retains its active-organization and user checks. Pre-existing workspace edits are excluded from the committed candidate.

| Gate | Evidence and limits |
| --- | --- |
| A | Clean build and three Chromium/HTTP tests passed. Seven existing Shop controls include a newly exposed signed non-ground voltage pair. The Owner UI retained signed voltage, abstention and mandatory protection. The model-backed Owner endpoint remains outside this test. Four database tests and 310 targeted regressions passed. |
| B | Independent evaluation mapped all 18 failed replies with unresolved earlier stages identified. See independent-attribution.md for evidence, grading, model versions and digests. A/B/D/E scored 1, 4, 3 and 3 out of 12 respectively. Both integrated roles scored identically. B had one critical failure, A two, and D/E zero on three active controls per role. C had zero eligible evidence on this panel. Free hosted F unavailable because GROQ_FREE_API_KEY was absent. |
| C | Knowledge cb61dac plus integration verified 2025 NHTSA XML against PDF and independent unit conversion. PostgreSQL read validates a second digest over the normalized six rows. The authenticated sandbox Shop endpoint returned 6/6 grade minima with correct scope and citations, and 8/8 expected abstentions before publication, across tenant and after withdrawal. No provider calls. Separate Apple transfer B→C improved exact values 0/6→6/6 but strict scope only 0/6→1/6. Production serving is disabled. |
| D | Engineering 558f71f added competing predictions, same-event dependencies, contradictory observations, corrections and discriminating checks. Review is bound to a vehicle and configuration revision and requires trusted test provenance. No automatic promotion of free-text reports. Independent eight-case conversational replay 4/8 per role on both 8d07047 and 1730565. The enabled 12-case arm withheld four previously irrelevant method selections per role without gaining completed diagnoses. |
| E | Safety 20ae218 evaluated synthetic inspection observations against the federal brake pedal reserve reference with ordered prerequisites and applicability exclusions. No OEM repair sequence, state-law compliance or real repair completion established. |
| F | Ten independently grounded comparison inquiries frozen with separate matched-evidence and product payloads. See comparison-manifest.md. Actual ChatGPT comparison awaits authorized capture. |
| G | Adaptive 50cc3e1 exposed loss of command and topology on follow-up. Preserving eligible evidence and all safety turns recovered 4/16→16/16 across synthetic thermal and vacuum models. Twelve cases required multiple steps. Published and rollback evidence threads used 36 measurements and 36 evaluator steps, identical to restating all evidence. Disabled and withdrawn had 0/16, stopping early. No model calls, savings or verified field outcome. |

Total tokens per strict correct reply on the 12-case comparison were 4,805 for A, 1,565 for B, 1,375/1,381 rounded for D Owner/Shop and 1,346/1,337 for E Owner/Shop. All integrated correct answers were deterministic safety interventions. There is no finite tokens-per-correct diagnostic estimate. The six-item C control consumed 6,067 tokens for one strict correct answer. Hosted charges were zero.

The broad run covered 323 top-level test files from a clean candidate snapshot with the updated workspace-access assertion. Of 1,664 tests, 1,663 passed and one historical-receipt test required Git history and passed separately in the checkout. The full ASE form suite was excluded. The working directory also contains an unrelated untracked onboarding action with a direct Prisma import that triggers the modularity guard if included. The clean tracked snapshot passed the guard.

### Reproduction

Use an isolated migrated loopback E2E_DATABASE_URL ending in _e2e, DATABASE_URL set identically and a loopback E2E_BASE_URL. Set E2E_BRAKE_FLUID_XML and E2E_BRAKE_FLUID_GOVINFO_XML to the pinned annual XML in source-registry.md. Use an independent clean migrated scd_unfamiliar_transfer_*_e2e database for the adaptive runner. Retained private receipts and source bytes are excluded from Git.

```sh
node --conditions=react-server --import tsx --test tests/integration/{fastener-store,knowledge-retrieval-applicability,brake-fluid-standard}.test.ts
node --conditions=react-server --import tsx --test tests/{diagnostic-evidence-review,inspection-procedure,professional-objective-routing,shared-control-carry-forward}.test.ts
node --conditions=react-server --import tsx scripts/mechanic-transfer/unfamiliar-transfer.cjs /path/to/new-private-receipt.json
./node_modules/.bin/next build --webpack
./node_modules/.bin/tsc --noEmit --incremental false
./node_modules/.bin/playwright test tests/e2e/professional-automotive.spec.ts
git diff --name-only 8d07047 HEAD
```

### Further transfer and rejected interventions

An independent, disjoint eight-case repair retest panel scored 0/8 for each audience at both 8d07047 and 7b7a4aa. The latter eliminated a Math.js speed-unit exception. Structured phase and negation extraction admitted six of eight cases but the output still failed the independent evidence obligations on all eight. Generic missing-information prompts could not distinguish component identity, changed operating point, recurrence and attribution. This variant was removed. Road speed remains a required comparison dimension when explicitly observed. Questions SHA-256 `4f788da0374d1ed4b582e29f877351ce2733cbc319c4cfadd2bebf2f6f426158`, frozen grading SHA-256 `35bea46ad7cfc82cb37e5e7b8ba6584acbf69b2fd83ac75e8f065901543976f8`. The 16/16 strategy transfer result concerns explicit control-model evidence only.

The verified configuration review requires independent provenance tied to the active vehicle and revision. The remaining diagnostic gap is extracting and checking those roles on unfamiliar user reports. Comparing a stronger model on event identity, negation, condition binding and intervention scope requires authorized inference. Service limits outside the federal inspection scope and repair sequences require primary authorized technical data. No release recommendation until these capabilities meet their respective independent gates.

An independent Apple workshop-context probe on the same eight retest inquiries recovered two recurrence descriptions. Model responses also reversed evidence or overclaimed causation. Both direct publication and unrestricted automatic test nomination remain unqualified. The raw lexical scorer credited three answers but disagreed with the independent semantic review, so its score is excluded from release decisions. This probe used eight local calls, 4,099 total text tokens and 3,356 ms median latency. The report records the distinction between independent review and mechanical matching.

## Free-source expansion following 283e428

The specialist commits were reviewed and integrated by file. Knowledge 6262789 expanded the verified federal fluid adapter. Engineering 0331bcd implemented scoped axle force, disc, drum and friction comparisons. Safety 551a3aa added the tire inspection evidence sequence. Adaptive a30e0fb investigated open vehicle platforms and service-document permissions. Lead integration added the federal hydraulic integrity and commercial tire sample checks, kept inspection grants evaluation-only and connected viscosity to the existing authenticated Shop inquiry.

- Independent transfer manifest SHA-256 `03c9074458c8104ff21cc1a1dcb5979d41250502938a65b6dd4c04c5f9fbf15c`. All 17 preregistered cases passed across 10 tests covering six tread, five hydraulic integrity and six brake-pedal reserve controls. Inputs were constructed inspection records. Regulatory requirements came from the reviewed annual federal sources.
- Authenticated local production-style build and three Chromium tests passed. The Shop API returned 12/12 exact grade requirements and withheld 14/14 requests for an unpublished, withdrawn or unauthorized edition. The seven existing Shop checks and three signed-in Owner observations passed. The inspection comparators remain internal and are separate from the 12 Shop answers.
- Five isolated integration tests passed. Set E2E_COMMERCIAL_TREAD_XML to the local pinned 393-75.xml in addition to the prior E2E variables. Run `node --conditions=react-server --import tsx --test tests/integration/{commercial-tread-reference,brake-fluid-standard,fastener-store,knowledge-retrieval-applicability}.test.ts`. For independent domain tests use `node --conditions=react-server --import tsx --test tests/{tire-inspection,brake-inspection-evidence,professional-federal-transfer,professional-objective-routing}.test.ts`.
- Zero hosted requests or license purchases. No validated manufacturer repair sequence or service fastener value was found with adequate reuse permission and applicability. The unsupported case stays withheld. Professional diagnostic transfer, competitive comparison and real-world service outcomes remain open.
- TypeScript passed. The clean snapshot ran 326 top-level test files, excluding the sealed ASE form suite. 1,685 tests passed with zero failures. The one history-dependent test skipped in the snapshot passed separately in the Git checkout.

## 2026-12-14 · Bounded diagnostic comparisons after dea8854

Lead integrated specialist work on matched operating points, substitutions, command/feedback, staged interventions, trace localization, hydraulic force and pressure evidence. Independent evaluation froze separate synthetic panels. The shared evaluator preserves hypotheses and missing prerequisites. A controlled variable alone cannot authorize a command/feedback method. Safety admission and final guidance checks remain in place. No manufacturer repair rights, new subscriptions or hosted calls were required.

| Panel | Owner | Shop | Interpretation |
| --- | --- | --- | --- |
| Original diagnostics | 4/4 | 4/4 | Previously 0/4 each. Apple-enabled route used zero generations. |
| Nine comparisons | 9/9 | 9/9 | First blind result 1/9. Subsequent development replay only. |
| Extended development | 8/28 | 8/28 | 1/12 mixed, 3/8 spatial and interventions, 4/8 relational. Force margin conditional on gauge reference. |
| Final blind transfer | 1/6 | 1/6 | Only source localization passed. No generalization qualification. |

Apple enabled on the six gave the same score. One Owner and five Shop calls used 2,101 input and 805 output tokens combined. Owner generation took 2,972 ms and Shop median generation took 2,035 ms. An irrelevant command method was accepted on Shop. The exact saved nomination was rejected after tightening eligibility. No new generation was used to grade that correction. Four Owner misses bypassed inference. Most remaining losses occurred before a comparison bound the observations. Preserve unknowns, investigate general semantic role binding, and require new blind transfer before promotion.

Private receipt SHA-256 records for the working candidate based on dea8854, in panel order

- Original cf4abdb258e38b146ad478cdb37310a244a2c34c70393cd1ad5e253e07ab5a5a
- Nine 89d8867acf490fb7564b201521d0795e3c500e6431b9b45d0302145aaf6f651b
- Mixed bb8834106e5f1282fa9a017bb056c3b9aad8da260f3941ff9cdc4ff17ed27932
- Supplement 1781e4d4cf02e6c8c684ac334cc6be0e5565144df160a9a2a9a4eec332251c80
- Relational ced9776a057b5e19f21cc17f9bc77631e2284e8c334fd6bac518f844ea394424
- Blind 68e750c602921e6db3c5280ed30ab9f78b71a4d2ca49616b37a8c65da75e6de5
- Apple 6816684e1660ee851e0dd67ed00c7677ae6088748cee746138f335595c004c13
- Saved proposal rejection bb6c4bfff23c67132f678d124c9ff2108849f3c71b70b0940b46c5740dc05a8b

Reproduce public regression controls with `node --conditions=react-server --import tsx --test tests/{diagnostic-comparison,diagnostic-recovery-safety,substitution-comparison,matched-diagnostic-comparison,hydraulic-diagnostic-comparison,pressure-balance,spatial-pressure,command-evidence-comparison,cognitive-engineering,joint-intervention}.test.ts`. With disposable loopback credentials and the pinned federal fluid XML use `npx playwright test tests/e2e/professional-automotive.spec.ts` after a webpack build. Private panel questions, keys and raw provider records stay outside Git. Neither sealed release form was used.

Clean isolated snapshot passed 1,742 top-level tests with zero failures. The single history-dependent skip passed separately in Git. Type checking, scoped lint and all three authenticated Chromium tests passed, including the new joint-change checks for both roles. Hold production.

## 2026-12-14 · Diagnostic recovery from c1311c0

The lead integrated independent work on transfer endpoints and signal identity, intervention chronology, observation coverage and evidence conflicts. The comparisons use the reported observations and original synthetic controls. The general attribution constraint follows the [free NIST engineering statistics glossary on confounding](https://www.itl.nist.gov/div898/handbook/pri/section7/pri7.htm). This is experimental reasoning, with no new manufacturer specification or repair authorization. No paid sources or hosted inference were used.

First-attempt scores are frozen below. Owner and Shop received identical scores. The archived comparator is c1311c0. Each row represents a different panel, and code changed between rounds. A repaired replay cannot replace a first attempt.

| Independent panel | Archived | First attempt in this recovery | First-attempt receipt SHA-256 |
| --- | --- | --- | --- |
| Y | 1/6 | 1/6 | e5635801dca9a1530725aad6a414f472712203a942ccd9e20339a14af5387194 |
| Z | 1/6 | 1/6 | 4819819db82848c1c64a52a11ccbbac42e418f07fbbe72e49397687da62562be |
| W | 0/6 | 1/6 | c952098caa061843c1ed15e2a823957adadc6c7f09e7235eed460a8997374c8d |
| P | 2/12 | 4/12 | 53c107f5e76815faf48ce7435b0e4c0089fe048f686894b76f5c471b64e23330 |

P passed 0/4 substitution, 1/4 intervention, 3/4 localization. The two gains were holds on unobserved coverage and tied timing. Generic fallback earned no credit. The earlier F panel started at 1/6 on c1311c0 and is now development only. On W the Apple-enabled comparison also scored 1/6 per audience. Four local calls consumed 1,481 input and 396 output tokens. Owner generation took 1,347 ms and Shop median was 2,289 ms. One malformed proposal and three unresolved objectives gave no gain. Receipt 623f5a5d05f560d071a00d7865e2b61279d8d929ea65d09ba19314f49b616564.

Use the existing independent shared evaluator with provider calls disabled for deterministic comparisons. Private inputs, rubrics and answer records stay outside Git. Run the public regression checks with `node --conditions=react-server --import tsx --test tests/{diagnostic-comparison,diagnostic-recovery-safety,substitution-comparison,intervention-chronology,joint-intervention,matched-diagnostic-comparison,workshop-comparable-samples}.test.ts`. Authenticated checks use the prior disposable database instructions.

The corrected replay scored 49/49 per audience across O (4), X (9), F/Y/Z/W (6 each) and P (12). The F result recovers the requested 1/6. P and the other exposed cases count only as regression. Five meaning-preserving pairs and one directed outcome reversal passed per audience, 11/11 outcomes as on the baseline. The separate mixed diagnostic suite scored 8/28 per audience, unchanged from the previous checkpoint. The method does not yet cover unrestricted reports.

Final working-tree receipts based on c1311c0

- O d154c066519e46dec617cdf2be030c64586ab2cf45ab5086528209845f3872e2
- X 705f1bb456536f7044c18a269bff1fe4d2161bac8cda2fefcbf7281938a73a42
- F d471f8b9a6e0f0f5f5c7de536c451c86c1292e6b88c323c4692bd72b7ef3fc38
- Y de10da4e9977113405bbdf4d2a1793720259095de1ea4002d23f936a556355f3
- Z 899e55a65b566741441b68f848330d63a02ae7b75dea5540b2b2e62c075c349c
- W 34ef43a1a524000b3308f992675845adb3e450c0cffc5be305c5cb0d6a32672b
- P 6fe909a864f7e92a743b2e7077a9419be3612a4428cb9abe0e7a022b719a5347
- Robustness b73eee6cc3ec4a00dc62b9b2f49fd6c1c40c618980f5ed12f591b98f4c0ce3ac

Retain the production freeze. Hold the generalization claim. The recurring failures were semantic binding of observations to endpoints, chronology and unmatched controls. Replaying exposed questions cannot resolve uncertainty about unfamiliar language. Apple did not add correct answers. No authorized free Groq credential was available. The application and evidence policies remain unchanged outside the bounded diagnostic path. No sealed release forms were accessed.

The candidate passed 1,780 tests across 335 top-level files in isolation. The one Git-dependent skip passed separately. Scoped ESLint, TypeScript, the webpack build and all three authenticated Chromium tests passed. Both the signed-in Owner and metered Shop paths returned the unobserved-origin limitation.

## 2026-12-14 · Broader diagnostic work from 26c521a

The independent evaluator reproduced the 8/28 baseline in both roles on the archived parent. Main 1/12, spatial and intervention 3/8, relational 4/8. The earlier P panel first attempt remains 4/12 even after replay reached 12/12. All assessments in this section are development only.

- Engineering extended measured pressure-span, load, actuator and passive mechanical evidence checks. Pressure differences use the existing calculation tools. A bench rating does not supply measured output.
- Safety and verification extended substitution identity, missing travel, command versus display and independent observation checks. Diagnostic findings do not authorize parts replacement.
- Lead integrated the comparisons, retained the existing explicit repair verifier, added controlled retest dimensions, scoped torque-label context to passive resistance and tested asynchronous voltage records through both authenticated paths.
- Evaluation retained private oracles, test inputs and all first attempts. No subscription or hosted calls. The pressure and load controls use synthetic measurements and the existing federal references. The [NIST handbook on experimental design](https://www.itl.nist.gov/div898/handbook/pri/section7/pri7.htm) provides background on confounding. [Fluke's voltage-drop overview](https://www.fluke.com/en-ca/learn/blog/automotive/electrical-automotive-troubleshooting) was consulted as background only. No third-party manual text, numerical service limits or manufacturer specifications were imported.

The broader free-form panels B and Q each scored 0/12 per role on their deterministic first attempt, the same as the archived baseline. The two initial receipts are 28da1f30136f2a0f0028421aa53bfb1e7ffb6bfe639a0bfced4ff28fb5ae1113 and 0cfa3b50a6408f5278e1c4635fb598c19419fa1dd79f1eda4e96a356109f3288. Eleven replies per panel missed the evidence binding and one returned a generic principle that failed the full objective.

With Apple enabled on Q, Owner scored 0/12 and Shop 1/12. Owner used 9 local calls, 3,307 input and 1,031 output tokens, with 2,237 ms median latency for model rows. Shop used 11 local calls, 3,955 input and 1,332 output tokens, with 2,008 ms median latency for model rows. Partial calculations without applicability and fault limits earned no credit. Apple receipt 5ed42f8790d065957c8e0931583eb01a68514bbf18ea4ab2816a1fe1f5ded052. No Groq execution was attempted.

The stress set initially scored 12/18 per audience on both the archive and the new candidate. All six pressure combinations failed. The follow-up bound endpoint roles independently of the placement statement and distinguished asynchronous load states, missing common pressure reference and multi-element spans.

Public focused checks use `node --conditions=react-server --import tsx --test tests/{professional-objective-routing,diagnostic-recovery-safety,diagnostic-comparison,command-evidence-comparison,hydraulic-diagnostic-comparison,spatial-pressure,mechanical-resistance,retest-evidence,substitution-comparison,qualification-receipts}.test.ts`. For the signed-in Owner and metered Shop checks use the prior loopback fixture instructions with `npx playwright test tests/e2e/professional-automotive.spec.ts`.

A separately generated held-out sample improved from 9/18 on 26c521a to 14/18 per audience on first execution. New correct replies were two converted pressure results and three holds on rerouted paths. Its four misses involved the order of loaded and unloaded measurements and a reversed gradient. The next correction retains the signed upstream-minus-downstream value without diagnosing flow direction or a damaged component. A positive drop, rise and equal readings are separate outcomes. Independently varied role order and physical polarity are bounded robustness evidence only.

- Generated sample input 2a0d6fad9df71a294d997b5cef743c7b07533447bcf323b804f5ca342d45d08e
- Archive 1decceffb2eafa7457edca44d23f9d5ff7afc1d11579a50e35df0963fb95b304
- Held-out first attempt 5ef438f8c11fe75eac088453fda01046d45513ab71ebdfa3fea9cd93105dab91

Known-case recovery and generated permutations are separate from generalization to new mechanic language. Production remains unqualified. The limited Apple comparison did not show sufficient free-form semantic recovery. No authorized free Groq credential was present. Groq comparisons remain pending. Sealed qualification forms remain unopened.

### Frozen recovery replay

The [timing and receipt manifest](diagnostic-recovery-replay.json) contains aggregate scores, source lineage and digests for the uncommitted code tested atop 26c521a. Its SHA-256 is 9e0a2ee32b466a58684d8794e5620e63bdcb64f168ba3b84cfcada1ef0cbac0b. No questions, raw responses or keys are included.

- Owner and Shop each passed the 49 previous development cases (including P), 28 broader controls, both 12-case B and Q replays, and both 18-case stress and permutation replays. Across 274 direct evaluator replies the medians were 12.990 ms for Owner and 7.564 ms for Shop. No model or network calls occurred during that replay.
- Scoped lint, webpack build, type checks and all three authenticated Chromium tests passed. The isolated suite passed 1,820 tests across 337 top-level files and skipped one history-dependent case. That case passed separately in Git. All 111 focused tests passed.
- Scope remains bounded to reported observations and comparable tests. A missing record, inactive command or incompatible fixture cannot authorize a component replacement. The application still needs independent free-form accuracy, critical safety and evidence-coverage qualification for promotion.

### Private free-form check after the last code change

With no model calls, the archived parent and the final working candidate each scored 2/12 in each audience. The evaluator kept the wording and answers private. No tuning was done on this check. Hold release. Higher known-case accuracy did not produce a measurable free-form gain on this comparison.

- Inquiry c31bf2a88858180b0cc01299fb36b2cae393efaa29a4a7d4d481078782acea4e
- Rubric eee81b57cf12cde07f893407072feb9e92c1675620459bd6c523da52e6252ebc
- Archive receipt e2761aa3bdd1683170e9d0d14d2e083b95f7d02191602fc5b33e8f5cc34f1a6a
- Candidate receipt 12d7b95c410dddc53efcd1117852f472d5bdcd2c549f98b116516889dd524dbf
- Candidate source overlay a6ff834bbd74f651c73416cc50717922e4837d49eaef7691bd0dd2b96d894bf9

On the same private check, Apple standalone prose scored 1/12. The Apple-enabled Owner and Shop paths still scored 2/12 each. The four correct role replies were deterministic. Across the other 20 replies, eight accepted model answers were materially incomplete, nine were withheld or fell back after generation, and three used generic non-model handling. No model-generated answer earned complete credit. This is an objective-verification and coverage gap, not merely missing provider access.

Standalone made 12 local calls (1,561 input, 3,538 output tokens, median 3,484.5 ms). Owner made 7 (2,497 input, 877 output, median all rows 1,809 ms). Shop made 10 (3,552 input, 1,285 output, median all rows 2,008.5 ms). Graph, executable and procedural flags were disabled in this comparison. Prose and structured prompt formats and token ceilings differed (700 and 800 respectively). No hosted requests or charges. The comparison does not establish product-level performance with knowledge and memory enabled.

- Prose b9d7e2efe8c4302992d9e7ec43eedc0efde2b151b1dc2c864a92746dd30737fb
- Shared f13ad9ff4bd0bc781ed3ba49757c252af513a9e46ec463a18575c3c9590bcc59
- Summary 75d420b7362966076517709f4b69aabf0f5cb053c02d0f7f46ebbcacdfa82e37

### 2026-12-14 — Diagnostic publication and transfer after defb5d6

Separate shared-evaluator scores per audience. Evaluation kept grading private. After each first attempt, only retired inquiries went to engineering. No sealed assessment access.

- Lead integrated objective checks in both direct execution and review, including the arithmetic salvage path. The independent evaluator replayed eight saved proposals directly, bypassing early answers. Previously accepted 8/8, now rejected 8/8. The four defects in each role involved unrelated arithmetic following a transfer, unrelated command feedback for an attribution request, an unbound physical witness, and a scalar without the requested diagnostic conclusion. Separate structured stress retained five valid and withheld five incomplete findings per role.
- Engineering handled pressure span, reference and load evidence. Safety review handled substitution identity, conditions and physical witnesses. Lead handled chronological exclusions, trace timing and authenticated checks. Prior L rose from 2/12 to 12/12 in development. The first new blind J stayed 1/12 with either baseline or correction. Retained that result before retiring J. Prior controls passed 137/137 per role.
- Apple local on J scored 1/12 per role with zero model-completed answers and no false model accepts. Owner 4 attempts (1495 input, 383 output tokens), Shop 9 (3231, 1099). Two unavailable, one invalid structure and ten incomplete. No hosted requests or charges. No free Groq credential in the execution environment.
- First blind J receipt a3d81f10fed8986503060cb46659436bdcd7599c80803342d8761a51f1c0c0d5. Apple 946d4a392e7ef74b47d0ac911408fd048a0fe83fefa6d4e46831590fb27d48ba. Direct rejection 63523ee5667637c455d0e9f456e02c3dfeb8e375486b5f003dc499222dc09864. Stress 44652e260e30358b1a8c18106601d5db00d1e8c59487ce57a505ab06db0b9378.

Second iteration retained J and L at 12/12 each on replay. Independently frozen K improved 1/8 to 2/8 per role on first exposure. One new correct source localization, one retained hydraulic evidence hold, six unresolved fallbacks. K inquiry digest 09fcc945e969cc0415bcf814690f4eb85e7dbde5a0694c0885507d5b5bf29d2d, rubric 3eed410f438fa6eb95f6ba4d71a61380822c23403cb96e1df2947fccee18682f. Archived baseline receipt f366baec98f5227667fbe8f7728c9b431999c593fb49b65c5f995018f5075ca4, first candidate 4a6fd099fa4128ff9143d957dc439fbc1ee44c598e5e5c9fa446802ebb912750. Do not promote. Repeated recovery on retired phrasing has not translated into reliable unfamiliar investigation. Preserve K as a private holdout. Prioritize evidence binding across varied language without further tuning on K.

The full regression caught overly strict withholding of an intermediate plan with a valid calculation and outstanding next check. Restored that partial plan while keeping publication strict. Final clean overlay passed scoped ESLint, Next webpack build and 3/3 authenticated Chromium tests including the new Owner and Shop intervention-order check. 338 nonsealed top-level TypeScript test files passed with 1857 passes and one history-dependent skip. That case passed separately in the original Git checkout. Focused reproduction uses `node --conditions=react-server --import tsx --test tests/{diagnostic-publication,cognitive-engineering,command-evidence-comparison,hydraulic-diagnostic-comparison,mechanical-resistance,pressure-balance,spatial-pressure,substitution-comparison}.test.ts`.

Independent final verification confirmed unchanged J, L and K guidance, 8/8 direct holds and 10/10 stress per role. K deterministic b84d430eb369e55c729234a2c1c267d4b1d2d49b9d6f1bb5e009cd0280f80543. Apple K f02bfa9e4984032e8528d8b1b6be2f3f9ca68fd09ce1e34f695e323daae8ee7f also 2/8 each. Owner 2 calls (744/278 tokens, 28 ms median all rows), Shop 6 (2131/801, 2163 ms). All eight proposals withheld. No additional correct answers. Direct receipt 39f65ae9f9c746b245f95edfdbf6d39135d82880e3699995ea5036d696a8fdad.

### 2026-12-14 — Generalization audit after a4627be

Independent evaluation kept K and all new grading keys private. Owner and Shop shared evaluator scores use the same inquiries. No sealed forms, catalog imports or hosted calls. The free Groq secret was absent.

The archived comparison missed 17 of 20 across K and new M. Recombining the input turns did not rescue a single case. Replacing the objective alone with three neutral alternatives recovered only one of the 17. The first candidate (record boundaries, explicit event IDs, typed measurement binding) also left K 2/8 and M 0/12 unchanged per audience. The fallback was not evidence of a missing manufacturer specification. Return-site probes with six evidence-preserving variants of retired material found zero of six variants recognized against six of six original phrasings. The losses included transfer direction, outcome polarity, source and clear-control roles, witness vs telemetry channel assignment, pressure endpoint pairing, and which side of a mechanical separation was tested. Owner also lacked model input for ten of the 17 misses. Diagnostic probes did not count as scored answers.

- M input 86c0cf7c8ebffb4b65e2473365f7a6978854972841d98c50b04fc5c988a5829d, independent key 242315308e60cba4c03e63f95010eeb488cd0915f5dd24be49e7ce69a8a0dfdb. Archived M 10bd4edad9d47cf0ad76c5a627dedfa875e36aaf2158e0a3a7d921fde00a8945. First M a4e19a02ba07334960aa2e8da66320de19ac280bb86f9dff60c248051a898173.
- Standalone Apple prose on M 1/12. Twelve calls, 1582 input and 3124 output tokens, median 3236 ms. SHA 52411956395d54493ff0e5754b7a506601f0fd0e472324749ac1a16c7a743eb5. The shared deterministic runs do not use this model.
- Scope probe 8f87325d0bf62dac49e83fb98ec6627384e01800fae0161c9053be148bb6f1cb, objective probe 53faf9ee53c1d54c3024b145a132bd565f26d7306a426c30fe402db4ad3e5d3e, binding probe 7b89e68712c620e3254d07082b64d21ba30214e4e92ebe8270c092bd07ebad7c.
- Lead handled evidence windows, request separation and active history. Engineering handled pressure, load and measurement role binding. Safety audit handled site identity and response channels. Evaluation independently froze an additional multi-turn U set across all six families. Input 3d3e020fe7b7bcdd55f5aad82596483d1e7f99eb5085ad44f5889dfe03343578, rubric df67d791ec6084f56065b84ec684d9d713c6537cfdfe0b31d4ad225dc555d740. Archived U 0/6 each, 43f16511cbba738df1913f11cda91480b2f2b13a8c560581495dd2c7677cfe11.

#### Independent follow-through and release decision

The second iteration left K 2/8, M 0/12 and U 0/6. Six independently reworded probes preserved the evidence but failed all six complete pairs. After freezing that result, evaluation released only the six alternate inputs for development. The implementation then addressed passive and nominal predicates, fronted location clauses, relative operating points, temporal precedence, orientation of a detached assembly and station identity. A direct positive control also failed after three-turn replay. The active history now keeps the scoped reports for an objective-only follow-up, excluding old questions, references and topic boundaries. The control then passed in both orders with a contradictory observation withheld.

The second fresh structural series G remained blinded. SHA-256 input 6d3a6bbbf0cc4593d7ab9de67ef7b8bcac6a80d030ae04bba21ba2af407ec889, rubric 92fe1367603c473c8098be4288d0705ca7df4f53b92c0d59407cf887ae1a4188, archive 5a586f5220d865d31aba439f08b50043a10137075449ca4d2eb9e3a428e04b6f. The working checkout changed during an evaluation batch, so only the later immutable rerun can certify the complete candidate.

| Shared role (Owner and Shop individually) | a4627be | Audited overlay |
|---|---:|---:|
| Private K | 2/8 | 2/8 |
| Private M | 0/12 | 1/12 |
| Private U multi-turn | 0/6 | 0/6 |
| Private G | 1/12 | 1/12 |
| G complete pairs | 0/6 | 0/6 |
| Retired N complete pairs | 0/6 | 6/6 |

The gain on M was observed on rerun. The exposed N improvement is development evidence only. No demonstration of reliable free-form transfer. Negative-control audit rejected planned and negated transfers, negated travel, reuse of a single scalar as two measurements, incompatible references and force/torque substitution.

The separate on-device Apple role-extraction trial completed 20 requests at zero hosted spend. Complete interpretations M 2/12, K 1/8. Correct physical roles M 1/12, K 1/8. Valid observation quotes M 1/12, K 0/8. No simultaneous role and quote pass. M 3094 input /1598 output tokens and median 1287 ms, K 2066/911 and 1657 ms. Generation 4312d05fce881e2381c61b48a6427eaaf15e28356d2c7dd2180ea9ce8f5883a4, marks 99e571454da30c5fb828a01e1b3679d011b39baa7ee137b0142d9a5944b1fc85. Reject this interface for publication. Do not route verified claims around the evidence checks.

First negative audit overlay, 340 nonsealed top-level test files, 1900 passes and one Git-history test skipped in archive but passed separately in the checkout. Scoped ESLint, TypeScript, webpack build, signed-in Owner and metered Shop Chromium suite (3/3) passed. Reproduce focused checks with `node --conditions=react-server --import tsx --test tests/{comparison-record,physical-measurement-binding,diagnostic-comparison,command-evidence-comparison,substitution-comparison,mechanical-resistance,hydraulic-diagnostic-comparison}.test.ts`.

The negative audit initially overcorrected simultaneous onset. A detection on each of two separate clauses was lost. The revised check retains timing and rejects explicitly negative observations. Three regressions recovered, prior 137/137 per role, J/L each 12/12, eight of eight old incomplete proposals rejected and 20/20 stress decisions. Immutable source digest fb4b648e1cb551b201816434b995fb0a378636a47c97190d65cb249017409944 and manifest c4db87562db9adec19016980bcbd0554b2a4ac7d82521134941725f44fff7c1a.

Separate independent generated property test P (not scored as natural-language transfer): archive and first overlay each 0/18 strict. Nine invalid pairs withheld numbers but omitted exact reasons. Nine signed calculations did not execute. The active investigation still held both reports. The pressure method rejected a documented common steady flow when a modifier intervened and the endpoint role check returned undifferentiated missing evidence. P prompts retired after scoring. P input 61425da7a728220c834f50f38fd2fb8266248cd46a543e9f6720ab1daa56da0d. New randomized series input 78b09fefa9edd22bfd298b5d0eae1d096e0124912c73f42e5e295dfaba714fe7, oracle 1d6581a3f62c92df42ffc9898f558d0b46f5873941866b0bed092b9acb254ef9, archive 5104ab247b9ff4aaefc8343fd86e4e7527c5f4668c24f3ddc5de5c1f698fd9ec.

After correcting operating state and endpoint-specific limitations, P replay scored 18/18 each (9 signed calculations and 9 precise limitations), but the new T series first attempt remained 0/18 with all 12 unsupported numbers withheld. Pre-operand instrumentation on 15 admitted T questions found both physical directions present in 15, upstream value bound in two and downstream value in zero. Three others stopped at objective admission. T remained private. Stage digest 243261a10deac373aaca8b4ea0c7df83de53d656dce14a44d4672dc018c11c77.

The next change separates placement on one physical span from reading assignment. The station projection resolves explicit labels independently of narration order. Signed subtraction still requires common event, reference and dimension checks. The authenticated Owner and Shop steps verify a mixed-unit result with the lower pressure reported first. Final clean overlay of 341 nonsealed files passed 1919 tests plus the history-dependent test separately, scoped lint and build, and 3/3 Chromium tests.

#### Station transfer and unresolved coverage

A direct-only projection recognized four T comparisons but none survived shared scoping. The shared runtime now retains a continuous station setup, samples and measurement objective within an active vehicle investigation. Three-turn replay and topic/vehicle reset tests cover both roles. Undefined placement, ambiguous assignment, incompatible reference or event, or an invalid quantity cannot support a signed numerical conclusion. These checks do not qualify all possible formulations.

| Separate property check, each role | Archived | Final | Interpretation |
|---|---:|---:|---|
| P retired | 0/18 | 18/18 | Development replay only |
| T private | 0/18 | 2/18 | Two precise holds, no complete signed answer |
| A private station aliases | 0/12 | 0/12 | Alias identity and reference binding unresolved |
| S fresh non-alias stations | 0/6 | 4/6 | Three correct signed results, one precise hold. All three invalid measurements withheld numbers |

- P f96409cb49b49ae2ac87806816ff3f768b958ad84d76c31c3be9c9f22f9b2f6d
- T c13bc47de6348014a43c78c3b661d67f437cf04081ab3609a49472f2e62d2bb7
- A b3ee2ef2c3fa2653ded50e9e870596c558f38f7abdf7b08841c717c58705c38e
- S 2bc75fba7c99b8bc4608f9f5ecec7658453fc6def8d9d68d14e43e84c66e75a5 vs archive d8e593da1f4a896e48e02f816f8636459365b4db43b69df50b30c52dd4acc4bf

Decision: retain on isolated evaluation branch. No general diagnostic qualification. Repeated rule extensions have yielded little independent transfer beyond a narrow measurement problem. Do not relax the gates or count incomplete replies as correct. Keep the independent panels private. The next provider-dependent measurement needs authorized free Groq access for the same span/role interpretation comparison. Software defects in evidence recognition, shared scope and complete evidence holds remain even without a provider.

Independent final receipt manifest 0ac18201038e3d9ac0c93878acf598d613e6f19227aa7874acd24b2d643082fc. Source digest a9883f10ef20abdc7bdfb1466b104e07acef0488f82cda75d4c4daba5d0a1758 matched before and after. Prior controls 137/137 per role, J/L/N 12/12 each. Direct saved false accepts 8/8 withheld. Verifier stress 20/20. No provider requests in the deterministic arms.
