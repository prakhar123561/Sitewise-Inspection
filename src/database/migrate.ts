import type { SqlClient } from './types';
import { rowsOf } from './rows';
import { MIGRATIONS } from './schema';

// Runs each migration that hasn't been applied yet. Tracks progress in PRAGMA user_version.
export function runMigrations(db: SqlClient): void {
  const current = Number(rowsOf(db.execute('PRAGMA user_version'))[0]?.user_version ?? 0);

  for (let v = current; v < MIGRATIONS.length; v++) {
    db.execute('BEGIN');
    try {
      for (const statement of MIGRATIONS[v]) {
        db.execute(statement);
      }
      db.execute(`PRAGMA user_version = ${v + 1}`);
      db.execute('COMMIT');
    } catch (err) {
      db.execute('ROLLBACK');
      throw err;
    }
  }
}