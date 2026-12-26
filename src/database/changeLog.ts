import type { SqlClient } from './types';

export type Operation = 'CREATE' | 'UPDATE' | 'DELETE';

export interface ChangeInput {
  entity: string;
  recordId: number;
  operation: Operation;
  // Records without an integer id, such as settings, pass a readable reference instead.
  ref?: string;
}

// Must run inside the same transaction as the change it records (NFR-3).
export function enqueueChange(db: SqlClient, input: ChangeInput): void {
  const ts = new Date().toISOString();

  const logId = Number(
    db.execute(
      `INSERT INTO OutboundLogs (entity, record_id, operation_type, module, status, retry_count, created_at)
       VALUES (?, ?, ?, ?, 'Pending', 0, ?)`,
      [input.entity, input.recordId, input.operation, input.entity, ts],
    ).insertId,
  );

  db.execute(
    `INSERT INTO SyncQueue (log_id, entity, payload_ref, queue_status, retry_count, created_at)
     VALUES (?, ?, ?, 'Pending', 0, ?)`,
    [logId, input.entity, input.ref ?? `${input.entity}#${input.recordId}`, ts],
  );
}