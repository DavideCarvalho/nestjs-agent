import { describe, expect, it } from 'vitest';
import { defineCatalog, defineComponent } from './catalog.js';
import { catalogOfTurn, chosenComponents } from './turn-components.js';

const component = (name: string, internal = false) =>
  defineComponent({
    name,
    title: name,
    description: name,
    props: { type: 'object', properties: {} },
    ...(internal ? { internal: true } : {}),
  });
const catalog = defineCatalog([component('Card'), component('List'), component('Receipt', true)]);

describe("a turn's components", () => {
  it('reads all, except and only against what the catalog offers the model', () => {
    expect(chosenComponents(catalog, 'all')).toBeUndefined();
    expect(chosenComponents(catalog, { except: ['List'] })).toEqual(['Card']);
    expect(chosenComponents(catalog, { only: ['List'] })).toEqual(['List']);
    expect(chosenComponents(catalog, { only: [] })).toEqual([]);
  });

  it('refuses a name the catalog does not offer, internal ones included', () => {
    expect(() => chosenComponents(catalog, { except: ['Lst'] })).toThrow(
      '"Lst", which the agent does not declare (declared: Card, List)',
    );
    expect(() => chosenComponents(catalog, { only: ['Receipt'] })).toThrow('"Receipt"');
  });

  it("narrows a catalog and keeps the app's internal components", () => {
    expect(catalogOfTurn(catalog, undefined)).toBe(catalog);
    expect(catalogOfTurn(catalog, ['List']).components.map((each) => each.name)).toEqual([
      'List',
      'Receipt',
    ]);
  });
});
