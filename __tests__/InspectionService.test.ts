import { SAFETY_ITEMS, STRUCTURAL_ITEMS } from '../src/constants/inspectionOptions';
import type { SqlClient } from '../src/database/types';
import { runMigrations } from '../src/database/migrate';
import { seedDefaults } from '../src/database/seed';
import { rowsOf } from '../src/database/rows';
import type { ChecklistState } from '../src/models/Inspection';
import { BuildingAssetRepository } from '../src/repositories/BuildingAssetRepository';
import { InspectionRepository } from '../src/repositories/InspectionRepository';
import {
  completeInspection,
  listDefects,
  logDefect,
  recordOverviewPhoto,
  reopenInspection,
  saveChecklist,
  startInspection,
} from '../src/services/InspectionService';
import { createTestClient } from '../testing/testDb';

const TODAY = '2026-12-23';
const SITE = { latitude: 22.7196, longitude: 75.8577 };
const ON_SITE = { latitude: 22.7197, longitude: 75.8577 }; // about 11 m away
const FAR = { latitude: 22.7206, longitude: 75.8577 }; // about 100 m away
const CRITICAL_DEFECT = {
  category: 'Structural',
  severity: 'Critical',
  description: 'Crack in column C4',
  suggested_action: '',
  status: 'Open',
};

function setup() {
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
  return { db, assetId };
}

function allPass(items: readonly { id: string }[]): ChecklistState {
  return Object.fromEntries(items.map((i) => [i.id, 'pass'])) as ChecklistState;
}

function startOnSite(db: SqlClient, assetId: number): number {
  const result = startInspection(db, assetId, ON_SITE, TODAY);
  if (!result.ok) throw new Error(result.problems.join(', '));
  return result.id;
}

function meetAllRequirements(db: SqlClient, id: number) {
  saveChecklist(db, id, 'safety', allPass(SAFETY_ITEMS));
  saveChecklist(db, id, 'structural', allPass(STRUCTURAL_ITEMS));
  recordOverviewPhoto(db, id, '/private/overview.jpg');
}

function count(db: SqlClient, sql: string): number {
  return Number(rowsOf<{ n: number }>(db.execute(sql))[0].n);
}

describe('InspectionService', () => {
  it('refuses to start outside the radius and writes nothing', () => {
    const { db, assetId } = setup();

    const result = startInspection(db, assetId, FAR, TODAY);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems[0]).toMatch(/m from the building/);
    expect(new InspectionRepository(db).findOpenForAsset(assetId)).toBeNull();
  });

  it('starts inside the radius, logs the GPS fix and marks the building In Progress', () => {
    const { db, assetId } = setup();

    const result = startInspection(db, assetId, ON_SITE, TODAY);

    expect(result.ok).toBe(true);
    expect(count(db, 'SELECT COUNT(*) AS n FROM GPSLogs')).toBe(1);
    expect(new BuildingAssetRepository(db).findById(assetId)!.inspection_status).toBe('In Progress');
  });

  it('allows only one open inspection per building', () => {
    const { db, assetId } = setup();
    startOnSite(db, assetId);

    const second = startInspection(db, assetId, ON_SITE, TODAY);

    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.problems[0]).toMatch(/already has an inspection/);
  });

  it('lists every missing requirement when completion is attempted too early', () => {
    const { db, assetId } = setup();
    const id = startOnSite(db, assetId);

    const result = completeInspection(db, id, ON_SITE);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/Safety checklist/),
          expect.stringMatching(/Structural checklist/),
          expect.stringMatching(/overview photo/),
        ]),
      );
    }
  });

  it('completes, locks the record and marks the building Completed', () => {
    const { db, assetId } = setup();
    const id = startOnSite(db, assetId);
    meetAllRequirements(db, id);

    const result = completeInspection(db, id, ON_SITE);

    expect(result.ok).toBe(true);
    const inspection = new InspectionRepository(db).findById(id)!;
    expect(inspection.overall_status).toBe('Completed');
    expect(inspection.is_locked).toBe(1);
    expect(new BuildingAssetRepository(db).findById(assetId)!.inspection_status).toBe('Completed');
  });

  it('refuses completion when the device is outside the radius', () => {
    const { db, assetId } = setup();
    const id = startOnSite(db, assetId);
    meetAllRequirements(db, id);

    const result = completeInspection(db, id, FAR);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems.join(' ')).toMatch(/within 50 m/);
  });

  it('blocks edits once an inspection is locked', () => {
    const { db, assetId } = setup();
    const id = startOnSite(db, assetId);
    meetAllRequirements(db, id);
    completeInspection(db, id, ON_SITE);

    expect(saveChecklist(db, id, 'safety', allPass(SAFETY_ITEMS)).ok).toBe(false);
    expect(logDefect(db, id, CRITICAL_DEFECT, '/private/defect.jpg').ok).toBe(false);
  });

  it('requires a photo for a critical defect and links the photo when saved', () => {
    const { db, assetId } = setup();
    const id = startOnSite(db, assetId);

    const blocked = logDefect(db, id, CRITICAL_DEFECT, null);
    expect(blocked.ok).toBe(false);

    const saved = logDefect(db, id, CRITICAL_DEFECT, '/private/defect.jpg');
    expect(saved.ok).toBe(true);
    expect(listDefects(db, id)).toHaveLength(1);
    expect(count(db, 'SELECT COUNT(*) AS n FROM InspectionPhotos WHERE defect_id IS NOT NULL')).toBe(1);
  });

  it('reopens a locked inspection, logs it, and allows edits again', () => {
    const { db, assetId } = setup();
    const id = startOnSite(db, assetId);
    meetAllRequirements(db, id);
    completeInspection(db, id, ON_SITE);

    const result = reopenInspection(db, id);

    expect(result.ok).toBe(true);
    expect(new BuildingAssetRepository(db).findById(assetId)!.inspection_status).toBe('In Progress');
    expect(saveChecklist(db, id, 'safety', allPass(SAFETY_ITEMS)).ok).toBe(true);
    expect(count(db, "SELECT COUNT(*) AS n FROM AuditLogs WHERE action = 'REOPEN'")).toBe(1);
  });
});