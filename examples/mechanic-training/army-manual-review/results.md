# Army automotive manual import and local A1–A8 assessment

SupercarDash processed the 780-page reprint of *Principles of Automotive Vehicles*, dated 25 October 1985 with Change 1 dated 14 November 1988. The local PostgreSQL archive contains one internal source record and 780 page-text records using the existing project schema. A repeated transaction verified every page against the pinned PDF. The full archive and PDF remain under the ignored local `.private-uploads/manual-import/` directory. The local database was stopped after verification.

The agent search index contains 4,218 extracts from 403 numbered sections on 401 distinct PDF pages. The importer selects civilian mechanical theory, omits images, excludes separately attributed blocks and suppresses many procedural and numeric statements. The remaining 379 pages have no agent-facing extracts. The agents search a cached snapshot and return page-level citations. The owner UI requests evidence from a server action. The partner engineering API uses the same search. The optional owner reasoning path can receive one bounded passage. This assessment used local deterministic replies with zero provider calls. [Source PDF](https://www.radionerds.com/images/e/ea/TM_9-8000_PRINCIPLES_OF_AUTOMOTIVE_VEHICLES.pdf) · [USMC source classification](https://www.trngcmd.marines.mil/Portals/207/Docs/FLW/Power%20Trains%20%28TSP%29.pdf#page=25)

## Assessment

The two local agents received each prompt in a fresh conversation. The locally authored forms and criteria were frozen before first replies. The retrieval-disabled comparison used the same agents with an empty search result. The workshop criteria require the complete conclusion and requested discriminating observation. The tests have one item per domain per form. The owner-keyed release form remains reserved and unrun.

| Workshop form | Owner without manual | Owner with manual, first exposure | Partner without manual | Partner with manual, first exposure |
|---|---:|---:|---:|---:|
| First eight inquiries | 0/8 | 0/8 | 0/8 | 0/8 |
| Fresh confirmation after retrieval changes | 1/8 | 1/8 | 0/8 | 0/8 |

The owner receives A1 confirmation credit for prioritizing radiator airflow and fan checks while withholding a thermostat diagnosis. In A6 it identifies loaded voltage drop but asks again for the endpoints and never explains how using the block separates segments. The partner withheld a conclusion across all eight confirmation items. The frozen familiar transfer audit retained 8/8 choices and 8/8 targeted clarifications for each agent. [First workshop replies](./workshop-receipt.json) · [Confirmation replies](./confirmation-final-receipt.json) · [Confirmation control](./confirmation-without-manual.json) · [Confirmation criteria](./confirmation-rubric.json)

## What the replies show

| Subject | Gap exposed by the workshop forms |
|---|---|
| A1 Engine repair | The wet-versus-dry comparison did not lead to ring sealing and a corroborating leak-down test. |
| A2 Automatic transmission | Neither agent separated a shift command or a main-line pressure reading from pressure at the applying clutch. |
| A3 Manual drivetrain | Search confused an axle differential with pressure differential and later with differential lock. The source explains unequal wheel speeds on PDF page 562. A slip-joint passage gave operating context but the agents did not judge whether normal travel proved wear. |
| A4 Suspension and steering | Normal ride height did not lead to a comparison of spring support and damping. The tie-rod question yielded no toe interpretation. |
| A5 Brakes | A master-cylinder excerpt did not distinguish plausible internal bypass from proof of a fault. Equal average rotor thickness did not trigger the within-disc maximum-minus-minimum comparison. |
| A6 Electrical | The theory answer described alternator cooling despite the index containing AC-to-DC rectification on PDF page 316. Neither workshop agent fully applied the specified loaded measurement. |
| A7 HVAC | Added condenser airflow and a pressure drop across a cabin filter failed to drive a causal conclusion. |
| A8 Engine performance | Neither agent used an independent rich exhaust reading or a coil-swap result to distinguish the competing hypotheses. |

The separate theory form returned some relevant text and some passages about a neighboring component. On delivery replay both agents cited the manual on 6/8 theory questions. Citation count measures retrieval activity. For example, the choke answer mentioned cold enrichment but omitted how restricting air produces it. [Theory questions and criteria](./rubric.json) · [First theory replies](./theory-receipt.json) · [Delivery replay](./delivery-replay.json)

The first holdout exposed context lost when extracting a single sentence. The second version preserves neighboring sentences, gives more weight to component names and preserves existing owner guidance. The confirmation exposed a remaining configuration mismatch. The delivery version retains contextual citations but does not turn a keyword match into a diagnostic verdict or append raw background to an unresolved workshop answer. Replays after these adjustments are development checks. The next experiment should separately measure whether the correct passage is retrieved and whether supplying it directly lets each agent apply the observed conditions. Compare these arms on a fresh form before release.

## Reproduction

Use Python with pypdfium2 to run `scripts/import-army-automotive-manual.py <pdf>`. Pass `--postgres-socket <private socket directory> --port <port>` to archive page text in a local PostgreSQL database named `postgres` with the repository schema and psql on PATH. The pinned PDF SHA-256 is `8c9fd487d59c3cbaba6ccf5f2a741799ebc73e0d68200d1179478a010280cf4b`. The delivered search snapshot SHA-256 is `5c0d12c2af3b2f8419c4547cc501a14292a5dc7abab632913b0001dbbce38816`.

Run each locally authored form through `node --import tsx scripts/ase-blind-run.ts <form.json> <new-receipt.json>`. The first rubric SHA-256 was `97b5e561f7504da1312a210de179aae3ca16668102fc565f5c935a6e1caa7c94`. The confirmation rubric was `93d4d4499b5e01badd458e3a8a555f4c8ba08f5b9953c24ee543dc1ea9b6c31a`. Do not reuse these forms for independent release scoring. No Vercel deployment or production data changes were made.
