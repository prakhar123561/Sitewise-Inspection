import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';
import { enqueueChange } from '../database/changeLog';
import type { Inspection } from '../models/Inspection';

const UPDATABLE = [
  'weather_condition',
  'comments',
  'safety_checklist',
  'structural_checklist',
  'overall_status',
  'gps_latitude',
  'gps_longitude',
  'is_locked',
] as const;

export type InspectionPatch = Partial<Pick<Inspection, (typeof UPDATABLE)[number]>>;

export class InspectionRepository {
  constructor(private readonly db: SqlClient) {}

  private now(): string {
    return new Date().toISOString();
  }

  create(input: {
    asset_id: number;
    inspector_id: number;
    inspection_date: string;
    construction_stage: string | null;
    overall_status: string;
  }): number {
    const ts = this.now();
    const result = this.db.execute(
      `INSERT INTO DailyInspections
         (asset_id, inspector_id, inspection_date, construction_stage, overall_status,
          is_locked, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        input.asset_id,
        input.inspector_id,
        input.inspection_date,
        input.construction_stage,
        input.overall_status,
        ts,
        ts,
      ],
    );
    const id = Number(result.insertId);
    enqueueChange(this.db, { entity: 'DailyInspections', recordId: id, operation: 'CREATE' });
    return id;
  }

  findById(id: number): Inspection | null {
    return (
      rowsOf<Inspection>(
        this.db.execute(
          `SELECT i.*, a.building_name, a.building_code
           FROM DailyInspections i JOIN BuildingAssets a ON a.asset_id = i.asset_id
           WHERE i.inspection_id = ?`,
          [id],
        ),
      )[0] ?? null
    );
  }

  findOpenForAsset(assetId: number): number | null {
    const row = rowsOf<{ inspection_id: number }>(
      this.db.execute(
        `SELECT inspection_id FROM DailyInspections
         WHERE asset_id = ? AND overall_status = 'In Progress'
         ORDER BY inspection_id DESC LIMIT 1`,
        [assetId],
      ),
    )[0];
    return row ? Number(row.inspection_id) : null;
  }

  update(id: number, patch: InspectionPatch): boolean {
    const fields = UPDATABLE.filter((f) => patch[f] !== undefined);
    if (fields.length === 0) return false;

    const assignments = fields.map((f) => `${f} = ?`).join(', ');
    const values = fields.map((f) => patch[f] ?? null);
    const result = this.db.execute(
      `UPDATE DailyInspections SET ${assignments}, updated_at = ? WHERE inspection_id = ?`,
      [...values, this.now(), id],
    );
    const changed = (result.rowsAffected ?? 0) > 0;
    if (changed) enqueueChange(this.db, { entity: 'DailyInspections', recordId: id, operation: 'UPDATE' });
    return changed;
  }
}