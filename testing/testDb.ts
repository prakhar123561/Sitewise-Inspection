import Database from 'better-sqlite3';
import type { SqlClient } from '../src/database/types';

export function createTestClient(): SqlClient {
  const raw = new Database(':memory:');
  raw.pragma('foreign_keys = ON');
  return {
    execute(sql, params = []) {
      const stmt = raw.prepare(sql);
      if (stmt.reader) {
        return { rows: stmt.all(...params), rowsAffected: 0 };
      }
      const info = stmt.run(...params);
      return { rows: [], rowsAffected: info.changes, insertId: Number(info.lastInsertRowid) };
    },
  };
}