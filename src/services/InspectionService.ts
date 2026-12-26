import type { SqlClient } from '../database/types';
import { withTransaction } from '../database/transaction';
import { CHECKLIST_ITEMS, CHECKLIST_NAMES, type ChecklistKind } from '../constants/inspectionOptions';
import type { ChecklistState, Defect, GpsFix, Inspection } from '../models/Inspection';
import { AuditRepository } from '../repositories/AuditRepository';
import { BuildingAssetRepository } from '../repositories/BuildingAssetRepository';
import { DefectRepository } from '../repositories/DefectRepository';
import { GpsLogRepository } from '../repositories/GpsLogRepository';
import { InspectionRepository } from '../repositories/InspectionRepository';
import { PhotoRepository } from '../repositories/PhotoRepository';
import { getNumberSetting } from '../repositories/SettingsRepository';
import { localDateString } from '../utils/dates';
import { distanceMetres } from '../utils/geo';
import {
  checklistProblems,
  defectProblems,
  parseChecklist,
  type DefectValues,
} from '../validation/inspectionValidation';
import { notifyDataChanged } from './events';

// Matches the seeded inspector. Replace with the signed-in user once user selection exists.
export const ACTING_USER_ID = 1;

export type Outcome = { ok: true; id: number } | { ok: false; problems: string[] };
export interface Proximity {
  distance: number;
  radius: number;
  withinRadius: boolean;
}

type Editable = { ok: true; inspection: Inspection } | { ok: false; problems: string[] };

function fail(...problems: string[]): { ok: false; problems: string[] } {
  return { ok: false, problems };
}

// Completed inspections are read-only until someone reopens them.
function editable(db: SqlClient, inspectionId: number): Editable {
  const inspection = new InspectionRepository(db).findById(inspectionId);
  if (!inspection) return fail('This inspection could not be found.');
  if (inspection.is_locked) {
    return fail('This inspection is completed and locked. Reopen it to make changes.');
  }
  return { ok: true, inspection };
}

export function measureProximity(db: SqlClient, assetId: number, fix: GpsFix): Proximity {
  const asset = new BuildingAssetRepository(db).findById(assetId);
  if (!asset) throw new Error('This building could not be found.');
  const radius = getNumberSetting(db, 'gps_radius_metres');
  const distance = distanceMetres(fix, {
    latitude: asset.gps_latitude,
    longitude: asset.gps_longitude,
  });
  return { distance, radius, withinRadius: distance <= radius };
}

export function findOpenInspectionId(db: SqlClient, assetId: number): number | null {
  return new InspectionRepository(db).findOpenForAsset(assetId);
}

// FR-I1 and US-06: an inspection can only start within the radius of the building.
export function startInspection(
  db: SqlClient,
  assetId: number,
  fix: GpsFix,
  today: string = localDateString(),
): Outcome {
  const asset = new BuildingAssetRepository(db).findById(assetId);
  if (!asset || asset.is_deleted) return fail('This building could not be found.');
  if (findOpenInspectionId(db, assetId) !== null) {
    return fail('This building already has an inspection in progress.');
  }

  const proximity = measureProximity(db, assetId, fix);
  if (!proximity.withinRadius) {
    return fail(
      `You are ${Math.round(proximity.distance)} m from the building. Move within ${proximity.radius} m to start.`,
    );
  }

  const id = withTransaction(db, () => {
    const inspectionId = new InspectionRepository(db).create({
      asset_id: assetId,
      inspector_id: ACTING_USER_ID,
      inspection_date: today,
      construction_stage: asset.construction_stage,
      overall_status: 'In Progress',
    });
    new GpsLogRepository(db).create({
      inspection_id: inspectionId,
      asset_id: assetId,
      latitude: fix.latitude,
      longitude: fix.longitude,
      distance_to_target: proximity.distance,
      is_within_radius: true,
    });
    new BuildingAssetRepository(db).update(assetId, { inspection_status: 'In Progress' });
    new AuditRepository(db).record(ACTING_USER_ID, 'START', 'DailyInspections', inspectionId);
    return inspectionId;
  });

  notifyDataChanged();
  return { ok: true, id };
}

export function saveChecklist(
  db: SqlClient,
  inspectionId: number,
  kind: ChecklistKind,
  state: ChecklistState,
): Outcome {
  const check = editable(db, inspectionId);
  if (!check.ok) return check;

  const json = JSON.stringify(state);
  withTransaction(db, () => {
    new InspectionRepository(db).update(
      inspectionId,
      kind === 'safety' ? { safety_checklist: json } : { structural_checklist: json },
    );
    new AuditRepository(db).record(ACTING_USER_ID, 'UPDATE', 'DailyInspections', inspectionId);
  });

  notifyDataChanged();
  return { ok: true, id: inspectionId };
}

export function saveDetails(
  db: SqlClient,
  inspectionId: number,
  patch: { weather_condition?: string | null; comments?: string | null },
): Outcome {
  const check = editable(db, inspectionId);
  if (!check.ok) return check;

  withTransaction(db, () => {
    new InspectionRepository(db).update(inspectionId, patch);
    new AuditRepository(db).record(ACTING_USER_ID, 'UPDATE', 'DailyInspections', inspectionId);
  });

  notifyDataChanged();
  return { ok: true, id: inspectionId };
}

