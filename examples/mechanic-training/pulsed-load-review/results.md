# Intermittent and pulse-width-modulated loads

The B2C and B2B agents now use measured voltage levels and durations to interpret a repeating rectangular waveform across a low-voltage load. For a complete cycle they can calculate the time-weighted mean and total RMS voltage. A scan-tool duty request by itself leaves delivered voltage unknown. The calculation uses the published definitions of cycle mean and cycle RMS. [Tektronix oscilloscope measurement algorithms](https://download.tek.com/manual/DSA-DPO70000D-MSO-DPO-DSA70000C-DPO7000C-and-MSO-DPO5000-.pdf#page=752)

| Developer-written assessment | First attempt per agent | Final replay per agent |
|---|---:|---:|
| Six initial inquiries | 0/6 on v129 | 6/6 on v131 |
| Six fresh variations after the first fix | 4/6 on v130 | 6/6 on v131 |

Each form had a written criterion for each inquiry before collecting the first replies. Every inquiry started a new conversation for each local agent and made zero provider calls.

The initial inquiries covered a meter mean that could conceal a dropout, a low-voltage interval captured during the symptom, cycle mean with zero and nonzero low levels, total RMS, and command versus delivery. Both agents initially gave generic guidance or abstained. [Criteria](./form.json) · [Baseline](./first-v129.json) · [Final replies](./final-v131.json)

On the fresh form, both agents correctly handled mixed time units, a scope capture from an earlier run, a bipolar waveform and a delivered waveform whose duty differed from the command. Both initially missed the measured low-time percentage and the minimum-voltage record without timestamps. On replay they used a 30% high fraction to obtain 5 V mean in the first case. In the second they retained the 2 V minimum and requested the onset and recovery times. [Fresh criteria](./transfer-form.json) · [First replies](./transfer-first-v130.json) · [Final replies](./transfer-v131.json)

Conversation regressions cover a requested duty followed by measured levels, a short reply giving the low-time percentage, and dip duration from two edges on the same capture. Guard cases cover incomplete cycles, unrelated devices, different measurement locations, earlier captures, and AC-only RMS. The 36 inquiries from the previous three electrical batches reproduced their earlier replies. Both agents retained 8/8 on the familiar workshop form and 36/38 on the existing multiple-choice audit. [Familiar A1–A8 replies](../internal-workshop-check-03/replies-v131.json)

These results cover reported measurements. They do not establish waveform-image interpretation, the ability of a particular instrument to capture a given pulse, or blind A1–A8 performance. The reserved blind form remains pending and Vercel remains on hold.
