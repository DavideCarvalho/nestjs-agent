import 'reflect-metadata';
import type { TurnComponentsChoice, TurnScope } from '@dudousxd/nestjs-agent-core';

export const TURN_COMPONENTS_METADATA = Symbol.for('@dudousxd/nestjs-agent:turn-components');

type TurnComponentsMethod = (
  turn: TurnScope,
) => TurnComponentsChoice | Promise<TurnComponentsChoice>;

/**
 * Marks the method on an `@Agent` class that says which of the agent's UI components a turn may draw:
 * `'all'`, `{ except: [...] }` or `{ only: [...] }`. At most one per agent. It is asked once, when the
 * turn begins, and the answer is kept with the run, so a resumed turn is held to it. It chooses among
 * the declared components and never adds one: a name that is not declared fails the turn.
 */
export function TurnComponents() {
  return <Method extends TurnComponentsMethod>(
    target: object,
    key: string | symbol,
    _descriptor: TypedPropertyDescriptor<Method>,
  ): void => {
    Reflect.defineMetadata(TURN_COMPONENTS_METADATA, true, target, key);
  };
}
