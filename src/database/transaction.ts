import type { SqlClient } from './types';

export function withTransaction<T>(db: SqlClient, work: () => T): T {
  db.execute('BEGIN');
  try {
    const result = work();
    db.execute('COMMIT');
    return result;
  } catch (err) {
    db.execute('ROLLBACK');
    throw err;
  }
}