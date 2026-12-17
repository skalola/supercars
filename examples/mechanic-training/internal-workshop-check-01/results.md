# Internal A1–A8 workshop check

On revision `consumer-investigation-routing-v107`, the local owner assistant scored **0/8** and the partner engineering service scored **0/8**. The developer authored the questions and recorded the [grading criteria](./rubric.json) before running either agent. Each received the same [eight questions](./questions.json) in fresh sessions. The owner asked for additional information on every item. The partner abstained on all eight. On A2, the test required a clarification about transmission range. Neither agent identified it. [First replies](./first-replies.json)

| Area | Expected result | Owner's first response |
|---|---|---|
| A1 piston clearance | 0.048 mm, within range | Asked about starting, idle or driving symptoms |
| A2 automatic transmission pressure | Ask whether the range was Drive or Reverse | Asked where fluid was first noticed |
| A3 propshaft vibration | One cycle per revolution | Asked when the vibration occurred |
| A4 rear toe | 0.07 degrees toe-out | Asked about starting, idle or driving symptoms |
| A5 drum diameter | Exceeds the maximum by 0.08 mm | Asked about starting, idle or driving symptoms |
| A6 loaded relay contacts | 0.8 V drop | Asked for battery-post voltage and engine state |
| A7 A/C vent temperature | 1 C above the applicable maximum | Asked about starting, idle or driving symptoms |
| A8 misfire frequency | Doubled from 0.01 to 0.02 per revolution | Asked whether the engine cranked |

## What changed when the wording changed

After recording the first replies, a separate probe retained the measurements for A4, A6, A7 and A8 and used phrasing closer to the familiar workshop form. Both agents then calculated 0.07 degrees toe-out, a 1 C excess and a doubled misfire rate. Both still requested the relay readings for the sounding horn. The familiar workshop form also reran at 8/8 on decisions and 8/8 on targeted clarifications for each agent.

These controls demonstrate sensitivity to wording on three items. The exact cause of each remaining miss requires tracing. The run exercised local application logic with no provider calls. The production assistant, owner-keyed form and official ASE examination were outside the scope of this run.

## Reproducibility

The questions have SHA-256 digest `bfb32bc90b051b7ba3889791eeb68242f83e385078933d8b216522bdefff1b15`. The pre-run grading criteria have digest `923d801d680cf2b52fa34eec34c5bd72fe9e7a3f3acd67246a1542c6925de76d`. The first-reply receipt is preserved separately from the wording probes.
