import type { SqlClient } from '../database/types';
import { getNumberSetting } from '../repositories/SettingsRepository';
import { SyncRepository, type QueueItem } from '../repositories/SyncRepository';
import { notifyDataChanged } from './events';

export type TransportResult = { ok: true } | { ok: false; error: string };
export type Transport = (payload: string) => Promise<TransportResult>;

export interface SyncRunSummary {
  attempted: number;
  succeeded: number;
  failed: number;
}

// Only one run may be active at a time, so two taps cannot send the same item twice.
let running = false;

function payloadOf(item: QueueItem): string {
  return JSON.stringify({
    queue_id: item.queue_id,
    entity: item.entity,
    record_id: item.record_id,
    operation: item.operation_type,
    module: item.module,
  });
}

async function send(transport: Transport, payload: string): Promise<TransportResult> {
  try {
    return await transport(payload);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// Sends every Pending item, and every Failed item that still has retries left (FR-S3, FR-S4).
// Each item is retried until it succeeds or reaches max_retry_count. An item that reaches the limit
// stays Failed until the user retries it. Retry counts are stored, so they survive a restart.
export async function processQueue(db: SqlClient, transport: Transport): Promise<SyncRunSummary> {
  const summary: SyncRunSummary = { attempted: 0, succeeded: 0, failed: 0 };
  if (running) return summary;

  running = true;
  try {
    const repo = new SyncRepository(db);
    const maxRetries = getNumberSetting(db, 'max_retry_count');

    for (const queueId of repo.retryableIds(maxRetries)) {
      const item = repo.find(queueId);
      if (!item) continue;

      let retries = item.retry_count;
      while (true) {
        summary.attempted += 1;
        repo.updateState(queueId, 'Uploading', retries, new Date().toISOString());
        notifyDataChanged();

        const result = await send(transport, payloadOf(item));
        const at = new Date().toISOString();

        if (result.ok) {
          repo.updateState(queueId, 'Success', retries, at);
          summary.succeeded += 1;
          break;
        }

        retries += 1;
        repo.updateState(queueId, 'Failed', retries, at);
        notifyDataChanged();

        if (retries >= maxRetries) {
          summary.failed += 1;
          break;
        }
      }
    }
  } finally {
    running = false;
    notifyDataChanged();
  }

  return summary;
}

// Gives failed items a fresh set of attempts, then sends them.
export async function retryFailed(db: SqlClient, transport: Transport): Promise<SyncRunSummary> {
  new SyncRepository(db).resetFailed();
  notifyDataChanged();
  return processQueue(db, transport);
}