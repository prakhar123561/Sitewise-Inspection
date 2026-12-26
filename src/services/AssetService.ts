import { getClient } from '../database/connection';
import { withTransaction } from '../database/transaction';
import type { BuildingAsset, NewBuildingAsset } from '../models/BuildingAsset';
import { AuditRepository } from '../repositories/AuditRepository';
import { type AssetFilter, BuildingAssetRepository } from '../repositories/BuildingAssetRepository';
import { ProjectRepository, type Project } from '../repositories/ProjectRepository';
import { type AssetFormValues, type FieldErrors, validateAssetForm } from '../validation/assetValidation';
import { notifyDataChanged } from './events';

// Matches the seeded inspector. Replace with the signed-in user once user selection exists.
const ACTING_USER_ID = 1;

export type SaveResult = { ok: true; id: number } | { ok: false; errors: FieldErrors };

function toPayload(v: AssetFormValues): NewBuildingAsset {
  return {
    project_id: v.project_id,
    building_name: v.building_name.trim(),
    building_code: v.building_code.trim(),
    floor_number: v.floor_number.trim() === '' ? null : Number(v.floor_number),
    zone: v.zone || null,
    gps_latitude: Number(v.gps_latitude),
    gps_longitude: Number(v.gps_longitude),
    construction_stage: v.construction_stage || null,
    notes: v.notes.trim() || null,
  };
}

function checkForm(v: AssetFormValues, repo: BuildingAssetRepository, excludeId?: number): FieldErrors {
  const errors = validateAssetForm(v);
  if (!errors.building_code && repo.isCodeTaken(v.building_code.trim(), excludeId)) {
    errors.building_code = 'Another active building already uses this code.';
  }
  return errors;
}

export function listAssets(filter: AssetFilter): BuildingAsset[] {
  return new BuildingAssetRepository(getClient()).list(filter);
}

export function getAsset(id: number): BuildingAsset | null {
  return new BuildingAssetRepository(getClient()).findById(id);
}

export function listProjects(): Project[] {
  return new ProjectRepository(getClient()).listActive();
}

export function createAsset(values: AssetFormValues): SaveResult {
  const db = getClient();
  const repo = new BuildingAssetRepository(db);

  const errors = checkForm(values, repo);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const id = withTransaction(db, () => {
    const newId = repo.create(toPayload(values));
    new AuditRepository(db).record(ACTING_USER_ID, 'CREATE', 'BuildingAssets', newId);
    return newId;
  });

  notifyDataChanged();
  return { ok: true, id };
}

export function updateAsset(id: number, values: AssetFormValues): SaveResult {
  const db = getClient();
  const repo = new BuildingAssetRepository(db);

  const errors = checkForm(values, repo, id);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  withTransaction(db, () => {
    if (!repo.update(id, toPayload(values))) {
      throw new Error('This building no longer exists.');
    }
    new AuditRepository(db).record(ACTING_USER_ID, 'UPDATE', 'BuildingAssets', id);
  });

  notifyDataChanged();
  return { ok: true, id };
}

// Soft delete: the row and its history stay in the database (US-05).
export function deleteAsset(id: number): void {
  const db = getClient();
  const repo = new BuildingAssetRepository(db);

  withTransaction(db, () => {
    if (!repo.softDelete(id)) {
      throw new Error('This building was already deleted.');
    }
    new AuditRepository(db).record(ACTING_USER_ID, 'DELETE', 'BuildingAssets', id);
  });

  notifyDataChanged();
}