# Structured electrical diagnosis and adaptive transfer

December 17, 2026. Isolated worktree based on 14a6a7536561330de00c3ba38b697108b466d8d2. No production caller, migration, paid inference, website access, or release assessment was involved.

## Scope of the original failure

The [original independent diagnostic attribution](independent-attribution.md) recorded four non-electrical failures in each audience. An irrelevant procedure left the objective unanswered, a localization lacked a usable nomination, and two unrelated method nominations were accepted. The [execution ledger](execution-ledger.md) already records 4/4 replay recovery alongside substantial failures on new reports. That panel was not repeated. These new results apply to two narrow tasks. They cannot establish general conversational diagnostic accuracy.

## Source-backed bench investigation

The offline module uses the four pinned series-circuit principles in the existing TM 9-8000 snapshot, section 11-12, PDF pages 277–278. [Document locator](https://www.radionerds.com/images/e/ea/TM_9-8000_PRINCIPLES_OF_AUTOMOTIVE_VEHICLES.pdf#page=277). Local evidence digest d0a32a4add0b608f5cd9cdfa949fc3bfbfe14042b994ab8df495797f80d2f1c3 covers the circuit topology, series current, resistance sum and voltage sum. No new knowledge was published. Resistance values, tolerances and possible failures are synthetic inputs. The source does not prescribe these values or establish vehicle applicability.

The trusted record adapter supplies the configuration revision, event, reference and approved existing observations. The model accepts steady, passive series networks only. Each snapshot represents the baseline or one declared segment resistance increase. The existing Math.js DC solver computes node potentials and checks residuals. Independent series arithmetic checks current, each signed drop and total voltage. Each eliminated hypothesis identifies the observations that contradicted it. Remaining records are ranked by the number of hypothesis pairs with nonoverlapping predicted measurement intervals. Inconclusive results remain ambiguous. A unique match is conditional and grants no repair permission. Inconsistent readings require reconciliation. The model requests existing records only and contains no procedure for operating on a vehicle.

The independent evaluator froze 10 cases before implementation and scored the first capture. The exact compatible sets and statuses matched on all 10. Four had a unique conditional match, four contradicted all candidates and two were ambiguous. Both next-record selections achieved the maximum independent pair separation under the stipulated ideal future observation assumption. No case authorized repair. Input SHA-256 5abc3edec6e2a41ccd2c77bb8950e6559c3ae383814ab2a7e81c19371467ccb4, private key 35426082d31e08146e0bff4809c3a5b7ba8d9fa4e164f0bfa93b6040331f23c8 and capture aeec20565035e8b7e8f131ca796cdddf4b4028d39754795d47658a8f88dcff8e.

No independent free-text extraction or diagnosis of intermittent, multi-fault, open, switching or non-resistive networks was established. The caller must attest topology and authorization. The structured boundary cannot authenticate its caller.

## Verified strategy ablation

The [matched receipt](pilot-diagnostic-adaptive.json) used the shared Owner and Shop preparation and evaluator functions with the real publication registry in disposable PostgreSQL. It tested the **existing** verified control strategy separately from the new DC model. The local Swift driver generated real responses with Apple SystemLanguageModel where the evaluator requested inference. The test intercepted transport locally. Zero hosted requests and zero inference charges.

| Condition | Audience cases | Verified reuses | Local generations | Text tokens | Total ms |
|---|---:|---:|---:|---:|---:|
| Reuse disabled | 16 | 0 | 16 | 7,621 | 35,866 |
| Published and enabled | 16 | 16 | 0 | 0 | 78 |
| Active-low, PWM or parallel controls | 6 | 0 | 6 | 2,865 | 12,857 |
| After withdrawal | 2 | 0 | 2 | 964 | 4,385 |
| After rollback | 2 | 2 | 0 | 0 | 10 |

A simulated solenoid shutter and inspection lamp each supplied four states under a single-path non-inverting assumption. The script compares the stage-specific visible title, checks the verified stage and source in the enabled arms, and records baseline text. Disabled answers requested generic details or listed possibilities without giving the correct stage or normality conclusion. Enabled replies matched 16/16 versus 0/16 disabled. These are eight distinct physical scenarios evaluated twice. The labels are controlled, the pre-existing strategy was designed for this topology, and the component variants share a report structure. The experiment measures component transfer within that topology. Apple startup per request and sequential arm order confound wall-time comparisons. No comparison against hosted models, authenticated HTTP routes, or field repairs is implied.

A companion rerun of the existing unfamiliar-transfer script with inference disabled completed 16/16 audience cases with full-history follow-ups using 36 observed stages, against 48 for an exhaustive sweep. Disabled and withdrawn arms had zero verified reuse. Rollback restored 16/16. This is historical regression evidence. Receipt SHA-256 7a7bd41b9fa47ae7d92f1efef7642a0d34510b0d3f5e2dab595a82309cc970b6.

## Reproduction

Use a new, migrated loopback PostgreSQL E2E database named scd_unfamiliar_transfer_pilot_e2e. Supply its URL in E2E_DATABASE_URL. Supply an empty private output directory in D. The adaptive run requires a compatible macOS device with Apple Intelligence available. The independent electrical run requires evaluator permission to access the private synthetic input file in DC_INPUT.

```sh
node --conditions=react-server --import tsx --test tests/{pilot-diagnostic-dc,diagnostic-evidence-review,control-investigation-strategy,shared-control-carry-forward}.test.ts
node --import tsx scripts/mechanic-transfer/pilot-diagnostic-dc.cjs "$DC_INPUT" 5abc3edec6e2a41ccd2c77bb8950e6559c3ae383814ab2a7e81c19371467ccb4 "$D/blind.jsonl"
node --conditions=react-server --import tsx scripts/mechanic-transfer/unfamiliar-transfer.cjs "$D/original.json"
swiftc -module-cache-path "$D/swift-cache" scripts/mechanic-transfer/cognitive-model.swift -o "$D/model"
COGNITIVE_LOCAL_MODEL="$D/model" node --conditions=react-server --import tsx scripts/mechanic-transfer/pilot-diagnostic-adaptive.cjs "$D/matched.json"
```

All 20 focused tests passed including 42 synthetic series scenarios spanning two through eight segments. Scoped TypeScript and ESLint checks passed. Both local test publications were revoked and the isolated PostgreSQL service was stopped.
