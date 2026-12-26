export interface SqlResult {
  rows?: unknown;
  rowsAffected?: number;
  insertId?: number;
}

// Anything that can run SQL. The app passes op-sqlite, the tests pass better-sqlite3.
export interface SqlClient {
  execute(sql: string, params?: unknown[]): SqlResult;
}