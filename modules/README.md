# SupercarDash Modules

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
