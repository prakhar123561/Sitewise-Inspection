import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getClient } from '../database/connection';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { SyncRepository, type QueueItem } from '../repositories/SyncRepository';
import { isSimulatedFailure, sendToCentral, setSimulatedFailure } from '../services/SimulatedTransport';
import { processQueue, retryFailed, type SyncRunSummary } from '../services/SyncService';
import { errorText } from '../utils/errors';

const STATUS_COLOURS: Record<string, string> = {
  Pending: '#6B4E00',
  Uploading: '#1F4E79',
  Success: '#1B7F3B',
  Failed: '#B00020',
};

export default function SyncScreen() {
  const items = useLiveQuery(() => new SyncRepository(getClient()).list(), []);
  const [busy, setBusy] = useState(false);
  const [failing, setFailing] = useState(isSimulatedFailure());
  const [summary, setSummary] = useState<string | null>(null);

  const all = items ?? [];
  const waiting = all.filter((i) => i.queue_status === 'Pending' || i.queue_status === 'Uploading').length;
  const failed = all.filter((i) => i.queue_status === 'Failed').length;

  async function run(task: () => Promise<SyncRunSummary>) {
    setBusy(true);
    try {
      const s = await task();
      setSummary(`Attempted ${s.attempted}, succeeded ${s.succeeded}, failed ${s.failed}.`);
    } catch (err) {
      Alert.alert('Sync failed', errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function toggleNetwork() {
    const next = !failing;
    setSimulatedFailure(next);
    setFailing(next);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.panel}>
        <Text style={styles.line}>Simulated network: {failing ? 'failing' : 'working'}</Text>
        <Pressable style={styles.toggle} onPress={toggleNetwork}>
          <Text style={styles.toggleText}>{failing ? 'Make the network work' : 'Make the network fail'}</Text>
        </Pressable>
      </View>

      <Text style={styles.line}>
        Waiting: {waiting}   Failed: {failed}
      </Text>
      {summary ? <Text style={styles.muted}>{summary}</Text> : null}

      <Pressable
        style={[styles.primary, busy && styles.disabled]}
        disabled={busy}
        onPress={() => run(() => processQueue(getClient(), sendToCentral))}
      >
        <Text style={styles.buttonText}>{busy ? 'Syncing...' : 'Sync now'}</Text>
      </Pressable>

      <Pressable
        style={[styles.secondary, (busy || failed === 0) && styles.disabled]}
        disabled={busy || failed === 0}
        onPress={() => run(() => retryFailed(getClient(), sendToCentral))}
      >
        <Text style={styles.secondaryText}>Retry failed items</Text>
      </Pressable>

      {all.map((item) => (
        <QueueRow key={item.queue_id} item={item} />
      ))}

      {items !== null && all.length === 0 ? <Text style={styles.muted}>Nothing has been queued yet.</Text> : null}
    </ScrollView>
  );
}

function QueueRow({ item }: { item: QueueItem }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>
        {item.operation_type} {item.payload_ref}
      </Text>
      <Text style={[styles.rowStatus, { color: STATUS_COLOURS[item.queue_status] ?? '#333' }]}>
        {item.queue_status} · failed attempts {item.retry_count}
      </Text>
      <Text style={styles.muted}>
        {item.last_attempt_at ? new Date(item.last_attempt_at).toLocaleString() : 'Not attempted yet'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, backgroundColor: '#FFFFFF' },
  panel: { borderRadius: 10, padding: 14, backgroundColor: '#F5F5F5', marginBottom: 12 },
  toggle: {
    minHeight: 52,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  toggleText: { color: '#1F4E79', fontSize: 16, fontWeight: '600' },
  line: { fontSize: 16, color: '#222', marginBottom: 6 },
  muted: { fontSize: 14, color: '#666', marginTop: 2 },
  primary: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  secondary: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  secondaryText: { color: '#1F4E79', fontSize: 17, fontWeight: '600' },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowStatus: { fontSize: 14, marginTop: 4 },
});