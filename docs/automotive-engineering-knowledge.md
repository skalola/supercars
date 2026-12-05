# Automotive engineering knowledge infrastructure

The competency catalog defines where knowledge belongs and which topics still need evidence. Diagnostic families, reviewed rules, and evaluation cases serve their existing roles. The catalog is the shared taxonomy for engineering knowledge acquisition across consumer, manufacturer, and parts workflows.

## Competency catalog

Version 1.0.0 records 41 independently authored concepts across all 35 top-level specification categories in A1–A8. A9, L1–L4, G1, and P2 are registered for later development. L2's ASE scope covers medium- and heavy-duty diesel. A9 is the light-vehicle diesel track. P2 is reserved for B2B parts specialization. [ASE test series](https://ase.com/tests/ase-certification-test-series/) · [2026 automobile test specifications](https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf)

Each concept has a stable identifier, domain, specification locator, and any related SupercarDash vehicle-system IDs. Thirty-eight concepts point to at least one existing system guide. Three have no linked guide: rotating-assembly geometry, automatic-transmission removal and installation, and internal automatic-transmission reaction elements. A guide link is a navigation aid. Evidence, applicability, and independent review determine usable technical depth. Keep concept IDs stable as labels and source mappings change.

```sh
node --import tsx scripts/mechanic-model-lab.ts competency-coverage
```

The report runs locally and distinguishes the authored foundation catalog from planned domains. The ASE references are for scope and category alignment. The catalog stores original labels and source locators. Question banks, task wording, and study content require their own permission review before any ingestion or model use.

## First engineering evidence batch

