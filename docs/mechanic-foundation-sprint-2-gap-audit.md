# Sprint 2 · A1–A8 response gaps

The starting assessment had 19 unanswered items. Each original question was replayed without choices through the owner investigation and the partner engineering inquiry. The strict assessment was run separately with its original choices, edition and scorer. An engineering inquiry abstention means this API mode did not supply an answer. It does not establish that the wider platform lacks the underlying knowledge.

## What the agents did

| Task | Owner and shop findings | What remains |
| --- | --- | --- |
| A1.A.9 · Cranking compression | Owner identified reading 3 as lowest. Shop abstained. | The sheet gives no cylinder numbering order. Preserve the distinction between reading position and cylinder identity. |
| A1.D.1 · Oil pressure | Owner gave a generic follow-up. Shop abstained. | Bind the required oil temperature and rpm to the observation and ask for the missing matched reading. |
| A1.E.5 · Controller supply | Owner initially requested a supplied battery-post voltage and the shop abstained. Both now identify the path to check. | Correct on the fixed assessment. Separate loaded measurements are still needed to locate a feed or return loss. |
| A2.B.12 · Fluid level | Owner correctly requested a check within the supplied temperature window. Shop abstained. | Expose the procedure prerequisite to the shop; track owner wording separately from strict selection. |
| A2.C.20 · Clutch clearance | Owner returned 0.1 mm above the maximum. Shop abstained. | Reuse the transmission interval interpretation in the shop after checking its scope and handling of conflicting samples. |
| A3.C.12 · Rotation | Both returned 500 events/min. | Review the assessment option labeled rpm. Event rate and shaft rotation have different units even when one event occurs per turn. |
| A3.E.7 · Backlash | Owner identified excess backlash. Shop now gives the same result. | Record the owner’s equivalent wording separately from a strict selection. |
| A3.F.12 · Axle revolutions | Owner gave a generic follow-up. Shop abstained. | Both now compare revolutions for equal travel without slip. See wheel geometry below. |
| A4.C.7 · Total toe | Owner gave a steering overview. Shop abstained. Both now return 0.08 degrees toe-in. | Correct on the fixed assessment. Reversed signs, axle identity and missing conventions have regression coverage. |
| A4.D.6 · Rim motion | Owner gave a generic follow-up. Shop abstained. | Both now use the indicator direction relative to the axle. See wheel geometry below. |
| A5.B.3 · Drum diameter | Owner identified an exceeded diameter limit. Shop now gives the same result. | Keep comparison with a dimensional limit separate from repair authorization. |
| A6.B.11 · Starter voltage | Owner calculated 0.8 V and asked whether readings were simultaneous. Shop abstained. | Preserve the qualified result until timing is supplied. |
| A7.B.9 · Condenser | Owner gave a generic follow-up. Shop abstained. | Interpret inlet-to-outlet temperature change for the named air stream without inferring refrigerant charge. |
| A7.C.19 · Blend door | Owner gave a generic follow-up. Shop abstained. | Existing position comparison needs to accept direct physical observation and answer a qualitative evidence question. |
| A8.A.8 · Relative compression | Owner explained relative balance and the limits of that test. Shop abstained. | Expose the same evidence distinction to shops and track equivalent wording. |
| A8.B.5 · Coil exchange | Owner initially gave a generic follow-up and the shop abstained. Both now interpret the reproduced location without a code. | Correct on the fixed assessment. Co-moved parts still require isolation. |
| A8.C.2 · Fuel correction | Owner gave a generic follow-up. Shop abstained. Both now identify adding fuel. | Correct on the fixed assessment. The reading describes one channel’s correction; a cause requires additional evidence. |
| A8.D2.2 · EGR feedback | Both returned 30 percentage points. | The choices omit units. Track this output separately from a literal option selection. |
| A8.D4.3 · Valve sealing | Owner gave a generic follow-up. Shop abstained. | Compare the observed isolated flow against the stated unpowered sealing requirement. |

## Implemented in this batch

