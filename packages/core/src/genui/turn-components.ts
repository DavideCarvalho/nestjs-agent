import type { TurnComponentsChoice } from '../types.js';
import { type Catalog, defineCatalog } from './catalog.js';

/**
 * The names a turn's choice leaves the agent, out of `catalog`'s model-facing components, or
 * `undefined` for all of them. A name the catalog does not offer throws: a misspelt `except` would
 * otherwise allow the very component it meant to leave out.
 */
export function chosenComponents(
  catalog: Catalog,
  choice: TurnComponentsChoice,
): string[] | undefined {
  if (choice === 'all') return undefined;
  const offered = catalog.modelComponents().map((component) => component.name);
  const named = new Set('only' in choice ? choice.only : choice.except);
  const unknown = [...named].filter((name) => !offered.includes(name));
  if (unknown.length > 0) {
    throw new Error(
      `the turn's components name ${unknown.map((name) => `"${name}"`).join(', ')}, which the agent does not declare (declared: ${offered.join(', ')})`,
    );
  }
  return offered.filter((name) => named.has(name) === 'only' in choice);
}

/**
 * `catalog` with only the components the turn may draw. Internal ones stay: the app's own tools push
 * those, and the agent is never offered them.
 */
export function catalogOfTurn(catalog: Catalog, names: readonly string[] | undefined): Catalog {
  if (names === undefined) return catalog;
  return defineCatalog(
    catalog.components.filter(
      (component) => component.internal === true || names.includes(component.name),
    ),
    { jsonSchemaValidator: catalog.validator },
  );
}
