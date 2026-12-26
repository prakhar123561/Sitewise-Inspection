import { getClient } from '../database/connection';
import { withTransaction } from '../database/transaction';
import {
  getAllSettings,
  setNumberSetting,
  SETTING_KEYS,
  type SettingKey,
} from '../repositories/SettingsRepository';
import { notifyDataChanged } from './events';

// Section 19: settings must be positive whole numbers within sensible bounds.
export const SETTING_LIMITS: Record<SettingKey, { min: number; max: number; label: string }> = {
  gps_radius_metres: { min: 5, max: 500, label: 'GPS radius (metres)' },
  session_timeout_minutes: { min: 1, max: 60, label: 'Session timeout (minutes)' },
  max_retry_count: { min: 1, max: 10, label: 'Maximum retry count' },
};

export type SettingsValues = Record<SettingKey, string>;
export type SettingsErrors = Partial<Record<SettingKey, string>>;

export function loadSettings(): Record<SettingKey, number> {
  return getAllSettings(getClient());
}

export function saveSettings(values: SettingsValues): { ok: true } | { ok: false; errors: SettingsErrors } {
  const errors: SettingsErrors = {};
  const parsed = {} as Record<SettingKey, number>;

  for (const key of SETTING_KEYS) {
    const { min, max, label } = SETTING_LIMITS[key];
    const n = Number(values[key]);
    if (values[key].trim() === '' || !Number.isInteger(n) || n < min || n > max) {
      errors[key] = `${label} must be a whole number from ${min} to ${max}.`;
    } else {
      parsed[key] = n;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const db = getClient();
  withTransaction(db, () => {
    for (const key of SETTING_KEYS) {
      setNumberSetting(db, key, parsed[key]);
    }
  });

  notifyDataChanged();
  return { ok: true };
}