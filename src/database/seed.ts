import type { SqlClient } from './types';

// Default values from section 19 and the Week 1 demo data. INSERT OR IGNORE makes this safe to run on every launch.
export function seedDefaults(db: SqlClient): void {
  const now = new Date().toISOString();

  db.execute(
    `INSERT OR IGNORE INTO Settings (setting_key, setting_value, updated_at) VALUES
       ('gps_radius_metres', '50', ?),
       ('session_timeout_minutes', '5', ?),
       ('max_retry_count', '3', ?)`,
    [now, now, now],
  );

  db.execute(
    `INSERT OR IGNORE INTO Projects (project_id, project_name, project_code, status, created_at)
     VALUES (1, 'Northcrest Tower Project', 'NCT-2026', 'Active', ?)`,
    [now],
  );

  db.execute(
    `INSERT OR IGNORE INTO Users (user_id, full_name, role, biometric_enrolled, is_active, created_at)
     VALUES (1, 'Imran', 'Inspector', 1, 1, ?)`,
    [now],
  );
}