import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChipRow, Field } from '../components/FormControls';
import { CONSTRUCTION_STAGES, INSPECTION_STATUSES, ZONES } from '../constants/assetOptions';
import { useLiveQuery } from '../hooks/useLiveQuery';
import type { AssetsStackParamList } from '../navigation/types';
import { listAssets } from '../services/AssetService';

type Props = NativeStackScreenProps<AssetsStackParamList, 'AssetList'>;

const ALL = 'All';

export default function AssetListScreen({ navigation }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [zone, setZone] = useState(ALL);

  // Re-runs when any filter changes, and after any write (US-03, US-04).
  const assets = useLiveQuery(
    () =>
      listAssets({
        search: search.trim() || undefined,
        inspectionStatus: status === ALL ? undefined : status,
        constructionStage: stage === ALL ? undefined : stage,
        zone: zone === ALL ? undefined : zone,
      }),
    [search, status, stage, zone],
  );

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        placeholder="Search name, code or project"
        value={search}
        onChangeText={setSearch}
      />

      <Field label="Status">
        <ChipRow options={[ALL, ...INSPECTION_STATUSES]} selected={status} onSelect={setStatus} />
      </Field>
      <Field label="Stage">
        <ChipRow options={[ALL, ...CONSTRUCTION_STAGES]} selected={stage} onSelect={setStage} />
      </Field>
      <Field label="Zone">
        <ChipRow options={[ALL, ...ZONES]} selected={zone} onSelect={setZone} />
      </Field>

      <Pressable style={styles.addButton} onPress={() => navigation.navigate('AssetDetail', {})}>
        <Text style={styles.addText}>+ Add building</Text>
      </Pressable>

      <FlatList
        data={assets ?? []}
        keyExtractor={(item) => String(item.asset_id)}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {assets === null ? 'Loading...' : 'No buildings match these filters.'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => navigation.navigate('AssetDetail', { assetId: item.asset_id })}
          >
            <Text style={styles.rowTitle}>{item.building_name}</Text>
            <Text style={styles.rowMeta}>
              {item.building_code} · {item.project_name} · {item.zone ?? 'No zone'}
            </Text>
            <Text style={styles.rowStatus}>{item.inspection_status}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#FFFFFF' },
  search: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#BBB',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    marginBottom: 12,
  },
  addButton: {
    minHeight: 56,
    borderRadius: 10,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  addText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  rowTitle: { fontSize: 18, fontWeight: '600' },
  rowMeta: { fontSize: 14, color: '#555', marginTop: 2 },
  rowStatus: { fontSize: 14, color: '#1F4E79', marginTop: 4 },
  empty: { textAlign: 'center', color: '#666', marginTop: 32, fontSize: 16 },
});