import { describe, expect, it } from 'vitest';
import type { TurnComponentsChoice } from '../types.js';
import { BUILTIN_COMPONENTS } from './builtins.js';
import { type Catalog, defineCatalog, defineComponent } from './catalog.js';
import { defineSandbox } from './sandbox.js';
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

describe("a turn's choice, typed by the catalog", () => {
  const props = { type: 'object', properties: {} } as const;
  const Table = defineComponent({ name: 'Table', title: 'Table', description: 'Table', props });
  const Review = defineComponent<{ id: string }, 'Review'>({
    name: 'Review',
    title: 'Review',
    description: 'Review',
    props,
  });
  const typed = defineCatalog([Table]).extend([Review]);
  type Choice = TurnComponentsChoice<typeof typed, 'Sandbox'>;

  it('takes the names of the catalog and the ones added to it', () => {
    const choices: Choice[] = ['all', { except: ['Sandbox', 'Table'] }, { only: ['Review'] }];
    expect(choices).toHaveLength(3);
    expect(chosenComponents(typed, { only: ['Review'] } satisfies Choice)).toEqual(['Review']);
  });

  it('refuses a misspelt name when it is written, and still when the turn runs', () => {
    // @ts-expect-error not a component of the catalog
    const misspelt: Choice = { except: ['Tabel'] };
    // @ts-expect-error the sandbox is declared outside the catalog, so it has to be named
    const unnamed: TurnComponentsChoice<typeof typed> = { except: ['Sandbox'] };
    expect(() => chosenComponents(typed, misspelt)).toThrow('"Tabel"');
    expect(() => chosenComponents(typed, unnamed)).toThrow('"Sandbox"');
  });

  it('knows the built-in components by name', () => {
    const builtins = defineCatalog(BUILTIN_COMPONENTS);
    // @ts-expect-error not a built-in
    const misspelt: TurnComponentsChoice<typeof builtins> = { only: ['Charts'] };
    const right: TurnComponentsChoice<typeof builtins> = { only: ['Chart'] };
    expect(chosenComponents(builtins, right)).toEqual(['Chart']);
    expect(() => chosenComponents(builtins, misspelt)).toThrow('"Charts"');
  });

  it('keeps the names when the sandbox is in the catalog itself', () => {
    const whole = defineCatalog([Table, defineSandbox()]);
    const renamed = defineCatalog([Table, defineSandbox({ name: 'Canvas' })]);
    const right: TurnComponentsChoice<typeof whole> = { except: ['Sandbox'] };
    // @ts-expect-error the sandbox has another name here
    const wrong: TurnComponentsChoice<typeof renamed> = { except: ['Sandbox'] };
    expect(chosenComponents(whole, right)).toEqual(['Table']);
    expect(() => chosenComponents(renamed, wrong)).toThrow('declared: Table, Canvas');
  });

  it('keeps the names of components defined inside the list', () => {
    const listed = defineCatalog([
      Table,
      defineComponent({ name: 'Map', title: 'Map', description: 'Map', props }),
    ]).extend([defineComponent({ name: 'Notes', title: 'Notes', description: 'Notes', props })]);
    const right: TurnComponentsChoice<typeof listed> = { only: ['Map', 'Notes'] };
    // @ts-expect-error not a component of the catalog
    const wrong: TurnComponentsChoice<typeof listed> = { only: ['Maps'] };
    expect(chosenComponents(listed, right)).toEqual(['Map', 'Notes']);
    expect(() => chosenComponents(listed, wrong)).toThrow('"Maps"');
  });

  it('loses no name by adding nothing', () => {
    const grown = defineCatalog([Table]).extend([]);
    const right: TurnComponentsChoice<typeof grown> = { only: ['Table'] };
    // @ts-expect-error not a component of the catalog
    const wrong: TurnComponentsChoice<typeof grown> = { only: ['Tabel'] };
    expect(chosenComponents(grown, right)).toEqual(['Table']);
    expect(() => chosenComponents(grown, wrong)).toThrow('"Tabel"');
  });

  it('takes any name when the choice is not typed by a catalog', () => {
    const loose: TurnComponentsChoice = { except: ['Anything'] };
    const plain: Catalog = typed;
    expect(() => chosenComponents(plain, loose)).toThrow('"Anything"');
  });
});