// FR-I3: the site overview photo is required before completion.
export function recordOverviewPhoto(db: SqlClient, inspectionId: number, filePath: string): Outcome {
  const check = editable(db, inspectionId);
  if (!check.ok) return check;

  const photoId = withTransaction(db, () => {
    const id = new PhotoRepository(db).create({
      inspection_id: inspectionId,
      defect_id: null,
      photo_type: 'overview',
      file_path: filePath,
    });
    new AuditRepository(db).record(ACTING_USER_ID, 'CREATE', 'InspectionPhotos', id);
    return id;
  });

  notifyDataChanged();
  return { ok: true, id: photoId };
}

// FR-I5: a critical defect cannot be saved without a photo.
export function logDefect(
  db: SqlClient,
  inspectionId: number,
  values: DefectValues,
  photoPath: string | null,
): Outcome {
  const check = editable(db, inspectionId);
  if (!check.ok) return check;

  const problems = defectProblems(values);
  if (values.severity === 'Critical' && !photoPath) {
    problems.push('A critical defect needs a photo before it can be saved.');
  }
  if (problems.length > 0) return fail(...problems);

  const assetId = check.inspection.asset_id;
  const defectId = withTransaction(db, () => {
    const id = new DefectRepository(db).create({
      inspection_id: inspectionId,
      asset_id: assetId,
      category: values.category,
      severity: values.severity,
      description: values.description.trim(),
      suggested_action: values.suggested_action.trim() || null,
      status: values.status,
      date_reported: localDateString(),
    });
    if (photoPath) {
      new PhotoRepository(db).create({
        inspection_id: inspectionId,
        defect_id: id,
        photo_type: 'defect',
        file_path: photoPath,
      });
    }
    new AuditRepository(db).record(ACTING_USER_ID, 'CREATE', 'Defects', id);
    return id;
  });

  notifyDataChanged();
  return { ok: true, id: defectId };
}

export function updateDefectStatus(db: SqlClient, defectId: number, status: string): Outcome {
  const defect = new DefectRepository(db).findById(defectId);
  if (!defect) return fail('This defect could not be found.');

  const check = editable(db, defect.inspection_id);
  if (!check.ok) return check;

  withTransaction(db, () => {
    new DefectRepository(db).updateStatus(defectId, status);
    new AuditRepository(db).record(ACTING_USER_ID, 'UPDATE', 'Defects', defectId);
  });

  notifyDataChanged();
  return { ok: true, id: defectId };
}

// FR-I2, FR-I3, FR-I6: completion checks every requirement and reports all of them at once.
export function completeInspection(db: SqlClient, inspectionId: number, fix: GpsFix): Outcome {
  const check = editable(db, inspectionId);
  if (!check.ok) return check;
  const inspection = check.inspection;

  const problems: string[] = [
    ...checklistProblems(
      CHECKLIST_NAMES.safety,
      CHECKLIST_ITEMS.safety,
      parseChecklist(inspection.safety_checklist),
    ),
    ...checklistProblems(
      CHECKLIST_NAMES.structural,
      CHECKLIST_ITEMS.structural,
      parseChecklist(inspection.structural_checklist),
    ),
  ];

  if (new PhotoRepository(db).countOverview(inspectionId) === 0) {
    problems.push('A site overview photo is required before completing.');
  }

  const proximity = measureProximity(db, inspection.asset_id, fix);
  if (!proximity.withinRadius) {
    problems.push(
      `You are ${Math.round(proximity.distance)} m from the building. Completion must happen within ${proximity.radius} m.`,
    );
  }

  if (problems.length > 0) return fail(...problems);

  withTransaction(db, () => {
    new InspectionRepository(db).update(inspectionId, {
      gps_latitude: fix.latitude,
      gps_longitude: fix.longitude,
      overall_status: 'Completed',
      is_locked: 1,
    });
    new GpsLogRepository(db).create({
      inspection_id: inspectionId,
      asset_id: inspection.asset_id,
      latitude: fix.latitude,
      longitude: fix.longitude,
      distance_to_target: proximity.distance,
      is_within_radius: true,
    });
    new BuildingAssetRepository(db).update(inspection.asset_id, { inspection_status: 'Completed' });
    new AuditRepository(db).record(ACTING_USER_ID, 'COMPLETE', 'DailyInspections', inspectionId);
  });

  notifyDataChanged();
  return { ok: true, id: inspectionId };
}

// Reopening is a logged action (section 19).
export function reopenInspection(db: SqlClient, inspectionId: number): Outcome {
  const inspection = new InspectionRepository(db).findById(inspectionId);
  if (!inspection) return fail('This inspection could not be found.');
  if (!inspection.is_locked) return fail('This inspection is not locked.');

  const other = findOpenInspectionId(db, inspection.asset_id);
  if (other !== null) {
    return fail('Another inspection for this building is already in progress.');
  }

  withTransaction(db, () => {
    new InspectionRepository(db).update(inspectionId, {
      overall_status: 'In Progress',
      is_locked: 0,
    });
    new BuildingAssetRepository(db).update(inspection.asset_id, { inspection_status: 'In Progress' });
    new AuditRepository(db).record(ACTING_USER_ID, 'REOPEN', 'DailyInspections', inspectionId);
  });

  notifyDataChanged();
  return { ok: true, id: inspectionId };
}

// Read functions for the screens.
export function getInspection(db: SqlClient, inspectionId: number): Inspection | null {
  return new InspectionRepository(db).findById(inspectionId);
}

export function listDefects(db: SqlClient, inspectionId: number): Defect[] {
  return new DefectRepository(db).listForInspection(inspectionId);
}

export function getDefect(db: SqlClient, defectId: number): Defect | null {
  return new DefectRepository(db).findById(defectId);
}

export function countOverviewPhotos(db: SqlClient, inspectionId: number): number {
  return new PhotoRepository(db).countOverview(inspectionId);
}