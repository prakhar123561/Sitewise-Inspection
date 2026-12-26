import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';

export type QueueStatus = 'Pending' | 'Uploading' | 'Success' | 'Failed';

export interface QueueItem {
  queue_id: number;
  queue_status: QueueStatus;
  retry_count: number;
  last_attempt_at: string | null;
  created_at: string;
  entity: string;
  payload_ref: string | null;
  operation_type: string;
  record_id: number;
  module: string;
}

const SELECT_ITEM = `
  SELECT q.queue_id, q.queue_status, q.retry_count, q.last_attempt_at, q.created_at,
         q.entity, q.payload_ref, o.operation_type, o.record_id, o.module
  FROM SyncQueue q
  JOIN OutboundLogs o ON o.log_id = q.log_id`;

export class SyncRepository {
  constructor(private readonly db: SqlClient) {}

  list(limit = 200): QueueItem[] {
    return rowsOf<QueueItem>(this.db.execute(`${SELECT_ITEM} ORDER BY q.queue_id DESC LIMIT ?`, [limit]));
  }

  find(queueId: number): QueueItem | null {
    return rowsOf<QueueItem>(this.db.execute(`${SELECT_ITEM} WHERE q.queue_id = ?`, [queueId]))[0] ?? null;
  }

  // New items, plus failed items that still have retries left.
  retryableIds(maxRetries: number): number[] {
    return rowsOf<{ queue_id: number }>(
      this.db.execute(
        `SELECT queue_id FROM SyncQueue
         WHERE queue_status = 'Pending' OR (queue_status = 'Failed' AND retry_count < ?)
         ORDER BY queue_id`,
        [maxRetries],
      ),
    ).map((row) => Number(row.queue_id));
  }

  // Keeps SyncQueue and OutboundLogs in step, so the outbound log shows the same state as the queue.
  updateState(queueId: number, status: QueueStatus, retryCount: number, at: string): void {
    this.db.execute(
      `UPDATE OutboundLogs SET status = ?, retry_count = ?
       WHERE log_id = (SELECT log_id FROM SyncQueue WHERE queue_id = ?)`,
      [status, retryCount, queueId],
    );
    this.db.execute(
      'UPDATE SyncQueue SET queue_status = ?, retry_count = ?, last_attempt_at = ? WHERE queue_id = ?',
      [status, retryCount, at, queueId],
    );
  }

  // Manual retry: failed items get a fresh set of attempts (section 22.2).
  resetFailed(): number {
    this.db.execute(
      `UPDATE OutboundLogs SET status = 'Pending', retry_count = 0
       WHERE log_id IN (SELECT log_id FROM SyncQueue WHERE queue_status = 'Failed')`,
    );
    const result = this.db.execute(
      `UPDATE SyncQueue SET queue_status = 'Pending', retry_count = 0 WHERE queue_status = 'Failed'`,
    );
    return result.rowsAffected ?? 0;
  }

  // If the app was closed mid-upload, those items return to Pending on the next launch.
  recoverInterrupted(): number {
    this.db.execute(
      `UPDATE OutboundLogs SET status = 'Pending'
       WHERE log_id IN (SELECT log_id FROM SyncQueue WHERE queue_status = 'Uploading')`,
    );
    const result = this.db.execute(`UPDATE SyncQueue SET queue_status = 'Pending' WHERE queue_status = 'Uploading'`);
    return result.rowsAffected ?? 0;
  }
}