import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';
import { enqueueChange } from '../database/changeLog';
import type { BuildingAsset, BuildingAssetPatch, NewBuildingAsset } from '../models/BuildingAsset';

// Only these columns can be changed through update(). Timestamps and flags are managed here.
const UPDATABLE: (keyof BuildingAssetPatch)[] = [
  'project_id', 'building_name', 'building_code', 'floor_number', 'zone',
  'gps_latitude', 'gps_longitude', 'construction_stage', 'inspection_status', 'notes',
];

export interface AssetFilter {
  search?: string;
  zone?: string;
  constructionStage?: string;
  inspectionStatus?: string;
  includeDeleted?: boolean;
}

export class BuildingAssetRepository {
  constructor(private readonly db: SqlClient) {}

  private now(): string {
    return new Date().toISOString();
  }

  create(input: NewBuildingAsset): number {
    const ts = this.now();
    const result = this.db.execute(
      `INSERT INTO BuildingAssets
         (project_id, building_name, building_code, floor_number, zone,
          gps_latitude, gps_longitude, construction_stage, inspection_status, notes,
          is_deleted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        input.project_id,
        input.building_name,
        input.building_code,
        input.floor_number ?? null,
        input.zone ?? null,
        input.gps_latitude,
        input.gps_longitude,
        input.construction_stage ?? null,
        input.inspection_status ?? 'Not Started',
        input.notes ?? null,
        ts,
        ts,
      ],
    );
    const id = Number(result.insertId);
    enqueueChange(this.db, { entity: 'BuildingAssets', recordId: id, operation: 'CREATE' });
    return id;
  }

  findById(id: number): BuildingAsset | null {
    return (
      rowsOf<BuildingAsset>(
        this.db.execute(
          `SELECT a.*, p.project_name
           FROM BuildingAssets a JOIN Projects p ON p.project_id = a.project_id
           WHERE a.asset_id = ?`,
          [id],
        ),
      )[0] ?? null
    );
  }

  list(filter: AssetFilter = {}): BuildingAsset[] {
    const where: string[] = [];
    const params: unknown[] = [];

    if (!filter.includeDeleted) where.push('a.is_deleted = 0');

    if (filter.search) {
      const like = `%${filter.search}%`;
      where.push('(a.building_name LIKE ? OR a.building_code LIKE ? OR p.project_name LIKE ?)');
      params.push(like, like, like);
    }
    if (filter.zone) {
      where.push('a.zone = ?');
      params.push(filter.zone);
    }
    if (filter.constructionStage) {
      where.push('a.construction_stage = ?');
      params.push(filter.constructionStage);
    }
    if (filter.inspectionStatus) {
      where.push('a.inspection_status = ?');
      params.push(filter.inspectionStatus);
    }

    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    return rowsOf<BuildingAsset>(
      this.db.execute(
        `SELECT a.*, p.project_name
         FROM BuildingAssets a JOIN Projects p ON p.project_id = a.project_id
         ${clause}
         ORDER BY a.building_name`,
        params,
      ),
    );
  }

  update(id: number, patch: BuildingAssetPatch): boolean {
    const fields = UPDATABLE.filter((f) => patch[f] !== undefined);
    if (fields.length === 0) return false;

    const assignments = fields.map((f) => `${f} = ?`).join(', ');
    const values = fields.map((f) => patch[f] ?? null);

    const result = this.db.execute(
      `UPDATE BuildingAssets SET ${assignments}, updated_at = ?
       WHERE asset_id = ? AND is_deleted = 0`,
      [...values, this.now(), id],
    );
    const changed = (result.rowsAffected ?? 0) > 0;
    if (changed) enqueueChange(this.db, { entity: 'BuildingAssets', recordId: id, operation: 'UPDATE' });
    return changed;
  }

  // Soft delete: the row and its history stay, and it disappears from active lists.
  softDelete(id: number): boolean {
    const result = this.db.execute(
      `UPDATE BuildingAssets SET is_deleted = 1, updated_at = ?
       WHERE asset_id = ? AND is_deleted = 0`,
      [this.now(), id],
    );
    const changed = (result.rowsAffected ?? 0) > 0;
    if (changed) enqueueChange(this.db, { entity: 'BuildingAssets', recordId: id, operation: 'DELETE' });
    return changed;
  }

  isCodeTaken(code: string, excludeId?: number): boolean {
    const row = rowsOf<{ n: number }>(
      this.db.execute(
        `SELECT COUNT(*) AS n FROM BuildingAssets
         WHERE building_code = ? AND is_deleted = 0 AND asset_id IS NOT ?`,
        [code, excludeId ?? null],
      ),
    )[0];
    return (row?.n ?? 0) > 0;
  }
}