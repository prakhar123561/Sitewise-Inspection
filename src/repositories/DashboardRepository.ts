import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';
import { localDateString } from '../utils/dates';

export interface ActivityItem {
  audit_id: number;
  action: string;
  entity: string;
  record_id: number | null;
  created_at: string;
}

export interface TrendPoint {
  day: string;
  count: number;
}

export interface DashboardMetrics {
  totalAssets: number;
  inspectedToday: number;
  pendingInspections: number;
  completedInspections: number;
  openDefects: number;
  highCriticalDefects: number;
  completedDefects: number;
  pendingSync: number;
  failedSync: number;
  lastSyncAt: string | null;
  trend: TrendPoint[];
  recentActivity: ActivityItem[];
}

const TREND_DAYS = 7;

function countOf(db: SqlClient, sql: string, params: unknown[] = []): number {
  const row = rowsOf<{ n: number }>(db.execute(sql, params))[0];
  return Number(row?.n ?? 0);
}

// The last seven calendar days, ending on `today`.
function trendDays(today: string): string[] {
  const [y, m, d] = today.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  return Array.from({ length: TREND_DAYS }, (_, i) => {
    const day = new Date(base);
    day.setDate(base.getDate() - (TREND_DAYS - 1 - i));
    return localDateString(day);
  });
}

export function getDashboardMetrics(db: SqlClient, today: string): DashboardMetrics {
  const days = trendDays(today);

  const perDay = rowsOf<{ day: string; n: number }>(
    db.execute(
      `SELECT inspection_date AS day, COUNT(*) AS n FROM DailyInspections
       WHERE overall_status = 'Completed' AND inspection_date >= ? AND inspection_date <= ?
       GROUP BY inspection_date`,
      [days[0], today],
    ),
  );
  const byDay = new Map<string, number>(perDay.map((r) => [r.day, Number(r.n)] as [string, number]));

  const lastSync = rowsOf<{ t: string | null }>(
    db.execute(`SELECT MAX(last_attempt_at) AS t FROM SyncQueue WHERE queue_status = 'Success'`),
  )[0];

  return {
    totalAssets: countOf(db, 'SELECT COUNT(*) AS n FROM BuildingAssets WHERE is_deleted = 0'),
    inspectedToday: countOf(
      db,
      `SELECT COUNT(DISTINCT asset_id) AS n FROM DailyInspections
       WHERE overall_status = 'Completed' AND inspection_date = ?`,
      [today],
    ),
    pendingInspections: countOf(
      db,
      `SELECT COUNT(*) AS n FROM DailyInspections WHERE overall_status IN ('Pending', 'In Progress')`,
    ),
    completedInspections: countOf(db, `SELECT COUNT(*) AS n FROM DailyInspections WHERE overall_status = 'Completed'`),
    openDefects: countOf(db, `SELECT COUNT(*) AS n FROM Defects WHERE status = 'Open'`),
    highCriticalDefects: countOf(
      db,
      `SELECT COUNT(*) AS n FROM Defects WHERE severity IN ('High', 'Critical') AND status != 'Closed'`,
    ),
    completedDefects: countOf(db, `SELECT COUNT(*) AS n FROM Defects WHERE status = 'Closed'`),
    pendingSync: countOf(db, `SELECT COUNT(*) AS n FROM SyncQueue WHERE queue_status IN ('Pending', 'Uploading')`),
    failedSync: countOf(db, `SELECT COUNT(*) AS n FROM SyncQueue WHERE queue_status = 'Failed'`),
    lastSyncAt: lastSync?.t ?? null,
    trend: days.map((day) => ({ day, count: byDay.get(day) ?? 0 })),
    recentActivity: rowsOf<ActivityItem>(
      db.execute(
        `SELECT audit_id, action, entity, record_id, created_at FROM AuditLogs
         ORDER BY audit_id DESC LIMIT 10`,
      ),
    ),
  };
}