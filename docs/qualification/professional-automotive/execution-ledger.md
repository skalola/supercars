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