Both agents read the sign convention supplied by the instrument, keep left and right toe on the same axle, and interpret the named fuel-correction channel. A later explicit convention can complete the inquiry. The wheel-alignment reference describes the left and right sum. The Ford reference illustrates the fuel-trim sign on one documented display. Neither vehicle’s specifications are imported into another vehicle’s diagnosis. [VW wheel alignment reference, p. 50](https://static.nhtsa.gov/odi/tsbs/2013/MC-10074155-2280.pdf#page=56) · [Ford fuel-trim reference, p. 1B-18](https://www.fordservicecontent.com/ford_content/catalog/motorcraft/1998_vill_need_00_01b_2.pdf#page=18)

The shop now calls the existing supplied-range interpreter for compatible quantities. An inquiry with a mismatched test load can be completed by a reading explicitly taken under that load. The same unit, limit and test-condition checks apply in both agents.

## Verification

The fixed edition moved from 19 to 21 correct out of 38, with 17 unanswered and zero incorrect. Only A4.C.7 and A8.C.2 changed selection. On the original 19 plain inquiries, the shop supplied six answers after this batch, up from two. These are developer-authored questions used for development.

Eight additional wording and conflicting-evidence inquiries were recorded before the transfer run. Seven passed through both agents on first attempt. “Toe-in is positive on my printout” was missed. After supporting the reversed wording, both agents handled all eight on replay. The checks included equal and opposite readings, a mixed-axle report, two trims from different operating conditions, a service-limit excess, and a unit mismatch.

The next batch should bind a stated test condition to the observed result. Start with the oil-pressure prerequisite, blend-door command versus physical position, and valve sealing with power removed. Preserve the current assessment edition for comparison and use fresh cases for acceptance.

Local verification passed 992 unit tests, 14 mock-provider integration tests, targeted ESLint, the production-mode build, and 157 browser and HTTP tests. The latter used the isolated test checkout and a temporary loopback PostgreSQL database. The mobile owner test supplied a missing convention in a follow-up. The authenticated shop test covered fuel correction, diameter excess and mismatched units. Each shop request used one request unit and zero provider calls. Production remains on hold.

## Follow-up · Applying stated test conditions

The owner investigation and authenticated shop engineering inquiry now share comparisons for three kinds of evidence.

- For oil pressure, the interpreter compares the stated oil temperature and engine speed with the recorded conditions. It can compare Celsius and Fahrenheit. It does not infer a normal pressure or an engine-specific limit. A reported zero oil pressure at a confirmed running speed uses the existing urgent guidance.
- For actuator travel, the existing percentage-point comparison also accepts a direct observation of the named mechanism. A repeated scan target prompts a request for an independent observation. A discrepancy by itself leaves the cause and response time open.
- For valve sealing, the observed path, isolation and actual power state determine whether the report supports a comparison. Flow contradicts a requirement to seal in the specified state. A no-flow report needs the prescribed test conditions before it supports a pass. An explicitly linked remeasurement supplies fresh evidence about the same valve.

The oil and valve references illustrate why test conditions matter. The interpreter uses conditions supplied in the inquiry; it imports no numerical vehicle specifications. [Mazda oil pressure service alert](https://static.nhtsa.gov/odi/tsbs/2020/MC-10177937-0001.pdf#page=2) · [Volkswagen purge valve service bulletin](https://static.nhtsa.gov/odi/tsbs/2013/MC-10239411-9999.pdf#page=8)

### Results

The fixed internal assessment moved from 21 to 24 correct out of 38. The only changed items were A1.D.1, A7.C.19 and A8.D4.3. Fourteen remain unanswered and zero selections were incorrect. Each original prompt had produced a generic owner reply and a shop abstention before implementation. Both entry points now answer the same open-ended questions without the answer choices.

Eight additional inquiries were frozen before their first run through both agents. Six passed. Both misses expressed the operating condition before the observation. After accepting that clause order, all eight passed on replay. These are development checks on authored prompts.

| Inquiry | Expected result | First attempt | Replay |
| --- | --- | --- | --- |
| The manual specifies checking oil pressure with warm oil at 1,800 rpm. At cold idle I measured 38 psi. Which reading do we need? | Oil pressure at the specified temperature and speed | Miss | Pass |
| Our oil pressure test calls for oil at 80 degrees C and 2000 rpm. The gauge reads 180 kPa with oil at 176 degrees F at 2,000 rpm. Can we use that reading? | The reading meets the stated test conditions | Pass | Pass |
| The oil pressure procedure requires hot oil at 2000 rpm. I measured 38 psi with coolant at 90 C at 2000 rpm. Does this meet the specified conditions? | Withhold a conclusion | Pass | Pass |
| I set the throttle to 70%. I watched the throttle stay at 35%. Does the feedback match the command? | Actual throttle position differs from its request | Pass | Pass |
| The controller requests the blend door at 60%. A video of the scan-tool target shows 60%. What does the evidence establish? | Withhold a conclusion | Pass | Pass |
| The vent valve should seal when de-energized. With power removed, air still passes through the isolated vent valve. Did the valve pass the sealing test? | It failed the stated sealing check | Miss | Pass |
| The vent valve should seal when powered. No flow through the isolated vent valve with power applied under the specified test conditions. What can we conclude? | It met the stated sealing check | Pass | Pass |
| The purge valve must seal with power off. Flow continues through the isolated vent valve with power off. What does that show? | Withhold a conclusion | Pass | Pass |

Local verification passed 996 unit tests, 14 mock-provider integration tests, targeted ESLint, the production-mode build and 159 browser and HTTP regressions. The mobile check completed a physical blend-door observation in the same conversation. The authenticated API exercised an oil-pressure prerequisite, a valve test in the wrong power state and a corrected valve observation. Each submission used one request unit and zero provider calls. The release remains on hold.

The next diagnostic gap is tracking the location of a fault through a controlled comparison. Start with the standalone coil-exchange inquiry and the controller-supply inquiry that currently asks for a battery-post measurement already provided.

## Follow-up · Locating a fault across a controlled comparison

The owner assistant and shop API now track which cylinder misfired before a component exchange, what moved and which cylinder misfired on retest. When two parts move together, a reproduced misfire follows the pair. When the symptom has yet to recur, the owner can supply the retest cylinder in the same conversation. The check requires no diagnostic code. The Honda bulletin illustrates why isolating a component matters. [Honda service bulletin, page 3](https://static.nhtsa.gov/odi/tsbs/2016/SB-10084296-2280.pdf#page=3)

The cranking comparison uses the minimum specified in the inquiry. Both agents distinguish battery-post voltage from controller voltage. They ask for a matched reading when one came from rest, another controller or a separate attempt. A controller below its minimum with adequate voltage at the posts points to a loaded feed and return check. When the posts also fall below the controller requirement, the first check covers source voltage under cranking load. Neither observation alone identifies a failed part. [Fluke automotive electrical troubleshooting](https://www.fluke.com/en/learn/blog/automotive/electrical-automotive-troubleshooting)

### Results

On the unchanged 38-question internal assessment, the score rose from 24 to 26 correct. Only the controller supply (A1.E.5) and coil exchange (A8.B.5) items changed. Twelve remain unanswered and zero were marked incorrect. The original open-ended inquiries now also receive an answer through each agent.

| Development check | Before the change or first attempt | After revision |
| --- | --- | --- |
| Eight inquiries written before implementation | 2/8 | 8/8 |
| Eight additional inquiries with different wording and conflicting evidence | 7/8 | 8/8 |

The additional set covered reversed cylinder order, a third cylinder misfiring, a missing retest, two different controller names, separate cranking attempts and mixed voltage units. The first miss described the requirement as “the ECM cranking minimum” and put the timing before the readings. These checks exercise supported language and evidence handling. They are internal development results and do not establish ASE exam performance.

The next two open items share wheel-measurement evidence. A3.F.12 compares revolutions over equal travel with no slip. A4.D.6 distinguishes radial and lateral rim runout using the direction of the indicator relative to the axle.

Local verification passed 1,000 unit tests, 14 mock-provider integration tests, targeted ESLint, the production build and 161 browser/API tests. A 390-pixel-wide owner conversation carried a missing retest result into the coil comparison. The authenticated shop endpoint withheld a result for readings taken at rest and under load, then accepted the matching cranking capture. Each shop submission used one metered request unit and zero provider calls. The Vercel release remains on hold.

## Follow-up · Wheel geometry

The open-ended versions of A3.F.12 and A4.D.6 initially produced generic owner guidance and a shop abstention. Both paths now use the same two engineering relationships. Each is indexed under wheel and tire uniformity. The rolling-distance relationship also supports the multi-axle driveline competency.

- **Tire revolutions.** For equal travel without slipping, turn counts vary inversely with measured rolling circumference. The agent normalizes units and uses the requested comparison direction. If an axle slipped or the axles covered different distances, an actual turn count for each axle over the same interval can settle the comparison. The source supplies the definition of rolling circumference. No vehicle-specific tire tolerances were imported. [Continental technical data book, tire measurement definitions](https://www.continental-tires.com/content/dam/conti-tires-cms/continental/b2b/material-handling/brochures/Continental_Technical_Data_Book_Material_Handling_Tires.pdf.coredownload.pdf#page=15)
- **Rim runout.** The agent interprets indicator displacement on a rotating rim. Movement toward and away from the rotation axis is radial. Movement along the axis is lateral. A description such as “back and forth” prompts a direction question. A balance reading or a vibration on the road alone leaves the direction unresolved. A repair decision requires a measured amount and an applicable limit. [Hunter Road Force Elite operations manual, glossary](https://www.hunter.com/globalassets/hunter/products/wheel-balancers/road-force-elite/documents/bal-rfe-ops-7118-t.pdf#page=114)

### Results

The unchanged internal development edition moved from 26 to 28 correct out of 38. The two wheel items were the only selection changes. Ten remain unanswered and zero were marked incorrect. On eight additional authored inquiries recorded before changing the interpreter, both paths met expectations on four initially (all abstentions) and on all eight after implementation. These are bounded deterministic comparisons. Performance on unrestricted everyday wording and the official exam remains unverified.

The main remaining item where the owner assistant still gives generic symptom guidance is A7.B.9, interpreting condenser inlet and outlet temperatures on the air side. The two compression questions (A1.A.9 and A8.A.8) also warrant comparison across both entry points. The owner already provides relevant guidance; the shop needs to preserve what the measurements can establish about relative cylinder contribution.

Local verification passed 1,005 unit tests, 14 mock-provider integration tests, targeted lint, the production build and 163 browser/API regressions. The mobile owner flow resolved an ambiguous direction in the same conversation. The authenticated shop API accepted matched conditions, classified rim motion and compared actual wheel turns after reported wheelspin. Each of the four shop submissions used one metered request unit and zero provider calls. Production deployment remains on hold.

## Follow-up · Condenser air and cylinder compression

Before this batch the owner assistant asked a generic symptom question about the condenser and gave relevant guidance on two compression inquiries. The shop API abstained on all three. Both paths now use the same comparisons.

- **Condenser air.** The agent compares temperatures on the inlet and outlet air sides of the same test, preserving measurement direction across Celsius and Fahrenheit. A single measurement prompts a question about the other side. An outlet reading from a different test or a refrigerant-line measurement cannot complete it. A warmer outlet supports sensible heating of the sampled air. Refrigerant charge and cooling capacity require additional evidence. [HELLA air-conditioning circuit and cooling-capacity reference](https://www.hella.com/techworld/us/technical/car-air-conditioning/car-air-conditioning/)
- **Cranking pressure.** The shop and owner use the existing pressure comparison to find the lowest reading, ties and the range under matched conditions. Unlabeled rows retain their position until the user supplies the cylinder identifiers in sheet order. [Mitsubishi compression test reference](https://static.nhtsa.gov/odi/tsbs/2023/MC-10237504-0001.pdf#page=12)
- **Relative compression.** Similar peaks across all cylinders support relative uniformity during that test. A repeatably weak peak calls for cylinder identification and confirmation. The waveform supplies no absolute cylinder pressure. [GM relative compression test reference](https://static.nhtsa.gov/odi/tsbs/2019/MC-10168238-9999.pdf#page=9)

The fixed assessment improved from 28 to **30 correct, eight unanswered and zero incorrect out of 38**. Only A7.B.9 and A8.A.8 changed selection. A1.A.9 still requests a cylinder number from an unlabeled pressure sheet. Both agents identify the third reading as the one to confirm. The benchmark input, choices and scorer were preserved.

Eight additional developer-authored inquiries covered reversed air-temperature order, ordinary phrasing, mixed air and refrigerant, tied pressures, different test conditions, similar or weak peaks, and an unsupported request for absolute pressure. Both agents met expectations on seven on first attempt. They missed “air going into the condenser” and “air coming out.” After adding those location phrases, all eight passed on replay. These are development checks. Official exam readiness remains unverified.

Next, bring the transmission fluid-level temperature window, clutch-stack clearance and conditional starter voltage drop to the shop API. Keep the fixed score separate from the review of units, wording and missing evidence.

Local verification passed 1,009 unit tests, 14 mock-provider integration tests, targeted lint, the production build and 165 browser/API regressions. A mobile owner supplied a cylinder order in the same conversation. The authenticated shop endpoint completed a missing air reading and interpreted both pressure and relative compression. Each of the four shop submissions used one request unit and zero provider calls. The Vercel release remains on hold.

## Follow-up · Shop service measurements and review of the eight unselected answers

Before this batch, the owner assistant interpreted both transmission questions and calculated a conditional starter voltage difference. The shop API abstained on all three with a generic explanation. The shop now uses the same interval comparison for a supplied transmission fluid temperature window or clutch clearance, and the same signed terminal subtraction for the starter feed. An explicitly linked follow-up can provide a missing transmission measurement or confirm timing for an otherwise comparable starter capture. Unsupported repair decisions, mixed units and unrelated measurements still require more evidence.

The fixed consumer assessment remains at 30 correct, eight unanswered and zero incorrect selections. The edition and scorer are unchanged. The following separate interpretation compares each open-ended reply with the literal development choice.

| Items | Finding |
| --- | --- |
| A2.B.12, A2.C.20, A3.E.7, A5.B.3 | Both agents express the keyed interval conclusion in different words. The clutch result also differs in decimal formatting (0.1 and 0.10 mm). |
| A8.D2.2 | Both give 30 percentage points. The choice lists the bare number 30. |
| A3.C.12 | Both give 500 events per minute. The choice gives shaft rpm. The numerical values coincide for this particular one-event-per-turn example. |
| A1.A.9 | Both identify the third pressure reading. Naming cylinder 3 requires the missing sheet order. |
| A6.B.11 | Both explain the 0.8 V difference. The shop withholds a definitive path-drop answer until timing is confirmed and includes the calculation in its explanation. Confirming a simultaneous loaded capture produces a signed 0.8 V feed-path drop. |

These distinctions do not add points to the fixed assessment. The next evaluation should use unseen owner and shop inquiries, record first-attempt results and have the project owner review the decisions before release.

The production-mode build, targeted lint, 1,012 unit tests, 14 mock-provider integration tests and 166 browser/API regressions passed locally. Each of the four authenticated shop submissions used one request unit and zero provider calls. The production release remains on hold.

## First attempts on fresh owner and shop wording

Twelve original inquiries across A1–A8 had expected answers recorded before execution. One included a second turn. A local replay through the owner investigation and shop engineering inquiry produced 8/12 and 7/12 respectively. Seven cases met expectations in both. These scores are a developer assessment of the deterministic entry points. Owner review is pending. The [frozen questions](../examples/mechanic-training/owner-shop-field-language-v1.json) and [first replies](mechanic-field-first-responses-v1.json) are paired by ID.

Both paths missed the lowest unlabeled pressure reading, a below-minimum clutch clearance, lateral motion along a balancer spindle and the specific missing outlet-air measurement when a refrigerant-line temperature was supplied. The owner identified the correct cylinder from a labeled compression sheet while the shop abstained. Both handled a starter voltage comparison across turns and correctly requested a simultaneous capture when the readings were taken separately.

The task inventory reports 569 A1–A8 tasks, 88 with partial evidence candidates and 481 requiring source mapping. A mapping gap can represent existing material awaiting a verified link. A candidate still needs its applicability and reasoning tested. The current development edition samples only 38 questions.

## Follow-up · Clutch clearance, condenser probes and hydraulic leak evidence

The A1–A8 map now links 91 of 569 tasks to partial evidence candidates. Three additional links cover the conditions for reproducing a transmission complaint (A2.A.2), tracing brake fluid at the master cylinder (A5.A.4), and interpreting heat exchange from observations (A7.A.3). Ford's [20S31 service bulletin, attachment III](https://static.nhtsa.gov/odi/rcl/2020/RCMN-20V332-2046.pdf#page=7) supplies the scoped brake example. The master-cylinder assertion is staged for review. A reservoir reading alone cannot locate the leak or establish recall eligibility.

Both agents now compare a first-person clearance measurement at the specified clutch pack with its supplied interval. For condenser observations they preserve which side and medium each probe measured. A refrigerant-line reading alongside an air reading prompts for the other air probe, and a linked same-test follow-up can complete the comparison.

| Additional developer-authored check | First attempt on v81 | Replay on v82 |
| --- | --- | --- |
| Clutch measured 0.79 mm against a 0.85–1.05 mm interval | Neither agent calculated the difference | Both returned 0.06 mm below the minimum |
| Clutch measurement at the upper limit | Neither interpreted the interval | Both accepted the boundary |
| Measurement taken at a different pack | Both withheld a comparison | Both withheld a comparison |
| Outlet air and inlet refrigerant temperatures | Neither identified the missing measurement | Both asked for inlet air |
| Outlet refrigerant followed by inlet air, then a same-test outlet-air reading | Neither completed the comparison | Both requested outlet air and then returned a 6 °C rise |
| Request to infer overcharge from mixed probes | Neither asserted overcharge | Neither asserted overcharge |

On replay of the earlier twelve-inquiry field set, the owner met 10/12 expectations and the shop met 9/12. The first-attempt scores remain 8/12 and 7/12. Both agents still miss the unlabeled pressure-sheet and spindle-axis wording. The shop also misses the labeled compression report that the owner answers. The fixed development assessment remains at 30 correct and eight abstentions. Owner review and blind subject-level assessment are pending.

## Follow-up · Compression sheet labels and rim indicator direction

The owner and shop now interpret setup statements separately from recorded values. Both can identify the lowest row on an unlabeled pressure sheet, retain ties, and apply a cylinder order supplied later. If the sheet is described as unlabeled but also contains named cylinders, both ask for confirmation. A rotating wheel and its rim-indicator observation can be reported in separate sentences. Mounting the wheel or reporting a balance weight alone establishes no runout direction.

On v83, both paths met all 12 expectations on replay of the original field set. The first-attempt results on those same cases remain 8/12 for the owner and 7/12 for the shop. Eight additional checks written before implementation covered changed units and labels, tied readings, different conditions, radial and ambiguous motion, and two missing-rotation controls. Both paths met all eight on replay. Six more checks were first run after that revision. The shop met six and the owner met five. The owner assigned a cylinder despite contradictory labeling. Both met all six after the correction, including the disputed-label case. These are developer-authored checks awaiting owner review.

The fixed A1–A8 development edition remains at 30/38 with eight unanswered. This batch added no new task mappings. The next knowledge acquisition priority remains A2.A, general automatic transmission diagnosis, followed by A5.A and A7.A. The blind subject-level evaluation and authorized reseller comparison remain open.

## Follow-up · Commanded gear and observed shaft-speed ratio

A2.A.16 now has a scoped mechanical evidence candidate and links to the existing ideal-gear relationship. Both agents use the same calculation. Input or turbine shaft speed divided by output shaft speed gives the observed input-to-output ratio for a matched sample. A settled sample can be compared with a supplied interval for the commanded gear. An engine-speed observation cannot fill a missing turbine channel. A transition sample does not establish a steady-gear result. The [GM PIP4966 bulletin](https://static.nhtsa.gov/odi/tsbs/2012/SB-10042386-4840.pdf) documents how faulty speed feedback can contribute to ratio faults on the listed vehicles. The platform stores an original summary and source link for internal review.

Before implementation, the shop abstained on all eight development inquiries and the owner did not interpret the shaft speeds. After implementation, both computed a ratio inside and outside the supplied range, accepted explicitly paired follow-up evidence, and handled missing channels, stopped output, conflicting inputs and shift transitions. Six additional developer-authored checks were run on the first implementation. Both agents met five expectations. Neither used the turbine speed supplied in reply to its own question. After the correction, both met all six on replay. A new complete frame can also replace a transition capture for the same commanded gear. The earlier 12-inquiry owner/shop replay produced identical outputs to v83.

Coverage is 92 of 569 tasks with partial evidence candidates. The fixed development exam remains at 30 correct, eight unanswered and zero incorrect. These checks do not measure live provider performance, independent mechanical accuracy or blind A1–A8 subject scores.

## Follow-up · Transmission monitor results after a repair

The owner assistant and shop engineering API now interpret a named gear-ratio or shift-solenoid monitor record. An explicit post-repair pass or fail applies to that check on that run. Completion alone prompts for the outcome. A pre-repair result, an unrun monitor, an extinguished light, or conflicting fields cannot verify the repair. The shared interpreter also compares observed time in forward range with a supplied inclusive or strict minimum. The result addresses that single entry condition. The vehicle and calibration determine which other conditions apply. Ford describes its gear-ratio check and the operating conditions it requires. [Ford gasoline OBD system operation summary, page 151](https://www.fordservicecontent.com/Ford_Content/catalog/motorcraft/OBD_Operation_Summary_to_Gasoline_MY_2024_2025.pdf#page=151)

Before implementation, neither agent interpreted the target record on eight developer-authored inquiries. Both met all eight expectations on replay. On six additional phrasings, the first implementation missed the scanner-reported PASS and an explicitly linked FAIL follow-up. Both handled those on replay and withheld a pass for a different monitor. The 12 earlier owner/shop field inquiries produced identical responses to v84.

A2.A.6 and A2.A.7 now have partial evidence candidates. Total mapped tasks increased from 92 to 94 of 569. The fixed A1–A8 edition remains at 30 of 38 correct, with eight unanswered. On its three A2 questions the score remains one correct and two unanswered. Sixteen tasks in A2.A still need a first evidence candidate. A next acquisition target is separating a shift-control input fault from a lost output signal under load (A2.A.5 and A2.A.19). Subject-level blind evaluation and the authorized reseller comparison remain open.

## Follow-up · Shift requests, controller commands and solenoid wiring

Both agents can follow a reported paddle input through the controller's request and solenoid command. An inactive request during a matching paddle action directs attention to the input path. If the request registered, the next question is whether this shift calls for the reported solenoid state. An active command alone leaves coil current and mechanical response unverified. Hyundai shows the distinction between selector input, target and actual movement on its listed shift-by-wire vehicles. [Hyundai bulletin 23-AT-006H-2, pages 4–6](https://static.nhtsa.gov/odi/tsbs/2023/MC-10245580-0001.pdf#page=4)

For a steady loaded control wire, the shared interpreter compares the absolute difference between simultaneous common-reference pin readings with the supplied wire-drop maximum. For PWM it requires synchronized traces. Expected pulses at the controller and none at the solenoid localize the discrepancy to the measured section. Matching pulses leave current and hydraulic response open. Both methods depend on identifying the applicable test points. [Fluke automotive voltage-drop guidance](https://www.fluke.com/en/learn/blog/automotive/electrical-automotive-troubleshooting)

On v85 the owner returned generic guidance and the shop abstained on all eight initial inquiries. Both met the eight expectations on v86 replay. Six additional developer-authored inquiries exposed three misses on the first implementation: an inactive request accompanied by an off command, a same-shift command supplied later, and simultaneous scope traces supplied later. Both handled all six on replay, including withholding a wiring verdict for captures from different days. The earlier 12 field inquiries and eight monitor inquiries produced identical outputs to v85.

A2.A.5 and A2.A.19 have partial evidence candidates. Coverage is 96 of 569 tasks, with 14 A2.A tasks awaiting their first candidate. The strict development baseline remains 30 of 38, eight unanswered. For the two unanswered A2 items, the text reached the keyed conclusion about fluid temperature and clutch clearance, but returned no choice. Retain the strict denominator. A next mechanical priority is evaluating measured clutch-apply pressure during the shift event (A2.A.11), including distinguishing clutch-apply pressure from main-line pressure.

## Follow-up · Clutch-apply pressure during a shift

The owner assistant and shop API now distinguish the pressure command, the main hydraulic supply, and a physical reading at the applying clutch port. Both use the range supplied for the named clutch at the reported shift point. If the procedure instead specifies a minimum percentage of line pressure, both require simultaneous readings at the two ports. They can accept a paired capture supplied later and keep a later, unrelated shift out of the comparison. An in-range sample leaves pressure rise time and torque capacity open. Sonnax documents this distinction for the A750E/F using the C3 port during a 2–3 flare. The implementation stores an original summary and source link. Vehicle-specific thresholds come from the inquiry. [Sonnax A750E/F diagnostic example](https://www.sonnax.com/tech_resources/260-diagnosing-a750e-f-2-3-flare-after-overhaul)

On v86, neither path interpreted the clutch measurement on nine developer-authored inquiries. Both met those expectations on v87 replay. Six additional inquiries uncovered two misses: inferring the one named clutch when the question says “the clutch,” and using the simultaneous pair requested in a follow-up. Three further checks found that a valid sample could produce a pressure verdict for a question about another phase or torque capacity. Both paths met all 18 expectations after correction. The previous 12 field inquiries and eight shift-control inquiries retained their v86 outputs.

A2.A.11 now has a partial evidence candidate. Total coverage is 97 of 569, with 13 tasks in A2.A still awaiting a first candidate. The fixed development edition remains at 30 of 38 correct with eight unanswered. A next acquisition target is determining whether a stop-start transmission’s hydraulic storage circuit retains the reserve specified for the engine-off interval (A2.A.15). Blind subject-level evaluation and the authorized reseller comparison remain open.

## Follow-up · Hydraulic reserve during an engine stop

The owner assistant and shop engineering API distinguish a delayed engagement symptom, the fitted hydraulic design, and the pressure evidence. They can evaluate an explicitly identified accumulator against a vehicle-specific minimum at a stated engine-off time or throughout an interval. One low point within the interval establishes that the minimum was breached. A passing point leaves the rest of the interval open. Post-restart pressure, main-line readings and pressure commands cannot fill in the missing measurement. For a pump-equipped design the response instead calls for its command and physical delivery. GM identifies insufficient initial fill as a possible source of degraded restarts on its specified configuration. Audi illustrates both accumulator and auxiliary-pump variants. The example pressures and durations used in tests are synthetic. [GM bulletin 17-NA-396](https://static.nhtsa.gov/odi/tsbs/2017/MC-10139235-9999.pdf) · [Audi Q8 transmission design](https://static.nhtsa.gov/odi/tsbs/2018/MC-10149156-9999.pdf#page=29)

Neither v87 path interpreted the ten initial inquiries. The final revision handled all ten on replay. Seven additional developer-authored inquiries tested pump-only configurations, plain-language hesitation, a hardware clarification, pressure stated before elapsed time, a low point within an interval, an unrelated stop, and the limits of a pressure-only conclusion. The first implementation missed five of these. The final revision met all seven expectations, and the owner can continue from identifying the hardware to supplying the pressure record in a third message. The twelve earlier field inquiries and nine clutch-apply inquiries retained their v87 responses.

A2.A.15 now has a partial evidence candidate. Total coverage is 98 of 569 tasks and 12 A2.A tasks still lack a first candidate. The fixed development edition remains at 30 correct and eight unanswered. A next acquisition target is identifying the source of a transmission-fluid leak and assessing fluid condition separately (A2.A.10). Blind subject-level evaluation and the authorized reseller comparison remain open.

## Follow-up · External transmission leaks and fluid condition

The owner assistant and metered shop API now evaluate two observations independently. A drip from a pan edge identifies a search area. Fresh, identified transmission fluid first emerging from a previously clean and dry joint supports localizing the leak to that interface. The assistant asks for fluid identification when an owner only knows the color and location of a puddle. GM documents fluid tracking along case rails and specifies the tracing method for the fitted unit. [GM external leak diagnosis](https://static.nhtsa.gov/odi/tsbs/2024/MC-11000577-0001.pdf#page=3)

A sample from the transmission provides separate evidence about fluid condition. A burnt odor, milky appearance or visible metal pieces warrants further investigation. The assistant prompts for confirmation of suspected contamination and distinguishes fine streaks from discrete metal pieces. A puddle on the ground cannot establish internal contamination. When only one part of a combined inquiry is resolved, both agents explain the supported finding and ask for the missing observation. [GM sample inspection guidance](https://static.nhtsa.gov/odi/tsbs/2024/MC-11011012-0001.pdf#page=3)

Both v88 paths gave generic guidance or abstained on the ten initial inquiries. The v89 replay addressed all ten. Eight additional developer-authored checks covered casual wording, a second oily surface, a partial answer, same-sample follow-ups, negation, a sample from another car and a symptom without a question. The revised paths addressed the supported cases and withheld a finding from the other car. The mobile owner can supply the fluid identity and the first wet point across three messages. The prior twelve field inquiries and ten engine-off reserve inquiries retained their v88 outputs.

A2.A.10 now maps to separate leak-tracing and sample-condition evidence. Total coverage is 99 of 569 tasks, with 11 general automatic transmission diagnosis tasks awaiting a first candidate. The strict development exam remains at 30 of 38 correct with eight unanswered. A next acquisition target is checking the transmission controller's supply and ground under operating load (A2.A.21). Blind subject-level evaluation and the authorized reseller comparison remain open.

## Follow-up · Transmission controller power and ground under load

Both the owner assistant and the metered shop API can evaluate reported voltage loss along a transmission controller’s feed and ground. Each comparison uses the supplied limit for that path at the specified load. A reading exactly at a stated maximum meets that limit. Even when both drops meet their limits, the controller can receive too little voltage if the source sags. A loaded voltage measured across the module pins and the fitted unit’s minimum allow a separate decision about available supply. The evidence covers the measured paths and operating condition. The fitted unit’s service procedure determines the permitted test connections. [Eaton Gen 3 transmission controller power supply diagnosis](https://www.eaton.com/content/dam/eaton/products/transmissions/vehicle-transmissions/troubleshooting-guides/eaton-gen-3-autoshift-ultrashift-automated-transmission-troubleshooting-guide-trts-0930-en-us.pdf#page=150)

Before the change, the owner assistant gave generic advice and the shop API abstained on all nine developer-authored inquiries. In the replay, five inquiries supplied enough evidence, including one completed on a second turn. Both agents localized the affected paths or confirmed both measured drops met their limits. The remaining four involved unplugged or unloaded readings, absent limits, or a follow-up from another vehicle. Both withheld a verdict. The twelve prior field inquiries and ten prior transmission-fluid inquiries retained their recorded outputs. Runtime checks use zero provider requests.

A2.A.21 brings partial evidence coverage to 100 of 569 tasks. Ten general automatic transmission diagnosis tasks still need an initial source mapping. The fixed internal development exam scored 30 of 38 with eight unanswered. Blind subject-level evaluation remains open. The next target is distinguishing a local controller circuit fault from a shared communication network fault (A2.A.20).

## Follow-up · Local controller circuits and shared network faults

Both agents use the set of unreachable modules, the responses of peers during the same scan, and the vehicle’s network diagram to choose the next diagnostic check. If the transmission controller alone is missing while its peers respond, start with its loaded supply, ground, wake-up and branch. If several missing modules share a bus, inspect their common dependencies. For missing modules on different buses, compare access through the gateway and working peers on each segment. These observations guide fault isolation. Identifying a failed component requires vehicle-specific measurements. A GM Camaro bulletin illustrates how one wiring or connector problem can affect communication with several modules. [GM PIC5360B](https://static.nhtsa.gov/odi/tsbs/2013/MC-10112746-9999.pdf)

Stored U0101 reports identify who observed a communication loss. A full scan showing every module online now shifts attention to the conditions under which the loss occurred. Both agents can request the missing observation when scan timing or topology is unclear, without requiring a code or invoking a provider. [Subaru network diagnosis example](https://static.nhtsa.gov/odi/tsbs/2021/MC-10203860-0001.pdf#page=6)

On nine initial developer-authored inquiries, the prior shop API abstained throughout and the owner assistant offered generic advice or a code definition. In the replay, both agents gave five supported interpretations and withheld a conclusion on four incomplete or mismatched reports. Eight additional wording and evidence checks yielded four supported interpretations and four abstentions. The twelve earlier field inquiries and nine controller supply inquiries retained their previous outputs.

A2.A.20 now has a partial evidence candidate. The total is 101 of 569 tasks, with nine general automatic transmission diagnosis tasks still awaiting a first source mapping. The fixed development assessment remains at 30 correct and eight unanswered. Blind subject-level evaluation is still open. The next target is separating an external torque disturbance from a transmission shift fault (A2.A.22).

## Follow-up · Engine torque disturbances and apparent harsh shifts

Both agents compare the gear command, the ratio measured from transmission shaft speeds, and engine or traction-control evidence recorded during the same jolt. A steady ratio with a rising live misfire count prioritizes combustion checks. A traction-control torque request prompts a check of the intervention. A late measured ratio change during a requested shift warrants a shift-response investigation. When a misfire accompanies that delay, both findings remain visible. An on-time change establishes only its timing. The implementation uses the fitted unit’s supplied maximum and accepts equivalent seconds and milliseconds, including the exact boundary. [GM stepped-transmission scan procedure](https://static.nhtsa.gov/odi/tsbs/2024/MC-11010971-0001.pdf#page=5)

Owners can start from “it jerks like a hard shift” and answer in ordinary language before supplying a trace. A dashboard gear observation alone leaves the cause open. The evidence map also links the existing shift flare and load-related misfire families. A GM bulletin for specific CVTs illustrates why misfire, converter and transmission explanations can feel similar. Its model-specific service action and operating limits are excluded from the rule. [GM shudder and fishbite diagnostic example](https://static.nhtsa.gov/odi/tsbs/2025/MC-11012945-0001.pdf)

On ten initial developer-authored inquiries, the previous shop API abstained throughout and the owner assistant gave generic transmission or follow-up guidance. After the change, six inquiries supported an interpretation and four needed more evidence. Eight further inquiries covered mixed time units, an unchanged counter, a dashboard observation, conflicting commands, missing specifications, an unrelated event and unsupported CVT input. Two supported a timing finding and six remained unresolved. The previous nine network isolation inquiries and twelve field inquiries retained their recorded outputs.

A2.A.22 brings partial evidence coverage to 102 of 569 tasks, with eight tasks in general automatic transmission diagnosis still awaiting a first source mapping. The fixed internal assessment remains at 30 correct and eight unanswered. Blind subject-level evaluation remains open. A2.A.23 is the next target: interpreting a change in shift quality after a control command.

## Follow-up · Shift quality after a pressure command

The owner assistant and the metered shop API now compare three distinct observations from a pair of shifts: the controller’s target, physical main-line gauge readings and the transition time measured from shaft speeds. A firmer shift can coincide with an unchanged gauge reading. A shorter measured shift establishes a change in duration. A gauge that moves in the requested direction still needs the applicable service range to establish acceptable pressure. The comparison uses the same gear change at comparable load, fluid temperature and sampling phase. [GM eight-speed adaptive shift control](https://static.nhtsa.gov/odi/tsbs/2024/MC-11005020-0001.pdf#page=2)

The agents retain a reported change in feel when the driver has no readings. They request comparable measurements before interpreting an unqualified pair. Clutch-port readings, calculated scan values and solenoid duty each describe a different quantity from directly measured main-line pressure. The new task mapping links the existing main-line and clutch-apply pressure evidence.

The prior shop API abstained on all nine initial inquiries, and owner replies gave general guidance. After the change six supported a pressure or timing comparison and three remained unresolved. Eight further checks covered conversational phrasing, an unchanged target, timing without a gauge, mismatched shifts, other channels and unavailable readings. Two supported a comparison and six needed more evidence. The ten previous shift-disturbance inquiries and twelve field inquiries retained their recorded outputs.

Task A2.A.23 brings partial evidence coverage to 103 of 569 tasks. Seven tasks in general automatic transmission diagnosis still need a first source mapping. The fixed internal assessment remains at 30 correct and eight unanswered. The next target is selecting an appropriate bidirectional control test and identifying which independent observation can establish a response (A2.A.24).

## Follow-up · Selecting a bidirectional transmission test

The owner assistant and the metered shop API select between two diagnostic objectives. For main-line pressure, they pair a supported hydraulic output command with a before-and-during physical gauge reading. For converter-clutch operation, they pair the supported apply/release test with actual slip derived from engine and turbine speeds at comparable gear and load. The fitted transmission and scan tool determine which controls are available. The recommendations describe a shop test. [Ford hydraulic command and gauge procedure](https://static.nhtsa.gov/odi/tsbs/2025/MC-11021972-0001.pdf#page=11) and [GM commanded converter-clutch comparison](https://static.nhtsa.gov/odi/tsbs/2020/MC-10176302-9999.pdf#page=2)

An accepted command, a solenoid click or a displayed target alone leaves the component response unresolved. An inhibited test needs its enable condition checked. An unsupported function leaves the component untested. When readings are available, the agents report the pressure change or change in slip magnitude. A vehicle-specific criterion and further isolation are needed before attributing a fault to a part.

The previous shop API abstained on all ten initial developer-authored inquiries. After the change five yielded a test selection or interpreted measurement and five needed clarification or more evidence. Nine additional inquiries yielded six supported answers and three abstentions, including a mismatched requested state and a measurement from the wrong circuit for the question. The nine previous shift-quality inquiries and twelve field inquiries retained their recorded outputs.

A2.A.24 brings partial evidence coverage to 104 of 569 mapped tasks. Six general automatic transmission diagnosis tasks still need a first source mapping. The fixed internal assessment remains at 30 correct and eight unanswered. The next target is determining configuration requirements for a transmission control module (A2.A.25).

## Follow-up · Replacement transmission controller configuration

Both agents now identify which components were replaced before selecting a setup procedure. The first manufacturer mapping uses Nissan NTB12-103I. Its model-year table, CVT requirement, hybrid exclusions and Juke learning exception are explicit. A controller-only repair uses saved calibration from the original unit. Replacing the valve body or complete CVT uses calibration matched to the new hardware, and the two repairs have different learning requirements. If the original controller is unreadable and no saved calibration is documented, the assistant asks for the backup or a manufacturer-approved recovery procedure. [Nissan application table and repair overview](https://static.nhtsa.gov/odi/tsbs/2024/MC-11001192-0001.pdf#page=2)

The shop API uses its already-resolved vehicle identity to check the inquiry. Conflicting vehicle or repair details leave the checklist unresolved. The agents can compare a supplied vehicle-specific calibration ID with a reported controller ID, preserving the identifier text. Identical IDs, module communication and a successful programming message alone leave other setup requirements open. Completed calibration and learning items are tracked separately from outstanding items.

The prior shop API abstained on all ten initial developer-authored inquiries. After the change five supported a scoped recommendation and five needed more evidence or were outside the source’s coverage. Nine additional inquiries yielded six supported answers and three abstentions. The ten previous output-test inquiries and twelve field inquiries retained their recorded outputs. The pilot tests use local fixtures and no provider calls.

A2.A.25 brings partial evidence coverage to 105 of 569 tasks. Five general automatic transmission diagnosis tasks still need an initial source mapping. The fixed internal assessment remains at 30 correct with eight unanswered. The next target is evaluating transmission sensor waveforms (A2.A.26).
