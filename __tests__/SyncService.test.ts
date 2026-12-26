import { rowsOf } from '../src/database/rows';
import { runMigrations } from '../src/database/migrate';
import { seedDefaults } from '../src/database/seed';
import type { SqlClient } from '../src/database/types';
import { BuildingAssetRepository } from '../src/repositories/BuildingAssetRepository';
import { SyncRepository } from '../src/repositories/SyncRepository';
import { processQueue, retryFailed, type Transport } from '../src/services/SyncService';
import { createTestClient } from '../testing/testDb';

function setup(): SqlClient {
  const db = createTestClient();
  runMigrations(db);
  seedDefaults(db);
  const repo = new BuildingAssetRepository(db);
  repo.create({ project_id: 1, building_name: 'Tower A', building_code: 'A-1', gps_latitude: 22.7, gps_longitude: 75.8 });
  repo.create({ project_id: 1, building_name: 'Tower B', building_code: 'B-2', gps_latitude: 22.7, gps_longitude: 75.8 });
  return db;
}

function queueStatuses(db: SqlClient): string[] {
  return rowsOf<{ queue_status: string }>(
    db.execute('SELECT queue_status FROM SyncQueue ORDER BY queue_id'),
  ).map((r) => r.queue_status);
}

function queueRetries(db: SqlClient): number[] {
  return rowsOf<{ retry_count: number }>(
    db.execute('SELECT retry_count FROM SyncQueue ORDER BY queue_id'),
  ).map((r) => Number(r.retry_count));
}

function outboundStatuses(db: SqlClient): string[] {
  return rowsOf<{ status: string }>(db.execute('SELECT status FROM OutboundLogs ORDER BY log_id')).map(
    (r) => r.status,
  );
}

const succeed: Transport = async () => ({ ok: true });
const fail: Transport = async () => ({ ok: false, error: 'offline' });

describe('processQueue', () => {
  it('marks every pending item Success, in the queue and the outbound log', async () => {
    const db = setup();

    const summary = await processQueue(db, succeed);

    expect(summary).toEqual({ attempted: 2, succeeded: 2, failed: 0 });
    expect(queueStatuses(db)).toEqual(['Success', 'Success']);
    expect(outboundStatuses(db)).toEqual(['Success', 'Success']);
  });

  it('retries a failing item up to max_retry_count (3), then leaves it Failed', async () => {
    const db = setup();

    const summary = await processQueue(db, fail);

    expect(summary).toEqual({ attempted: 6, succeeded: 0, failed: 2 });
    expect(queueStatuses(db)).toEqual(['Failed', 'Failed']);
    expect(queueRetries(db)).toEqual([3, 3]);
  });

  it('does not retry items that have used up their retries on a later run', async () => {
    const db = setup();
    await processQueue(db, fail);

    const later = await processQueue(db, succeed);

    expect(later.attempted).toBe(0);
    expect(queueStatuses(db)).toEqual(['Failed', 'Failed']);
  });

  it('succeeds on a retry and keeps a count of the failed attempts', async () => {
    const db = setup();
    let calls = 0;
    const flaky: Transport = async () => (++calls === 1 ? { ok: false, error: 'timeout' } : { ok: true });

    const summary = await processQueue(db, flaky);

    expect(summary).toEqual({ attempted: 3, succeeded: 2, failed: 0 });
    expect(queueStatuses(db)).toEqual(['Success', 'Success']);
    expect(queueRetries(db)).toEqual([1, 0]);
  });

  it('retryFailed gives exhausted items a fresh set of attempts', async () => {
    const db = setup();
    await processQueue(db, fail);

    const summary = await retryFailed(db, succeed);

    expect(summary.succeeded).toBe(2);
    expect(queueStatuses(db)).toEqual(['Success', 'Success']);
    expect(outboundStatuses(db)).toEqual(['Success', 'Success']);
  });

  it('returns items stuck in Uploading to Pending after a restart', () => {
    const db = setup();
    db.execute(`UPDATE SyncQueue SET queue_status = 'Uploading' WHERE queue_id = 1`);

    const recovered = new SyncRepository(db).recoverInterrupted();

    expect(recovered).toBe(1);
    expect(queueStatuses(db)).toEqual(['Pending', 'Pending']);
  });
});