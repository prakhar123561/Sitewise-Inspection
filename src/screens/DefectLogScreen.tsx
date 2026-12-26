import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getClient } from '../database/connection';
import { useLiveQuery } from '../hooks/useLiveQuery';
import type { AssetsStackParamList } from '../navigation/types';
import { getInspection, listDefects } from '../services/InspectionService';

type Props = NativeStackScreenProps<AssetsStackParamList, 'DefectLog'>;

export default function DefectLogScreen({ navigation, route }: Props) {
  const { inspectionId } = route.params;
  const defects = useLiveQuery(() => listDefects(getClient(), inspectionId), [inspectionId]);
  const inspection = useLiveQuery(() => getInspection(getClient(), inspectionId), [inspectionId]);
  const locked = inspection?.is_locked === 1;

  return (
    <View style={styles.container}>
      {locked ? (
        <Text style={styles.note}>This inspection is locked. Reopen it to log defects.</Text>
      ) : (
        <Pressable style={styles.add} onPress={() => navigation.navigate('DefectForm', { inspectionId })}>
          <Text style={styles.addText}>+ Log defect</Text>
        </Pressable>
      )}

      <FlatList
        data={defects ?? []}
        keyExtractor={(item) => String(item.defect_id)}
        ListEmptyComponent={<Text style={styles.empty}>No defects logged for this inspection.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() =>
              navigation.navigate('DefectForm', { inspectionId, defectId: item.defect_id })
            }
          >
            <Text style={styles.title}>
              {item.severity} · {item.category}
            </Text>
            <Text style={styles.body}>{item.description}</Text>
            <Text style={styles.meta}>{item.status}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#FFFFFF' },
  add: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  addText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  note: { color: '#6B4E00', backgroundColor: '#FFF4D6', padding: 12, borderRadius: 10, marginBottom: 12 },
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 15, color: '#333', marginTop: 4 },
  meta: { fontSize: 14, color: '#1F4E79', marginTop: 4 },
  empty: { textAlign: 'center', color: '#666', marginTop: 32, fontSize: 16 },
});