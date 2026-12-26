import type { SqlResult } from './types';

// op-sqlite returns rows as an array (or an object with _array in older versions).
// This normalises both, so repositories don't care which driver is in use.
export function rowsOf<T = Record<string, any>>(result: SqlResult): T[] {
  const rows = result.rows as unknown;
  if (Array.isArray(rows)) return rows as T[];
  const arr = (rows as { _array?: unknown } | undefined)?._array;
  if (Array.isArray(arr)) return arr as T[];
  return [];
}