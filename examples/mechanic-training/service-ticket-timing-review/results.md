# Service-ticket timing · revisions v117 and v118

| Local assessment | B2C owner | B2B engineering |
|---|---:|---:|
| Previous six workshop inquiries, rerun on v118 | 6/6 | 6/6 |
| First replies on eight new ticket inquiries, v117 | 6/8 | 6/8 |
| Same eight after refinement, v118, original criteria | 7/8 | 7/8 |
| Six further inquiries, first replies on v118 | 5/6 | 5/6 |
| Previously seen A1–A8 workshop form 03, v118 | 8/8 | 8/8 |

A developer wrote the criteria before executing each new form. Both agents share the workshop interpreter. The runs evaluated first replies locally. The reserved blind A1–A8 assessment remains pending. [Previous six rerun](../workshop-evidence-status-review/transfer-replies-v118.json) · [Familiar A1–A8 rerun](../internal-workshop-check-03/replies-v118.json)

## Eight ticket inquiries

Both agents correctly handled a recommendation between two observations, approval without completion, a swap before both checks, an undated completion, an electrical check recommended after an unloaded reading, and a deferred brake repair. Initially both missed the invoice with an unspecified rotation pattern and the wheel card with unnamed L/R fields. [Criteria](./form.json) · [First replies](./first-replies.json)

In the rerun both requested the missing wheel positions from the invoice. The other criterion expected the agents to interpret “Before R / after L” as steering pull. The inquiry did not say what the letters described. Both now ask for that detail. The original criterion and score remain intact. Follow-up regression tests confirm that explicitly identifying the letters as pull direction enables the paired comparison. [Rerun](./replies-v118.json)

## Six fresh first replies

Both agents passed the recommendation, invoice, unnamed direction fields, explicit steering-pull measurements, and deferred A/C work inquiries. The miss was “the front wheels traded places once the second check was over.” The owner asked a general symptom question and the partner abstained. Neither explained that the exchange occurred too late to account for the recorded reversal. [Fresh criteria](./transfer-form.json) · [First replies](./transfer-first-replies.json)

The remaining gap is recognizing relative event order in narrative language, including when a work order paraphrases the action. A further evaluation should vary which component was observed, what event occurred, and how the text locates it in time.
