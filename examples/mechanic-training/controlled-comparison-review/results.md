# Controlled workshop comparisons · revision v111

| Offline assessment | B2C owner | B2B engineering |
|---|---:|---:|
| Previously seen A1–A8 workshop form 03 | 8/8 | 8/8 |
| Fresh wording and incomplete or confounded observations | 3/6 | 3/6 |
| Familiar multiple-choice assessment | 36/38 | 36/38 |

The previous workshop score was 5/8 per agent. Both now interpret a reversal of tire pull after a front wheel exchange, the paired response to added condenser airflow, and same-bank fuel correction at idle versus raised RPM. All eight answers were compared with the existing rubric. [Workshop rubric](../internal-workshop-check-03/rubric.json) · [Rerun](../internal-workshop-check-03/replies-v111.json)

The six fresh prompts and criteria were written by the developer after implementation and before recording first replies. Each criterion requires all its elements. Both agents earned the same results. [Criteria](./form.json) · [First replies](./first-replies.json)

| Fresh inquiry | Result | Evidence |
|---|---|---|
| Front tire exchange, pull reverses | Pass | Identified the pair and withheld individual tire identification. |
| Changed road camber | Miss | Neither identified road slope as the changed condition or asked for a matched comparison. |
| Stationary fan test | Pass | Prioritized condenser airflow and checking actual fan performance. |
| Only discharge pressure recorded | Partial, zero points | Both asked for vent temperature. Neither acknowledged the observed pressure decrease. |
| Raised-RPM fuel correction reported first | Pass | Compared the correct readings, explained the idle effect, and recommended checking for unmetered air. |
| Different banks at the two speeds | Miss | Neither identified the bank mismatch. The owner asked about a fluid leak. |

The next step is to carry the subject and conditions of each observation across clauses, including wheel pair and road slope, pressure and vent readings, and fuel-trim bank and engine speed. On incomplete comparisons, repeat the useful observation and ask specifically for what would resolve the uncertainty. Evaluate that change on another newly written form.

Both agents used local deterministic execution. The separate owner blind A1–A8 assessment remains pending. These results establish neither an ASE exam score nor production readiness.
