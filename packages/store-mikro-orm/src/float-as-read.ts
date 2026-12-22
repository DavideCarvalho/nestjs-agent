import type { EntityManager } from '@mikro-orm/core';
import { platformOf } from './schema-name';

/**
 * A `float` column as the number the driver hands back for a row, for use inside a `sum()`. Postgres
 * and MySQL keep the column single-precision and send it as its shortest decimal, which is what adding
 * the rows up in JavaScript adds; summing the raw floats instead drifts in the eighth digit (or, on
 * Postgres, whose `sum(real)` is itself a `real`, in the sixth). SQLite stores a double.
 */
export function floatAsRead(em: EntityManager, column: string): string {
  const platform = platformOf(em);
  if (platform === 'mysql') return `cast(cast(${column} as char) as double)`;
  if (platform === 'postgres') return `cast(cast(${column} as text) as double precision)`;
  return column;
}
