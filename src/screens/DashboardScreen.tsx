import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { loadDashboard } from '../services/DashboardService';

function MetricCard({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return (
    <View style={[styles.card, alert && styles.cardAlert]}>
      <Text style={styles.cardValue}>{value}</Text>
      <Text style={styles.cardLabel}>{label}</Text>
    </View>
  );
}

function TrendChart({ points }: { points: { day: string; count: number }[] }) {
  const max = Math.max(1, ...points.map((p) => p.count));
  return (
    <View style={styles.trend}>
      {points.map((p) => (
        <View key={p.day} style={styles.trendColumn}>
          <Text style={styles.trendCount}>{p.count}</Text>
          <View style={[styles.trendBar, { height: Math.max(4, (p.count / max) * 90) }]} />
          <Text style={styles.trendDay}>{p.day.slice(5)}</Text>
        </View>
      ))}
    </View>
  );
}

function formatTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : 'Never';
}

export default function DashboardScreen() {
  // Re-runs after every write, so the figures stay current without a refresh (US-11).
  const m = useLiveQuery(() => loadDashboard(), []);

  if (!m) {
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Overview</Text>
      <View style={styles.grid}>
        <MetricCard label="Total buildings" value={m.totalAssets} />
        <MetricCard label="Inspected today" value={m.inspectedToday} />
        <MetricCard label="Open inspections" value={m.pendingInspections} />
        <MetricCard label="Completed inspections" value={m.completedInspections} />
        <MetricCard label="Open defects" value={m.openDefects} />
        <MetricCard label="High / critical open" value={m.highCriticalDefects} alert={m.highCriticalDefects > 0} />
        <MetricCard label="Completed defects" value={m.completedDefects} />
      </View>

      <Text style={styles.heading}>Completed inspections, last 7 days</Text>
      <TrendChart points={m.trend} />

      <Text style={styles.heading}>Sync</Text>
      <View style={styles.panel}>
        <Text style={styles.line}>Waiting to sync: {m.pendingSync}</Text>
        <Text style={[styles.line, m.failedSync > 0 && styles.alertText]}>Failed: {m.failedSync}</Text>
        <Text style={styles.line}>Last synced: {formatTime(m.lastSyncAt)}</Text>
      </View>

      <Text style={styles.heading}>Recent activity</Text>
      {m.recentActivity.length === 0 ? (
        <Text style={styles.muted}>No activity yet.</Text>
      ) : (
        m.recentActivity.map((a) => (
          <View key={a.audit_id} style={styles.panel}>
            <Text style={styles.line}>
              {a.action} {a.entity} #{a.record_id}
            </Text>
            <Text style={styles.muted}>{formatTime(a.created_at)}</Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, backgroundColor: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  heading: { fontSize: 20, fontWeight: '700', marginTop: 16, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: {
    width: '48%',
    minHeight: 96,
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#EAF1F8',
    marginBottom: 12,
    justifyContent: 'center',
  },
  cardAlert: { backgroundColor: '#FBE3E6' },
  cardValue: { fontSize: 30, fontWeight: '700', color: '#1F4E79' },
  cardLabel: { fontSize: 14, color: '#333', marginTop: 4 },
  trend: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 140 },
  trendColumn: { alignItems: 'center', flex: 1 },
  trendBar: { width: 22, backgroundColor: '#1F4E79', borderRadius: 4, marginVertical: 4 },
  trendCount: { fontSize: 13, color: '#333' },
  trendDay: { fontSize: 12, color: '#666' },
  panel: { borderRadius: 10, padding: 14, backgroundColor: '#F5F5F5', marginBottom: 8 },
  line: { fontSize: 16, color: '#222' },
  alertText: { color: '#B00020', fontWeight: '700' },
  muted: { fontSize: 14, color: '#666', marginTop: 4 },
});