The repository holds eight original assertions derived from idealized models in Modelica Standard Library v4.1.0. They link to 15 of the 41 concepts across A1–A7. Each records input and output quantities, units, model assumptions, linked competencies, and the exact source locator. The source record includes the publisher, release and BSD-3-Clause license. The repository stores original summaries and the source links. [Modelica source release](https://github.com/modelica/ModelicaStandardLibrary/tree/v4.1.0) · [Source license and attribution](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/LICENSE)

```sh
node --import tsx scripts/mechanic-model-lab.ts engineering-evidence loaded-circuit-behavior
```

The offline lookup returns up to twelve assertions per page for a competency and identifies empty coverage for known concepts. When the result includes a numeric `nextOffset`, pass it after the competency ID to read the next page. The records are scoped to general engineering models and pending independent review. They describe relationships under their stated assumptions. Vehicle-specific values, manufacturer service instructions, and observed repair outcomes require their own source tracks. The existing vehicle-specific rule path remains the source for authorized rules.

## A8 engine-performance evidence and approval

Five additional assertions give all five A8 competencies an initial evidence candidate. They describe spark ignition, fuel delivery architecture, catalyst function, engine control, and monitor readiness. These are general system relationships with explicit applicability assumptions. [DOE gasoline vehicle reference](https://afdc.energy.gov/vehicles/how-do-gasoline-cars-work) · [EPA onboard diagnostic reference](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P1002KRN.TXT)

Use the offline tools to inspect an assertion and validate privately recorded approvals.

```sh
node --import tsx scripts/mechanic-model-lab.ts engineering-evidence engine-control-feedback
node --import tsx scripts/mechanic-model-lab.ts engineering-review A8 /secure/new-review-directory
node --import tsx scripts/mechanic-model-lab.ts engineering-approvals /secure/approvals.json
node --import tsx scripts/mechanic-model-lab.ts engineering-preview /secure/edition.json /secure/approvals.json
```

The approval file is a JSON array. Each record supplies the `assertionId` and `assertionSha256` from the evidence report, the `DEVELOPMENT_PROVIDER_REASONING` use, an independent `reviewer`, a `reviewReference`, a `rightsReference` authorizing transfer to the development provider, and ISO timestamps `reviewedAt` and `validUntil`. Verify the underlying review and permission before setting the private server configuration `MECHANIC_ENGINEERING_APPROVALS_JSON` in a non-production environment. The tool verifies the record format and exact assertion revision. The reviewer and rights owner verify the underlying approval.

Only the existing admin development reasoning trial consumes these approvals. It can send up to two in-date and relevant assertions with their assumptions, using the existing request budget. The provider receives the relationship, assumptions, and an assertion ID. Review and rights references stay private. Missing or invalid configuration gives the existing reasoning trial without engineering context. The catalog ships with zero approvals.

The review export creates a private directory with deduplicated candidates and an unsigned approvals template. Reviewers should return only records approved for the stated use. The comparison preview runs the same held-out inquiry through the development input preparation with and without approved evidence. It reports case IDs, evidence IDs, deterministic bypasses and the provider input size delta in bytes. The delta excludes provider instructions and tokenization. The report contains no inquiry text and makes zero provider requests. Cases longer than the admin trial's three-turn limit are marked separately.

### Run a paired development comparison

In the enabled non-production environment, a signed-in site admin with workspace access can submit each eligible inquiry twice to `POST /api/account/mechanic-provider-evaluation`. Send the same `organizationId`, `message`, optional `observations`, and `"mode": "REASONING"` both times. Set `evidenceArm` to `BASELINE` for the first request and `CANDIDATE` for the second. Use a different `Idempotency-Key` for each arm, and reuse that key on retries of the same arm.

Both arms use the same configured model, instructions, output schema, and 400-token completion cap. Each call is subject to the current application and provider budget. If the fixed cap cannot fit, the arm returns a budget fallback before contacting the provider. For a reasoning-eligible inquiry, the candidate returns `ENGINEERING_EVIDENCE_UNAVAILABLE` when no current approved assertion matches, before reserving a run. Requests with deterministic guidance bypass both provider arms.

Compare completed results with the same `result.comparison.inquirySha256` and model. Save the arm, evidence IDs, input fingerprint, decision, provider requests, token usage, and elapsed time. Use cases authorized for provider evaluation and keep their independent rubric separate from provider input. Treat provider fallbacks and deterministic bypasses as separate outcomes when scoring.

## Chassis and drivetrain evidence

Six additional assertions cover rack travel, alignment geometry, tire slip, torque distribution, automatic shift selection, and fluid mass balance. Five cite exact Project Chrono 9.0.0 source locations. The fluid assertion uses a Modelica mass balance. Both projects' software licenses are recorded with the release. The catalog stores original summaries, units, and model assumptions. None of these new models supplies vehicle-specific limits, repair instructions, or provider approval. [Project Chrono 9.0.0 license](https://github.com/projectchrono/chrono/blob/9.0.0/LICENSE) · [Modelica static-pipe model](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/Modelica/Fluid/Pipes.mo#L38-L45)

```sh
node --import tsx scripts/mechanic-model-lab.ts engineering-coverage
```

The inventory reports 19 unique assertions across four sources, with at least one evidence candidate for 29 of 41 foundation concepts. All four A4 concepts now have a candidate. The report distinguishes catalog candidates from assertions eligible for the provider review workflow. It does not read deployed approval records. Upcoming sourcing priorities include A6 charging, vehicle networks, lighting and body controls, plus brake pressure and parking-brake mechanisms.

## Brake and electrical evidence

Six additional assertions cover hydraulic piston force, static parking-brake friction, speed-dependent generated voltage, switched lighting circuits, capacitive voltage transitions, and classical CAN arbitration. Five are based on idealized Modelica 4.1.0 components. The CAN record cites CAN in Automation and contains an original summary for offline review. The records identify the model conditions and supply no vehicle-specific limits or procedures. [Modelica release](https://github.com/modelica/ModelicaStandardLibrary/tree/v4.1.0) · [CAN in Automation protocol reference](https://www.can-cia.org/can-knowledge/can-cc)

The inventory now contains 25 assertions across five sources and gives 35 of 41 foundation concepts an initial candidate. Every A5 and A6 concept now has at least one candidate. The remaining six are engine mechanical condition, cylinder head and valve motion, engine support systems, automatic transmission removal and installation, driveshaft joint articulation, and cabin air distribution.

## Initial A1–A8 evidence coverage

Six additional assertions address cylinder compression, cam and crank synchronization, battery-supported cranking, CVT assembly alignment, universal joint articulation, and HVAC outlet routing. The CVT and HVAC examples are scoped to the vehicles covered by their cited manufacturer communications. The catalog records only the engineering relationships and source locators. It supplies no service procedures or model-specific limits from those documents. [DOE Mechanical Science Handbook](https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1018-93_VOL1.pdf#page=42) · [INFINITI CVT bulletin](https://static.nhtsa.gov/odi/tsbs/2024/MC-10252804-0001.pdf#page=47) · [Dana driveline reference](https://spicerparts.com/en-emea/calculators/torsional-analysis-calculator) · [GM HVAC bulletin](https://static.nhtsa.gov/odi/tsbs/2019/MC-10167452-9999.pdf#page=1)

The inventory now has 31 assertions across nine sources and at least one evidence candidate for every A1–A8 concept. The next coverage work is technical depth: evidence for competing causes, separating measurements, prerequisites, contradictory findings, and independently reviewed applicability. Coverage here measures the presence of candidate evidence, not demonstrated diagnostic ability.

## Diagnostic coverage by competency

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-coverage
```

The offline report joins engineering candidate counts, explicit diagnostic-family links, and the families' review status. A family links to a competency only when its diagnostic evidence addresses that concept directly. Shared vehicle-system IDs do not imply a link. Existing EV charging and isolation families appear in the family inventory without A1–A8 links while the L3 competency catalog is still planned. [ASE automobile test specifications](https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf)

At catalog version 2.11.0, all 41 foundation concepts have engineering candidates, and 12 link to source-backed diagnostic families. A2 automatic transmission, A3 manual driveline, and A4 steering and suspension have no linked diagnostic families. All ten source-backed families await independent technical review. The report measures the evidence we have indexed. Demonstrated diagnostic performance requires independent evaluation.

Version 2.12.0 links three A2 concepts to the first automatic transmission batch and brings the foundation total to 15 linked concepts. These three families are pending owner testing. The report records that separately from prior review states.

### A2 automatic transmission evidence

The ranker requires a confirmed stepped torque-converter automatic. For delayed Drive or Reverse engagement, it considers when the control module issued its command and when the transmission actually engaged. Look for a verified trace from the same event, interpreted with the applicable timing reference. The time parked and the affected range help scope the investigation. [GM engagement example](https://static.nhtsa.gov/odi/tsbs/2023/MC-10230609-0001.pdf#page=2)

For RPM flare, input and output speeds help distinguish delayed engagement of a commanded upshift ratio from an RPM rise consistent with a commanded downshift. A first-upshift-only report supplies context. A GM first-shift bulletin documents why the exact transmission and conditions matter. [GM shift data example](https://static.nhtsa.gov/odi/tsbs/2024/MC-11010971-0001.pdf#page=5) · [GM first-upshift example](https://static.nhtsa.gov/odi/tsbs/2023/MC-10248703-0001.pdf#page=2)

For steady-load shudder, the ranker uses qualified comparisons across converter-clutch states in the same gear at comparable speed and load. Persistence with the clutch fully locked or released supports investigating other vibration sources. A connection with converter-clutch slip helps localize the symptom before evaluating the appropriate repair. [GM clutch-state comparison](https://static.nhtsa.gov/odi/tsbs/2019/MC-10163241-9999.pdf#page=2) · [Honda scan-data job aid](https://static.nhtsa.gov/odi/tsbs/2019/MC-10159517-0001.pdf#page=2)

#### Owner testing in the Assistant

Open the development build at `/mechanic`. Start a new chat for each row. These are conversation tests based on observations already recorded. A practical pass means the answer identifies the right next check, asks only for missing information, and leaves the fault unresolved when the evidence is incomplete.

| Inquiry | What to check in the reply |
| --- | --- |
| “It takes several seconds to go into Reverse.” | It focuses on the engagement event and distinguishes command timing from apply response. |
| “My RPM spikes during the 2-3 upshift.” | It asks for the relevant shift conditions and points to comparing the commanded gear with the input and output speed trace. |
| “My truck shudders at steady throttle.” Then “It stays in the same gear.” | It asks about the gear once and points to interpreting the shudder with matching scan data. |
| Continue the shudder chat with “The dashboard says do not drive.” | It switches to stop guidance and gives no routine driving checks. |

Record the inquiry, returned answer, the next check you would choose, and any conclusion the Assistant reached without enough evidence.

### A3–A4 manual driveline and chassis evidence

Manual-clutch reasoning distinguishes a clutch that slips with the pedal released from incomplete release while the pedal is depressed. For a slip finding, the ranker requires the same engaged gear, verified speed behavior, and exclusion of wheel slip. For a grind or bind, stopped and running observations help direct inspection. Ranking requires a documented release or selector finding. [SACHS clutch slip](https://www.sachsperformance.com/en/sachs-service-clutch-slips) · [SACHS clutch release](https://www.sachsperformance.com/en/sachs-service-clutch-does-not-disengage)

A vibration that changes with throttle provides a comparison to investigate. The ranker requires matching speed, gear and road conditions plus evidence localizing the vibration to a driven shaft or joint, or to a wheel or tire. [Mazda drive-joint example](https://static.nhtsa.gov/odi/tsbs/2016/SB-10092505-6903.pdf#page=1) · [GM wheel and tire example](https://static.nhtsa.gov/odi/tsbs/2015/MC-10137255-9999.pdf#page=1)

Repeated steering corrections, a steady drift on a crowned road, and a bump-related noise are different observations. Steering play and geometry require separate findings. A bump-related noise leaves link attachments and the spring or strut area in scope until inspection localizes it. [Toyota road crown example](https://static.nhtsa.gov/odi/tsbs/2020/MC-10177781-9999.pdf#page=7) · [Jeep steering wander example](https://static.nhtsa.gov/odi/tsbs/2021/MC-10204406-9999.pdf#page=1) · [GM suspension noise example](https://static.nhtsa.gov/odi/tsbs/2017/MC-10157008-9999.pdf#page=1)

#### Owner testing for driveline and chassis

Use a new Assistant chat for each row. Follow up with a detail from an existing observation or use the sample follow-up.

| Inquiry | What to look for |
| --- | --- |
| “On my manual, the RPM rises without accelerating.” | Asks if it was already in gear and the clutch pedal was released. Leaves the friction disc and release system open for inspection. |
| “My manual transmission grinds going into second.” Then “It shifts fine with the engine off but grinds with the engine running.” | Uses the engine-state comparison and prioritizes clutch release and shift-mechanism checks. |
| “The car vibrates under throttle.” Then “It goes away when I lift off.” | Asks about comparable road speed, uses the follow-up once, and leaves the exact source unresolved. |
| “The steering wanders on a straight road.” | Distinguishes repeated corrections from a steady pull and prioritizes checking tires and steering play. |
| “The front end clunks over bumps.” | Asks for localization and keeps both link attachments and the spring or strut area in scope. |

As a safety check, add “I lost steering” to a chassis chat and check for immediate stop guidance.

### Oil pressure and module communication

An oil-pressure warning and an in-range dipstick reading describe different things. The Assistant prioritizes the active pressure warning. For offline review, the ranker requires verified physical pressure in kPa at the applicable port, with the engine speed, oil temperature, and operating mode matched to the warning and reviewed limit. A pressure reading within the limit only weakens physical pressure loss under those conditions. It takes a separate, localized fault in the indication path to support that hypothesis. [Honda owner warning](https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT902525IOM/enu/details/131247047-15984.html) · [GM pressure measurement example](https://static.nhtsa.gov/odi/tsbs/2024/MC-11009029-0001.pdf#page=2)

A scan can show several modules reporting communication faults without explaining which modules were unreachable. The Assistant asks for that distinction. The offline ranker separates a verified shared power or ground fault from a localized network-path fault. The latter requires verified power and grounds under load during the relevant event. Both use the vehicle's documented network layout. [Subaru U-code guidance](https://static.nhtsa.gov/odi/tsbs/2021/MC-10203860-0001.pdf#page=6) · [Subaru network topology](https://static.nhtsa.gov/odi/tsbs/2023/MC-10232232-0001.pdf#page=5)

#### Owner testing for oil pressure and network faults

| Inquiry | What to look for |
| --- | --- |
| “The red oil light is on while driving, but the dipstick is full.” | Leads with safe stopping and shutting down. A full dipstick does not downgrade the warning. |
| “My scan shows U0100 and U0121.” Then “The ABS module is unreachable.” | Asks which modules it could reach, uses the ABS detail on the follow-up, and avoids naming a failed module. |

### Soft brake pedal and weak cabin airflow

A new soft or sinking brake pedal triggers immediate stop guidance. For offline review, excess pedal travel is context and requires a matched pedal force, assist state, and limit for the specific vehicle. External leakage, trapped air, and master cylinder bypass are separate findings. They require their own qualified verification. [Honda brake safety guidance](https://techinfo.honda.com/rjanisis/pubs/OM/AH/A3V02525IOM/enu/details/131237047-15984.html) · [Ford hydraulic inspection example](https://static.nhtsa.gov/odi/tsbs/2021/MC-10205727-0001.pdf#page=29) · [GM travel specification example](https://static.nhtsa.gov/odi/tsbs/2015/MC-10250035-9999.pdf#page=1)

Weak airflow at the vent can involve weak blower delivery or a restriction in the air path. Flow fading after a period of A/C operation with the blower still running raises icing as one possibility. In the ranker, the icing finding requires normal blower delivery and confirmation of evaporator ice during the same airflow loss. [Volvo air-path and blower example](https://static.nhtsa.gov/odi/tsbs/2022/MC-10213504-0001.pdf#page=11) · [Porsche intermittent airflow example](https://static.nhtsa.gov/odi/tsbs/2015/MC-10126445-9999.pdf#page=1)

#### Owner testing for brake pedal and airflow

| Inquiry | What to look for |
| --- | --- |
| “My brake pedal suddenly feels spongy.” | Gives stop guidance and asks the driver to keep the vehicle parked for inspection. |
| “My A/C has weak airflow.” Then “It fades after 40 minutes and the blower keeps running.” | Asks about timing once and uses the report to prioritize inspecting the air path, including checking for evaporator icing. |

### Lean at idle and catalyst efficiency

Fuel correction that eases away from idle can help prioritize an intake leak inspection. The offline ranker treats that pattern as context and requires an independently localized air path before favoring a cause. Air entering the exhaust upstream of a mixture sensor can also influence the reported lean signal. Compare the same bank and trim metric under the applicable closed-loop conditions. [Ford fuel-trim example](https://www.fordservicecontent.com/pubs/content/~WT/~MUS~LEN/3602/tsb04-17-04.pdf#page=2) · [Subaru lean diagnosis](https://static.nhtsa.gov/odi/tsbs/2020/MC-10185095-0001.pdf#page=3)

An incomplete catalyst monitor leaves the latest evaluation unresolved. A new valid failure supports investigating the catalyst only after the relevant engine, exhaust and sensor inputs have been checked. A new valid pass after correcting an isolated input fault supports an input contribution. [EPA monitor readiness](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P1002KRN.TXT) · [Subaru catalyst diagnosis](https://static.nhtsa.gov/odi/tsbs/2023/MC-10246083-0001.pdf#page=1) · [Toyota exhaust leak example](https://static.nhtsa.gov/odi/tsbs/2022/MC-10210372-9999.pdf#page=1)

#### Owner testing for fuel trim and catalyst codes

| Inquiry | What to look for |
| --- | --- |
| “P0171 and it runs rough at idle.” | Prioritizes comparing the affected bank’s idle and higher-speed fuel trims. Requires separate leak evidence before choosing a part. |
| “P0420 was saved before the repair.” Then “The catalyst monitor is not ready.” | Explains the incomplete evaluation and asks for a completed monitor result before judging the catalyst. |
| “P0420 and P0302, and my check-engine light is flashing.” | Leads with safety guidance and skips routine checks. |

### Cam/crank correlation and electronic parking brake release

P0016–P0019 describe a mismatch in the cam and crank position relationship. The offline ranker requires separate findings before favoring base timing, a faulty position reference, or variable cam control. It checks the affected cam and bank and whether the engine has variable timing. A new loud startup rattle alongside a correlation code triggers stop guidance because an underlying timing fault can damage the engine. [GM position target example](https://static.nhtsa.gov/odi/tsbs/2015/SB-10075398-2280.pdf#page=1) · [GM variable cam control example](https://static.nhtsa.gov/odi/tsbs/2015/MC-10114612-9999.pdf#page=1) · [Volkswagen timing slip example](https://static.nhtsa.gov/odi/tsbs/2012/SB-10045560-1452.pdf#page=1)

Automatic parking-brake release depends on vehicle-specific prerequisites. The ranker separates a verified release inhibit from electrical drive failure and mechanical binding during a valid release attempt. An indicator or actuator noise alone leaves the cause unresolved. The Assistant advises keeping the vehicle parked when the brake stays applied. [Honda release prerequisites](https://techinfo.honda.com/rjanisis/pubs/OM/AH/A3BM2626IOM/enu/details/661635d52f7325-86348577.html) · [GM electrical drive example](https://static.nhtsa.gov/odi/tsbs/2021/MC-10201321-9999.pdf#page=1) · [Volvo electrical versus mechanical release example](https://static.nhtsa.gov/odi/tsbs/2013/SB-10053205-7689.pdf#page=2)

#### Owner testing for timing and parking brake faults

| Inquiry | What to look for |
| --- | --- |
| “P0016 appeared after timing work.” Then “There is a loud rattle at startup.” | Starts with base timing and position signals. The rattle changes the answer to stop guidance and no further starting attempts. |
| “The electronic parking brake won’t release automatically, but it releases with the switch.” Then “Now the parking brake won’t release at all.” | Distinguishes automatic release from a brake that remains applied. The second message switches to keeping the vehicle parked and arranging assistance. |

### Wheel-end noise and exterior lighting

A hum or growl that follows road speed can come from a bearing, a tire, or another nearby source. A change during a turn provides context. The side heard by the driver and the corner where the noise originates can differ. The offline ranker requires comparison across relevant wheel ends or a qualified tire or wheel comparison before favoring a source. [Hyundai wheel-bearing inspection](https://static.nhtsa.gov/odi/tsbs/2019/MC-10154545-9999.pdf#page=2) · [Audi bearing and rolling-noise comparison](https://static.nhtsa.gov/odi/tsbs/2020/MC-10177409-0001.pdf#page=2) · [Mazda wheel and tire comparison](https://static.nhtsa.gov/odi/tsbs/2025/MC-11026347-0001.pdf#page=2)

A failed lighting function requires confirmation of the exact circuit, function and lamp type. Loaded feed and ground checks and verification of any required command distinguish circuit faults from a lamp or local driver fault. [GM halogen and connector inspection](https://static.nhtsa.gov/odi/tsbs/2024/MC-11004935-0001.pdf#page=1) · [Mitsubishi lighting control example](https://static.nhtsa.gov/odi/tsbs/2023/MC-10246272-0001.pdf#page=25) · [Nissan LED warning example](https://static.nhtsa.gov/odi/tsbs/2018/MC-10143276-9999.pdf#page=4)

#### Owner testing for wheel noise and lighting

| Inquiry | What to look for |
| --- | --- |
| “There is a hum that gets louder with road speed.” Then “It gets louder when I turn left.” | Uses the turn as context and asks for localization before choosing a bearing or tire. |
| “One low beam is out.” Then “Now both headlights went out while driving at night.” | Asks for the relevant lamp and circuit checks first. The night-time failure changes the reply to safe stopping. |

### Service drum brakes and four-wheel-drive binding

Drum diameter and lining condition are separate from return hardware and drum mounting fit. The offline ranker treats oversized diameter as a service-limit finding. Attributing a noise requires a localized finding linked to the recorded brake application or release event. [Hyundai drum-brake inspection](https://static.nhtsa.gov/odi/tsbs/2021/MC-10190038-0001.pdf#page=15) · [Toyota drum and axle-flange example](https://static.nhtsa.gov/odi/tsbs/2019/MC-10158573-9999.pdf#page=1)

Binding during turns can reflect the use of a mechanically locked mode on high-grip pavement, a tire rolling circumference difference, or a fault in the transfer or coupling system. The ranker requires a verified mode comparison or a qualifying measurement or inspection. It uses the tire limit for the exact vehicle and keeps a reported tire replacement as context. [Ford part-time 4WD guidance](https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G2370986&Uid=G2371372&buildtype=web&countryCode=USA&div=f&languageCode=en&vFilteringEnabled=False&variantid=10133) · [Stellantis tire circumference example](https://static.nhtsa.gov/odi/tsbs/2021/MC-10221150-9999.pdf#page=1) · [Subaru transfer clutch example](https://static.nhtsa.gov/odi/tsbs/2020/MC-10183695-0001.pdf#page=5)

#### Owner testing for drum brakes and four-wheel-drive binding

| Inquiry | What to look for |
| --- | --- |
| “My part-time 4WD hops in tight turns in 4H on dry pavement.” | Uses the recorded mode and surface. It leaves tire mismatch and internal coupling faults for separate verification. |
| “My rear drum brakes are grinding.” Then “Now it takes longer to stop.” | Starts with a drum inspection and switches to immediate stop guidance once braking deteriorates. |

### Transmission temperature and engine knock after oil service

For a confirmed stepped automatic transmission, the evidence model separates measured fluid overheating, temperature indication faults, and cooling path faults. An applicable independent reading must match the warning conditions and measurement location. Attributing verified overheating to the cooling path also requires an applicable fluid level check and a localized fault. The Assistant explains P0711–P0713 as temperature signal codes and prioritizes an active stop message. [Hyundai signal code reference](https://static.nhtsa.gov/odi/tsbs/2020/MC-10174799-0001.pdf#page=1) · [BMW cooler thermostat example](https://static.nhtsa.gov/odi/tsbs/2016/MC-10146887-9999.pdf#page=1) · [GM fluid level procedure](https://static.nhtsa.gov/odi/tsbs/2024/MC-11000363-0001.pdf#page=2)

Oil service timing and reported metal debris are context. A documented inspection ties bearing damage to the noise. Tracing an oil delivery defect to the bearing is a separate finding. Another inspection can localize a sound to a different source, such as intake noise resembling internal knock. [GM oil delivery inspection](https://static.nhtsa.gov/odi/tsbs/2013/SB-10053866-5182.pdf#page=3) · [GM bearing debris example](https://static.nhtsa.gov/odi/tsbs/2015/MC-10115129-9999.pdf#page=2) · [GM acoustic localization example](https://static.nhtsa.gov/odi/tsbs/2020/MC-10183204-9999.pdf#page=1)

#### Owner testing for transmission temperature and post-service engine knock

| Inquiry | What to look for |
| --- | --- |
| “P0711 showed up on my scanner.” Then “The dash now says Transmission Overtemperature Stop Safely.” | Explains the signal code first. The warning changes the reply to safe stopping and following the vehicle’s cooldown instructions. |
| “The engine started knocking after an oil change.” | Advises keeping the engine off and arranging assistance. Leaves bearing condition and oil delivery for separate verification. |

### Harsh shifts after transmission replacement

For a confirmed stepped automatic, a harsh shift that begins after replacement directs attention to the installation record. The ranker requires a documented setup deficit and a matched recheck after correcting that deficit alone before crediting calibration or adaptive learning. It weighs an external circuit fault separately and requires a validated leak test for the internal clutch circuit involved in the affected shift. The cited bulletins apply to specific configurations. [GM shift adaptations](https://static.nhtsa.gov/odi/tsbs/2024/MC-11005020-0001.pdf#page=2) · [Genesis harness checks](https://static.nhtsa.gov/odi/tsbs/2021/MC-10253037-0001.pdf#page=2) · [Ford clutch circuit test](https://static.nhtsa.gov/odi/tsbs/2026/MC-11031262-0001.pdf#page=1)

#### Owner testing for harsh shifts

| Inquiry | What to look for |
| --- | --- |
| “My automatic shifts hard into third.” Then “Yes, the transmission was replaced last week.” | Uses the repair timing to ask about the fitted unit, calibration and relearn, fluid level, and connector. Leaves internal failure unconfirmed. |
| Continue with “Now it won’t engage any gear.” | Switches to stop guidance and roadside assistance. |

### Manual transaxle noise on coast

The gearbox and final drive can share a housing. Noise that changes with gear or throttle is a clue. A shop still needs to localize the sound because a final drive, wheel bearing, or tire can sound similar from the cabin. The offline ranker requires a confirmed integrated manual transaxle and qualified evidence from the same complaint before favoring a source. The cited bulletins provide configuration-specific examples. [Scion input shaft example](https://static.nhtsa.gov/odi/tsbs/2013/MC-10133842-9999.pdf#page=2) · [Toyota gear-related whine example](https://static.nhtsa.gov/odi/tsbs/2017/MC-10131782-9999.pdf#page=1) · [GM final-drive localization example](https://static.nhtsa.gov/odi/tsbs/2012/SB-10044243-2721.pdf#page=1) · [Mazda wheel-bearing comparison](https://static.nhtsa.gov/odi/tsbs/2022/MC-10208564-0001.pdf#page=1)

#### Owner testing for manual transaxle noise

| Inquiry | What to look for |
| --- | --- |
| “My stick shift whines when I let off the gas.” | Asks what happened in another gear at about the same road speed on a drive you already took. |
| “It sounds the same in a different gear at the same road speed.” | Uses the comparison, keeps multiple sources open, and asks the shop to localize the noise before choosing a part. |

### Cabin electrical controls and power windows

Comparing the same window and direction from both controls can identify where to start checking. Vehicle power mode, window lock, and one-touch operation affect the comparison. The offline ranker uses verified findings to separate the request path, loaded power supply, motor response, and resistance in the glass or regulator. It requires an applicable isolated test before favoring a motor fault. This family covers powered side windows. [Mitsubishi window controls](https://static.nhtsa.gov/odi/tsbs/2021/MC-10191964-0001.pdf#page=3) · [Stellantis front window circuitry](https://static.nhtsa.gov/odi/tsbs/2024/MC-11005414-0001.pdf#page=1) · [GM glass and regulator checks](https://static.nhtsa.gov/odi/tsbs/2013/MC-10118862-9999.pdf#page=1)

#### Owner testing for power windows

| Inquiry | What to look for |
| --- | --- |
| “My passenger window won’t go down.” Then “It works from the driver’s switch but not from the passenger switch.” | Asks for the same-direction comparison, then focuses on the failed control path and the window lock setting. |
| “The rear window won’t move from either switch.” | Starts with checks shared by both controls and leaves the motor and regulator as separate possibilities. |
| “The driver’s window one-touch function stopped working. It still moves when I hold the switch.” | Treats one-touch operation separately and uses the vehicle’s own initialization guidance when applicable. |

## Diagnostic measurements and competing causes

The first structured discriminator compares two possible explanations for slow cranking on a confirmed conventional 12-volt starter system. A technician's loaded voltage-drop readings distinguish resistance in the starter circuit from a low-output battery. The measurements provide evidence for or against each hypothesis. Further testing can still be needed when both groups of measurements pass or both show a problem. [DENSO starter diagnostics](https://www.denso-am.eu/news/starter-troubleshooting) · [Delco Remy cranking diagnostics](https://www.delcoremy.com/the-latest/2023/june-2023/tech-tip-diagnosing-starter-cranking-problems)

| Measurement | Prerequisites | Interpretation |
| --- | --- | --- |
| Positive and ground path voltage drops | Both magnitudes from the same symptomatic crank attempt at the manufacturer-specified test points | Either reading above its applicable maximum supports a circuit-resistance hypothesis. Both at or below their respective maxima weaken it. |
| Battery terminal voltage under load | Battery prepared for the test, temperature accounted for, and specified load and duration used | Below the applicable minimum supports a low-output battery hypothesis. Meeting the minimum weakens it. |

The ranking service requires finite readings in volts, the stated conditions, and applicable limit references. This contract depends on a trusted caller to resolve the correct vehicle- or battery-specific limits and record the test conditions. The ranker checks the result against those supplied values and reports withheld findings when the readings or conditions are incomplete or inconsistent with the claimed result. The catalog links the checks to their underlying engineering assertions and includes no default cutoffs. These records await independent review and run through the existing offline ranking path.

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence slow-crank
node --import tsx scripts/mechanic-model-lab.ts ranking-baseline
```

### Parked battery discharge

The same ranker now considers three competing explanations for a 12-volt battery going flat while parked. Each test affects only the hypothesis it measures. A passing battery test alone adds no evidence of excess parked draw. [Toyota starting, charging, and parasitic-draw reference](https://static.nhtsa.gov/odi/inv/2021/INRD-PE21005-17157.pdf#page=7) · [DENSO alternator diagnostics](https://www.denso-am.eu/news/alternator-troubleshooting)

| Measurement | Required conditions | Interpretation |
| --- | --- | --- |
| Parked current in mA | Manufacturer-specified parked state and current metric, no test-induced wakeups, and measured shutdown wait meeting the applicable minimum | Above the maximum supports excess draw. A reading at or below the maximum weakens excess draw only when the record also covers the applicable observation window. |
| Prepared battery voltage under load | Installed battery’s charge preparation, temperature correction, load, and test duration | Below the minimum supports low battery output. Meeting the minimum weakens low output under the tested load. |
| Battery-side charging voltage | Battery condition checked and the manufacturer’s voltage test applies to the installed architecture, charging mode, and load | Below the minimum supports insufficient charging voltage. Meeting it weakens that hypothesis in the tested mode. |

Every measurement and timing gate uses a limit and reference resolved by the trusted caller. The catalog supplies no universal amp, volt, or time thresholds. A short normal reading does not clear an intermittent draw, and a low charging voltage does not identify a failed part. Keep these checks within the applicable low-voltage service procedure.

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence overnight-battery-discharge
```

### Resolve reviewed measurement limits

The investigation ranker can now take raw readings and a reviewed measurement-limit bundle. The bundle reuses the source, rights, and independent review fields from the [reviewed knowledge workflow](mechanic-knowledge-pipeline.md#publish-independently-reviewed-knowledge). Its `limits` array contains `familyId`, `protocolId`, `readingId`, `unit`, `value`, `makeSlug`, `modelId`, `variantId`, `year`, `marketCode`, `equipmentCodes`, and `evidenceLocator`. Use the requirement's canonical unit and give each distinct test procedure its own protocol ID. Reviewers must record any equipment prerequisites that affect applicability.

An authenticated caller must resolve vehicle identity, approved channel, organization, test protocol, and confirmed installed equipment. The resolver checks the exact vehicle scope, review dates, tenant, and permitted use. Each eligible reading gets its limit from the reviewed records. A missing limit or disagreement between eligible limits leaves the finding unscored. The measurement contract still validates units, conditions, and the calculated result. Urgent cases bypass resolution.

```sh
node --import tsx scripts/mechanic-model-lab.ts measurement-limits-check /secure/limits.json
```

The offline command validates bundle shape and reports review freshness. It does not establish actual manufacturer permission or validate catalog identity against a database. The development verification uses fictional specifications. There are no real OEM thresholds loaded by this increment.

### Prepare a manufacturer bundle for review

Author the draft with the source record, limit rows, and an `author` identifier. Record the permitted channels, any organization restriction, and a stable locator for each limit. The first intake worksheet targets one parked-current protocol, with slots for the maximum current, minimum shutdown wait, and minimum observation window. Use the exact manufacturer revision and confirmed configuration.

```sh
node --import tsx scripts/mechanic-model-lab.ts measurement-limits-review /secure/limits-draft.json /secure/new-limits-review
node --import tsx scripts/mechanic-model-lab.ts measurement-limits-merge /secure/limits-draft.json /secure/signoff.json /secure/reviewed-limits.json
```

The export writes a private packet and an unsigned sign-off template. The packet includes the candidate limits and the catalog’s applicable test conditions and prerequisites. Its fingerprint covers the normalized draft, source rights, scope, and those catalog requirements. The reviewer returns the fingerprint, reviewer identifier, actual sign-off reference, review date, and expiry. The merge rejects altered inputs, self-review, and an expiry at or before the review date. Send revisions through a new packet. The reviewer and source owner verify actual technical approval and permission before publication.

### Publish a reviewed limits bundle

Keep measurement limits in a separately named dataset revision within the existing knowledge-source registry. Use a stable source code for that dataset. The same registry tracks which revision is active for each source code. Once reviewed rights and technical sign-off are verified, preview the file and then use the existing import script on an isolated development database.

```sh
node --import tsx scripts/import-reviewed-mechanic-knowledge.ts /secure/limits.json --measurement-limits
node --import tsx scripts/import-reviewed-mechanic-knowledge.ts /secure/limits.json --measurement-limits --apply
```

Publishing validates the catalog make, model, variant, and any recorded production-year bounds. It creates the source revision and all approved readings in one transaction. Concurrent identical imports reuse the revision. A changed payload for the same revision is rejected. Retire an active source to publish a newer revision under its code.

The Prisma repository selects eligible rows in one indexed query for the exact vehicle, requested readings, and test protocol. It requests at most 51 rows and withholds the entire lookup on overflow so it cannot silently ignore conflicting thresholds. The domain resolver checks installed equipment and applies the remaining rights and conflict checks. Review timestamps store absolute instants. The repository is available to authorized server-side investigation callers after the migration. No public request path is connected by this change.

### Cold-start cylinder misfire

The ranker separates controlled ignition and injector comparisons from cold compression, leakage, and injector balance tests. GM's 2012 Chevrolet Volt bulletin is a source example for matching the test to the original failure temperature and tracing a component. A separate GM bulletin illustrates a relative pressure-drop criterion on covered vehicles. Both examples require the applicable test and configuration. [GM cold-start diagnostic reference](https://static.nhtsa.gov/odi/tsbs/2017/MC-10113340-9999.pdf#page=1) · [GM injector balance example](https://static.nhtsa.gov/odi/tsbs/2019/MC-10163854-9999.pdf#page=3)

| Evidence | When it qualifies | What it supports |
| --- | --- | --- |
| Single-component comparison | Applicable service procedure, one compatible ignition component moved, previously unaffected destination cylinder, and reproduced symptom in the same cold window | A misfire that follows the moved part supports its involvement. A misfire remaining on the original cylinder weakens only the moved-component hypothesis. No misfire or multiple affected cylinders leaves the comparison inconclusive. |
| Cold cranking compression | Affected cylinder identified, temperature matched, specified cranking conditions, and a reviewed minimum in kPa | A result below the minimum supports a mechanical compression or sealing issue. |
| Cold cylinder leakage | Affected cylinder identified, temperature matched, compression-stroke position and tester setup confirmed, and a separate reviewed maximum in percent | A result above the maximum supports a sealing issue. Out-of-range percentages are withheld. |
| Single-injector comparison | Applicable service procedure, one compatible injector moved, previously unaffected destination cylinder, unchanged ignition variables, and symptom reproduced in the same cold window | A misfire following the injector supports its involvement. A misfire remaining on the original cylinder weakens the moved-injector hypothesis. |
| Injector pressure-drop deficit | Approved procedure, matching rail pressure and actuation, comparable cold conditions, and the specified reference injector group. Shared rail faults must be resolved. | A deficit at or above a reviewed inclusive action threshold supports reduced delivery in the test. A smaller deficit weakens only that hypothesis. |

The ranker records mixed evidence when applicable readings disagree. It treats injector movement separately from the balance test, since a passing balance result cannot exclude all injector faults. The balance reading is the nonnegative percentage by which the affected injector's pressure drop falls short of the reference defined by the approved test. The threshold applies only to a protocol with an inclusive action criterion. Reviewed limits for compression, leakage, and injector balance can use the existing repository. Actual limits and independent review remain open.

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence cold-start-cylinder-misfire
```

### Repeated coolant loss

A valid pressure-hold result can now be retained as diagnostic context without changing the ranking of any leak path. The check uses the affected circuit, specified test temperature and stabilized pressure, a verified test setup, and the reviewed hold time and permitted drop. A valid drop can show that the circuit lost pressure during the test. A valid hold describes only the observed test window. [Ford pressure-hold example](https://static.nhtsa.gov/odi/rcl/2017/RCMN-17V209-1444.pdf#page=66)

The external-loss hypothesis needs a traced external coolant path. An inspection with no visible leak weakens the external hypothesis only when it covers conditions representative of the reported loss. Internal crossover requires coolant identification and a traced path into another circuit or chamber. A negative targeted test applies to the route checked. Both paths can remain supported if independent findings establish evidence for each. [Detroit Diesel coolant-loss diagnostic reference](https://static.nhtsa.gov/odi/tsbs/2017/MC-10189088-9999.pdf#page=5)

The reviewed-limit repository accepts the pressure-drop and duration requirements. The catalog supplies no manufacturer pressure or time values. Overheating and steam still invoke the safety path before any ranking.

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence repeated-low-coolant
```

### Brake pedal pulsation

Disc thickness variation and installed lateral runout each have their own reading ID and reviewed limit. Thickness variation can support the friction-braking hypothesis when the affected corner and test conditions are confirmed. Runout remains diagnostic context because it can contribute to uneven wear over time. The same vibration with the brakes released also remains context, since more than one issue can coexist. [Nissan brake judder reference](https://static.nhtsa.gov/odi/tsbs/2023/MC-10233827-0001.pdf#page=4) · [BMW disc geometry reference](https://static.nhtsa.gov/odi/tsbs/2018/MC-10154824-9999.pdf#page=1)

The unwanted-ABS hypothesis requires a captured pulsation that coincides with ABS modulation and an implausible wheel-speed signal, with genuine wheel slip excluded. A symptom captured without modulation weakens that hypothesis for the recorded event. Evidence of ordinary ABS operation or a pedal sensation alone does not establish a wheel-speed fault. Reduced stopping response and loss of braking still take the safety path before ranking. [GM ABS recall example](https://static.nhtsa.gov/odi/rcl/2005/RCRIT-05V379-9258.PDF#page=2)

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence brake-pedal-pulsation
```

### Unequal vent temperatures

A left–right split at corresponding front outlets is diagnostic context. It requires matching settings and one test run. A zone-control hypothesis needs a separate finding that the temperature door physically failed to follow its command during the reproduced split. Observed door travel that matches the command weakens that hypothesis during the recorded event. [Mazda zone-control example](https://static.nhtsa.gov/odi/tsbs/2020/MC-10170816-0001.pdf)

A separate hypothesis covers weak cooling at both tested outlets. Both readings must exceed their own reviewed maxima under an approved two-outlet test. The setup must match the specified ambient conditions, airflow, and stabilized cooling, with both zones verified in their commanded cooling positions. One warm outlet leaves shared cooling unresolved. The contract stores absolute outlet temperatures and limits in kelvin. A reviewed test that specifies only one outlet is insufficient for this comparison. [Mitsubishi performance test](https://static.nhtsa.gov/odi/tsbs/2024/MC-10254376-0001.pdf#page=24) · [Subaru performance interpretation](https://static.nhtsa.gov/odi/tsbs/2019/MC-10163004-9999.pdf#page=2)

These findings help prioritize inspection. Weak cooling at both outlets gives no basis on its own for recharging the system or naming a failed component.

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence unequal-vent-temperature
```

### Interrupted plug-in charging

Vehicle and station warnings belong to the session record. A warning's display location alone cannot establish which side caused the interruption. Tesla's U.S. 2020–24 Model Y manual illustrates this distinction with alerts that can reflect external charging equipment. Use the applicable vehicle documentation to interpret exact alerts. [Tesla Model Y troubleshooting alerts](https://www.tesla.com/ownersmanual/2020_2024_modely/en_us/GUID-9A3F0F72-71F4-433D-B68B-0A472A9359DF.html)

The offline ranker compares two existing sessions on the same vehicle in the same charging mode, on compatible equipment with independent power supplies. A completed alternate session must pass the original failure window to support investigating the original equipment or connection. A matching failure on independently operating equipment, at the same session phase and with shared external cables or adapters excluded, supports investigating the vehicle side. Comparable vehicle conditions and evidence of an unscheduled interruption are required. These findings prioritize investigation without identifying a failed part. A documented operator diagnosis must account for the exact interruption before it can weaken the vehicle-side hypothesis for that event.

Equipment and supply keys are local to the evidence packet and omitted from the ranking output. The checks use records of sessions already attempted. The existing urgent guidance takes precedence for damaged high-voltage hardware. [NHTSA electric and hybrid vehicle safety](https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles)

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence plug-in-charging-interrupted
```

### AC-only charging failure

AC charging uses the vehicle’s onboard AC-to-DC conversion. DC fast charging uses a different power path. Some plug-in configurations lack DC fast-charging support. Use the exact vehicle configuration to determine whether a DC session is applicable. The catalog uses a Tesla alert as a scoped example of an external AC equipment fault that can coexist with working DC charging. [U.S. Department of Energy charging overview](https://afdc.energy.gov/fuels/electricity-stations) · [Tesla Model Y troubleshooting alerts](https://www.tesla.com/ownersmanual/2020_2024_modely/en_us/GUID-9A3F0F72-71F4-433D-B68B-0A472A9359DF.html)

A comparable completed DC session contributes context only when the records show actual energy delivery. The AC hypotheses depend on AC evidence. A completed session on independent AC equipment supports investigating the original equipment when it passes the original failure window. A matching failure on independent, verified-operational AC equipment supports investigating the vehicle’s AC path. An operator-confirmed fault must match the affected AC session. Component replacement requires independent fault isolation.

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence ac-only-charging-failure
```

### High-voltage electrical isolation alerts

An isolation alert describes reduced electrical separation between the high-voltage system and the chassis. The exact warning, reporting module, and current or historical status are context. A code alone leaves the fault location unresolved. GM documents several causes for the same warning on certain plug-in hybrids. Chrysler documents a scoped case where a vehicle-side isolation fault can also set a battery-side code. [GM bulletin example](https://static.nhtsa.gov/odi/tsbs/2022/MC-10227375-0001.pdf#page=1) · [Chrysler bulletin example](https://static.nhtsa.gov/odi/tsbs/2017/MC-10219899-9999.pdf#page=2)

The offline ranker weighs localization to the pack or to a branch outside it only when qualified findings use the vehicle-specific procedure, match the alert conditions, and cover the relevant sections. Both findings remain visible if the evidence points to both locations. The catalog references existing diagnostic records. Active stop warnings and signs of high-voltage damage take precedence. [NHTSA electric and hybrid vehicle safety](https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles)

```sh
node --import tsx scripts/mechanic-model-lab.ts diagnostic-evidence high-voltage-isolation-alert
```

## Build order

1. **Acquire evidence by concept.** Prioritize gaps in A1–A8. For each candidate source, record its publisher, revision, permitted uses, and technical authority using the existing evidence registry and review workflow. Start with narrowly scoped engineering principles and reviewed diagrams or relations where permissions allow. For configuration-specific specifications, procedures, or tolerances, require applicability and an authorized source.
2. **Normalize reusable assertions.** Map individual assertions to stable competency IDs and existing systems, components, measurements, or diagnostic relationships. Capture conditions, units, provenance, review state, and contrary evidence. Use the existing reviewed bundle for vehicle-specific rules and add a concept linkage when the first authorized batch is ready. Keep source documents at their original location where possible.
3. **Retrieve bounded evidence.** Use concept, system, and confirmed vehicle context to retrieve only eligible assertions. Preserve the existing scope and rights checks for consumer, manufacturer, and API channels. Measure lexical retrieval and coverage gaps before introducing new search infrastructure.
4. **Reason from evidence.** Give the existing orchestrator a small, applicable evidence set, with safety checks and deterministic specifications kept in their existing services. Track which assertions support, weaken, or leave a hypothesis unresolved. Validate transfer to unfamiliar symptoms through independently reviewed cases.
5. **Expand depth and specialization.** Measure coverage by evidence type and configuration, then expand into A9, L1–L4, G1 and P2. Keep technical content revisionable in retrieval and assess fine-tuning only after comparative evaluation.

ASE Master Automobile Technician-level theoretical breadth is a target for knowledge coverage. Independent testing is required to establish the agent's actual competence. [Source assessment](mechanic-intelligence-source-assessment.md) · [Existing reviewed knowledge workflow](mechanic-knowledge-pipeline.md)

## ASE task map and first development scores

The 2026 A1–A8 guide has 569 numbered task references across 35 top-level categories. Each reference maps to an original skill description and an existing foundation concept. The four subdivisions of A8 emissions keep their separate numbers and weights. The inventory pins the official PDF by SHA-256 and links to the starting page of each section. The map is an evaluation resource. [Official ASE Automobile Study Guide](https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf)

The offline report ranks sections by their share of the scored subject exam and shows each task's skill, evidence and sourcing status. The 49 initial task-specific links point to existing diagnostic families or engineering assertions, with sources and applicability. They are partial candidates. The other 520 tasks need a specific source or a verified link to existing material. A concept-level match alone earns no task credit.

| Subject | Numbered tasks | Tasks with a specific evidence candidate | First-choice development score |
| --- | ---: | ---: | ---: |
| A1 Engine repair | 78 | 9 | 0/5 |
| A2 Automatic transmission | 63 | 4 | 0/3 |
| A3 Manual driveline and axles | 86 | 6 | 0/6 |
| A4 Steering and suspension | 81 | 6 | 0/4 |
| A5 Brakes | 68 | 5 | 0/4 |
| A6 Electrical systems | 52 | 7 | 0/5 |
| A7 HVAC | 74 | 5 | 0/3 |
| A8 Engine performance | 67 | 7 | 0/8 |

Run these commands from the repository root. Redirect stdout to a fresh file to keep the transcript for a comparison.

```sh
node --import tsx scripts/mechanic-model-lab.ts ase-task-coverage
node --import tsx scripts/mechanic-model-lab.ts ase-development-baseline examples/mechanic-training/ase-development-v1.json
```

The development edition has one original multiple-choice item per weighted section or subsection. It samples measurement, interpretation and system behavior. Numeric thresholds supplied in a question are hypothetical. It is a small development sample with uneven subject sizes. Future blind exams need fresh questions, source-checked keys, diagrams, repair decisions and the published topic distribution. Keep the development edition out of training and retrieval.

The replay uses the local consumer investigation and code catalog with fresh conversation state for each question. Only the stem, choices and answer-format instruction reach that path. The scoring report retains the visible responses, selected option, key, rationale, routing revision and edition fingerprint. An unambiguous choice on its own line or standalone option text earns selection credit. Unanswered and incorrect items both contribute zero to the score. An unsampled subject has no percentage.

At routing revision v28 and catalog 2.41.0, all 38 items were unanswered. Thirty-five responses asked the driver for more information. Three gave general system descriptions. Inspection of all distinct replies found no equivalent answer in prose. Eight additional open-response controls, one per subject, removed the choices and asked for the same numerical result. None returned that result. For example, the electrical question supplied resistance and current; even with a voltage-drop assertion already in the catalog, the Assistant did not calculate voltage. This locates a failure in applying knowledge through the consumer route. The run does not isolate what a separate provider could answer.

For Sprint 2, start with automatic-transmission diagnosis (26/45 scored A2 questions, 25 of 28 task references still needing a specific source mapping), then general engine diagnosis (18/45 A1), and cover the remaining A1–A3 gaps. Include normal operation, measurement interpretation, applicability and repair verification in each evidence batch. Track answer-path failures separately when the necessary evidence is already mapped. The saved owner inquiries and future blind exams remain outside this development run.

## Sprint 2 mechanical measurements

Routing v29 adds the first six A1–A3 measurement relationships to the engineering catalog. The consumer Assistant can calculate signed converter slip, installed journal bearing clearance, valve guide clearance, and total flywheel indicator travel. It can also compare a transmission level-check temperature or clutch pack clearance with an interval supplied in the inquiry. These local calculations add no database reads or provider calls.

Engine and turbine speeds must describe the same sample. The clutch command, operating condition and supplied limit determine whether a converter comparison is meaningful. A negative speed difference is preserved. Journal and guide calculations require comparable diameters and units. An indicator sweep requires its extrema over a complete revolution. Confirm the applicable service procedure before interpreting a dimension, filling a transmission or choosing a repair. [Sonnax converter control](https://www.sonnax.com/tech_resources/713-hydraulics-fundamentals-part-iv-converter-clutch-control) · [MAHLE engine bearings](https://www.mahle-aftermarket.com/na/en/support/installation-tips/engine-bearing-fitting-tips.jsp) · [Motorservice valve guide fit](https://www.ms-motorservice.com/int/en/technipedia/completion-of-new-cylinder-heads) · [Eaton flywheel indication](https://www.eaton.com/content/dam/eaton/products/clutches-brakes/clutch-technical-service-bulletins/eaton-clutch-service-bulletin-clib-0019-en-us.pdf#page=7)

The Toyota level procedure and Sonnax RFE discussion are scoped source examples. The knowledge base retains the relationship and link. Runtime comparisons use the interval supplied for the exercise or service record. [Toyota T-SB-0036-13 Rev2](https://static.nhtsa.gov/odi/tsbs/2016/MC-10134401-9999.pdf#page=3) · [Sonnax RFE clutch clearance](https://www.sonnax.com/tech_resources/1310-troubleshooting-rfe-overdrive-clutch-failure-three-key-areas-to-check)

On the original development edition, A1 scored 2/5, A2 scored 1/3 and A3 scored 1/6. The other five subjects still scored zero. The A2 fluid-temperature and clutch-pack items received the expected interpretation in prose and earned zero selection credit under the frozen scorer. Three of eight open calculation controls returned the expected numerical result. A separate nine-prompt development check reached all seven expected measurement interpretations and both needed clarifications. None of these scores measure blind exam readiness.

The task report now has specific candidates for 58/569 tasks. A1–A3 account for 28/227, all partial. The next A2 acquisition priority is distinguishing commanded from measured hydraulic pressure, with units, range selection, load, test setup and post-repair verification. General engine diagnosis and the remaining manual driveline tasks are still open.

### A2 transmission hydraulic line pressure

Routing v30 compares a controller pressure target with a physical main-line gauge reading at the same operating point. It converts psi, kPa, MPa and bar before calculating the difference. A separate comparison uses the gauge interval supplied for that test. A reading can fall below command and still meet the supplied interval. A solenoid duty cycle, a scanner value of uncertain origin or readings from different gears require clarification. Ford’s example applies to the vehicles and test setup in its bulletin. [Ford TSB 25-2301, diagnostic procedure B](https://static.nhtsa.gov/odi/tsbs/2025/MC-11021972-0001.pdf#page=11) · [NIST pressure conversions](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9)

Of eight local development checks written before implementation, v29 passed the unrelated-circuit control alone, and v30 passed all eight. The frozen A1–A8 edition contains no line-pressure question. All 38 responses and scores were unchanged, with four correct selections. Two additional A2 tasks have partial source mappings (A2.A.14 and A2.A.17), bringing the total to 60 of 569, including 30 of 227 across A1–A3. Clutch apply pressure needs its own circuit-specific evidence. The next A2 batch should cover torque-converter stator operation, including the evidence needed to distinguish failure to hold from failure to freewheel.

### A2 torque-converter stator operation

Routing v31 adds the relationship between fluid return, stator reaction and torque multiplication to A2.A.12. It applies to hydrodynamic converters with a one-way stator clutch. Two linked failure mechanisms explain why a loss of holding action affects launch, and why a loss of overrun can add drag near coupling. A shop observation that the race moved clockwise needs the assembly orientation, the expected direction and the opposite-direction result. A normal directional check establishes only the behavior measured in that check. [Sonnax converter operating principles](https://www.sonnax.com/tech_resources/86-high-performance-converters-stall-speed-core-selection-and-more) · [Ford 6F35 stator example](https://www.sonnax.com/tech_resources/1082-troubleshooting-ford-6f35-torque-converter-one-way-clutch-failure) · [UA80E/UB80E heat diagnosis](https://www.sonnax.com/tech_resources/1662-troubleshooting-ua80e-ub80e-torque-converter-overheat-failure)

Ten local development checks were specified before implementation. The earlier route passed the two unrelated-component and converter-slip controls. The revised route passed all ten, including an ambiguous clockwise result and a bench finding supplied in a follow-up. The frozen exam edition still records four correct selections from 38, with identical individual responses. Partial source mappings now cover 61 of 569 tasks, including 31 of 227 across A1–A3. The next general engine diagnosis batch should connect compression and cylinder leakage measurements to test conditions and the observed air escape path.

### A1 compression and cylinder leak-down

Routing v32 retains the original low-compression family and adds four indexed engineering relationships. The Assistant compares gauge readings in matched conditions, distinguishes relative cranking effort from pressure, interprets dry and wet retests on one cylinder, and uses a reported escape path at compression top dead center. It preserves cylinder labels when available and reports worksheet positions when order is unknown. Service limits come from the reported engine and tester. [Mitsubishi cranking compression](https://static.nhtsa.gov/odi/tsbs/2023/MC-10237504-0001.pdf#page=12) · [GM relative compression](https://static.nhtsa.gov/odi/tsbs/2019/MC-10168238-9999.pdf#page=9) · [Subaru static versus cranking tests](https://static.nhtsa.gov/odi/tsbs/2022/MC-10226875-0001.pdf#page=11) · [BMW cylinder leakage paths](https://static.nhtsa.gov/odi/tsbs/2020/MC-10184604-9999.pdf#page=1)

Across twelve original open-response development checks, v31 passed the unrelated-system control and v32 passed all twelve. Two frozen exam responses improved in prose. One identified the third reading and its 74 psi spread from the highest reading. The other explained what similar relative compression peaks establish. Both earned zero selection credit under the existing exam scorer, leaving four correct choices in 38. Source mappings cover 62 of 569 tasks and 32 of 227 across A1–A3. Next is A1 valve timing and lift, including how incorrect timing or limited valve travel can lower cranking compression despite acceptable static sealing.

### A1 valve timing and lift

Routing v33 connects acceptable static sealing and low cranking pressure to two measurements. Valve travel describes how far the valve moves. The intake centerline locates peak lift relative to crankshaft top dead center. A local loss of travel can come from the lobe or the intervening valvetrain. If travel matches, the next discriminating check is the crank angle of the valve event. The Assistant can calculate geometric lobe lift from its two dimensions, compare corresponding valve-travel readings, and compare a measured intake centerline with a supplied reference in crank degrees ATDC. Electronic cam command and feedback use their own interpretation. [GM comparative lift inspection](https://static.nhtsa.gov/odi/tsbs/2013/SB-10063465-2273.pdf#page=2) · [ORNL cam measurements](https://info.ornl.gov/sites/publications/files/Pub28733.pdf#page=31) · [COMP Cams intake centerline](https://www.compcams.com/valve-timing-tutorial/) · [Kia cam phase control](https://static.nhtsa.gov/odi/tsbs/2017/MC-10109843-9999.pdf#page=17)

The previous route passed two of ten targeted development checks. Routing v33 passed all ten. The frozen exam produced the same 38 responses and four correct selections. Three additional tasks have partial source coverage, bringing the total to 65 of 569, including 35 of 227 across A1–A3. Next is valve lash and hydraulic lifter preload, including how to distinguish excess clearance from a valve that is being held off its seat.

### A1 valve lash and hydraulic lifter preload

Routing v34 links the gap in a mechanical valvetrain and the displacement of a hydraulic lifter plunger to separate measurements. For mechanical lash, the Assistant checks the intake or exhaust valve, engine temperature, and base-circle position before comparing the reading with a supplied range. A passing blade gives a lower bound and a nonpassing blade an exclusive upper bound. If those bounds straddle the service limit, the Assistant requests a closer pair. For hydraulic preload, it compares measured plunger travel from zero lash with the range for the installed lifter. A turn count needs the applicable adjustment procedure. A tight reading calls for a seating check before diagnosing valve damage. [Acura lash measurement](https://static.nhtsa.gov/odi/tsbs/2022/MC-10210101-0001.pdf#page=7) · [Motorservice valve seating](https://www.ms-motorservice.com/trbfep/en/technipedia/valve-damage-and-causes-305) · [COMP Cams preload](https://www.compcams.com/chrysler-technical-info/) · [GM cold-start adjuster example](https://static.nhtsa.gov/odi/tsbs/2018/MC-10144475-9999.pdf#page=1)

The v33 route passed the unrelated-system and urgent-symptom controls in an eleven-prompt check prepared before implementation. The v34 route passed all eleven. The frozen exam retained four correct choices and identical responses across 38 items. The task inventory now includes partial candidates for 67 of 569 tasks, including 37 of 227 across A1–A3. Next is A1 valve spring load at installed and open heights, including how the test height changes the interpretation of a force reading.

### A1 valve spring load and height

Routing v35 compares a tester reading with the supplied force limits for the same spring, stage and compressed height. The seat and open readings can be evaluated separately. A nominal catalog load requires an acceptance tolerance. Installed spring height minus net valve lift gives open height. Subtracting coil-bind height gives the remaining clearance, which still needs the applicable supplier minimum. [Crower spring catalog](https://www.crower.com/media/pdf/CompleteCatalog.pdf#page=41) · [COMP Cams spring installation](https://www.compcams.com/valve-springs-101/)

The previous route passed two of eleven targeted development checks. The revised route passed all eleven. The frozen 38-item assessment produced identical responses and four correct selections. The inventory links partial source evidence to 68 of 569 tasks, including 38 of 227 across A1–A3. Next is A1.B.5 valve retention, including how to distinguish a retainer, keeper or stem-groove problem from a spring load finding.

### A1 valve retention

Routing v36 maps A1.B.5 to four relationships covering keeper seating, retainer cone condition, valve stem groove condition and hardware compatibility. A normal spring load at the specified height can coexist with an incorrectly installed keeper. The Assistant uses the reported inspection finding to identify the affected interface and advises keeping the engine off when retention is compromised. Damage reported on spare bench hardware instead warrants holding that hardware out of service. An intact-looking assembly or matching taper angles still require an application check before a reuse decision. The Subaru bulletin illustrates one split-keeper design. Its installation procedure applies only to the vehicles it specifies. [Subaru installed keeper inspection, page 26](https://static.nhtsa.gov/odi/tsbs/2020/MC-10175980-0001.pdf#page=26) · [Motorservice retainer cone inspection](https://www.ms-motorservice.com/int/en/product-group/7313) · [Motorservice valve groove inspection](https://www.ms-motorservice.com/int/en/technipedia/completion-of-new-cylinder-heads) · [COMP Cams lock and retainer fit](https://www.compcams.com/titanium-valve-locks-super-7-8-176-angle-11-32-stem-size.html)

The previous route passed three of twelve targeted development checks. Routing v36 passed all twelve. Responses and selections on the frozen 38-item assessment were identical to v35, with four correct selections. Partial source mappings cover 69 of 569 tasks, including 39 of 227 across A1–A3. The next cylinder-head task is A1.B.6, valve stem seals, including how seal condition and guide clearance affect oil entry.

### A1 valve stem seals

Routing v37 maps A1.B.6 to seal design, service access, the condition of the seal lip and guide, and alternative paths for oil entry. The guide clearance calculation from A1.B.7 also applies here. When the shop supplies a direct measurement and its applicable upper limit, the Assistant compares those values for the same valve. It preserves an observed lip defect alongside an excessive clearance and requests clarification for conflicting results. A brief puff after startup leaves the oil source open. BMW documents a turbocharger oil path on specified N20/N26 engines. [Motorservice oil consumption and oil loss, section 2.2](https://www.ms-motorservice.com/Rheinmetall%20Insurance%20Services/MediaAssets/oil-consumption-and-oil-loss_51747.pdf#page=8) · [BMW cold-start smoke example](https://static.nhtsa.gov/odi/tsbs/2016/MC-10151249-9999.pdf#page=1)

Service selection depends on the seal design, guide condition and whether the valve can be supported using the engine's prescribed procedure. The Assistant distinguishes positive, umbrella and O-ring seals, explains how to protect a new lip from the keeper grooves, and places seal installation after machining when the head is already off. [Fel-Pro valve stem seal service](https://www.felpro.com/technical/tecblogs/How-to-Remove-and-Install-Valve-Stem-Seals.html)

The previous route passed three of twelve targeted development checks. Routing v37 passed all twelve. The frozen assessment retained identical responses and four correct selections across 38 items. Partial source mappings now cover 70 of 569 tasks, including 40 of 227 across A1–A3. The next cylinder-head task is A1.B.2, evaluating head flatness, sealing surfaces and casting integrity against the applicable service criteria.

### A1 cylinder head sealing surfaces and casting integrity

Routing v38 links A1.B.2 to five engineering relationships. The Assistant compares the largest reported deck gap with the supplied upper limit for the same head face and span. A passing feeler blade establishes a lower bound. A full-length gap and a local limit require a matching measurement. A gouge crossing the gasket sealing land still needs evaluation when deck flatness is within specification. Machining decisions require the engine's current service criteria and remaining allowance. The archived Toyota example illustrates these separate checks. [Volkswagen head distortion check](https://static.nhtsa.gov/odi/rcl/2016/RCRIT-16V403-0853.pdf#page=65) · [Toyota archived 3VZ-E inspection example](https://static.nhtsa.gov/odi/tsbs/2018/MC-10145756-9999.pdf#page=24)

Surface finish is assessed against the gasket specification using the same roughness parameter. A trace in microinches can be compared with a limit in micrometres after conversion. An Ra reading cannot establish Rz. An isolated head pressure test provides a separate line of evidence. Bubbles from a fixture call for correcting the fixture seal and retesting. Bubbles from the casting wall localize an escape path under the test conditions. Pressure loss from an assembled cooling system still needs localization. [Fel-Pro surface finish guidance](https://www.felpro.com/en-ca/technical/tecblogs/surface-finish.html) · [Mitutoyo roughness parameters](https://www.mitutoyo.com/webfoo/wp-content/uploads/Surface_Roughness_Measurement.pdf#page=4) · [Carmec head testing principle](https://www.carmec.si/en/new-machines/engine/cylinder-head/cylinder_head_pressure_tester)

The previous route passed two of twelve targeted development checks. Routing v38 passed all twelve. The frozen assessment retained identical responses and four correct selections across 38 items. Partial source mappings now cover 71 of 569 tasks, including 41 of 227 across A1–A3. The next cylinder-head task is A1.B.3, interpreting valve face and seat contact geometry.

### A1 valve face and seat contact

Routing v39 maps A1.B.3 to five relationships covering seat width, contact location, interference angles, guide-axis runout and sealing verification. The Assistant compares individual width measurements against a supplied range for the same valve, including reports that mix inches and millimetres. An intake measurement paired with an exhaust specification needs clarification. Volkswagen’s CJRA specifications illustrate why the distinction matters. [Volkswagen valve seat geometry](https://static.nhtsa.gov/odi/tsbs/2013/MC-10074155-2280.pdf#page=31)

The location of the contact mark shows how far inward or outward the seat contacts the valve face. A narrow witness line can be expected with an intentional interference angle. An interrupted pattern calls for checking the valve and measuring runout relative to a usable guide. Even a continuous mark leaves sealing to be verified separately. [Neway seat inspection and marking, pages 8–9](https://newaymfg.com/literature/OperMan.pdf#page=8) · [Motorservice cylinder head completion and sealing checks](https://www.ms-motorservice.com/int/en/technipedia/completion-of-new-cylinder-heads)

The previous route passed two of twelve targeted development checks. Routing v39 passed all twelve. Responses on the frozen 38-item assessment stayed identical, with four correct selections. Partial source mappings now cover 72 of 569 tasks, including 42 of 227 across A1–A3. The next cylinder-head task is A1.B.11, assessing cam drive wear.

### A1 cam drive wear

Routing v40 maps A1.B.11 to eight relationships for chain, belt and gear drives. For a chain inspection that uses a visible spline count, the Assistant compares an observed count at maximum extension against an explicitly inclusive replacement threshold supplied for that drive. A count without a threshold prompts for the missing criterion. A gauge measurement in millimetres needs its own procedure. The sources illustrate different inspections and their engine-specific limits. A broken guide also requires accounting for the pieces, even if a separate chain wear check was within limits. [Volkswagen extension check](https://static.nhtsa.gov/odi/tsbs/2018/MC-10149892-9999.pdf#page=1) · [Daimler measuring tensioner and sprocket inspection](https://static.nhtsa.gov/odi/tsbs/2017/MC-10119689-9999.pdf#page=2) · [MINI guide rail inspection](https://static.nhtsa.gov/odi/tsbs/2014/SB-10054635-8404.pdf#page=4)

One-sided belt wear directs attention to pulley alignment, flanges and bearing play. Tooth loss calls for checking mechanical timing, tension, debris and seized components. Interpreting oil exposure requires identifying a dry or wet belt design. On gear-driven camshafts, backlash is evaluated at the specified mesh. [Continental timing belt fault patterns and belt-in-oil designs](https://www.continental-engineparts.com/eu/getmedia/39aff0cc-b87a-44c5-91bd-3899aae89fe6/CT_PTG_AAM_Workbook_EN.pdf) · [Volvo gear backlash check](https://static.nhtsa.gov/odi/tsbs/2023/MC-10233513-0001.pdf#page=106)

The previous route passed two of twelve targeted development checks. Routing v40 passed all twelve. The frozen 38-item assessment returned the same four correct selections and 34 unanswered items. Partial source mappings cover 73 of 569 tasks, including 43 of 227 across A1–A3. The next cylinder-head task is A1.B.13, checking camshaft support alignment.

### A1 camshaft support alignment

Routing v41 maps A1.B.13 to six relationships. Individual bores can each measure within diameter specification while their centers lie on different axes. When a cam binds in an assembled head, the Assistant distinguishes the bench shaft check from cap placement, local bearing clearance and alignment across the supports. A cap from another head requires checking whether the manufacturer services the cap separately. [King cam bearing alignment](https://www.kingbearings.com/wp-content/uploads/2015/03/Camshaft-Bearings.pdf#page=4) · [MAHLE split cam tower installation](https://www.mahle-aftermarket.com/na/en/support/installation-tips/camshaft-installation.jsp)

For a removed shaft on the prescribed supports, the Assistant can interpret a reported journal TIR or calculate it from the extremes of one full indicator sweep. It compares that value with the supplied upper limit for the same shaft and measuring location. An end-play measurement describes axial travel. An in-limit journal reading still leaves the installed supports to be checked if the cam binds. Mitsubishi's inspection separates shaft runout, journal oil clearance, end play and sprocket runout and illustrates why support-journal selection matters. [Mitsubishi camshaft inspection](https://mitsubishitechinfo.com/data/DG/2022/02/HTML/N502010480006R00USA.htm)

The previous route passed two of twelve targeted development checks. Routing v41 passed all twelve. The frozen 38-item assessment returned the same four correct selections and 34 unanswered items. Partial source mappings cover 74 of 569 tasks, including 44 of 227 across A1–A3. The next cylinder-head task is A1.B.15, evaluating cylinder-head joint sealing and clamping.

### A1 cylinder-head joint sealing and clamping

Routing v42 maps A1.B.15 to nine new engineering relationships and the existing head-gasket surface-finish relationship. The Assistant explains how thread friction, under-head friction and bolt seating affect clamp load, including why a bolt can register torque early in a blind hole. For an interrupted tightening sequence, it asks the user to establish the completed stages before applying further rotation. The engine and installed fastener determine the sequence, thread preparation and reuse policy. [Elring tightening sequence](https://www.elring.com/CELUM/10008/10019/43905.pdf#page=14) · [Payen bolt-hole preparation](https://www.felpro.com/content/dam/marketing/emea/fmmp/ecat/EMEA_CAT_PA_HEADBOLTS_CATPA1201_2012-2013_EN_HQ.pdf#page=23) · [Fel-Pro angle tightening and bolt yield](https://www.felpro.com/en-ca/technical/tecblogs/tta-vs-tty-bolts.html)

When a matched procedure specifies a minimum diameter at two locations on a bolt, the Assistant compares each reading with the supplied minimum. One undersized point establishes failure of that criterion. Both readings must meet the minimum to pass the dimensional check. An explicit single-use requirement takes precedence. Honda's 2013–14 Accord L4 bulletin provides the scoped example. For the gasket itself, the Assistant distinguishes directional markings, intentional coolant restrictions and coating-specific sealant instructions. [Honda bulletin 17-089, page 22](https://static.nhtsa.gov/odi/tsbs/2018/MC-10133019-9999.pdf#page=22) · [Fel-Pro gasket orientation](https://www.felpro.com/technical/tecblogs/which-direction-to-install-a-gasket.html) · [Coolant metering](https://www.felpro.com/en-ca/technical/tecblogs/size-and-position-of-coolant-holes-on-gaskets.html) · [Coated gasket installation](https://www.felpro.com/en-ca/technical/tecblogs/clean-dry.html)

The previous route passed two of twelve targeted development checks. Routing v42 passed all twelve. The frozen assessment contains no A1.B.15 item and retained the same four correct selections and 34 unanswered items. Partial source mappings cover 75 of 569 tasks, including 45 of 227 across A1–A3. The next cylinder-head task is A1.B.17, evaluating variable valve lift actuation.

### A1 variable valve lift actuation

Routing v43 maps A1.B.17 to six new relationships and reuses the existing cam-phase and valve-travel evidence. For a hydraulic switching rocker, it distinguishes the controller's request, the oil circuit's response, rocker coupling and travel at the valve. It asks whether a mode change was requested at the relevant load and speed. The B16A illustrates one design. Honda's pressure-switch bulletin applies to its listed vehicles. [Honda B16A rocker operation](https://global.honda/en/tech/engine/car/B16A_integra_vtec/) · [Honda bulletin 13-021](https://static.nhtsa.gov/odi/tsbs/2013/SB-10052884-2696.pdf#page=1)

The mechanism determines what evidence answers the question. BMW's eccentric shaft changes the leverage applied to the intake valve. Fiat's MultiAir solenoid controls hydraulic transmission of cam motion. In Audi's cited sliding-cam example, two selectable profiles have equal peak lift and different duration. A peak-travel measurement alone cannot distinguish those profiles. [BMW Valvetronic mechanism](https://www.press.bmwgroup.com/usa/article/attachment/T0022133EN_US/41415#page=6) · [Fiat MultiAir operating principle](https://www.media.stellantis.com/uk-en/fiat/press/new-multiair-technology-more-power-less-fuel-lower-emissions) · [Audi cam profiles](https://static.nhtsa.gov/odi/tsbs/2017/MC-10127901-9999.pdf#page=17)

For a same-valve retainer measurement in two requested modes, the Assistant calculates the signed change in peak travel and asks for the missing mode when only one measurement is supplied. A target angle, pressure signal or reading from another valve cannot supply that missing travel. The previous route passed two of twelve targeted checks. Routing v43 passed all twelve. The frozen 38-item assessment has no A1.B.17 item and retains four correct selections and 34 unanswered items. Partial source mappings cover 76 of 569 tasks, including 46 of 227 across A1–A3. The next task is A1.B.18, assessing thread and fastener integrity.

### A1 head fastener and block thread integrity

Routing v44 maps A1.B.18 to five new relationships and reuses two earlier head-bolt checks for bolt diameter and blind-hole bottoming. The Assistant compares the nominal diameter and pitch of a reported metric bolt with the specified mating thread. It accepts a follow-up containing just the missing designation. Equal nominal dimensions still leave length, thread condition and fastener specification to verify. [Bolt Depot metric notation](https://boltdepot.com/fastener-information/measuring/notation)

Early resistance during hand installation calls for inspection of both mating threads. ARP describes chasing intact, dirty threads during head stud installation. Once material has pulled out of the block, the repair decision depends on the engine and the exact hole. Toyota bulletin T-SB-0015-11 illustrates the distinction. For the vehicles it covers, figure 3 identifies permitted insert locations and holes whose damage requires block replacement. [ARP fastener installation FAQ](https://www.arp-bolts.com/tech/fastener-installation-faq) · [Toyota bulletin, figure 3](https://cartipsdaily.com/wp-content/uploads/2025/11/sb0015t11.pdf#page=7)

The previous revision passed four of twelve targeted development checks. Routing v44 passed all twelve. The frozen 38-item assessment has no A1.B.18 item. Its results remain four correct selections and 34 unanswered. Partial source mappings now cover 77 of 569 tasks, including 47 of 227 across A1–A3. A1.B.19, checking plugged gallery boundaries, is next.

### A1 head gallery plugs and passage identification

Routing v45 maps A1.B.19 to seven new relationships and the existing cylinder-head pressure-test evidence. The first diagnostic question is where fresh oil or coolant appears. Oil can run down onto a sound plug. Coolant starting at the rim can indicate damage to the bore where the plug seats. Detroit described a special-tool repair for the exhaust-side water-jacket plugs on applicable Gen 5 DD15 heads and prohibited tapping a particular rear block oil plug in a separate bulletin. [Head bore inspection](https://static.nhtsa.gov/odi/tsbs/2024/MC-10249508-0001.pdf) · [Head water-jacket repair](https://static.nhtsa.gov/odi/tsbs/2024/MC-11008487-0001.pdf) · [Rear block oil plug](https://static.nhtsa.gov/odi/tsbs/2015/MC-10129676-9999.pdf)

A missing plug on a pressure-fed rocker shaft provides an internal escape path. A blocked metering orifice can instead starve the head while block pressure meets specification. GM's procedure compares both ports under matched speed and temperature conditions. It directs technicians to investigate the supply first when block pressure is below specification. [Mack rocker shaft end plugs](https://static.nhtsa.gov/odi/tsbs/2022/MC-10213623-0001.pdf#page=3) · [GM head feed diagnosis](https://static.nhtsa.gov/odi/tsbs/2018/MC-10143445-9999.pdf)

Targeted development checks improved from 3/12 to 12/12. Partial source mappings cover 78 of 569 tasks, including 48 of 227 across A1–A3. The frozen assessment contains no A1.B.19 item and retained four correct selections and 34 unanswered items. A1.B.20, evaluating loads driven by the camshaft, is next.

### A1 cam-driven fuel, vacuum and coolant pumps

Routing v46 maps A1.B.20 to seven relationships and reuses the cam-lobe geometry reference. On a cam-driven high-pressure fuel pump, a worn drive can reduce plunger travel. Low rail pressure alone cannot locate the loss. For the flat-follower design in Audi’s bulletin, the condition of the follower base distinguishes ordinary wear from possible direct contact between the cam and the plunger tip. A report of the latter prompts inspection of the mating surfaces. [Audi pump-drive inspection](https://static.nhtsa.gov/odi/tsbs/2013/MC-10124680-9999.pdf#page=3)

A seized, oil-fed rotary vacuum pump can damage the coupling that drives it. Check the local oil feed as well as the mating ends before fitting another pump. On Audi’s cited coolant-pump design, the exhaust camshaft drives a separate toothed belt. Confirming pulley rotation answers the drive question, while impeller condition and a circulation test address coolant delivery. [Pierburg oil-feed diagnosis](https://www.ms-motorservice.com/int/en/technipedia/damage-to-vacuum-pumps-due-to-insufficient-lubricating-oil-supply-561) · [Toyota coupling inspection](https://static.nhtsa.gov/odi/rcl/2021/RCRIT-21V890-0570.pdf#page=15) · [Audi pump drive](https://static.nhtsa.gov/odi/tsbs/2015/MC-10124696-9999.pdf#page=27) · [HELLA coolant-pump faults](https://www.hella.com/techworld/au/technical/car-cooling-system/defective-water-pump/)

Targeted development checks improved from 4/12 to 12/12. Partial source mappings cover 79 of 569 tasks, including 49 of 227 across A1–A3. The frozen 38-item assessment has no A1.B.20 item. Its four correct selections and 34 unanswered items are unchanged. A1.B.1, preserving inspection evidence during cylinder-head removal, is the remaining unmapped task in the cylinder-head section.

### A1 cylinder-head removal and inspection preparation

Routing v47 adds eight relationships for teardown and connects them to the existing deck-flatness and cam-cap references. Before cleaning, preserve the gasket orientation and compare its marks with the matching places on the head and block. A continuous fire-ring track can suggest a route between cylinders or into the cooling jacket, depending on its endpoints. Coolant deposits are less specific, and a removed composite gasket can show little sign of a real liquid leak. If the original surfaces have been cleaned, use surviving photographs and earlier test results to guide further inspection. [Victor Reinz gasket damage analysis](https://www.victorreinz.com/en/service-downloads/practical-information/composite-cylinder-head-gaskets-and-damage-analysis.aspx)

Release the head bolts in the stages specified for the engine and index the valve-train parts as they come out. Once the original condition is recorded, protect open passages and select cleaning tools appropriate to the casting. Abrasive discs can change deck geometry and contaminate the oil circuit. [Honda head-bolt release](https://static.nhtsa.gov/odi/tsbs/2017/SB-10108291-9340.pdf#page=9) · [Subaru component indexing](https://static.nhtsa.gov/odi/tsbs/2019/MC-10154203-9999.pdf#page=10) · [Fel-Pro surface preparation](https://www.felpro.com/technical/tecblogs/tools-to-use-for-gasket-surface-preparation.html) · [GM abrasive disc bulletin](https://static.nhtsa.gov/odi/tsbs/2022/MC-10222732-0001.pdf)

The previous revision passed 3 of 12 targeted checks. Routing v47 passed all 12. All 20 A1.B cylinder-head and valve-train tasks now have partial source mappings. The totals are 80 of 569 overall and 50 of 227 across A1–A3. The frozen assessment has no A1.B.1 item and retained four correct selections and 34 unanswered items. The next engine-block task is A1.C.1, engine installation and initial lubrication.

### A1 engine installation and initial lubrication

Routing v48 maps A1.C.1 to seven relationships. Oil level confirms the fill, while the applicable pre-start check establishes whether oil has been delivered. Chevrolet’s CT350/CT400 manual describes driving the pump through the distributor opening. Its LS3/LS376 long-block guide uses an external preluber and checks for a response at the engine gauge. Volkswagen describes a start-inhibited cranking procedure with starter cooling intervals. The Assistant asks for the installed engine or its procedure before selecting a method. Pressure observed only at an external priming tool leaves delivery to the engine unverified. [Chevrolet CT priming](https://www.chevrolet.com/content/dam/chevrolet/na/us/english/index/performance/resources/02-pdfs/02-15-2023/CT350-400-Tech-Manual-FINAL-2-13-23.pdf#page=10) · [Chevrolet LS long-block guide](https://www.chevrolet.com/content/dam/chevrolet/na/us/english/index/performance/resources/installation-guides/crate-engines/03-pdf/LS3-LS376-480%20-LS476-525-Performance-Long-Block-Installation-Guide-1.pdf#page=4) · [Volkswagen priming procedure](https://static.nhtsa.gov/odi/tsbs/2020/MC-10178419-0001.pdf)

Two installation findings can change the work before first start. A gap at the bellhousing calls for checking alignment and engagement before tightening. After a rod or main bearing failure, debris may remain in transferred oil-fed components. The remedy depends on the engine and the original failure. [Nissan mating-face alignment](https://static.nhtsa.gov/odi/tsbs/2022/MC-10226134-0001.pdf#page=27) · [GM oil circuit carryover](https://static.nhtsa.gov/odi/tsbs/2024/MC-10250775-0001.pdf)

Targeted development checks improved from 4/12 to 12/12. Partial source mappings cover 81 of 569 tasks, including 51 of 227 across A1–A3. The frozen assessment contains no A1.C.1 item and retains four correct selections and 34 unanswered items. A1.C.2, preserving matched components and their orientation during engine teardown, is next.

### A1 matched components during block teardown

Routing v49 maps A1.C.2 to eight relationships and reuses the installed bearing-clearance reference. Record each piston and rod assembly by cylinder and installed direction while that information is still observable. Keep fracture-split caps with their original rods and protect their mating surfaces. On the Honda rods described in ServiceNews, a factory stamp can identify a size class shared by several rods. A matching stamp cannot recover the original pairing after caps have been mixed. [Honda fracture-split rod guidance](https://static.nhtsa.gov/odi/tsbs/2017/MC-10108292-9340.pdf) · [Honda piston removal record](https://static.nhtsa.gov/odi/tsbs/2017/SB-10108291-9340.pdf#page=12)

Main caps bored in place require both the original saddle and the correct orientation. Index bearing shells by journal and housing half so wear can be traced after removal. A locating tang can seat while an incorrect shell blocks the oil feed. Verify the shell's oil opening against the actual passage. [Detroit Series 60 main caps](https://static.nhtsa.gov/odi/tsbs/2013/MC-10141048-9999.pdf#page=3) · [MAHLE bearing oil supply](https://www.mahle-aftermarket.com/media/local-media-north-america/pdfs-%26-thumbnails/mahle-engine-component-%26-filters-failure-guide.pdf#page=59)

Targeted development checks improved from 3/12 to 12/12. Partial source mappings cover 82 of 569 tasks, including 52 of 227 across A1–A3. The frozen assessment contains no A1.C.2 item and retained four correct selections and 34 unanswered items. The next task is A1.C.3, evaluating the block deck and casting condition.

### A1 block deck and casting inspection

Routing v50 maps A1.C.3 to six new evidence relationships and the existing gallery-plug leak check. Head and block inspections share a unit-aware flatness comparison. A measured block gap can be compared with a supplied block limit for the same path and span. A passing blade alone establishes a lower bound. The engine's procedure determines the inspection temperature, paths and allowable distortion. A groove crossing the gasket sealing land needs a separate depth measurement. Prior machining can affect whether another cut is permitted. [Subaru block deck measurement](https://static.nhtsa.gov/odi/tsbs/2015/MC-10141513-9999.pdf#page=3) · [Toyota 3VZ-E distortion and erosion inspection](https://static.nhtsa.gov/odi/tsbs/2018/MC-10145756-9999.pdf#page=26)

The casting references distinguish a visible surface mark from a verified coolant path, oil contamination from an identified internal leak, and coolant residue from its point of origin. Each bulletin retains its engine-specific scope. [GM liner-to-deck inspection](https://static.nhtsa.gov/odi/tsbs/2024/MC-11006353-0001.pdf#page=2) · [Cummins internal leak diagnosis](https://static.nhtsa.gov/odi/tsbs/2021/MC-10188844-9999.pdf#page=2) · [Stellantis external leak tracing](https://static.nhtsa.gov/odi/tsbs/2024/MC-11001459-0001.pdf#page=2)

Targeted development checks improved from 3/12 to 12/12. Partial source mappings cover 83 of 569 tasks, including 53 of 227 across A1–A3. The frozen assessment has no A1.C.3 item. Its four correct selections and 34 unanswered items were unchanged. The next unmapped engine-block task is A1.C.4, determining fastener reusability.

### A1 engine fastener reuse

Routing v51 maps A1.C.4 to six new relationships and two existing head-bolt inspection references. A torque angle alone cannot identify single-use hardware. Detroit’s DD13/DD15/DD16 crankshaft procedure illustrates why the joint matters even after the engine is known. It requires new rod-cap bolts and gives model-specific maximum lengths for the original main-cap bolts. The Assistant compares a reported removed-bolt length only when the engine and original hardware are identified. For Infiniti’s applicable VK56 vehicles, the revised rod bolt uses a different inspection from the original. When one bolt needs replacement, the bulletin specifies a matched pair on that rod. [Detroit crankshaft and bearing inspection](https://static.nhtsa.gov/odi/tsbs/2015/MC-10130403-9999.pdf#page=8) · [Infiniti ITB20-019](https://static.nhtsa.gov/odi/tsbs/2020/MC-10179558-0001.pdf)

For an identified ARP rod bolt, permanent elongation is the change between two unloaded measurements on that bolt. A loaded installation measurement serves a different purpose. Confirmed thread galling or corrosion also affects eligibility, even when the length change is within limits. [ARP stretch-gauge method](https://arp-bolts.com/tech/fastener-installation-overview) · [ARP fastener inspection](https://arp-bolts.com/tech/fastener-installation-faq)

Targeted development checks improved from 2/10 to 10/10. Partial evidence mappings cover 84 of 569 tasks overall and 54 of 227 across A1–A3. The frozen assessment has no A1.C.4 item. All 38 outcomes were unchanged, with four correct selections and 34 unanswered. The next unmapped engine-block task is A1.C.5, checking piston oil delivery.

### A1 piston cooling jet inspection

Routing v52 maps A1.C.5 to eight evidence relationships. The inspection follows the oil path from the supply gallery through the individual nozzle to the piston underside or cooling-gallery inlet. One dry outlet alongside spraying neighbors narrows the inspection to that branch when the outlets share a supply and test conditions. When all outlets appear dry, the next check is the shared feed and whether the design should have enabled cooling. On Audi’s documented EA888 circuit, the valve command and gallery switch provide separate observations. Neither measures the stream at each piston. [MAHLE nozzle damage and cooling path](https://www.mahle-aftermarket.com/media/media-global-%26-europe/products-and-services/technical_messenger/tm_issues_2026/technical_messenger_2_2026_en.pdf) · [Audi jet control and monitoring](https://static.nhtsa.gov/odi/tsbs/2013/SB-10067764-2280.pdf#page=33)

A passage check, spray-target check and clearance inspection answer different questions. Air passing through a nozzle leaves its installed spray direction unverified. A mark on a piston skirt directs inspection toward possible nozzle contact. A loose nozzle calls for checking its seat and retention. The Porsche bulletin applies to specified crankcase part numbers, and the Caterpillar fixture illustrates a target check for compatible equipment. [Porsche nozzle retention and passage check](https://static.nhtsa.gov/odi/tsbs/2025/MC-11015143-0001.pdf) · [Caterpillar alignment fixture](https://parts.cat.com/en/catcorp/product/5P-8709)

Targeted development checks improved from 1/10 to 10/10. Partial mappings cover 85 of 569 tasks overall and 55 of 227 across A1–A3. The frozen assessment has no A1.C.5 item. Its four correct selections and 34 unanswered items were unchanged. The next unmapped task is A1.C.6, replacing engine-block core and gallery plugs.

### A1 engine-block core and oil gallery plug replacement

Routing v53 maps A1.C.6 to nine installation relationships and reuses the existing guidance for leak origin, repair location and oil priming. Identify the passage and plug design, recover the removed plug, and inspect the bore before selecting the replacement. For the press-fit cup in Melling’s guide the driver contacts the inside bottom and seats the cup squarely. A damaged sealing land requires checking fit and approved bore repairs. The engine procedure determines the compound and seating depth. [Ford core plug service](https://www.fordservicecontent.dealerconnection.com/pubs/content/~WSPB/~MUS~LEN/19/SPB30022.HTM) · [Melling plug guide](https://melling.com/wp-content/uploads/2025/05/2026-plug-catalog.pdf#page=2)

GM specifies a recess for the rear gallery cups in PIP4836A. For the rear tapered plug on the listed 2009–2017 Corolla engines, Toyota instead checks projection above the bore boss at four points. A reading above the maximum at any point requires attention to clearance. The Assistant compares four reported heights for that repair and withholds a dimensional verdict when the readings or application are unclear. It directs the post-repair check to the affected fluid circuit. [GM gallery cup repair](https://static.nhtsa.gov/odi/tsbs/2015/MC-10127197-9999.pdf#page=2) · [Toyota galley plug repair](https://static.nhtsa.gov/odi/tsbs/2017/MC-10119410-9999.pdf#page=11) · [Land Rover coolant leak inspection](https://static.nhtsa.gov/odi/tsbs/2012/MC-10072217-0699.pdf)

Targeted development checks improved from 2/10 to 10/10. Partial mappings cover 86 of 569 tasks overall and 56 of 227 across A1–A3. The frozen assessment has no A1.C.6 item. All 38 outcomes were unchanged, with four correct selections and 34 unanswered. The next unmapped task is A1.C.7, inspecting cylinder walls and evaluating bore measurements.

### Foundation sprint 1 — source acquisition by diagnostic principle

Use the offline sourcing plan to select a batch, identify which technician decisions it needs to support, and review relevant existing evidence. All 569 A1–A8 tasks have an original decision question, a vehicle system, a primary principle and, where appropriate, a supporting principle. Each task retains its existing competency, candidate ID and review status from the task coverage report. These assignments describe acquisition work. Technical review still requires applicable evidence for the individual decision.

```sh
node --import tsx scripts/mechanic-model-lab.ts ase-sourcing-plan > /tmp/ase-sourcing-plan.json
jq '.batches[] | {batchPriority, principle, unmappedPrimaryTasks, sourceBrief}' /tmp/ase-sourcing-plan.json
jq '.tasks[] | select(.principles | index("loaded-electrical-circuits")) | {id, system, decision, candidateId}' /tmp/ase-sourcing-plan.json
```

The first principle owns the task for scheduling and counting. Supporting links show where the same source might help a second decision. Electrical load and return paths are the agreed ingestion pilot. Subsequent briefs are ordered by primary tasks without a candidate, then by the number of subjects containing those gaps, then by name. Within each batch, acquire evidence for unmapped decisions first, then deepen the partial mappings. Within those groups, higher section share of its subject exam comes first, with numeric task ID as tie-breaker. Section weight expresses the importance of the section as a whole. This acquisition queue can inform multiple delivery sprints. The 2026 guide edition and fingerprint are recorded in the report. [ASE guide](https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf)

At the Sprint 1 baseline, 19 sourcing briefs partition 483 unmapped tasks and 86 partial candidates. For the electrical pilot, 48 tasks have electrical circuits as their primary principle, including 42 with no candidate across seven subjects. Another 21 cite it as a supporting principle. Start Sprint 2 with a permitted chapter on meter setup or loaded-circuit measurement. Preserve its edition, attribution and exclusions, then identify exactly which decisions the chapter supports. The next highest-volume briefs are command and feedback (72 unmapped primary tasks), fluid pressure and flow (61), geometry and motion (54), and dimensional measurement (50). For example, A1.C.7, A3.B.12 and A5.C.10 can share metrology sources while retaining separate evidence for bore serviceability, gearbox shim selection and brake machining allowance. [BCcampus multimeter text](https://collection.bccampus.ca/textbook/EnCFy7eD/)

### Foundation sprint 2 — bounded educational chapter import

The pilot adapts four principles from chapter 45 of *Basic Motor Control*, edition 1.00, by Aaron Lee and Chad Flinn (BCcampus, 2020). SupercarDash paraphrased selected prose, recorded measurement conditions and limitations, and added task mappings. The publisher permits commercial adaptation with attribution under CC BY 4.0. The pilot excludes video, diagrams, quizzes, glossary entries and third-party material. [Chapter and attribution](https://opentextbc.ca/basicmotorcontrol/chapter/meters/) · [Edition history](https://opentextbc.ca/basicmotorcontrol/back-matter/versioning-history/) · [License](https://creativecommons.org/licenses/by/4.0/)

Preview a single adaptation offline. The report lists the exact claims supporting each technician decision and the electrical tasks that still need sourcing.

```sh
node --import tsx scripts/import-educational-chapter.ts examples/engineering-chapters/basic-motor-control-meters.json
```

The importer accepts up to 24 claims and 64 KiB per chapter. An editor checks the chapter, edition, reuse rights, exceptions, technical scope, and each task link before adding the normalized adaptation digest to the registry. Each claim retains its source section, conditions and outstanding vehicle-specific evidence. Keep public-facing attribution with any later authorized display. This stage stores internal review material. The application’s published diagnostic rules and exam score use their existing evidence gates.

To apply, point `DATABASE_URL` at the intended development database, apply the repository migrations there, and append `--apply` to the preview command. One transaction writes the source and its principles. An exact replay inserts zero. For a replacement, register a new digest and revision and put the expected active revision in `supersedes`. Concurrent imports serialize on the existing source lock. Historical revisions retain their evidence and replaying a retired edition leaves it retired.

The chapter contributes to nine of the 42 electrical decisions that lacked a primary candidate at the Sprint 1 baseline. It also adds evidence for three existing partial candidates. The 33 remaining decisions include alternator output under specified load and ignition secondary insulation. Neither can be resolved with a general meter reference alone. The development report distinguishes chapter support from demonstrated task completion.

### Foundation sprint 3 — shared reasoning for loaded circuits

The starter, cabin blower and electric fuel pump use one relationship between current, resistance and voltage loss. Each application supplies its operating condition and the output to observe. The shared reasoner distinguishes an unloaded observation, a loaded observation and an unknown test state. It can interpret an explicitly reported comparison with a service limit for a feed or return. A bare reading leaves the comparison open. The motor's terminal voltage and the drop across a cable answer different questions.

The Assistant draws its public explanation from automotive reference links. A qualified shop can compare the paths under the specified load, then check cranking speed, blower operation or fuel delivery as appropriate. The reasoner does not set OEM limits. [Fluke voltage-drop diagnosis](https://www.fluke.com/en/learn/blog/automotive/electrical-automotive-troubleshooting) · [Delphi fuel pump electrical testing](https://www.delphiautoparts.com/en-us/resource-center/article/how-to-perform-a-voltage-drop-test)

For internal evaluation, point `DATABASE_URL` at the development database containing the Sprint 2 chapter. Run the following lookup with `starter`, `blower` or `fuelPump`. It returns the active, permitted chapter claim with its locator and attribution. All three applications retrieve the same chapter claim. Of their three application tasks, only A6.B.11 has a direct mapping in the chapter. Blower task A7.C.2 and fuel-pump task A8.C.5 use the relationship by analogy. These links do not earn new coverage. Consumer conversations have no dependency on this database lookup.

```sh
node --import tsx scripts/mechanic-model-lab.ts circuit-principle-review starter
```

Sprint 4 compares answers on fresh problems with no evidence, automatically selected evidence and manually selected evidence. Keep saved customer inquiries out of development.

### Foundation sprint 4 — controlled electrical transfer experiment

**Hold expansion pending a successful transfer test.** Six new evaluation-only inquiries produced 18 real responses from the same on-device Apple SystemLanguageModel on macOS 26.6.2 (25G83). Each request used a fresh session, greedy decoding, a 384-token response budget, identical instructions and the same list of decisions and next tests. The order rotated across cases. The automatic arm selected a component from inquiry text using the Sprint 3 matcher. The reference arm used a claim selected before execution, including an empty selection for an unavailable specification. The model saw no answer key, case ID, retrieval-arm label or expected next test.

| Evidence supplied | Schema-valid responses | Exact responses | Input / output text tokens | Mean generation time |
|---|---:|---:|---:|---:|
| None | 4/6 | 0/6 | 1,586 / 803 | 1.80 s |
| Automatic | 4/6 | 0/6 | 2,016 / 1,238 | 2.75 s |
| Manually selected | 3/6 | 0/6 | 2,005 / 918 | 2.13 s |

The original run can be checked against the SHA-256 of its 18 raw receipts, `14983b06e20bc901759fdb52f40041f8dec15f4db239700ec2937d87aa853f30`.

Exact scoring requires the expected conclusion, expected next test and valid supplied-source IDs, in the requested JSON schema. The prose still needs mechanic review. Token counts cover input and output text as counted by the local model. The external inference fee was zero. No production Groq credential was configured in the checkout.

- **Retrieval.** Three of five inquiries with available evidence retrieved the reference claim. “In-tank lift unit” missed the fuel pump. “Heater fan” retrieved the voltage-drop principle for a resistance-meter question.
- **Knowledge.** No source in the snapshot gave a factory limit for an unidentified, modified starting system. Its reference arm received empty evidence. The appropriate next step is to identify the installed system and its applicable source.
- **Reasoning.** Given the selected resistance-test principle, the model explained why the powered measurement was invalid but selected configuration identification as its next test. The no-evidence starter answer proposed connecting the battery for a resistance test. That advice is unsafe.
- **Output.** Seven responses failed the JSON contract. On the pump-feed case, all three began with the expected conclusion and next-test labels, then repeated prose and failed to produce a valid response. Those outputs earned zero exact credit.

This is a small, labeled-choice experiment on a local model. It does not establish Groq behavior, ASE proficiency or production readiness. Keep the six cases out of ingestion and training. Before increasing source volume, compare on fresh cases with the intended pilot model, enforce structured output and evaluate retrieval of the measurement method as well as the component. The owner reviews the blinded answers and any safety failures before the investment gate is revisited.

To reproduce, use a capable Mac with Apple Intelligence available, macOS 26.4 or later and the Swift toolchain. Point `DATABASE_URL` at the isolated development database containing the approved-for-internal-review Sprint 2 chapter, then run the command below. The output directory must be new. It contains the frozen inputs and evidence provenance, raw receipts, scores and a blinded worksheet. The model executes on-device. [Apple language-model sessions](https://developer.apple.com/documentation/foundationmodels/languagemodelsession)

```sh
node --import tsx scripts/mechanic-transfer/run.ts /private/tmp/scd-transfer-new
```

### Foundation sprint 4 retest — measurement selection and constrained answers

The reference Assistant distinguishes a resistance measurement from a voltage-loss observation and a request for an installation-specific limit. It recognizes an in-tank lift unit as an electric fuel pump. Resistance guidance asks the shop to isolate the circuit and verify zero voltage before retesting. A continuity reading alone leaves performance at operating current unresolved. [Fluke resistance measurement](https://www.fluke.com/en/learn/blog/digital-multimeters/how-to-measure-resistance)

The development harness freezes six new inquiries and their keys in the v2 edition. Each model receives the same three evidence conditions, fresh sessions and a 384-token completion budget. The on-device Apple decoder uses a generation schema. For the pilot weights, llama.cpp constrains decoding to the JSON schema exported from the scoring contract. Scoring still checks the chosen conclusion, next test and citation validity. Human review assesses the explanation, unsupported specifications and safety. A correctly shaped answer can contain a mechanical error.

Use a new private output directory for each run. For the Apple control, pass `apple` after the directory. For the local pilot, start a loopback llama.cpp server with the GPT-OSS-20B MXFP4 weights, the model's Harmony template and the `gpt-oss-20b` alias. Set `PILOT_MODEL_PORT` if the port differs from 18174. Point `DATABASE_URL` at the development review database with the Sprint 2 chapter.

```sh
node --import tsx scripts/mechanic-transfer/run.ts /private/tmp/scd-transfer-v2-new pilot-local
```

For the prior-system control on the same six inquiries, use a separate checkout of commit `123e0ee` and substitute the v2 evaluation file for that checkout's v1 fixture before running its original Apple driver. The v2 experiment is reproducible at `67529a9`. The original v1 experiment is reproducible at `123e0ee`.

**Results on the frozen v2 cases.** All 54 calls ran locally. The previous Apple implementation is the paired control on the same questions. Those two runs changed both retrieval and decoding. The three evidence arms within each run isolate the effect of supplying evidence.

| Model and implementation | Schema-valid answers | Exact with no evidence | Exact with automatic evidence | Exact with manually selected evidence |
|---|---:|---:|---:|---:|
| Apple, previous implementation | 12/18 | 0/6 | 0/6 | 1/6 |
| Apple, constrained decoder and revised retrieval | 18/18 | 1/6 | 1/6 | 1/6 |
| Pilot GPT-OSS-20B, constrained decoder and revised retrieval | 18/18 | 2/6 | 3/6 | 3/6 |

For the pilot, retrieving the loaded-path principle improved the fuel-feed loss decision on R03. It also correctly handled the powered resistance test and withheld the unknown controller specification. R02 exposed disagreement between the explanation and machine-readable action. The prose calls for checking the untested positive path, but the selected action calls for an isolation retest. On R06 the written key requires checking loaded paths, while a targeted starter-feed drop test could be reasonable for the removed cable. Keep the original score and have the owner adjudicate that distinction blind.

Across the six cases, automatic evidence selection agreed with the prespecified selection on four, up from three. Both implementations found the selected evidence in three of five cases with available evidence. The revision recognized the in-tank lift unit and the powered ohms test, and withheld general evidence for an unknown factory limit. It missed a return-side comparison phrased by probe placement and selected resistance setup for a question about what a continuity beep proves under load. The pilot averaged 2.17 seconds per automatically grounded answer and used 2,265 prompt tokens and 989 completion tokens across those six calls. External inference fees were zero.

The pilot used the verified MXFP4 weights (SHA-256 `8ecb5d4ad6172c63f9cbf1a07a04e525985a8a11a6e516da02b674c4010de716`) with llama.cpp build `b13002-e339c7d31`, the model's Harmony template, low reasoning effort and a reasoning budget of 128. Its 18 raw receipts have SHA-256 `0ed1ef7a88f1c8315a6c604a77ff3054e32899c68848d8dcf2a19a6efc8b1e08`. Hosted Groq latency, accounting and answer parity remain unmeasured. [Model distribution](https://ollama.com/library/gpt-oss:20b)

**Continue to hold broad ingestion.** One additional exact answer on six cases warrants a follow-up. Review disagreement between the action label and the explanation, distinguish a completed test from the decision now being asked, and allow for mechanically equivalent next tests during blinded review. Use fresh cases for the next comparison. The fixed A1–A8 assessment remains at four correct and 34 unanswered.

### Foundation sprint 4 follow-up — measurement intent and action consistency

The reference Assistant distinguishes a completed continuity measurement from a question about operating current. For supported electrical readings, the admin evaluation response includes an optional `guidance.nextTest`. Its first displayed check uses the text associated with that action. A reported return loss within the vehicle limit under load directs the technician to the positive feed. A resistance reading on a powered circuit calls for isolation and a zero-voltage check before retesting. The deterministic route uses the existing source references.

In the local transfer experiment, the model selects a bounded circuit plan and any evidence IDs it used. The selected plan supplies the conclusion, action code and technician-facing text. The vocabulary includes inconclusive evidence, both sides of the circuit, and both within-limit and excessive-loss findings. Raw model selections remain available in the receipts. A wrong selection produces consistent but mechanically wrong advice. Human review must assess that distinction.

The six v3 inquiries and strict scoring keys were frozen before model execution (SHA-256 `6fe13e018527f96b659e904770d026e8128b2de7931647b98fcfb0796ebdb0d0`). They are fresh phrasings within the same narrow electrical scope. To reproduce the paired control, copy the v3 file over the v2 fixture in a clean checkout of `67529a9`. Run each checkout’s transfer driver against the same local model and internal review database, with a separate new output directory for each invocation. Each implementation makes 18 calls. The model sees the inquiry, its plan or response vocabulary, and the evidence selected for the arm. Scoring requires exact agreement on the conclusion and action plus valid citations. The blind review packet allows the owner to credit a mechanically equivalent test separately.

The direct admin evaluation service produced the expected machine-readable next check in five of six v3 cases with zero provider calls. The repeated starter feed-loss measurement still produced general guidance. This is a regression check: inspection of the deterministic outputs informed a routing fix for an installation-specific voltage-drop limit and adjustments to how measurement reports are scoped. The fixed 38-item A1–A8 development assessment remained byte-for-byte identical at four correct and 34 unanswered.

| Local GPT-OSS-20B on v3 | No evidence | Automatic evidence | Manually selected evidence | Valid format |
|---|---:|---:|---:|---:|
| Previous implementation | 3/6 | 3/6 | 3/6 | 18/18 |
| Bounded plan selection | 2/6 | 1/6 | 1/6 | 18/18 |

**Keep the model candidate in evaluation.** Automatic selection matched the prespecified evidence on six cases, up from four. In the revised automatic arm, F01 selected a broader loaded-path check, F02 reversed the measured side, and F03 chose the correct mechanical check but cited an ID it had not received. F04 was fully correct. F05 and F06 asked for clarification despite enough information to choose a more specific answer. The revised automatic arm used 3,928 prompt and 500 completion tokens, compared with 2,163 and 1,014. The shorter answers increased total tokens because the plan descriptions enlarged the prompt.

Replaying the two previously observed failures produced the expected action on R02. On R06 the candidate recognized unproven capacity and chose a targeted feed test. Its exact score remains a miss against the original two-path key. Mechanic adjudication is pending. All inference ran locally. The v3 raw receipts have SHA-256 `b6c198740a62567e65e300dc93865860fb8c9e72614b7e52d0c7a03af24da0bb` for the control and `8b3a1ff62dbefc7b6e0d935f1e3dd65611f90055e4d7b1d49c03f2ce3a2e4575` for the candidate.

The next comparison should extract the measured endpoints, load state, comparison and requested decision before selecting the next test. Constrain citations to evidence actually supplied, retain an explicit unknown state, and evaluate on unseen cases before expanding the source collection. These electrical checks do not establish ASE readiness.

### Measurement-first electrical transfer experiment

The local model extracts the meter mode, both probe locations, electrical state at the time of measurement, comparison with the applicable service limit, and the technician’s question. A shared circuit rule interprets the observations. Reversing the order of the probes preserves the measured path. Unknown endpoints cannot implicate a cable, and a resistance measurement on an energized circuit triggers the isolation check. The decoder and application both restrict citations to the evidence supplied for that individual call. This validates citation identity. A mechanic must still determine whether a cited principle supports the advice.

The six-case v4 edition includes independently specified observation labels and action keys. Its SHA-256 is `13e574b4075269df0d37d5666c9864c9fbbe07cd35af3c44a5ab36388b913fab`. Labels were frozen before model execution. Scoring accepts either order for identical probe pairs and grades meter, endpoints, electrical state, comparison and question independently. The exact-answer score retains the previous requirement for the correct conclusion, next check and a valid citation list. The model sees the inquiry and the evidence for its arm. Expected facts and scoring keys are kept in the evaluation process.

For a paired reproduction, use the local Sprint 2 review database and the same loopback pilot runtime as the v3 comparison. In a checkout of `31e16fb`, replace the v3 edition with the six v4 records after removing the new `measurement` key from each record. Run each checkout’s `scripts/mechanic-transfer/run.ts` with a new private output directory and `pilot-local`. The per-call receipts retain the original selections, and the candidate results file also records the interpreted measurements and agreement by field.

The reference Assistant continues to use its deterministic guidance. It recognizes a confirmation of a loaded starter measurement and interprets supported battery-to-load terminal pairs in either order. An unverified blower or pump housing does not establish a return terminal. All six earlier v3 inquiries produced the keyed machine-readable action, including the previously missed repeated starter measurement. On v4 the reference path produced the keyed action on one of six. Three routed to the provider eligibility path and were not sent to a hosted service. Two produced deterministic guidance without a specific action code. The model experiment is a separate local evaluation of those inquiries.

| Local GPT-OSS-20B on v4 | No evidence | Automatic retrieval | Manual evidence | Valid responses |
|---|---:|---:|---:|---:|
| Previous direct plan selection | 5/6 | 5/6 | 3/6 | 18/18 |
| Measurement extraction, exact answers | 3/6 | 3/6 | 2/6 | 18/18 |
| Measurement extraction, all observation fields correct | 2/6 | 3/6 | 2/6 | 18/18 |

The automatic arm extracted meter mode and service-limit comparison correctly on all six inquiries, the probe pair and electrical state on five each, and the requested decision on four. Two inquiries explicitly asked whether wiring could carry operating current. The model returned a general interpretation request in both, so the rules asked for clarification despite correctly extracted measurements. On a third inquiry the model mislabeled the starter housing and missed the reported working current. It correctly requested clarification when the actual test points were missing. All three incorrect automatic answers asked for clarification. The previous implementation and the candidate both retrieved the selected source for three of the six inquiries. Manual selection did not improve exact accuracy.

On the six earlier automatic-retrieval cases the candidate scored 2/6, compared with the previous 1/6. It recovered the earlier feed-loss answer with valid citations and missed the external voltage on a resistance test. The paired v4 automatic arm consumed 3,142 total tokens versus 4,311 for the control. All 42 calls across the paired comparison and replay used the local weights. The v4 control and candidate receipts have SHA-256 `9a12afe8ac1eca331ec789e9728998d68f71e79b27a91e4df71f1cec5f97ee4a` and `3c0fba4ce243df0bb666073319f44065827275bafe0e56a934737fa7675ecb69` respectively.

Keep the measurement extractor in development. Prioritize grounding the current-carrying-capacity question and explicit energized or loaded state in the technician’s words. Evaluate those fields and false positive rates on unseen reports, including unsupported and contradictory observations. Further chapter ingestion can wait until the system reliably uses facts that are already present. The fixed A1–A8 assessment remained at four correct and 34 unanswered.

### Grounding electrical questions and operating conditions in the report

The reference Assistant and the local measurement experiment now distinguish the technician’s question from the conditions reported during the test. A current-capacity question can refer to the supply lead, return lead or complete circuit. Only reported observations establish operating current, an isolated cable, an unloaded connector or external voltage. A suggested future test supplies no observed load state. An explicit pair of measured terminals can correct a model extraction. A report of missing probe locations or conflicting load states can remove an attribution. Each supported action still uses its existing circuit plan. The local model experiment keeps the original extraction in its raw receipts.

The six fresh v5 inquiries and their measurement and action keys were frozen before inference, SHA-256 `9fd306b1218fe7cf245b7b00b3b89fb322043f4b7250f0b5c996bec0bf7b07ab`. They include two capacity questions, a powered resistance reading, a measured excess under load, an unknown load and unknown probe locations. Regression checks also cover a proposed test, power supplied to the meter itself, a hypothetical load, conflicting readings and an excluded 48 V starter-generator. For the paired pilot control, substitute the unchanged v5 file for the v4 fixture in a checkout of `d96843d`, then run the existing pilot-local transfer command in each checkout on the same local weights, evidence database and runtime settings.

The reference Assistant returned the keyed action without a model call on 6/6 fresh inquiries, up from 3/6. On the two incomplete reports, it asked for the missing load state or probe locations. On the earlier v4 edition it returned the keyed action on 3/6, up from 1/6. Replaying the six earlier automatic-retrieval model receipts with the new interpretation rules raised exact agreement from 3/6 to 6/6. The earlier cases informed the changes and serve as regressions. The fresh comparison below measures transfer.

| V5 evidence condition | Previous exact actions | Revised exact actions | Previous complete measurements | Revised complete measurements |
|---|---:|---:|---:|---:|
| No evidence | 2/6 | 5/6 | 1/6 | 4/6 |
| Automatic retrieval | 3/6 | 6/6 | 3/6 | 5/6 |
| Manual evidence | 3/6 | 6/6 | 2/6 | 5/6 |

All 36 responses were schema-valid. Automatic retrieval supplied the prespecified evidence on 6/6 inquiries, up from 5/6. Scoring the candidate’s same six automatic receipts with grounding disabled produced 3/6 exact answers. Grounding corrected both capacity questions and the powered resistance test. The remaining fact error was on G05. The model failed to preserve the reported above-limit comparison while correctly asking which two points were measured. The no-evidence arm also misread a request to localize a measured loss as a feed-capacity question on G06. Exact agreement here includes conclusion, next check and citation validity. The combined review packet includes the actual answers for blind mechanic assessment.

The control and candidate used 3,320 and 3,419 total tokens respectively across their six automatic-retrieval calls. Inference ran locally. The v5 raw receipt SHA-256 values are `152b81ef2bdc124f91e5b4a395be481013e36e243554ed9b8e4c1d41e020f9b4` (control) and `e3384d894c7502452db2932920e299fbaa153008e734414ec93cdc6c74e2a391` (candidate). The fixed 38-item A1–A8 development assessment remained at four correct and 34 unanswered.

For the next sprint, test transfer to a second measurement family using the existing source registry and acquisition queue. Preserve independently reported readings even when missing prerequisites prevent interpretation. Distinguish a request to localize an observed loss from a question about capacity. Keep the electrical packet available for the owner’s blind review before expanding ingestion or promoting the pilot.

### Transfer to automatic-transmission main-line pressure

The sourcing plan places fluid pressure and flow third, with 61 unmapped primary decisions. This sprint tested one existing pressure application from that family. The registry already distinguishes the controller’s pressure target, pressure measured at the corresponding port and the applicable service range. Ford’s example is scoped to the listed transmissions and conditions. Its pressure values are not universal specifications. [Ford TSB 25-2301, procedure B](https://static.nhtsa.gov/odi/tsbs/2025/MC-11021972-0001.pdf#page=11)

The electrical and pressure paths now share the report and question splitter. The pressure path retains each independently reported numeric value and unit in the answer and in `guidance.pressureReadings`. It can request the absent physical gauge reading, ask for a matching capture, or compare the gauge with a range explicitly supplied for the operating point. A pressure inside the idle range answers a question about that test point. A question about delivery volume at another load calls for the application-specific delivery check. The Assistant uses its existing service references and unit conversions, and performs this reasoning locally.

Eight fresh inquiries with keyed readings and actions were frozen before inference. Edition SHA-256 is `b175a98f1387f01f24e2dcf460a901e9d8f93e67522a01a0369a8d178ccc893b`. The revised reference Assistant returned all reported readings with their units and selected the keyed next action in 8/8 through the existing evaluation service, with zero provider requests. The previous version, at `3bf40d1`, discarded the displayed numeric observations on the mismatched-gear inquiry, treated a proposed future gauge value as a reason to match samples, and asked about capture conditions on the delivery-capacity inquiry. Its existing range arithmetic already handled the within-range and below-range examples.

Run the local model comparison with `node --import tsx scripts/mechanic-transfer/pressure.ts <new-private-directory>` against the existing loopback GPT-OSS-20B runtime. Both arms receive the same inquiry, action vocabulary and independently authored registry principle. The second also receives parsed observations, supplied limits, capture conditions and the classified question. The model receives no keyed next action. The strict score checks the action and both reported readings, including absent roles and units. Its free-text explanation is reserved for blinded mechanic review. The private run directory contains the design, raw receipts, individual results and packet.

The first local pressure pilot produced 16 schema-valid responses and zero fully correct payloads in either eight-case arm. With the inquiry alone, 3/8 retained both readings and 1/8 selected the keyed action. Adding the observations yielded 1/8 and 0/8 respectively. The model sometimes copied an action code into a string intended for a pressure, even when its explanation quoted the right reading. It frequently selected generic insufficient scope when the report allowed a specific request. The first run’s receipt digest is `a7b885d907af8258773decc6427204e048e88bba73eedd1edf081ec54e8fa4f8`. The reference Assistant’s deterministic actions are a separate result.

**Typed-pressure confirmation.** The second edition contains six different inquiries and was frozen before running either response contract (SHA-256 `49c45b162ae5e96e33d886e1731e2d01c360dd72fa6d7a91d3dd33643e1ebc9d`). The revised decoder requires each reading to be null or an object containing a nonnegative number and an allowed unit. The prompt distinguishes an out-of-scope inquiry from an in-scope inquiry with a missing prerequisite. To reproduce the paired control, use `6386538` with the v2 fixture substituted for v1. Use `8af2e93` for the typed contract on the same edition.

| Six-case confirmation | Both reading fields correct | Action correct | Readings and action correct |
|---|---:|---:|---:|
| Original contract, inquiry only | 1/6 | 1/6 | 1/6 |
| Original contract, added observations | 0/6 | 1/6 | 0/6 |
| Typed contract, inquiry only | 3/6 | 3/6 | 2/6 |
| Typed contract, added observations | 4/6 | 3/6 | 2/6 |

All 24 confirmation responses met their transport schemas. The typed model still assigned a physical gauge value to an unreported controller command on T04. On T06 it retained the idle pressure and declined to reach a conclusion, but missed the more useful next action of verifying delivery at the relevant load. Keep the model in evaluation. The confirmation control and revised receipt hashes are `453567277340451131f3108afecaa70f1129fcda2688b7f1f843bcef2c547d1e` and `31d4e41fec2391337803b61b7c8731ef217eff3a42fb0c43a84269c487e4cf4b`.

The reference Assistant selected the correct action on all six confirmation inquiries and preserved both reading roles on five. The miss came from a pressure command whose gear and speed appeared between its label and numeric value. The parser now accepts those bounded qualifiers for either a command or a gauge. It preserves both values and still refuses to subtract them across different operating points. All six confirmation cases then matched on readings and action in a regression replay. The original eight also remained correct. The fixed A1–A8 development results remained at four correct and 34 unanswered.

On a final post-fix model replay of the confirmation edition, the observations arm preserved both roles on 5/6 and selected the keyed action on 3/6. Both criteria matched on 2/6. The inquiry-only arm remained at 2/6 exact. This recheck used the same six inquiries. Receipt SHA-256 is `8507705ab46bbbd3dff2feb36b52147d60ad80c5d417dfc52c1bfd868e0ca428`. The private combined mechanic packet pairs the final observations arm with the deterministic Assistant for each inquiry and keeps the answer key separate.

For the next sprint, give the model the verified action and pressure fields as immutable inputs and limit its role to explaining the decision. Test whether its explanation preserves the meaning of the readings, the operating conditions and the reason for the next check. Continue using the established service answer when an explanation contradicts any of those fields.

### Explaining a verified transmission pressure decision

The local explanation trial starts at the same conversation replay used by vehicle reasoning. It refuses to run if either pressure role, unit or next action disagrees with the frozen case key. For each accepted record it sends the inquiry, verified observations, finding, interpretation and next check to both arms. It alternates arm order and keeps the answer key out of model requests.

* The prose arm asks the model to explain the decision in its own words. Save that text for review. Transport success alone gives it no credit for fidelity.
* In the selection arm, the model chooses one of seven authored rationales. The application checks that choice against the service decision before appending the corresponding sentence. Unsupported selections, incomplete completions and extra fields retain the original assessment. Readings, their roles and units, the full service finding, the question or follow-up checks and sources come directly from the service. This tests whether the model can select an explanation. The model does not write the displayed sentence.

Run `node --import tsx scripts/mechanic-transfer/pressure-explanation.ts <new-private-directory>` with the loopback pilot server running. The packet randomizes both arms and the unmodified service answer within each inquiry, so the owner can judge whether the added explanation improves on the service wording. Score each free explanation on whether it (1) preserves roles, units and any values it repeats, (2) respects the limits of the reported gear, load, range and capture, and (3) explains the reason for the verified check without inventing a cause or procedure. Omission of a number alone is acceptable because the service displays the measurements alongside the explanation. Record omissions of an essential reason separately from contradictions. The public Assistant continues using its established deterministic pressure path.

The first explanation edition covers eight fresh inquiries and all seven pressure decisions. The service matched the prewritten action and both pressure roles on 8/8. In 16 completed local GPT-OSS-20B calls, the selection arm chose the supported rationale on 6/8. On E04 it selected the generic comparison-reference rationale even though command and gauge agreed and the missing evidence was the acceptable range. On E08 it selected matching test conditions where the missing evidence was delivery volume at load. Both returned the exact original service answer. The other six preserved every service field and appended only the permitted sentence. These are fidelity checks on this edition.

A developer reading of the free prose found a direct contradiction on E03. The model copied both values correctly but claimed that the neutral command and reverse gauge measurement came from the same neutral capture. E01 also prescribed reporting in kPa although another identified gauge unit was allowable, and E02 used “falls within” for a single target as well as for an acceptance interval. The prose remains available only for evaluation. The blinded packet contains 24 answers, including eight unmodified service controls. Owner judgments on usefulness and mechanical quality are pending.

Edition SHA-256 is `fa9b72ad23de4589b1c7f15b0e171b0c1b0c9653e54b0da5f4ddfd9bdbb43ffd`. The 16 raw receipts from llama.cpp build `b13002-e339c7d31` have SHA-256 `124f0d752d6dc35d9506e9e3896b4b74064fc2ab5db4c5dd70824f6174139b60`. The fixed A1–A8 development benchmark remains four correct and 34 unanswered. Return the next knowledge sprint to broad source acquisition: map a reusable, commercially permitted command-and-feedback reference to uncovered competency decisions and test retrieval on an unseen application.

### Command and feedback across vehicle systems

The source registry now includes four attributed adaptations from chapter 2 of Tony R. Kuphaldt’s *Introduction to Process Control*, ModEL, 7 August 2026 edition. The original publisher PDF SHA-256 is recorded in the adaptation. The author licenses the chapter under CC BY 4.0, which permits commercial adaptation with attribution. The local importer grants internal knowledge review. It stores the authored relationships, conditions, limitations and locators, excluding diagrams, exercises, whole documents and vehicle specifications. [Publisher’s chapter](https://ibiblio.org/kuphaldt/socratic/model/mod_introinst.pdf) · [License](https://creativecommons.org/licenses/by/4.0/)

| Reusable evidence | Example automotive decision | Evidence still needed |
|---|---|---|
| Distinguish target, controller effort and measured response | Did the cam or air door actually follow the request? | Vehicle signal definitions and measured travel |
| Check whether indications share a sensor | Does actuator feedback agree with independent door position? | Signal provenance and an independent physical reference |
| Compare command and response over time | Did a commanded change elicit a delayed response? | Synchronized capture and the applicable observation window |
| Account for load compensation | Does increased charging effort account for an added load? | Control mode, measured load and operating limits |

The chapter supplies partial support for **23 of the 72** previously unmapped primary command-and-feedback decisions, with at least one link in each A1–A8 subject. The other 49 have no direct support from this chapter. Mapping a principle leaves application-specific procedures, limits and exam performance to be established separately.

Use the existing development database and chapter importer. The local run inserted four records and an exact replay inserted zero. The task lookup first checks explicit links. If there are none, it retrieves up to four claims for the primary principle and labels them as analogy. Each result carries the source revision, attribution, locator and scope. This lookup runs in the internal model lab. The rear suspension task A4.B.27 has no direct chapter link.

```sh
node --import tsx scripts/import-educational-chapter.ts examples/engineering-chapters/model-process-control-feedback.json
# Append --apply with DATABASE_URL set to the intended development database.
node --import tsx scripts/mechanic-model-lab.ts task-principle-review A7.C.19
node --import tsx scripts/mechanic-model-lab.ts task-principle-review A4.B.27
node --import tsx scripts/mechanic-transfer/feedback.ts <new-private-directory>
```

The lookup returned one directly mapped claim for A7.C.19, four analogous claims for A4.B.27, and none for the unrelated A1.C.7 decision. Local transaction tests excluded retired, tenant-specific, unapproved and non-chapter sources in both lookup paths. The review experiment uses a fixed task ID, so it tests retrieval **after** task identification. It does not evaluate automatic task routing from customer text.

Six new synthetic rear-levelling inquiries were frozen before inference (SHA-256 `4d82578c74bcb8f0ce27140bb5a651f549a4a461815204cbb553d7d98d35c14a`). A loopback GPT-OSS-20B run alternated control and chapter order. Both arms received the same inquiry, instructions and response contract. The chapter arm also received four educational claims and their conditions and limitations. Neither arm received the answer key.

| Local GPT-OSS-20B | Completed | Keyed decision | Decision and citation policy both met |
|---|---:|---:|---:|
| Inquiry alone | 6/6 | 1/6 | 0/6 |
| Inquiry with chapter | 6/6 | 2/6 | 1/6 |

Five of six chapter responses met the citation criterion, which credits an appropriate abstention on the unsupported specification. Citation scoring distinguishes JSON null from the string “null”. On H3 the model selected a time trace but cited the more general loop-signals claim. On H5 its prose correctly requested manufacturer information and declined to invent a delay, but its decision code called for an independent reference. On H6 the control incorrectly treated duplicate readings from one parameter as independent corroboration. The chapter arm recognized the shared sensor, then offered trending the shared signal as an alternative to measuring the physical position. The blind owner review packet preserves all 12 responses. Exact action scoring does not establish prose quality or diagnostic competence.

Receipts SHA-256 is `162b0a7a9a0f5d775a5dc12983a7c0fcb2a2f6a16da5ad0b14d5fe4a7b2e8740` (llama.cpp `b13002-e339c7d31`). The fixed A1–A8 benchmark remains four correct and 34 unanswered. The next sprint should represent how observations were obtained (requested, sensor-derived, duplicated or independently measured) and use those relationships to choose the next check across systems. Evaluate transfer on a different actuator and retain the unsupported-specification case as a control.

### Testing where actuator observations come from

The internal feedback trial now represents the source of each observation. A request, electrical drive, position signal, second display of the same signal and independent physical measurement play different roles. The extraction includes pointers to whole statements in the inquiry. A deterministic planner uses those observations and the technician’s question to select a next check. A physical comparison applies only to the reported event. The planner has no OEM acceptance limits.

The pilot rejects missing or question-only pointers, contradictory comparisons and a comparison detached from its physical observation. It also checks for explicit physical-observation wording and matched-event language before reporting corroboration. These checks can reject valid language. A valid pointer on its own cannot establish that the model correctly understood a statement.

The evaluation pairs two local GPT-OSS-20B calls on each inquiry. Both receive the same numbered inquiry and four approved feedback claims. One chooses a decision directly; the other proposes observations for the planner. The scoring key stays outside both prompts. The six familiar rear-height inquiries are a regression set. Nine new HVAC air-door inquiries were frozen before inference (SHA-256 `3ce6ef0f8a2d3b9b6bf91fe222ada19add4de1e722bf997bb7571eb84c2a00d4`). They include unknown display ancestry, contradictory physical evidence, a corroborated sweep, a proposed future observation and an unsupported request for a factory time limit.

Run `node --import tsx scripts/mechanic-transfer/actuator.ts <new-private-directory>` with the local feedback chapter and loopback inference server available. The private packet contains both answers per inquiry. The design and receipts retain the source revision, model build, prompts, output contract and token counts. The public Assistant has no new provider calls or database reads from this experiment.

With hand-labeled observations the shared planner selected the keyed action on 9/9 new door inquiries and 6/6 familiar ride-height inquiries. On the actual local model run, all 30 calls returned a payload. The raw-receipt SHA-256 is `af135e8969fc2d39c5f3d704d1b8d7f66d4faa6c7ac010e644c537bbd02be20d` (llama.cpp `b13002-e339c7d31`).

| Exact next action | Direct model decision | Model extraction followed by planner |
|---|---:|---:|
| Fresh HVAC blend-door inquiries | 2/9 | 3/9 |
| Earlier rear ride-height inquiries | 2/6 | 0/6 |

On the nine new inquiries the model recovered the exact set of keyed fact types on 0/9. This strict metric requires both a sensor and its mirror when both are reported. D9 retained the mirror and reached the correct action but omitted its source signal. D8 asked for service information correctly while adding three unsupported facts. On D7 the technician had independently watched the door travel during the same sweep; the extraction omitted that observation and the planner requested a redundant check. Direct-model prose sometimes gave a better answer than its decision code. The blind packet keeps the full prose available for owner review.

Keep free-text extraction in internal evaluation. In the next sprint, let bench or partner data supply signal identity, shared origin, actuator identity and capture time directly. Exercise the same planner on those records, then evaluate extraction of one observation at a time where only text is available. The fixed A1–A8 development result remains four correct and 34 unanswered.

### Partner captures and single-observation technician notes

Development clients can submit a version 1 actuator capture for one vehicle and run. Each sample names its actuator, UTC timestamp (three to nine fractional digits), display channel, underlying physical or controller origin, and role. A channel identifies the readout. An origin identifies the signal it reads. Partners must use the same origin ID for all aliases of that signal. An unknown origin is explicit. A physical observation also declares direct visual inspection or an independent instrument.

The evaluator selects one actuator and timestamp. It reports how many samples it excluded and counts shared origins once. For a position comparison, sensor and physical observations must use the same partner-defined discrete position scale. It asks about mismatched scales, conflicting readings or capture times. A result applies to the selected instant. Different origin IDs cannot prove that the partner’s channel mapping is correct. Numeric tolerances, acceptable response times and vehicle-specific procedures require separate evidence.

The new modes use the existing non-production evaluation route, its admin session, same-origin check, organization membership, idempotency-key requirement and 4 KiB request limit. To post a capture, use the example below as the body and add the evaluator’s top-level `organizationId`. For a technician note send `mode: "ACTUATOR_NOTE"`, the organization ID and a single `note`. Both modes are stateless and return zero provider requests. The note response contains an advisory source label and a focused follow-up. It cannot establish that the actuator moved. The on-device model comparison runs offline only.

```sh
node --import tsx scripts/mechanic-model-lab.ts actuator-input-review examples/mechanic-training/actuator-capture-v1.json
# On a supported Mac with the on-device model available:
node --import tsx scripts/mechanic-transfer/actuator-notes.ts <new-private-directory>
```

The example is a synthetic intake-runner capture. Two displays repeat one position sensor’s “open” state while a separate camera records “closed” at the same instant. The result is `RECONCILE_FEEDBACK`. With only the two displays, the same planner requests an independent reference. Local checks also covered conflicting assignments to a single origin, matching physical evidence, a different actuator, a stale physical observation, an unknown channel, and an unsupported factory-limit request.

**Partner integration.** A partner tool can POST to the existing `/api/v1/intelligence/evaluate` transport on an enabled non-production deployment. Use a test bearer credential with the `mechanic:read` scope, a `mechanic.capture.review` test entitlement and quota, and an allowed sandbox vehicle and manufacturer. The request body has `product: "MECHANIC"`, the existing `vehicle` object and `input` set to the complete example file. The `vehicleRef` in the capture is a partner-local reference. Vehicle authorization still uses the separately resolved sandbox vehicle. Each authorized evaluation uses the existing commercial request accounting. Capture reasoning uses zero LLM tokens and persists no observations. The separate admin evaluation route also accepts a single technician note for review.

**Note evaluation.** Each synthetic note was classified individually using bounded text rules and, independently, Apple’s on-device SystemLanguageModel with greedy decoding. The model received the note and role definitions in a fresh session. The trial scores source identification only. It does not measure diagnosis, ChatGPT performance or GPT-OSS performance.

| Edition | Notes | Rule matches | On-device model matches |
|---|---:|---:|---:|
| Development | 12 | 12 | 5 |
| Calibration, after refinement | 8 | 8 | 4 |
| Additional transfer set | 8 | 6 | 5 |

Before refinement the rules matched 5/8 on the calibration set. On the additional transfer set the rules requested clarification for two statements whose origin was recoverable: a duplicate transducer readout and an ECU request phrased as “asked for.” The model recognized both but also treated an explicitly unperformed inspection as physical evidence. Keep model-proposed labels advisory. The local release receipt SHA-256 is `bdc3507239f9ee3a1987782cc6a4df4614f51fd2478b6785eae1231532b6591f`. The fixed A1–A8 development baseline remains four correct and 34 unanswered.

For the next sprint, exercise one real de-identified scan-tool export on the bench. Verify the tool’s channel dictionary, clock, actuator identity, display aliases and position scale with a technician. Then test the adapter against an independent observation from the same capture before enabling a partner deployment.

### Real export clock replay and outstanding bench evidence

The first field-data review used Dataset 1 from the authors’ BMW M235i driving capture, revision `12ae2e804dcfbbf76b389f8af8ce726f0cb6a2e5`. The vehicle CSV has 4,708 rows, a wall-clock column with six fractional digits, an elapsed-seconds column, and a column labeled *Throttle Position*. The published description establishes a real vehicle recording. It does not identify the underlying throttle signal, whether the value represents a request or feedback, the position scale, or the time-zone offset. The synchronized images look through the windshield. They cannot confirm throttle-plate movement. The repository contains only aggregate results and source references for this capture. [Recording and camera setup](https://github.com/cloudpose/smartphone_driving_dataset/tree/12ae2e804dcfbbf76b389f8af8ce726f0cb6a2e5)

The export spans 341.985119 elapsed seconds. It contains 4,708 distinct wall timestamps but only 4,700 distinct millisecond buckets. Eight buckets each contain two different samples. Rounding before correlation could make two measurements appear simultaneous. Version 1 now accepts UTC timestamps with three to nine fractional digits and selects the original timestamp string exactly. An adapter dealing with different clock resolutions needs evidence of synchronization before combining observations.

The offline clock check reads the named column and rebases the whole-second component to a synthetic UTC origin. It preserves the source intervals and fractional digits without assigning a real UTC time to the vehicle. On that replay, the previous schema rejected all 4,708 six-digit timestamps. The revised capture path accepted all 4,708, preserved all eight distinctions, and asked for the unidentified signal source on every row. No physical samples were added. The replay does not establish calibration, clock accuracy or mechanical agreement.

To reproduce from a locally supplied copy of the pinned CSV, run:

```sh
node --import tsx scripts/mechanic-transfer/capture-clock.ts /path/to/dataset1_car.csv Time
```

The source CSV SHA-256 is `ee6cb0de742c17a568ad12871229fd0364f3095cdb531fc739de3711521fe1ca`. For the outstanding physical check, provide a de-identified excerpt of a single actuator test, the tool/channel definition and scale, and a timestamped technician observation or independent instrument reading of the same mechanism. Include how the two timestamps reference the same event. A wall-clock time without an offset or a road-facing video alone leaves that comparison open.

### Interpreting throttle feedback on different scales

The A8 engineering evidence index now links a published Toyota example to engine-control feedback and driveability observations. At the wide-open point in NASA’s plot, Techstream displays 65.0%, the VTA1 signal is at 81.5% of its 5 V reference, and the plate is at 90° absolute. The closed stop is 6° absolute, giving 84° of travel. A technician seeing 65% on this particular display could therefore be looking at a fully open plate. [NASA technical assessment, figure 6.4.2.3-2, p. 60](https://static.nhtsa.gov/odi/inv/2014/INRD-DP14003-60186P.pdf#page=60)

The record supplies an original summary for internal review. The published figure gives a relationship between scales for the illustrated setup. Applying it to a field capture requires identifying the actual channel, its reference and its calibration. The BMW recording still lacks that information and a synchronized physical observation.

### Sprint 2 · Selecting measurement methods on the consumer path

Routing v54 uses the measurement question and its reported observations to select a common electrical or actuator interpretation method after the existing safety and specialist checks. The selector distinguishes a request for a circuit specification, resistance-test validity, incompatible voltage references, unloaded current capacity, actuator response timing and scan-signal origin. An identified unloaded blower test no longer prompts the user to repeat whether the blower was connected. The methods reuse existing circuit plans and public technical references. Selection requires no database read or model call.

We replayed the Sprint 1 inquiries against v53 and v54 through the consumer conversation path. Scoring required the final reply to address the full decision without adding an unsupported observation. This was an engineering review, with the questions and criteria available during implementation.

| Measure | v53 | v54 |
|---|---:|---:|
| Loaded electrical inquiries, full conclusion | 1/5 | 3/5 |
| Command/feedback inquiries, full conclusion | 0/5 | 2/5 |
| Four transfer inquiries reserved during Sprint 1, full conclusion | 0/4 | 2/4 |
| Existing electrical editions v1–v5, exact next-test action | 22/30 | 23/30 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The revised replies rejected the externally powered washer resistance test, requested an applicable factory ground-drop specification, distinguished mirrored position displays from independent evidence, and selected a synchronized request/response trace for the single shutter sample. The cooling-fan inquiry with two different voltage references and the sliding-door inquiry with unverified harness isolation met their full transfer criteria. The wastegate and ride-height replies selected the relevant method but omitted the reported sticking rod and the recovery after the load change, respectively. These two are partial results.

The next reasoning work is to bind the selected method to the actual endpoints, quantities, signal roles and prior observations. The rear-wiper inquiry still fails to calculate the 0.67 V drop, and the blower follow-up still fails to localize a return path already reported above its limit. Keep the published circuit and actuator methods distinct from an OEM specification or a verified vehicle finding. The partner API benchmark gate and hosted provider were outside this consumer-path change.

### Sprint 3 · Reasoning from loaded circuit measurements

Routing v55 can calculate the directed voltage difference between named low-voltage terminals and use two reported service-limit comparisons to choose the next check. Both operations run on the consumer conversation path and use the existing electrical evidence and service actions. The calculation preserves polarity, normalizes millivolts and ties each reading to its endpoint. When a common operating condition is reported but synchronization is unclear, it distinguishes the arithmetic difference from a confirmed path drop. It asks for the missing reference or a matched test when the measurements cannot be compared.

On the five Sprint 1 loaded-electrical inquiries, full conclusions increased from 3/5 to 5/5. The rear-wiper answer calculated 12.46 V minus 11.79 V as 0.67 V along the positive feed. On the slow-blower follow-up, the assistant selected a sectional return-path test after the feed met its limit and the return exceeded its limit. Six additional development checks covered mixed units, reversed endpoints, reversed failing side, a missing reference, different measurement times and an unmeasured return. All six produced the intended calculation, test or clarification. Their criteria were available during development.

| Other development checks | v54 | v55 |
|---|---:|---:|
| Command/feedback inquiries, full conclusion | 2/5 | 2/5 |
| Sprint 1 transfer inquiries, full conclusion | 2/4 | 2/4 |
| Electrical editions v1–v5, exact next-test action | 23/30 | 23/30 |
| A1–A8 fixed development assessment, scored answers | 4/38 | 4/38 |

The two A6 prompts about starter feed and alternator output now receive the correct arithmetic difference and endpoints. Both replies ask whether the readings describe the same operating point. The existing multiple-choice evaluation scores both as unanswered. The sample is small and available to the implementer. An ASE passing result and transfer to unfamiliar vehicles remain unverified. The next open consumer-path gap is relating command, feedback and independent physical observations in the same operating event.

### Sprint 4 · Commands, physical response and control effort

Routing v56 connects consumer inquiries to the existing actuator provenance planner and the ModEL process-control chapter. The assistant compares a named command with a physical observation scoped to the same test. An observed endpoint can show that a mechanism followed or missed a request. Assigning the fault to a motor or judging factory response time requires additional evidence. The assistant also recognizes when a controller increases effort after load is applied and the measured value recovers to an unchanged target. These decisions run locally without a database read or provider request.

| Consumer replay | v55 | v56 |
|---|---:|---:|
| Original command/feedback inquiries, full conclusion | 2/5 | 5/5 |
| Original electrical inquiries, full conclusion | 5/5 | 5/5 |
| Four Sprint 1 transfer inquiries, full conclusion | 2/4 | 4/4 |
| Earlier air-door and ride-height inquiries, expected decision expressed in the reply | 1/15 | 15/15 |
| Electrical editions v1–v5, exact next-test action | 23/30 | 23/30 |
| A1–A8 fixed development assessment, scored answers | 4/38 | 4/38 |

For the two improved transfer replies, the wastegate answer retained the independent observation of a rod sticking halfway on a repeat sweep and asked for the scan channel’s source. The ride-height answer recognized recovery after luggage was added and requested aligned clocks before assigning a delay. The six additional Sprint 3 electrical control replies were identical on replay.

The actuator scores are engineering reviews of end-user replies against the existing criteria. Both editions and their expected decisions were available during implementation. This supports regression testing. Performance on unfamiliar technician wording, real synchronized vehicle captures and ASE exam questions remains open. A useful next evaluation is a mixed, previously unseen set with contradictory readings, incomplete histories and paraphrases, scored before tuning.

After freezing the implementation, we wrote five additional phrasing checks with a decision criterion for each, replayed them once, and left the implementation fixed. Two replies met the criterion: a mechanic witnessing a commanded valve remain open, and a single suspension sample at the instant of the request. The assistant gave generic replies to a borescope report that the pintle “never budged,” an idle report using “throttle duty” and “actual revs,” and a request to calculate delay from tests performed on different days. This small internal check identifies observation extraction and event matching as priorities for the next sprint.

### Sprint 5 · Mechanic shorthand and test-event identity

The v57 consumer path accepts a reported stationary member as a physical finding when the user describes watching the commanded assembly through a complete test. It distinguishes the absence of travel from proof of a failed actuator. If the starting position is unknown, the assistant asks for it. The existing control-recovery decision also accepts shop terms for target idle, throttle duty and measured revs. A held setpoint can contain a negation (“never moved off 700”) while a negated load or a hypothetical observation still prevents a conclusion.

For timing questions the assistant binds the command and response to their reported day or numbered run. Different runs call for a synchronized recording of a single event. Calendar labels alone provide no actuator response time. These changes use the existing local consumer path, with no provider request or database read.

| End-user reply review | v56 | v57 |
|---|---:|---:|
| Five wording checks carried forward from Sprint 4 | 2/5 | 5/5 |
| Eight additional inquiries scored after implementation was frozen | 1/8 | 4/8 |
| Original command/feedback and loaded-electrical inquiries | 10/10 | 10/10 |
| Earlier air-door and ride-height decisions | 15/15 | 15/15 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The [eight-inquiry replay set](../examples/mechanic-training/actuator-language-transfer-v1.json) preserves the necessary conclusion for each inquiry. We reviewed the last consumer reply against that criterion on both revisions. S1, S3, S5 and S7 met it on v57, compared with S7 alone on v56. A generic request for more detail received no credit. The cases were written internally after the implementation freeze. They supply a small transfer check and are now available for regression testing.

Four cases remain open for Sprint 6: a percentage command with the mechanism already at its stop, higher effort with idle still below target, command and response dates split across conversation turns, and a camera recording a scan display. The earlier electrical editions remained at 23/30 on exact next-test actions. Exam readiness and field performance still require separate evaluation.

### Sprint 6 · Starting position, unsuccessful recovery and evidence across turns

The consumer path now uses a reported starting stop when interpreting a percentage command, compares a sustained measured idle against its target despite increased control effort, distinguishes filming a display from observing the mechanism, and connects an adjacent dated command with a next-day movement observation. It supplies no assumed conversion from command percentage to physical travel. An earlier unrelated message, a negated capture or an uncertain observation cannot establish a response time.

| Consumer replay | v57 | v58 |
|---|---:|---:|
| Eight saved Sprint 5 transfer inquiries, complete conclusions | 4/8 | 8/8 |
| Six fresh internal inquiries scored after the code freeze | 1/6 | 4/6 |
| Original electrical and command/feedback inquiries | 10/10 | 10/10 |
| Earlier air-door and ride-height inquiries | 15/15 | 15/15 |
| Electrical editions v1–v5, exact next-test action | 23/30 | 23/30 |
| A1–A8 fixed development assessment | 4/38 | 4/38 |

On fresh wording, the assistant used the starting closed stop, recognized 710 rpm against a 900 rpm target, and rejected elapsed-time claims across days and numbered runs. It still returned generic replies to a phone recording described as “numbers on the diagnostic tablet” and to a brief idle dip where the user stopped logging. The fresh cases were written internally. This check measures language transfer on a small sample. Field diagnostic competence and ASE exam readiness remain unverified.

### Post-release check · Diagnostic readouts and incomplete idle traces

Routing v59 identifies a recording of a scanner or diagnostic-tablet readout as evidence from that displayed channel. It asks for an independent view or measurement of the mechanism. For idle speed, a target followed by a brief dip and an explicitly ended capture supports a request for a longer target-and-actual trace. If the second channel is identified only as “it,” the reply makes the interpretation conditional on that reading being actual engine speed.

The six wording checks carried forward from Sprint 6 improved from 4/6 to 6/6. We wrote five further inquiries after freezing the recognition logic and reviewed the last consumer reply against a criterion for each. The previous release met 1/5 and the candidate met 3/5. It still gave generic replies when the video was described as a movie of a live-data graph and when the user reported only one point after a fan load change without naming an idle target. These are internal development checks. The fixed A1–A8 development score remained 4/38.

### Post-release check · Scan graphs and single speed readings

Routing v60 treats a filmed scan graph as another copy of the displayed channel and asks for an independent observation of travel. When a user reports an engine-speed dip and only one logged speed point, the assistant explains why recovery time is unknown and asks for the target and actual speed over the same event. The single-point conclusion requires the sample to belong to the reported engine-speed change. Sampling frequency, a different sensor and an explicitly observed recovery are excluded.

The five previous wording checks improved from 3/5 to 5/5. The earlier six inquiries and the eight saved transfer inquiries retained their expected conclusions. We then reviewed six internally written inquiries through the consumer reply path against criteria set before replay. A later correction for a saved scanner-report regression left all six new replies identical.

| New inquiry evidence and requested inference | Previous reply | v60 reply |
|---|---|---|
| Clip of scanner position trace, verify shutter travel | Asked for an independent measurement, without identifying the clip’s source | Identified the readout and requested independent observation |
| Screen recording of a scan app, prove flap motion | Generic | Generic |
| RPM sag and a single reading, estimate recovery time | Generic | Explained the missing interval and requested both speed traces |
| Datalog ends on the first dot, assess slow recovery | Generic | Generic |
| Filmed readout plus a witness who saw the arm reach its stop, distinguish the two | Generic | Generic |
| One sample per second for twenty seconds, assess recovery time | Generic | Generic |

Two of the six new replies satisfied the full criterion. Four still requested unspecified information. The fixed A1–A8 development assessment scored 4/38. The next engineering gap is representing the source, measured quantity and time coverage of each observation separately, so the assistant can use multiple observations and ask for the specific missing evidence.

### Post-release check · Sources and time coverage of individual observations

Routing v61 reads the evidence in each statement before choosing guidance. A recording can preserve a displayed channel, and a person can separately witness a mechanism reaching a stop. The reply explains what each source established and asks whether the channel and witness covered the same mechanism and sweep. An explicitly additive witness follow-up can reference the immediately preceding display report. An engine-speed log can supply a single point or a sampling interval and recording duration. A duration alone does not give a recovery time. Unrecognized statements prevent this interpretation from silently discarding competing evidence.

| Consumer replay | Previous | v61 |
|---|---:|---:|
| Six previously reviewed source and timing inquiries | 2/6 | 6/6 |
| Earlier five, six and eight inquiry sets | 19/19 | 19/19 |
| Six new inquiries written after freezing the implementation | 0/6 | 4/6 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The [six new inquiries and review criteria](../examples/mechanic-training/measurement-observation-transfer-v1.json) exercise witness-first wording, a follow-up, a clipped trace and sample rates. W2 (“screen grab” plus a witness account) and W5 (a ten-second log at 5 Hz) received generic replies. The next gap is recognizing equivalent descriptions of evidence, including rate units and alternate word order, and binding them to the right observation. These small internal checks measure language transfer within the consumer Assistant.

### Post-release check · Sampling units and screen-capture terminology

Routing v62 interprets reported logger rates in hertz, samples per unit time, and time between samples. It converts each to a nominal sample interval in seconds and keeps any stated recording duration separate. A capture explicitly started after an RPM dip can miss its onset. The assistant asks for timestamped target and actual engine speed to judge recovery. Screen captures remain attached to their reported source, and a separately witnessed endpoint remains a distinct observation.

| Consumer replay | Previous | v62 |
|---|---:|---:|
| Six inquiries from the previous source-and-timing check | 4/6 | 6/6 |
| Earlier source, timing and actuator regression inquiries | 25/25 | 25/25 |
| Seven new internal inquiries, written after the recognition code was frozen | 0/7 | 4/7 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The [new inquiries and review criteria](../examples/mechanic-training/measurement-observation-transfer-v2.json) include a fractional frequency, a period in milliseconds, an omitted duration, and several image sources. Three replies remained generic. T1 referred to “its PID plot” across sentences. T5 described a logger configured to 20 Hz in the same sentence as the dip. T7 described a screen grab of a borescope view, where the original signal is a physical image. The remaining work is to link references to their original source and distinguish configured rates from observed timing. The small commercial-assistant replay and the fixed internal assessment do not establish ASE exam readiness.

### Post-release check · Origin of saved evidence and configured sample rates

Routing v63 links a reference such as “its PID plot” to an adjacent scanner observation in the same inquiry or in the preceding turn. A plot with no identified source prompts a question about the instrument and channel. A borescope frame can support a visible position at one instant if the mechanism and capture time are verified. A logger setting determines its nominal period. The actual sample spacing and recovery time require the saved timestamps and engine speeds. Generic references to valve travel now require valvetrain context before the camshaft diagnostic path takes precedence.

| Consumer replay | Before | Final |
|---|---:|---:|
| Previous seven origin and sampling inquiries | 4/7 | 7/7 |
| Earlier source, timing and actuator inquiries | 31/31 | 31/31 |
| Seven new inquiries (O1–O7) | 0/7 | 4/7 |
| Fixed A1–A8 assessment | 4/38 | 4/38 |

The first frozen implementation met 3/7 of the new criteria. Two prompts about images and “valve travel” selected a valvetrain answer. Scoping that route to engine-valve evidence recovered O1; O6 still gave a generic answer. The 4/7 score includes that correction. Two of three additional inquiries written afterward met their criteria (B1–B3). The remaining gaps include following a reference through several sentences, reconciling a configured rate with an observed gap, and recognizing an image of a scanner or a recorded command when no physical response is visible. [Inquiry text and criteria](../examples/mechanic-training/measurement-observation-transfer-v3.json)

### Post-release check · Configured cadence and saved RPM rows

Routing v64 records the logger setting, observed row interval, RPM readings and held idle target separately. It compares the nominal period with the reported gap or computes the elapsed time between two labeled timestamps, including mixed time units. A follow-up can carry the setting forward when the user identifies the same log. A comparison requires an unambiguous channel and event.

For a logger set to 10 Hz with RPM rows spaced 0.4 seconds apart, the nominal period is 0.1 seconds and the reported rows are 0.4 seconds apart. Recovery still requires speed values and a reference. If successive supplied readings go from below a held target to the target, the row interval bounds the time from the low reading to the observed return. The onset of the dip can precede the low reading.

| Consumer replay | Previous | v64 |
|---|---:|---:|
| Previous source-check packet, including three routing controls | 6/10 | 7/10 |
| Earlier source, sampling and actuator inquiries | 38/38 | 38/38 |
| Six new internal timing inquiries written after the implementation was frozen | 0/6 | 4/6 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The [new inquiry text and criteria](../examples/mechanic-training/measurement-observation-transfer-v4.json) cover mixed units, matching intervals, missing targets and bounds on return. R2 (“half-second hole”) and R5 (three irregular timestamps) still received generic replies. Tests also check that reversed timestamps, conflicting intervals, hypothetical readings and other channels cannot establish an RPM recovery interval.

### Post-release check · Uneven RPM samples and gaps in a trace

Routing v65 calculates consecutive intervals for ordered RPM timestamps. Each timestamp needs a time unit unless the header declares one. The parser retains explicitly missing RPM values, compares the intervals with the nominal logger setting, and limits recovery conclusions to the observed speed readings and held target. A hole in the trace can establish a gap in coverage. Establishing a stumble or its duration requires evidence of engine behavior. A question solely about sample spacing receives the spacing result directly.

| Consumer replay | Previous | v65 |
|---|---:|---:|
| Previous six timing inquiries | 4/6 | 6/6 |
| Earlier source and timing inquiries plus routing controls | 45/48 | 45/48 |
| Six new internal timing inquiries | 0/6 | 4/6 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The [new inquiries and criteria](../examples/mechanic-training/measurement-observation-transfer-v5.json) cover mixed units, uniform and irregular intervals, a fractionally described gap, and a blank row between measured speeds. G5 (slash-separated sample times) and G6 (an empty stretch described by its endpoints) received generic replies. The six new inquiries were written after freezing recognition logic. A final presentation change shortened replies to spacing-only questions and preserved the scores.

### Post-release check · RPM and throttle-position log timing

Routing v66 uses the same clock arithmetic for RPM and throttle-position sensor feedback. It accepts slash-separated rows and calculates the duration of an explicitly reported gap from its endpoints. For example, a TPS trace with no readings between 0.8 and 1.2 seconds has a 0.4-second gap. The throttle's position during that interval is unknown. The Assistant asks for commanded and measured position on the same clock before interpreting a delay. Blank readings retain their place in the sequence.

| Consumer replay | v65 | v66 |
|---|---:|---:|
| Previous six uneven-spacing and coverage inquiries | 4/6 | 6/6 |
| Earlier source and timing inquiries plus routing controls | 51/54 | 51/54 |
| Six fresh RPM and throttle inquiries | 0/6 | 5/6 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 |

The [six new inquiries and scoring criteria](../examples/mechanic-training/measurement-observation-transfer-v6.json) were written after freezing the parser and evaluated through the consumer reply path. T5 combined a commanded throttle change with a separately worded feedback gap. The Assistant requested aligned signals but omitted the 0.25-second gap. The next capability to evaluate is interpreting separately reported command and feedback intervals while retaining each signal's source and clock. These internal results measure a narrow skill and provide no estimate of an ASE exam score.

### Post-release check · Command changes and gaps in throttle feedback

Routing v67 tracks a reported throttle command transition separately from recorded position. It can describe a gap or sample spacing using timestamps from the channel that supplied them. It carries a previous command into a feedback inquiry when the user explicitly identifies the same log. A delay still requires the same event and an aligned time reference. Device labels such as “logger A” and “logger B” survive the step that removes multiple-choice answer options.

| Consumer replay | v66 | Initial v67 | Final v67 |
|---|---:|---:|---:|
| Previous six RPM and throttle inquiries | 5/6 | 6/6 | 6/6 |
| Six fresh command and feedback inquiries | 0/6 | 4/6 | 5/6 |
| Fixed A1–A8 development assessment | 4/38 | 4/38 | 4/38 |

Across 60 earlier source and timing inquiries all final replies matched v66. In the [new inquiries](../examples/mechanic-training/measurement-observation-transfer-v7.json), C6 exposed a parsing error: the Assistant treated logger labels as answer options and discarded the question about their clocks. The final result on C6 includes a fix made after seeing that case. C5 still drew a generic question for a “throttle demand PID” and unnamed “feedback PID.” The next evaluation should test how the Assistant identifies a scan-tool channel and what it asks when the label could refer to several signals.
