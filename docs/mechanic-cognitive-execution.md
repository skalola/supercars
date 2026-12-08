# Mechanic reasoning execution audit

Form 2 called `scripts/ase-blind-form.ts → probeMechanicAgents`. Each owner reply came from the offline consumer replay and each partner reply from `reviewEngineeringInquiry`. Neither calls a provider. The probe explicitly checks for zero shop provider requests. The shop abstention means its recognizers did not establish an answer. No API credential, commercial release gate or tenant rights check ran in that experiment.

| Entry point before this change | What actually ran |
| --- | --- |
| Owner conversation | Deterministic investigation replay, code lookup and manual grounding. The client could request Groq only for signed-in users with the organization and provider configured, and only when local topic, check and clarification gates allowed it. The server independently checked identity, safety, capability, quotas and the remaining need for reasoning. |
| Metered owner reasoning | A bounded model call received redacted observations and eligible engineering or manual evidence. Its output vocabulary was up to two systems and a next-step label. It could neither request arithmetic nor return a measurement interpretation. |
| Shop API | Authenticated commercial requests resolve the vehicle and apply product, scope and benchmark policy. The test-key engineering-inquiry branch used deterministic review and permitted retrieval. Live benchmark-gated mechanic decisions remain a separate operation. |
| Adaptive pilot | A non-production admin endpoint can reuse a reviewed variant pathway, compose two pathways, or invoke the metered reasoning selector. Reuse requires already structured findings and applicable published releases. A schema or staged graph edge alone contributes no live evidence. |
| Memory | Working investigation replay, private owner lookup, published semantic retrieval and consented diagnostic episodes exist. Legacy prose calculators recognize particular phrasing. The blind runner supplied neither a typed tool loop nor variant-specific reviewed experience. |

The local checkout had neither a Groq key nor an owner reasoning organization configured during this audit. This establishes local configuration only. The hosted deployment was held throughout.

## Execution after implementation

An eligible signed-in owner uses the existing reason endpoint. An enrolled shop with a test credential can use the same planner on the engineering inquiry API after ordinary scoped review abstains. Shop enrollment requires the existing evaluation flag and the comma-separated MECHANIC_PROVIDER_ORGANIZATIONS list, and the path rejects production Vercel and live credentials. Both routes preserve safety admission, per-call reservations, idempotency, cancellation and provider billing boundaries. The separate commercial release gate remains closed.

The planner receives the active investigation's bounded, redacted observations and authorized evidence. Each extracted reading retains its turn, text offsets, unit and signed value. The model selects operands, a diagnostic method, any conflicting report and relevant passages. The server validates and executes the chosen physical operation. A sourced hypothesis can lead to a connected diagnostic test or a conditional repair. A linked action requires the same failure node and publication grants. A consented episode may reference a completed field run and its minimized process trace. Duplicate use, sandbox runs, expired consent and cross-tenant source access are excluded from outcome learning.

| Development observation | Result with actual local model execution |
| --- | --- |
| Energized grid with a common battery reference | 10.8 V across the grid, 0.4 V lost in the feed and 2.8 V on the return. |
| 210 kPa measured versus a 310 kPa fuel pressure target | 100 kPa below the target. The response distinguishes delivered electrical power from hydraulic output. |
| Bench resistor of 6 Ω carrying 2 A | 12 V. |
| DC motor with 8,000 mV and 3 A | Both audiences returned 24 W. Both metered services recorded one call and replayed the result on a duplicate request. |
| 20 °C compared with 68 °F and 2 L collected over 30 seconds | Zero temperature change and 4 L/min respectively. |

On a code-free owner inquiry, the agent identified a possible common electrical dependency when two accessories cut out together. In a shop inquiry, the first model selection treated a physical response and an unchanged feedback signal as contradictory reports; a later selection chose a counterfactual inconsistent with the observed movement. The revised planner preserves those distinct channels and recommends comparing the feedback signal at the sensor and controller. Neither observation establishes a failed component.

Four original relationships derived from the Modelica 4.0.0 two-pin and one-port interfaces were staged for internal review on local PostgreSQL. Repeating the import inserted zero rows. They remain unpublished. [TwoPin](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.0.0/Modelica/Electrical/Analog/Interfaces/TwoPin.mo) · [OnePort](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.0.0/Modelica/Electrical/Analog/Interfaces/OnePort.mo)

The actual inference model in these runs was Apple's on-device SystemLanguageModel. For the service integration test only, its response crossed an intercepted Groq HTTP transport with a local test key. The existing application authenticated and exercised its separate browser/API routes in the Chromium suite with provider access disabled. An authenticated end-to-end call to hosted Groq, the quality of a billable live shop workflow and performance on unseen A1–A8 work remain unverified. Tokens counted by Apple on system/user text and output exclude JSON schema overhead and Groq billing. No sealed answers were used for development.

Validated pathway reuse and two-pathway composition require an applicable published vehicle-variant release and verified observations in the adaptive pilot. Ordinary natural-language public inquiries do not turn an owner report into a verified repair or authorize pathway publication. The foundation supports reviewed outcome consolidation, but there is no demonstrated field calibration or verified continuous improvement yet.

### Reproducing the local measurements

Build the local model driver with `swiftc scripts/mechanic-transfer/cognitive-model.swift -o /tmp/scd-mechanic-model` on a compatible Apple Intelligence Mac. Run `node --import tsx scripts/mechanic-transfer/run-cognitive.ts inquiries.json /tmp/scd-mechanic-model` with a JSON array of tuples containing OWNER or SHOP followed by the investigation's messages. This uses shared admission, perception, planner and validated tool execution. Keep private runs outside version control.

The local database integration test accepts COGNITIVE_LOCAL_MODEL pointing to the same driver and E2E_DATABASE_URL pointing to disposable loopback PostgreSQL. Run `node --conditions=react-server --import tsx --test tests/integration/cognitive-inquiry.test.ts tests/integration/adaptive-memory.test.ts`. With the model flag omitted it checks the transport contract using a deterministic fixture. The BGE lab uses `node --import tsx scripts/mechanic-transfer/bge-retrieval-lab.ts <offline-lab-root>`; the root contains Transformers.js 4.3.2 and the pinned upstream tokenizer, configuration and ONNX file under models/bge. Use the same isolated database URL.
