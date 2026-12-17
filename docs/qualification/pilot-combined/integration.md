# Enterprise preview reconciliation

The preview combines main a9556108, the earlier fitment preview 49e3a1bb, the evaluated application 74c6bbe5 and the separately reviewed offline tooling df6ac28a. The engine shipped in the main history was identical to e4d70315 in its domain and application modules. That common source made it possible to preserve the later evidence and safety checks alongside newer billing, authorization and settlement. The merge commits are efe235e5 and fb93f257.

The desktop checkpoint 843591c8 is retained in the history at 38a4df46. The contract and both trace files were byte-identical. The transaction shell, header and marketplace order test are already implemented in the newer Parts tab on main. The older transaction rendering was superseded. The preview has no file deletions relative to main. Earlier workstream tips are retained in separate checkpoints. Private evaluation material is outside this branch.

## Local release checks

- Prisma validation and disposable database migrations passed. No hosted schema change.
- Critical lint, production build, 1,934 unit tests and 45 database and commerce integration tests passed.
- 218 ordinary browser cases passed. All seven feature-gated browser cases passed separately with the graph and local model available. The five signup journeys verified scoped requests and legacy key handling.
- 98 isolated client tests passed. The five-role publication lifecycle and shared browser runtime passed separately.
- The merged retailer run matched all 100 synthetic workflows on both surfaces. Each surface issued 30 traceable draft quotes with seller identity and five approved simulated cart additions. No unsupported approvals or missed critical cases. Four authenticated application scenarios, replay, quota and authorization controls passed. These results are limited to the synthetic pilot.

## Deployment boundary

Set SCD_READ_ONLY_PREVIEW=1 at build and runtime for the protected Vercel preview. The linked preview database lacks the two pilot columns and the connected project has only a production branch. Use an isolated migrated database before allowing signup, credential changes or other writes. No inference or broad diagnostic release approval follows from this build. The separately frozen model comparison remains independent.
