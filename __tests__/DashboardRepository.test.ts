import { runMigrations } from '../src/database/migrate';
import { seedDefaults } from '../src/database/seed';
import { BuildingAssetRepository } from '../src/repositories/BuildingAssetRepository';
import { getDashboardMetrics } from '../src/repositories/DashboardRepository';
import { createTestClient } from '../testing/testDb';

const TODAY = '2026-12-23';

function setup() {
  const db = createTestClient();
  runMigrations(db);
  seedDefaults(db);
  return db;
}

function newAsset(repo: BuildingAssetRepository, code: string): number {
  return repo.create({
    project_id: 1,
    building_name: `Building ${code}`,
    building_code: code,
    gps_latitude: 22.7,
    gps_longitude: 75.8,
  });
}

describe('getDashboardMetrics', () => {
  it('reports zeros on a fresh database', () => {
    const m = getDashboardMetrics(setup(), TODAY);
    expect(m.totalAssets).toBe(0);
    expect(m.openDefects).toBe(0);
    expect(m.lastSyncAt).toBeNull();
    expect(m.recentActivity).toEqual([]);
  });

  it('counts only active assets, so soft-deleted buildings drop out', () => {
    const db = setup();
    const repo = new BuildingAssetRepository(db);
    const first = newAsset(repo, 'A-1');
    newAsset(repo, 'B-2');
    repo.softDelete(first);

    expect(getDashboardMetrics(db, TODAY).totalAssets).toBe(1);
  });

  it('counts inspections and defects by status and severity', () => {
    const db = setup();
    const repo = new BuildingAssetRepository(db);
    const assetId = newAsset(repo, 'C-3');
    const now = new Date().toISOString();

    const inspectionId = Number(
      db.execute(
        `INSERT INTO DailyInspections
           (asset_id, inspector_id, inspection_date, overall_status, is_locked, created_at, updated_at)
         VALUES (?, 1, ?, 'Completed', 1, ?, ?)`,
        [assetId, TODAY, now, now],
      ).insertId,
    );

    const addDefect = (severity: string, status: string) =>
      db.execute(
        `INSERT INTO Defects
           (inspection_id, asset_id, category, severity, description, status, date_reported)
         VALUES (?, ?, 'Structural', ?, 'Test defect', ?, ?)`,
        [inspectionId, assetId, severity, status, TODAY],
      );

    addDefect('Low', 'Open');
    addDefect('High', 'Open');
    addDefect('Critical', 'Closed');

    const m = getDashboardMetrics(db, TODAY);
    expect(m.completedInspections).toBe(1);
    expect(m.inspectedToday).toBe(1);
    expect(m.pendingInspections).toBe(0);
    expect(m.openDefects).toBe(2);
    expect(m.highCriticalDefects).toBe(1); // The closed Critical defect is excluded.
    expect(m.completedDefects).toBe(1);
  });
});