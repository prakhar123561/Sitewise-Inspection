import type { SqlClient } from '../database/types';
import { enqueueChange } from '../database/changeLog';

export interface NewGpsLog {
  inspection_id: number;
  asset_id: number;
  latitude: number;
  longitude: number;
  distance_to_target: number;
  is_within_radius: boolean;
}

export class GpsLogRepository {
  constructor(private readonly db: SqlClient) {}

  create(input: NewGpsLog): number {
    const result = this.db.execute(
      `INSERT INTO GPSLogs
         (inspection_id, asset_id, latitude, longitude, distance_to_target, is_within_radius, captured_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.inspection_id,
        input.asset_id,
        input.latitude,
        input.longitude,
        input.distance_to_target,
        input.is_within_radius ? 1 : 0,
        new Date().toISOString(),
      ],
    );
    const id = Number(result.insertId);
    enqueueChange(this.db, { entity: 'GPSLogs', recordId: id, operation: 'CREATE' });
    return id;
  }
}