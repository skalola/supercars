# SupercarDash Modules

The platform-level domain map, intelligence contracts, enterprise controls, and implementation order are defined in [`docs/automotive-intelligence-platform-architecture.md`](../docs/automotive-intelligence-platform-architecture.md). This file defines the code-level module rules used to implement that architecture.

Mechanic intelligence uses the existing vehicle, maintenance, service, engineering, and parts domains through the mapping in [`docs/mechanic-intelligence-foundation-audit.md`](../docs/mechanic-intelligence-foundation-audit.md). Its pure domain contracts must remain usable without the SupercarDash frontend.

Each domain module may expose four layers:

- `domain`: pure policies, value objects, and calculations
- `application`: queries, commands, and use-case orchestration
- `infrastructure`: Prisma repositories and external provider adapters
- `presentation`: privacy-safe view models and projections

Dependencies point inward:

```text
presentation -> application -> domain
infrastructure -----------^      ^
```

Rules:

- Domain code cannot import React, Next.js, Prisma, route code, or components.
- Presentation contracts cannot import Prisma or expose raw database payloads.
- Pages and route handlers may call application queries and render presentation view models.
- Direct Prisma access belongs in infrastructure or purpose-built read-model query adapters.
- Public and private projections must remain distinct; private data cannot enter shared caches.
