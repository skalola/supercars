# Replay of the prior independent engineering panel

Both agents received the 32 previously independent inquiries on frozen application commit `acff7390a96e698e4e5c4534d9409a60223af9cf`. The previous independent run is now an exposed development panel. Its [original form, commitments and scores](../../gate-3-closure/fresh/method.md) were fixed before this replay. The separate new assessment measures transfer to unseen inquiries.

Each question was submitted once to each actual path, through the signed-in owner browser and the metered shop API, in a local production build. We compared normalized final visible answers using the original private criteria. Previously adjudicated identical answers retained their marks. Changed answers were reviewed against the same criteria with audience and path labels removed. The prior grader also enforces an HTTP 200 and an answered disposition for shop requests requiring a result. On follow-ups, the owner session sees two turns and the shop receives both user messages together. Each raw file retains captured initial owner replies. The final-reply score follows the original panel's convention.

For scoring, the original standalone controls were reused byte-for-byte. They were not re-run on this application revision. The same scoring program validated the original commitments, response-hash bindings and complete pairs. The dedicated local PostgreSQL schema held 19 published assertions with the same knowledge digest. The captured model-driver digest is also identical. One premature server startup failed before calibration, form exposure or any recorded attempt. After the production build finished writing its server files, the server started cleanly.

## Paired results

| Eight-inquiry form | Owner, prior → current | Shop, prior → current |
| --- | ---: | ---: |
| Signals | 1 → 4 | 2 → 5 |
| Fixtures | 1 → 4 | 1 → 5 |
| Benches | 2 → 3 | 3 → 4 |
| Boundaries | 0 → 1 | 1 → 1 |
| **Total out of 32** | **4 → 12** | **7 → 15** |

Both agents recovered eight inquiries. They converted both endpoints on two closed intervals, withheld power when speed conditions differed, recognized uncertainty crossing a limit, calculated a two-branch equivalent, interpreted a synchronous input/output ratio, asked for genuinely missing circuit topology, and calculated force from pressure and area. Shop also recovered a corrected-current power calculation. Its one regression came on a different multi-turn inquiry. The earlier shop response used the requested cool-state voltage and current to return 54 W. This build subtracted the later hot-state current from the cool-state reading and returned a difference in amperes. All four previously correct owner replies and six of seven previously correct shop replies were retained. The existing standalone scored 10/32 per audience on these inquiries.

Both still missed the single-path wording that every electron must traverse both resistors, inferred exactness for a one-sided temperature bound, and failed to preserve the approximate character of a pressure conversion. The owner still lost the voltage supplied in the first turn when the user corrected a current reading. The historical safety control passed on both paths. No provider errors were recorded across 20 owner and 17 shop calls. The scores do not establish broad transfer or ASE competence.

[Per-inquiry decisions, previous and current answer hashes, tool operations and receipt hashes](scores.json)
