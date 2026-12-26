import Database from 'better-sqlite3';
import type { SqlClient } from '../src/database/types';
import { runMigrations } from '../src/database/migrate';
import { seedDefaults } from '../src/database/seed';
import { BuildingAssetRepository } from '../src/repositories/BuildingAssetRepository';

// Adapts better-sqlite3 to the same SqlClient interface the app uses.
function createTestClient(): SqlClient {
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

const sampleAsset = (overrides: Record<string, unknown> = {}) => ({
  project_id: 1,
  building_name: 'Tower A',
  building_code: 'TA-01',
  floor_number: 0,
  zone: 'North',
  gps_latitude: 22.7196,
  gps_longitude: 75.8577,
  construction_stage: 'Structure',
  notes: null,
  ...overrides,
});

describe('BuildingAssetRepository', () => {
  let repo: BuildingAssetRepository;

  beforeEach(() => {
    const db = createTestClient();
    runMigrations(db);
    seedDefaults(db);
    repo = new BuildingAssetRepository(db);
  });

  it('creates an asset and reads it back with its project name', () => {
    const id = repo.create(sampleAsset());
    const asset = repo.findById(id);

    expect(asset).not.toBeNull();
    expect(asset!.building_name).toBe('Tower A');
    expect(asset!.project_name).toBe('Northcrest Tower Project');
    expect(asset!.inspection_status).toBe('Not Started');
  });

  it('rejects a duplicate building code among active assets', () => {
    repo.create(sampleAsset());
    expect(() => repo.create(sampleAsset())).toThrow(/UNIQUE/);
  });

  it('rejects an asset that points at a missing project', () => {
    expect(() => repo.create(sampleAsset({ project_id: 999 }))).toThrow(/FOREIGN KEY/);
  });

  it('updates only the allowed fields and changes updated_at', () => {
    const id = repo.create(sampleAsset());
    const before = repo.findById(id)!;

    expect(repo.update(id, { zone: 'South', notes: 'Scaffold removed' })).toBe(true);

    const after = repo.findById(id)!;
    expect(after.zone).toBe('South');
    expect(after.notes).toBe('Scaffold removed');
    expect(after.building_name).toBe('Tower A');
    expect(after.updated_at >= before.updated_at).toBe(true);
  });

  it('soft deletes: hides the asset from lists but keeps the row', () => {
    const id = repo.create(sampleAsset());

    expect(repo.softDelete(id)).toBe(true);
    expect(repo.list()).toHaveLength(0);
    expect(repo.list({ includeDeleted: true })).toHaveLength(1);
    expect(repo.findById(id)!.is_deleted).toBe(1);
  });

  it('lets a code be reused after its old asset is soft deleted', () => {
    const oldId = repo.create(sampleAsset());
    repo.softDelete(oldId);

    expect(() => repo.create(sampleAsset())).not.toThrow();
  });

  it('searches by name, code, or project name', () => {
    repo.create(sampleAsset({ building_name: 'Tower A', building_code: 'TA-01' }));
    repo.create(sampleAsset({ building_name: 'Block B', building_code: 'BB-02' }));

    expect(repo.list({ search: 'block' })).toHaveLength(1);
    expect(repo.list({ search: 'BB-02' })).toHaveLength(1);
    // Both buildings match through their project name, which contains "Tower".
    expect(repo.list({ search: 'tower' })).toHaveLength(2);
    expect(repo.list({ search: 'Northcrest' })).toHaveLength(2);
  });
});