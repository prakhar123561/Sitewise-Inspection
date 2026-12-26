import { SAFETY_ITEMS, STRUCTURAL_ITEMS } from '../src/constants/inspectionOptions';
import { runMigrations } from '../src/database/migrate';
import { rowsOf } from '../src/database/rows';
import { seedDefaults } from '../src/database/seed';
import type { ChecklistState } from '../src/models/Inspection';
import { BuildingAssetRepository } from '../src/repositories/BuildingAssetRepository';
import { getDashboardMetrics } from '../src/repositories/DashboardRepository';
import {
  completeInspection,
  logDefect,
  recordOverviewPhoto,
  saveChecklist,
  startInspection,
} from '../src/services/InspectionService';
import { processQueue } from '../src/services/SyncService';
import { localDateString } from '../src/utils/dates';
import { createTestClient } from '../testing/testDb';

const SITE = { latitude: 22.7196, longitude: 75.8577 };
const ON_SITE = { latitude: 22.7197, longitude: 75.8577 };

function allPass(items: readonly { id: string }[]): ChecklistState {
  return Object.fromEntries(items.map((i) => [i.id, 'pass'])) as ChecklistState;
}

function count(db: ReturnType<typeof createTestClient>, sql: string): number {
  return Number(rowsOf<{ n: number }>(db.execute(sql))[0].n);
}

describe('full offline inspection', () => {
  it('logs and queues every change, syncs them, and updates the dashboard', async () => {
    const db = createTestClient();
    runMigrations(db);
    seedDefaults(db);

    const assetId = new BuildingAssetRepository(db).create({
      project_id: 1,
      building_name: 'Tower A',
      building_code: 'TA-01',
      gps_latitude: SITE.latitude,
      gps_longitude: SITE.longitude,
      construction_stage: 'Structure',
    });

    const started = startInspection(db, assetId, ON_SITE);
    if (!started.ok) throw new Error(started.problems.join(', '));
    const id = started.id;

    saveChecklist(db, id, 'safety', allPass(SAFETY_ITEMS));
    saveChecklist(db, id, 'structural', allPass(STRUCTURAL_ITEMS));
    recordOverviewPhoto(db, id, '/private/overview.jpg');
    logDefect(
      db,
      id,
      { category: 'Structural', severity: 'Critical', description: 'Crack in column C4', suggested_action: '', status: 'Open' },
      '/private/defect.jpg',
    );
    expect(completeInspection(db, id, ON_SITE).ok).toBe(true);

    const changes = rowsOf<{ entity: string; operation_type: string }>(
      db.execute('SELECT entity, operation_type FROM OutboundLogs'),
    ).map((r) => `${r.entity}:${r.operation_type}`);

    expect(changes).toEqual(
      expect.arrayContaining([
        'BuildingAssets:CREATE',
        'DailyInspections:CREATE',
        'GPSLogs:CREATE',
        'InspectionPhotos:CREATE',
        'Defects:CREATE',
        'DailyInspections:UPDATE',
        'BuildingAssets:UPDATE',
      ]),
    );

    // Each logged change has exactly one queue item.
    expect(count(db, 'SELECT COUNT(*) AS n FROM SyncQueue')).toBe(changes.length);

    const summary = await processQueue(db, async () => ({ ok: true }));
    expect(summary.succeeded).toBe(changes.length);
    expect(summary.failed).toBe(0);

    const m = getDashboardMetrics(db, localDateString());
    expect(m.completedInspections).toBe(1);
    expect(m.openDefects).toBe(1);
    expect(m.pendingSync).toBe(0);
    expect(m.failedSync).toBe(0);
    expect(m.lastSyncAt).not.toBeNull();
    expect(m.trend[m.trend.length - 1].count).toBe(1);
  });

  it('loads the dashboard for 500 buildings within two seconds (NFR-2)', () => {
    const db = createTestClient();
    runMigrations(db);
    seedDefaults(db);
    const repo = new BuildingAssetRepository(db);

    for (let i = 0; i < 500; i++) {
      repo.create({
        project_id: 1,
        building_name: `Building ${i}`,
        building_code: `B-${i}`,
        gps_latitude: 22.7,
        gps_longitude: 75.8,
      });
    }

    const started = Date.now();
    const m = getDashboardMetrics(db, localDateString());

    expect(Date.now() - started).toBeLessThan(2000);
    expect(m.totalAssets).toBe(500);
  }, 20000);
});