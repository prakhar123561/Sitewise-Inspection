// Each entry is one migration. Index 0 is version 1, and so on.
export const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS Users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('Inspector', 'Supervisor', 'Coordinator')),
      biometric_enrolled INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS Projects (
      project_id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_name TEXT NOT NULL,
      project_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS BuildingAssets (
      asset_id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES Projects(project_id),
      building_name TEXT NOT NULL,
      building_code TEXT NOT NULL,
      floor_number INTEGER,
      zone TEXT,
      gps_latitude REAL NOT NULL,
      gps_longitude REAL NOT NULL,
      construction_stage TEXT,
      inspection_status TEXT NOT NULL DEFAULT 'Not Started',
      notes TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    // Building codes must be unique among active assets only (section 19).
    `CREATE UNIQUE INDEX IF NOT EXISTS ux_assets_code_active
      ON BuildingAssets(building_code) WHERE is_deleted = 0`,

    `CREATE TABLE IF NOT EXISTS InspectionSchedules (
      schedule_id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES BuildingAssets(asset_id),
      scheduled_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS DailyInspections (
      inspection_id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES BuildingAssets(asset_id),
      inspector_id INTEGER NOT NULL REFERENCES Users(user_id),
      inspection_date TEXT NOT NULL,
      weather_condition TEXT,
      construction_stage TEXT,
      safety_checklist TEXT,
      structural_checklist TEXT,
      overall_status TEXT NOT NULL DEFAULT 'Pending',
      comments TEXT,
      gps_latitude REAL,
      gps_longitude REAL,
      is_locked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS Defects (
      defect_id INTEGER PRIMARY KEY AUTOINCREMENT,
      inspection_id INTEGER NOT NULL REFERENCES DailyInspections(inspection_id),
      asset_id INTEGER NOT NULL REFERENCES BuildingAssets(asset_id),
      category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
      description TEXT NOT NULL,
      suggested_action TEXT,
      status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Closed')),
      date_reported TEXT NOT NULL
    )`,

    // Created after Defects, because photos can point at a defect.
    `CREATE TABLE IF NOT EXISTS InspectionPhotos (
      photo_id INTEGER PRIMARY KEY AUTOINCREMENT,
      inspection_id INTEGER NOT NULL REFERENCES DailyInspections(inspection_id),
      defect_id INTEGER REFERENCES Defects(defect_id),
      photo_type TEXT NOT NULL,
      file_path TEXT NOT NULL,
      captured_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS GPSLogs (
      gps_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      inspection_id INTEGER NOT NULL REFERENCES DailyInspections(inspection_id),
      asset_id INTEGER NOT NULL REFERENCES BuildingAssets(asset_id),
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      distance_to_target REAL,
      is_within_radius INTEGER NOT NULL DEFAULT 0,
      captured_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS OutboundLogs (
      log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity TEXT NOT NULL,
      record_id INTEGER NOT NULL,
      operation_type TEXT NOT NULL CHECK (operation_type IN ('CREATE', 'UPDATE', 'DELETE')),
      module TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS SyncQueue (
      queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_id INTEGER NOT NULL REFERENCES OutboundLogs(log_id),
      entity TEXT NOT NULL,
      payload_ref TEXT,
      queue_status TEXT NOT NULL DEFAULT 'Pending'
        CHECK (queue_status IN ('Pending', 'Uploading', 'Success', 'Failed')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      last_attempt_at TEXT,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS Sessions (
      session_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES Users(user_id),
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    )`,

    `CREATE TABLE IF NOT EXISTS Settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS AuditLogs (
      audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES Users(user_id),
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      record_id INTEGER,
      created_at TEXT NOT NULL
    )`,
  ],
];