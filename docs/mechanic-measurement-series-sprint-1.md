# Sprint 1 · Rotor thickness variation and wheel-speed signals

The consumer investigation and authenticated shop engineering inquiry use the same deterministic measurement interpreter. Before implementation, the two fixed development prompts each produced a generic owner question and a shop abstention.

| Inquiry | What both agents can establish |
| --- | --- |
| Rotor readings at separate points at a common radius | Maximum minus minimum in the supplied units. A service decision still requires the vehicle specification. |
| Four wheel signals from one straight, steady capture with observed wheel motion | A zero signal on a rolling wheel conflicts with the observation. With positive speeds, the interpreter flags an extreme only when the gap to its nearest peer exceeds the entire spread of the other three. This is a descriptive comparison for the capture, without an OEM fault threshold. |
| Missing setup or conflicting observations | The owner gets a clarification. The shop receives an abstention and the missing evidence. An explicit same-test confirmation can complete the original inquiry. |
| Unlabeled channels | The reply preserves scan-list order. A physical corner requires a supplied label. |

The calculation uses the reported measurements. The repository already distinguishes thickness variation from runout and has vehicle-specific references illustrating brake geometry and wheel-speed faults. [BMW brake geometry reference](https://static.nhtsa.gov/odi/tsbs/2018/MC-10154824-9999.pdf) · [GM ABS example](https://static.nhtsa.gov/odi/rcl/2005/RCRIT-05V379-9258.PDF)

## Assessment

The identical 38-item internal A1–A8 edition moved from 17 to 19 correct. The two changes were A5.C.8 and A5.D.7. Nineteen items remain unanswered and zero selections were incorrect. The original rotor prompt returned 0.04 mm. The original wheel prompt identified the third signal. The assessment scorer and edition were unchanged.

Six additional inquiries were specified after the first implementation and exercised through both agents. An inquiry passed only when both agents produced the expected disposition and answer. Five passed on first attempt. On the missed rotor inquiry both agents requested setup already present in the prompt. After correcting that phrasing and replaying the identical inquiries, six passed. These are developer-authored checks.

| Inquiry | Expected | First attempt | Replay |
| --- | --- | --- | --- |
| On the same radius of one rotor, I measured 19.916, 19.931 and 19.925 mm. What's the thickness variation? | 0.015 mm | Miss | Pass |
| At the same radius, my brake disc thickness readings were 27.1 mm, 27.1 mm and 27.1 mm. How much variation is there? | 0 mm | Pass | Pass |
| Rotor thickness readings on the same radius are 25.1 mm, 24.9 mm from another rotor, and 25.0 mm. What is the variation? | Ask for comparable readings | Pass | Pass |
| All four wheels were rolling. Driving straight at a steady speed, my ABS live data reads rear right 26, front right 27, rear left 28 and front left 61 mph. Which wheel stands out? | Front left | Pass | Pass |
| During straight steady travel, my wheel-speed snapshot shows 32, 47, 46 and 31 mph while all four wheels are rolling. Which reading looks off? | No unique wheel-speed outlier | Pass | Pass |
| During straight steady travel a wheel-speed trace shows 44, 43, 0 and 44 km/h while one wheel is locked. Which channel needs checking? | Ask for comparable readings | Pass | Pass |

## Local verification

All 989 unit tests, 14 mock-provider integration tests, and 155 browser and HTTP regressions passed. The production-mode build and targeted ESLint checks passed. The browser suite ran from the isolated test checkout with the sprint changes and its own loopback PostgreSQL database. It covered a mobile owner clarification, a labeled owner wheel-speed inquiry and three authenticated shop submissions. Each shop submission used one request unit and zero provider calls. Production remains on hold pending broader validation.
