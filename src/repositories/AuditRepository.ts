import type { SqlClient } from '../database/types';

export class AuditRepository {
  constructor(private readonly db: SqlClient) {}

  record(userId: number | null, action: string, entity: string, recordId: number | null): void {
    this.db.execute(
      'INSERT INTO AuditLogs (user_id, action, entity, record_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [userId, action, entity, recordId, new Date().toISOString()],
    );
  }
}