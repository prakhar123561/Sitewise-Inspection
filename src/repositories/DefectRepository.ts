import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';
import { enqueueChange } from '../database/changeLog';
import type { Defect } from '../models/Inspection';

export interface NewDefect {
  inspection_id: number;
  asset_id: number;
  category: string;
  severity: string;
  description: string;
  suggested_action: string | null;
  status: string;
  date_reported: string;
}

export class DefectRepository {
  constructor(private readonly db: SqlClient) {}

  create(input: NewDefect): number {
    const result = this.db.execute(
      `INSERT INTO Defects
         (inspection_id, asset_id, category, severity, description, suggested_action, status, date_reported)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.inspection_id,
        input.asset_id,
        input.category,
        input.severity,
        input.description,
        input.suggested_action,
        input.status,
        input.date_reported,
      ],
    );
    const id = Number(result.insertId);
    enqueueChange(this.db, { entity: 'Defects', recordId: id, operation: 'CREATE' });
    return id;
  }

  findById(id: number): Defect | null {
    return rowsOf<Defect>(this.db.execute('SELECT * FROM Defects WHERE defect_id = ?', [id]))[0] ?? null;
  }

  listForInspection(inspectionId: number): Defect[] {
    return rowsOf<Defect>(
      this.db.execute('SELECT * FROM Defects WHERE inspection_id = ? ORDER BY defect_id', [inspectionId]),
    );
  }

  updateStatus(id: number, status: string): boolean {
    const result = this.db.execute('UPDATE Defects SET status = ? WHERE defect_id = ?', [status, id]);
    const changed = (result.rowsAffected ?? 0) > 0;
    if (changed) enqueueChange(this.db, { entity: 'Defects', recordId: id, operation: 'UPDATE' });
    return changed;
  }
}