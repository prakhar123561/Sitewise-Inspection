import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';
import { enqueueChange } from '../database/changeLog';

export const SETTING_KEYS = ['gps_radius_metres', 'session_timeout_minutes', 'max_retry_count'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export function getNumberSetting(db: SqlClient, key: string): number {
  const row = rowsOf<{ setting_value: string }>(
    db.execute('SELECT setting_value FROM Settings WHERE setting_key = ?', [key]),
  )[0];
  const value = Number(row?.setting_value);
  if (!Number.isFinite(value)) {
    throw new Error(`Setting "${key}" is missing or not a number`);
  }
  return value;
}

export function getAllSettings(db: SqlClient): Record<SettingKey, number> {
  const result = {} as Record<SettingKey, number>;
  for (const key of SETTING_KEYS) {
    result[key] = getNumberSetting(db, key);
  }
  return result;
}

export function setNumberSetting(db: SqlClient, key: SettingKey, value: number): void {
  const result = db.execute(
    'UPDATE Settings SET setting_value = ?, updated_at = ? WHERE setting_key = ?',
    [String(value), new Date().toISOString(), key],
  );
  if ((result.rowsAffected ?? 0) > 0) {
    // Settings have no integer id, so the key is the reference and record_id is 0.
    enqueueChange(db, { entity: 'Settings', recordId: 0, operation: 'UPDATE', ref: `Settings#${key}` });
  }
}