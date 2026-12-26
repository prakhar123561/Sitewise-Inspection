import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';
import { enqueueChange } from '../database/changeLog';

export interface NewPhoto {
  inspection_id: number;
  defect_id: number | null;
  photo_type: 'overview' | 'defect';
  file_path: string;
}

export class PhotoRepository {
  constructor(private readonly db: SqlClient) {}

  create(input: NewPhoto): number {
    const result = this.db.execute(
      `INSERT INTO InspectionPhotos (inspection_id, defect_id, photo_type, file_path, captured_at)
       VALUES (?, ?, ?, ?, ?)`,
      [input.inspection_id, input.defect_id, input.photo_type, input.file_path, new Date().toISOString()],
    );
    const id = Number(result.insertId);
    enqueueChange(this.db, { entity: 'InspectionPhotos', recordId: id, operation: 'CREATE' });
    return id;
  }

  countOverview(inspectionId: number): number {
    const row = rowsOf<{ n: number }>(
      this.db.execute(
        `SELECT COUNT(*) AS n FROM InspectionPhotos WHERE inspection_id = ? AND photo_type = 'overview'`,
        [inspectionId],
      ),
    )[0];
    return Number(row?.n ?? 0);
  }
}