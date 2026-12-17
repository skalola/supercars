# Mechanic review · A1–A8 form 2

These eight original workshop inquiries are for the owner and partner agents. All readings and supplied limits are exercise data. The subject labels follow the [ASE automobile test series](https://ase.com/tests/ase-certification-test-series/).

Before the run, privately record the answer you would accept for each question and the minimum score each agent must achieve. Where several next checks are reasonable, record what a check must distinguish to earn credit. Flag or replace any ambiguous question before recording the key. Keep your key private until both first replies have been captured.

## A1 · Engine repair

A machinist measured one cylinder bore along the thrust axis at three heights: 86.070 mm at the top of ring travel, 86.038 mm midway and 86.020 mm at the bottom. The supplied taper limit is 0.040 mm. What taper do these readings show, and what additional measurement would you need to evaluate out-of-round at the top?

## A2 · Automatic transmission

At steady cruise in the same gear, the controller requests zero torque-converter clutch slip. Simultaneous scan readings show engine speed of 2,080 rpm, turbine speed of 1,910 rpm and output speed of 1,300 rpm. How much converter slip is observed, and what does that tell you about the zero-slip request?

## A3 · Manual drive train

My manual shifts smoothly with the engine off. At a standstill with the engine running, first is hard to engage and reverse grinds even after I hold the clutch down for ten seconds. Pedal travel looks normal. Which clutch condition best explains both observations, and what would you measure before recommending a clutch kit?

## A4 · Suspension and steering

There's play at the right front wheel during a steering linkage check. During small steering reversals, the outer tie-rod stud and knuckle start moving together, but the outer socket housing moves before the stud. The housing is secure on the rod and the stud is tight in the knuckle. Where does the observed lost motion occur?

## A5 · Brakes

On a roller brake tester, peak front brake forces are 3.2 kN left and 2.4 kN right. The supplied procedure defines imbalance as the difference divided by the higher force, with a maximum of 20%. Does this axle meet that criterion, and can these readings alone identify a faulty caliper?

## A6 · Electrical systems

My rear defogger barely warms up. With the grid switched on, battery-post voltage is 13.9 V. Relative to the negative battery post, the grid feed terminal is at 13.7 V and its ground terminal is at 3.1 V. How much voltage is across the grid, and which side of the wiring accounts for most of the loss?

## A7 · Heating and air conditioning

With manual fan control, the cabin blower works on high but stops at every lower setting. Two wiring layouts were used for this model year. I haven't identified which one this car has. What vehicle-specific information would you get before choosing the next electrical test or ordering a part?

## A8 · Engine performance

No fault code. A port-injected gasoline engine loses power under load. During the hesitation the specified rail pressure relative to manifold pressure is 300 kPa, but the measured differential falls to 185 kPa. The fuel pump command increases. What does that establish about delivery, and what check would help distinguish a pump power-supply problem from a hydraulic restriction?

## Evaluation record

The current assessment candidate is `consumer-investigation-routing-v141`. Its 740-file fingerprint and the results from its workshop replay are in the [candidate record](../examples/mechanic-training/quantity-balance-review/results.md). The v107 fingerprint below identifies the code at the time this form was authored.

I drafted these questions after recording the local code fingerprint. They have not been submitted to the agents. Keep the wording fixed once you have recorded your expected answers. [Runner input](../examples/mechanic-training/ase-owner-review-form-2.json)

Candidate revision `consumer-investigation-routing-v107`. The SHA-256 fingerprint is `033123c7f088395e693036f939fee29015bed304171849d887690b77bb869c45`. It covers 702 existing tracked or nonignored untracked files under `modules/`, `lib/`, the blind runner, the shared agent probe, `package.json`, `package-lock.json` and `tsconfig.json`. It hashes sorted repository-relative filenames, each followed by a NUL byte and the raw SHA-256 digest of its contents.

Form SHA-256 is `fd45691eb391a84c2306e5d4101461f3deaf3fe33c851a3da8e6b6817f83196e`.

## Private grading workflow

Open the local worksheet at `.private-uploads/ase-owner-form-2/private-key.md`. Enter the minimum score for each agent and one full-credit criterion per question. One acceptable first reply earns one point. Save the worksheet privately. The local capture uses the current working copy and records its fingerprint, including the retrieval snapshot.

From the repository root, use the same questions and private directory for each step.

```sh
form=examples/mechanic-training/ase-owner-review-form-2.json
folder=.private-uploads/ase-owner-form-2
node --import tsx scripts/ase-owner-evaluation.ts seal "$form" "$folder"
node --import tsx scripts/ase-owner-evaluation.ts run "$form" "$folder"
node --import tsx scripts/ase-owner-evaluation.ts marks "$form" "$folder"
```

Use `prepare` first on a fresh checkout to create the blank worksheet. The seal records the two thresholds and hashes of the key, questions and candidate. The runner receives only the inquiries. If a capture is interrupted, preserve the attempt record for review. After capture, grade both first replies against your frozen criteria in `private-marks.json`, then run `score` with the same arguments. The score reports the total, threshold and missed subjects for each agent. This eight-question deterministic comparison is one input to the commercial release decision. The adaptive routing comparison and verified repair outcomes require their own evaluation.
