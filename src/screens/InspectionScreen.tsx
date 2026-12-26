import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChecklistSection } from '../components/ChecklistSection';
import { ChipRow } from '../components/FormControls';
import {
  CHECKLIST_ITEMS,
  CHECKLIST_NAMES,
  WEATHER_OPTIONS,
  type ChecklistKind,
} from '../constants/inspectionOptions';
import { getClient } from '../database/connection';
import { useLiveQuery } from '../hooks/useLiveQuery';
import type { ChecklistAnswer, ChecklistState } from '../models/Inspection';
import type { AssetsStackParamList } from '../navigation/types';
import {
  completeInspection,
  countOverviewPhotos,
  getInspection,
  listDefects,
  type Outcome,
  recordOverviewPhoto,
  reopenInspection,
  saveChecklist,
  saveDetails,
} from '../services/InspectionService';
import { ensureLocationPermission, getCurrentPosition } from '../services/LocationService';
import { capturePhoto } from '../services/PhotoService';
import { errorText } from '../utils/errors';
import { parseChecklist } from '../validation/inspectionValidation';

type Props = NativeStackScreenProps<AssetsStackParamList, 'Inspection'>;

export default function InspectionScreen({ navigation, route }: Props) {
  const { inspectionId } = route.params;
  const inspection = useLiveQuery(() => getInspection(getClient(), inspectionId), [inspectionId]);
  const defects = useLiveQuery(() => listDefects(getClient(), inspectionId), [inspectionId]);
  const overviewCount = useLiveQuery(
    () => countOverviewPhotos(getClient(), inspectionId),
    [inspectionId],
  );
  const [busy, setBusy] = useState(false);

  if (!inspection) {
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const locked = inspection.is_locked === 1;
  const safety = parseChecklist(inspection.safety_checklist);
  const structural = parseChecklist(inspection.structural_checklist);
  const hasOverview = (overviewCount ?? 0) > 0;

  // Runs a write and shows the reasons if it is refused. Returns true on success.
  function apply(action: () => Outcome): boolean {
    try {
      const result = action();
      if (!result.ok) {
        Alert.alert('Not saved', result.problems.join('\n'));
        return false;
      }
      return true;
    } catch (err) {
      Alert.alert('Something went wrong', errorText(err));
      return false;
    }
  }

  async function withBusy(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      Alert.alert('Something went wrong', errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function answerFor(kind: ChecklistKind, current: ChecklistState) {
    return (itemId: string, value: ChecklistAnswer) =>
      apply(() => saveChecklist(getClient(), inspectionId, kind, { ...current, [itemId]: value }));
  }

  function captureOverview() {
    withBusy(async () => {
      const path = await capturePhoto('overview');
      if (path) apply(() => recordOverviewPhoto(getClient(), inspectionId, path));
    });
  }

  // FR-I6: completion reads a fresh GPS fix, so the proof reflects the moment of sign-off.
  function complete() {
    withBusy(async () => {
      const granted = await ensureLocationPermission();
      if (!granted) {
        Alert.alert('Location needed', 'Allow location access to confirm you are on site.');
        return;
      }
      const fix = await getCurrentPosition();
      if (apply(() => completeInspection(getClient(), inspectionId, fix))) {
        navigation.getParent()?.navigate('Dashboard');
      }
    });
  }

  function reopen() {
    Alert.alert('Reopen inspection?', 'Editing will be allowed again. This action is logged.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reopen', onPress: () => apply(() => reopenInspection(getClient(), inspectionId)) },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>{inspection.building_name}</Text>
      <Text style={styles.muted}>
        {inspection.building_code} · {inspection.inspection_date} · {inspection.overall_status}
      </Text>

      {locked ? (
        <Text style={styles.banner}>Completed and locked. Reopen the inspection to make changes.</Text>
      ) : null}

      <Text style={styles.label}>Weather</Text>
      <ChipRow
        options={WEATHER_OPTIONS}
        selected={inspection.weather_condition ?? ''}
        onSelect={(w) => apply(() => saveDetails(getClient(), inspectionId, { weather_condition: w }))}
      />

      <ChecklistSection
        title={CHECKLIST_NAMES.safety}
        items={CHECKLIST_ITEMS.safety}
        state={safety}
        disabled={locked || busy}
        onAnswer={answerFor('safety', safety)}
      />
      <ChecklistSection
        title={CHECKLIST_NAMES.structural}
        items={CHECKLIST_ITEMS.structural}
        state={structural}
        disabled={locked || busy}
        onAnswer={answerFor('structural', structural)}
      />

      <Text style={[styles.label, { marginTop: 16 }]}>Comments</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        multiline
        editable={!locked}
        defaultValue={inspection.comments ?? ''}
        onEndEditing={(e) =>
          apply(() => saveDetails(getClient(), inspectionId, { comments: e.nativeEvent.text }))
        }
      />

      <View style={styles.panel}>
        <Text style={styles.line}>Site overview photo: {hasOverview ? 'captured' : 'required'}</Text>
        <Pressable
          style={[styles.button, (locked || busy) && styles.disabled]}
          disabled={locked || busy}
          onPress={captureOverview}
        >
          <Text style={styles.buttonText}>Capture overview photo</Text>
        </Pressable>
      </View>

      <Pressable style={styles.button} onPress={() => navigation.navigate('DefectLog', { inspectionId })}>
        <Text style={styles.buttonText}>Defect log ({defects?.length ?? 0})</Text>
      </Pressable>

      {locked ? (
        <Pressable style={styles.secondary} onPress={reopen}>
          <Text style={styles.secondaryText}>Reopen inspection</Text>
        </Pressable>
      ) : (
        <Pressable style={[styles.primary, busy && styles.disabled]} disabled={busy} onPress={complete}>
          <Text style={styles.buttonText}>Complete inspection</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, backgroundColor: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  heading: { fontSize: 22, fontWeight: '700' },
  muted: { fontSize: 14, color: '#666', marginTop: 2, marginBottom: 12 },
  banner: {
    backgroundColor: '#FFF4D6',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    fontSize: 15,
    color: '#6B4E00',
  },
  label: { fontSize: 15, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#BBB',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 },
  panel: { borderRadius: 10, padding: 14, backgroundColor: '#F5F5F5', marginTop: 20 },
  line: { fontSize: 16, color: '#222', marginBottom: 10 },
  button: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  primary: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#1B7F3B',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  secondary: {
    minHeight: 60,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  secondaryText: { color: '#1F4E79', fontSize: 17, fontWeight: '600' },
});