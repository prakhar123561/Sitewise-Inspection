import { rowsOf } from '../src/database/rows';
import { runMigrations } from '../src/database/migrate';
import { seedDefaults } from '../src/database/seed';
import { withTransaction } from '../src/database/transaction';
import type { SqlClient } from '../src/database/types';
import { BuildingAssetRepository } from '../src/repositories/BuildingAssetRepository';
import { setNumberSetting } from '../src/repositories/SettingsRepository';
import { createTestClient } from '../testing/testDb';

function setup(): { db: SqlClient; repo: BuildingAssetRepository } {
  const db = createTestClient();
  runMigrations(db);
  seedDefaults(db);
  return { db, repo: new BuildingAssetRepository(db) };
}

const newAsset = (code: string) => ({
  project_id: 1,
  building_name: 'Tower A',
  building_code: code,
  gps_latitude: 22.7196,
  gps_longitude: 75.8577,
});

function outbound(db: SqlClient) {
  return rowsOf<{ entity: string; operation_type: string; record_id: number }>(
    db.execute('SELECT entity, operation_type, record_id FROM OutboundLogs ORDER BY log_id'),
  );
}

function queueRefs(db: SqlClient) {
  return rowsOf<{ queue_status: string; payload_ref: string }>(
    db.execute('SELECT queue_status, payload_ref FROM SyncQueue ORDER BY queue_id'),
  );
}

function count(db: SqlClient, table: string): number {
  return Number(rowsOf<{ n: number }>(db.execute(`SELECT COUNT(*) AS n FROM ${table}`))[0].n);
}

describe('change tracking', () => {
  it('queues a create as an outbound log entry and a pending sync item', () => {
    const { db, repo } = setup();
    const id = repo.create(newAsset('A-1'));

    expect(outbound(db)).toEqual([{ entity: 'BuildingAssets', operation_type: 'CREATE', record_id: id }]);
    expect(queueRefs(db)).toEqual([{ queue_status: 'Pending', payload_ref: `BuildingAssets#${id}` }]);
  });

  it('queues an update only when a row actually changes', () => {
    const { db, repo } = setup();
    const id = repo.create(newAsset('A-1'));

    repo.update(id, {});
    expect(outbound(db)).toHaveLength(1);

    repo.update(id, { zone: 'South' });
    expect(outbound(db)[1].operation_type).toBe('UPDATE');
  });

  it('queues a soft delete as DELETE and keeps the row', () => {
    const { db, repo } = setup();
    const id = repo.create(newAsset('A-1'));
    repo.softDelete(id);

    expect(outbound(db)[1]).toEqual({ entity: 'BuildingAssets', operation_type: 'DELETE', record_id: id });
    expect(count(db, 'BuildingAssets')).toBe(1);
  });

  it('rolls back data and its queue items together when a step fails', () => {
    const { db, repo } = setup();

    expect(() =>
      withTransaction(db, () => {
        repo.create(newAsset('A-2'));
        throw new Error('disk full');
      }),
    ).toThrow('disk full');

    expect(count(db, 'BuildingAssets')).toBe(0);
    expect(count(db, 'OutboundLogs')).toBe(0);
    expect(count(db, 'SyncQueue')).toBe(0);
  });

  it('queues a settings change with a readable reference', () => {
    const { db } = setup();
    setNumberSetting(db, 'gps_radius_metres', 30);

    expect(queueRefs(db)).toEqual([{ queue_status: 'Pending', payload_ref: 'Settings#gps_radius_metres' }]);
  });
});