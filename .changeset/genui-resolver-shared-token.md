---
"@dudousxd/nestjs-agent": patch
---

A configured `GenuiCatalogResolver` now also decides what a pushed component is checked against. The main entry asked Nest for the resolver by class, and its bundled copy of that class is not the one `@dudousxd/nestjs-agent/genui` exports, so in the published package the final check silently fell back to the module's `catalog` and refused components only the resolver knew. `check:dist` now catches this for every entry.

`AgentDepsFactory`'s constructor no longer takes the resolver (its 13th argument): code that builds it by hand and passes that argument, `genui` or `modelCatalog` moves the later ones up by one.
