# Developer experience redesign

The developer homepage now follows a vehicle from factory identity through equipment changes, parts selection, evidence checks and an authenticated retailer inquiry. The main navigation, footer, typography, developer subdomain routing and enterprise API contracts come from the existing platform.

## Reference and original-site inspection

Chromium inspections covered the public Partly Interpreter 3 page and the pre-redesign SupercarDash site at 1440 × 900 and 390 × 844. On Partly, the desktop section index stayed alongside a long editorial column. Overview and benchmark headings measured 56 px on desktop and 36 px on mobile. Switching between Sunroof variants and Line variants changed the active selection within the example. The benchmark methodology opened separately. Visible navigation rules used 150–300 ms color transitions. The mobile layout consolidated navigation and stacked the demonstrations. The screenshots document the rendered states, including the reference’s cookie notice. [Reference](https://www.partly.com/us/interpreter-3)

The previous SupercarDash page opened with a two-column calculator and a horizontal section index. The calculator worked, but the visitor had to switch tabs to discover identity and vehicle history. The application links presented five workflows in parallel, and the section index did not identify the current chapter. The redesign uses the 458 Italia catalog image and an identity-to-fitment diagram for the overview, then gives each decision its own place in the narrative.

Reference captures and original-site captures are available locally in `.private-uploads/developer-redesign-reference/`. They are excluded from the application and release assets.

## What runs

| Surface | Implementation and scope |
|---|---|
| Inquiry replay | Pause, resume, reset or replay three disclosed fields of a recorded synthetic API response. Playback uses the stored inquiry and evidence references. It records no provider events. |
| Vehicle resolution | The production resolver ranks candidates from bounded local fixture records. The ambiguous example uses the repository’s Apex Coupe and Apex Spider test models. VIN fixture labels identify the corresponding sandbox records. Live VIN decoding remains available in the existing authorized sandbox. |
| Lifetime VIN and adaptive intelligence | A labeled synthetic timeline illustrates installation, inspection, removal and replacement. The before-and-after assessment uses actual fitment evaluator output. Public examples have no access to private owner history. Persisting a real vehicle change requires an authorized record and the appropriate vehicle workflow. |
| Parts and clarification | The shared fitment evaluator compares the synthetic 458 application rows with missing, confirmed and other equipment. The visitor can inspect exact catalog references. Exhaust, suspension and wheel/tire inquiries expose the missing catalog coverage. |
| Automated verification | The dataset validator rejects missing evidence and duplicate IDs. The fitment evaluator returns conflicting or unknown applicability. The stock freshness policy checks the recorded timestamp against a fixed fixture clock. Report reconciliation retains conflicting synthetic motor ratings. These are scoped checks, with no technician review or autonomous publication claim. |
| Benchmarks | Three chart views use the committed on-device measurement artifact. The disclosure documents the evaluation date, three distinct prompts, four runs per configuration, generation-only timing, token accounting and grading limitations. |
| Applications | Six selectors share one workspace. Owners, service shops and suppliers have existing application entry points. Dealership acquisition, insurance and transport show illustrative uses of public-safe evidence. Private operational routes keep their existing access controls. |
| Embedded playground | Guided mode presents labeled recorded responses. Live mode submits an editable request to the existing account parts-inquiry endpoint using the signed-in visitor’s sample workspace. Existing access checks, catalog scoping, quotas and idempotency apply. Cancel stops waiting in the browser. A submitted run can still complete, and retrying the same input reuses its key. Production integration examples use server-side bearer credentials. |
| API and system card | Includes cURL, JavaScript and Python examples, links to the existing API docs, licensing estimator, sandbox limits, intended use, coverage and evaluation status. |

## Visual QA and verification

The first review exposed clipped sticky navigation and low-contrast field labels in the verification panel. The finished layout measures the actual sticky headers, gives the compact menu a clear position, supports Escape and keeps labels dark on the light evidence surface. The browser suite checks that the compact menu receives pointer input mid-scroll. Reduced-motion users can operate every scenario and playback control.

| Viewport | Initial view | Full page |
|---|---|---|
| 1920 × 1080 | [Initial](initial-1920x1080.webp) | [Full](full-1920x1080.webp) |
| 1440 × 900 | [Initial](initial-1440x900.webp) | [Full](full-1440x900.webp) |
| 1280 × 800 | [Initial](initial-1280x800.webp) | [Full](full-1280x800.webp) |
| 768 × 1024 | [Initial](initial-768x1024.webp) | [Full](full-768x1024.webp) |
| 390 × 844 | [Initial](initial-390x844.webp) | [Full](full-390x844.webp) |

Interaction captures cover [scroll navigation](navigation.webp), [mobile navigation](mobile-menu.webp), [vehicle selection](vehicle.webp), [timeline](timeline.webp), [fitment](fitment.webp), [clarification](clarification.webp), [verification](verification.webp), [applications](application.webp), [playground loading](playground-loading.webp), [authenticated success](playground-success.webp) and [signed-out error](error.webp). The loading capture holds and releases a real test request. The success capture uses the real account handler with synthetic local records.

The page composition is in `app/developers/page.tsx`, styling in `app/developers/editorial.css`, and session-scoped sample initialization in `app/developers/demo-workspace.ts`. New interactive components and server-side study projections are under `components/developers/showcase/`. The browser acceptance cases live in `tests/e2e/developer-showcase.spec.ts`. The redesign adds no packages, database migrations, provider credentials or new HTTP endpoints.

## Release scope

Qualification uses local Chromium, isolated PostgreSQL and synthetic application data. Real supplier catalogs require authorization and coverage evidence. Hosted provider performance, ASE competence, independent field accuracy and commercial parity remain unverified. The sprint prepares the redesign for a separate production release.

### Verification results

| Source under test | Production build and TypeScript | Unit tests | Browser tests |
|---|---|---:|---:|
| Published main baseline with this redesign | Passed | 936 passed | 139 passed |
| Development checkout including ongoing mechanic work | Passed | 1,233 passed | 197 passed |

Targeted ESLint passed. Browser coverage includes section tracking, mobile hit testing, keyboard controls, live success and signed-out errors, cancellation and idempotent retry, catalog evidence, authorization boundaries, quota enforcement and existing developer workflows. The final five-viewport capture run also exercised the authenticated retailer workflow.
