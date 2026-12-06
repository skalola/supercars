# A1–A8 development assessment, Form 4

On the same eight fresh workshop inquiries, the previous build answered one correctly for each audience. With ordered measurements and output-unit constraints, both agents answered four correctly. The release gate requires eight correct for each audience on the normal application path.

| Application path | Previous build | Candidate | Previous → candidate inference calls |
| --- | ---: | ---: | ---: |
| Signed-in owner, normal | 1/8 | 4/8 | 8 → 7 |
| Authenticated shop, normal | 1/8 | 4/8 | 8 → 7 |
| Owner, reference in inquiry | 1/8 | 4/8 | 8 → 7 |
| Shop, reference in inquiry | 1/8 | 4/8 | 8 → 7 |

The assessment used original synthetic prompts, one per domain. The questions and all-or-nothing criteria were frozen before either build saw them. Codex authored and graded the exercise. This measures transfer on a small development sample. ASE exam performance and comparative performance against Partly remain unverified.

The harness verified each build's tracked files, then ran a local production-mode server, Chromium owner session, tenant-scoped API credential and the same offline Apple model. Both builds used the same ten published engineering assertions. One ordered-series inquiry per audience ran without inference. Median candidate response time including browser or API overhead was 1.86 s for owners and 1.49 s for shops on the normal path. Inference incurred zero metered provider charges. Hosted latency and cost remain unmeasured.

A separate planner-only control bypassed application routing and supplied the passage directly as evidence. Both audiences scored 3/8 with an empty evidence list and 3/8 with the applicable passage present. Each selected five of eight passages. On a compound inquiry each repeated the relevant principle and still omitted a requested result. This isolates an application-of-evidence failure even when the passage is available. The full application also has deterministic calculations that this control bypasses.

The candidate passed its production build, TypeScript check, benchmark-receipt check and all 990 tests in the clean export. The working checkout passed 1,241 unit tests. End-to-end verification covered both application entry points in the 64 paired application inquiries reported here.

## Changes and remaining failures

Both runtime paths now retain a shared trailing unit and the source position of each reading in a labeled series. The deterministic calculation can return the spread, every tied extremum and an assessment against a separately identified maximum spread. The shared planner constrains arithmetic by the requested output unit, preserves shaft roles for a requested ratio, and can derive ideal hydraulic pressure from force and effective area. The presenter can preserve an unanswered request for a diagnostic check alongside a calculation.

The four common misses fell into three groups. A verbal mechanical ratio was not bound to a speed measurement. A compound inquiry received a numeric difference while the requested positions were omitted. Two localization inquiries needed a test that distinguished competing causes. In one of those, both agents suggested a pump-delivery test during operation although the reported symptom occurred after shutdown.

The next development increment should represent dimensionless relationships alongside measurements, and track each requested result through the final response. Diagnostic test selection also needs to match the operating state and identify the observation that would separate each proposed cause. This form is now a regression set.

The [aggregate receipts](summary.json) include pinned source revisions, build IDs, checksums, calls, reported tokens and timing. The [pre-run commitment](commitment.json) identifies the frozen questions and criteria. To verify original scoring locally, run `node scripts/mechanic-transfer/score-application-form.mjs .private-uploads/ase-adaptive-form-4`, then run it with the same directory followed by `/baseline`.
