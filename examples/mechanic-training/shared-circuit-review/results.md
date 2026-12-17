# Shared feed and ground measurements

Both local agent entry points now use the same junction calculation. It matches the voltage drop to the conductor being tested, uses simultaneous current readings and requires a complete list of loads before deriving a total or an unmeasured branch by subtraction. A directly measured common current already includes its branches. This uses charge conservation at a junction and the existing loaded voltage-drop principle. [OpenStax junction rule](https://openstax.org/books/university-physics-volume-2/pages/10-3-kirchhoffs-rules) · [Fluke automotive voltage-drop guidance](https://www.fluke.com/en/learn/blog/automotive/electrical-automotive-troubleshooting)

| Developer-written assessment | First attempt per agent | Final replay per agent |
|---|---:|---:|
| Six shared-circuit inquiries | 0/6 on v125 | 6/6 on v127 |
| Six fresh variations after the first fix | 2/6 on v126 | 6/6 on v127 |

Each form had written scoring criteria before its first run. Each inquiry ran through both local agent entry points in fresh conversations with zero provider calls. Scores require all elements of the criterion.

The six initial inquiries covered a complete branch sum, one missing current, an inferred branch current, a directly measured total, readings from different times and a directly measured branch. Both agents initially gave generic guidance or abstained on all six. [Criteria](./form.json) · [First replies](./first-v125.json) · [Final replies](./final-v127.json)

The two first-attempt successes on the fresh form were the three-load sum and the unloaded sample. On two other items both agents correctly withheld a resistance but gave a generic explanation. One omitted the possibility of unlisted branches, and the other omitted the concrete discrepancy between a 5 A branch and a 4 A total. Both agents missed the clamp on one shared conductor and the clamp enclosing opposing conductors. They now interpret the former as a total, and explain why the latter can read zero under load. [Criteria](./transfer-form.json) · [First replies](./transfer-first-v126.json) · [Final replies](./transfer-v127.json) · [Fluke clamp guidance](https://www.fluke.com/en-ie/learn/blog/clamps/clamp-meter-readings-problems-and-solutions)

Conversation regressions cover a missing current, yes/no branch-list confirmation, correction of an inconsistent total, a request about a different conductor, and a loaded retest following an unloaded sample. The junction calculation also has checks across different load counts and missing branches. All 12 previous paired-circuit inquiries reproduced their earlier answers. The familiar A1–A8 workshop form reproduced 8/8 per agent, and both agents scored 36/38 on the existing multiple-choice audit. [Familiar workshop replies](../internal-workshop-check-03/replies-v127.json)

The evidence covers a single steady, unidirectional load junction in the supported workshop wording. Real shop notes with unlabeled splice locations or alternate return paths, intermittent currents and pulse-width-modulated loads need separate evaluation. The reserved blind A1–A8 assessment remains pending. Vercel remains on hold.
