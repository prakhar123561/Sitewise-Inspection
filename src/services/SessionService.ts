import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';

// Starts a session and deactivates any other active one (section 14: only one active session at a time).
export function startSession(db: SqlClient, userId: number, timeoutMinutes: number): number {
  const now = new Date();
  const expires = new Date(now.getTime() + timeoutMinutes * 60_000);

  db.execute('UPDATE Sessions SET is_active = 0 WHERE is_active = 1');
  const result = db.execute(
    'INSERT INTO Sessions (user_id, started_at, expires_at, is_active) VALUES (?, ?, ?, 1)',
    [userId, now.toISOString(), expires.toISOString()],
  );
  return Number(result.insertId);
}

// Pushes the expiry forward. Called on user activity.
export function touchSession(db: SqlClient, sessionId: number, timeoutMinutes: number): void {
  const expires = new Date(Date.now() + timeoutMinutes * 60_000);
  db.execute(
    'UPDATE Sessions SET expires_at = ? WHERE session_id = ? AND is_active = 1',
    [expires.toISOString(), sessionId],
  );
}

export function isSessionActive(db: SqlClient, sessionId: number): boolean {
  const row = rowsOf<{ expires_at: string }>(
    db.execute('SELECT expires_at FROM Sessions WHERE session_id = ? AND is_active = 1', [sessionId]),
  )[0];
  return !!row && new Date(row.expires_at).getTime() > Date.now();
}

export function endSession(db: SqlClient, sessionId: number): void {
  db.execute('UPDATE Sessions SET is_active = 0 WHERE session_id = ?', [sessionId]);
}