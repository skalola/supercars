# Overlapping changes in workshop comparisons

Both local agent entry points used the shared interpreter. Each inquiry started a new conversation and made zero provider requests. The developer wrote the forms and fixed the all-elements criteria before capturing their first replies.

| Development assessment | First attempt per agent | Final replay per agent |
|---|---:|---:|
| Steering and condenser airflow, six inquiries | 0/6 on v121 | 6/6 on v123 |
| Fresh variations, six additional inquiries | 4/6 on v122 | 6/6 on v123 |

On the initial form, the agents retained only the last of two changed HVAC settings. The other five inquiries yielded a generic response. Both now retain the direction of the pull or the instrument trends, identify relevant adjustments and ask a specific question when their timing is unclear. An explicitly earlier adjustment allows the later controlled comparison to stand. [Criteria](./form.json) · [Baseline](./baseline-v121.json) · [Final replies](./final-v123.json)

On the fresh form, the unresolved RPM contradiction initially drew an appropriate question, but the explanation omitted the disagreement in the record. Two adjustments reported in one sentence produced a generic response. The final revision identifies both failures explicitly. A yes or no about one outstanding control updates the comparison while retaining the original observations. [Criteria](./transfer-form.json) · [First replies](./transfer-first-v122.json) · [Final replies](./transfer-v123.json)

The final revision reproduced all six previously graded workshop event-order replies and all eight familiar A1–A8 replies for both agents. Each scored 36/38 on the existing multiple-choice audit. The automated suite passed 1,153 tests. TypeScript and targeted ESLint passed. [Previous six](../workshop-event-order-review/transfer-replies-v121.json) · [Familiar A1–A8 replies](../internal-workshop-check-03/replies-v123.json)

The controls covered here are steering alignment, toe, tire pressures, road slope, engine speed, blower and temperature settings. Other adjustments and ambiguous compound timing can still yield a generic response. Transfer to other systems and the reserved blind A1–A8 assessment remain open. Vercel remains on hold.
