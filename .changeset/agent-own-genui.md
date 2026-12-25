---
"@dudousxd/nestjs-agent-core": minor
"@dudousxd/nestjs-agent": minor
"@dudousxd/nestjs-agent-opencode": minor
---

`@Agent({ genui })` gives one agent its own UI: components, sandbox and the tool it draws them with. A `@TurnComponents()` method on the class says which of them each turn may draw (`'all'`, `{ except }` or `{ only }`). It is asked once per turn, the answer is kept with the run, and a component left out is neither offered nor accepted, on the OpenCode engine too.

Catalogs now keep their components' names in their type, so `TurnComponentsChoice<typeof catalog, 'Sandbox'>` as the method's return type makes a misspelt name a compile error. Two things may need a wider type: a catalog variable reassigned to its own `extend` (declare it as `Catalog`), and an array of a catalog's names searched for an arbitrary string (declare it as `string[]`).
