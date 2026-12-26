import { open } from '@op-engineering/op-sqlite';
import type { SqlClient } from './types';
import { runMigrations } from './migrate';
import { seedDefaults } from './seed';
import { SyncRepository } from '../repositories/SyncRepository';

let client: SqlClient | null = null;

export async function initDatabase(): Promise<void> {
  if (client) return;

  const db = open({ name: 'sitewise.db' });

  // These must run outside a transaction. SQLite ignores foreign_keys inside one.
  db.execute('PRAGMA foreign_keys = ON');
  db.execute('PRAGMA journal_mode = WAL');

  const adapter: SqlClient = {
    execute: (sql, params) => db.execute(sql, params as any),
  };

  runMigrations(adapter);
  seedDefaults(adapter);

  // An upload interrupted by closing the app is returned to Pending (section 22).
  new SyncRepository(adapter).recoverInterrupted();

  client = adapter;
}

export function getClient(): SqlClient {
  if (!client) throw new Error('Database not initialised. Call initDatabase() first.');
  return client;
}