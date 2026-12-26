import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChipRow, Field } from '../components/FormControls';
import { DEFECT_CATEGORIES, DEFECT_STATUSES, SEVERITIES } from '../constants/inspectionOptions';
import { getClient } from '../database/connection';
import { useLiveQuery } from '../hooks/useLiveQuery';
import type { AssetsStackParamList } from '../navigation/types';
import {
  getDefect,
  logDefect,
  updateDefectStatus,
} from '../services/InspectionService';
import { capturePhoto } from '../services/PhotoService';
import { errorText } from '../utils/errors';
import {
  validateDefect,
  type DefectFieldErrors,
  type DefectValues,
} from '../validation/inspectionValidation';

type Props = NativeStackScreenProps<AssetsStackParamList, 'DefectForm'>;

const BLANK: DefectValues = {
  category: '',
  severity: '',
  description: '',
  suggested_action: '',
  status: 'Open',
};

export default function DefectFormScreen({ navigation, route }: Props) {
  const { inspectionId, defectId } = route.params;
  const isEdit = defectId !== undefined;

  const existing = useLiveQuery(
    () => (defectId === undefined ? null : getDefect(getClient(), defectId)),
    [defectId],
  );
  const savedStatus = existing?.status;

  const [values, setValues] = useState<DefectValues>(BLANK);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [errors, setErrors] = useState<DefectFieldErrors>({});
  const [busy, setBusy] = useState(false);

  // When an existing defect loads, show its saved status.
  useEffect(() => {
    if (savedStatus) setValues((prev) => ({ ...prev, status: savedStatus }));
  }, [savedStatus]);

  if (isEdit && !existing) {
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const set = <K extends keyof DefectValues>(key: K, value: DefectValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  function capture() {
    setBusy(true);
    capturePhoto('defect')
      .then((path) => {
        if (path) setPhotoPath(path);
      })
      .catch((err) => Alert.alert('Camera', errorText(err)))
      .finally(() => setBusy(false));
  }

  function save() {
    try {
      if (defectId !== undefined) {
        const result = updateDefectStatus(getClient(), defectId, values.status);
        if (!result.ok) {
          Alert.alert('Not saved', result.problems.join('\n'));
          return;
        }
      } else {
        const fieldErrors = validateDefect(values);
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length > 0) return;

        const result = logDefect(getClient(), inspectionId, values, photoPath);
        if (!result.ok) {
          Alert.alert('Not saved', result.problems.join('\n'));
          return;
        }
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert('Something went wrong', errorText(err));
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {isEdit && existing ? (
        <View style={styles.panel}>
          <Text style={styles.title}>
            {existing.severity} · {existing.category}
          </Text>
          <Text style={styles.body}>{existing.description}</Text>
          {existing.suggested_action ? (
            <Text style={styles.muted}>Suggested action: {existing.suggested_action}</Text>
          ) : null}
        </View>
      ) : (
        <>
          <Field label="Category" error={errors.category}>
            <ChipRow options={DEFECT_CATEGORIES} selected={values.category} onSelect={(c) => set('category', c)} />
          </Field>

          <Field label="Severity" error={errors.severity}>
            <ChipRow options={SEVERITIES} selected={values.severity} onSelect={(s) => set('severity', s)} />
          </Field>

          <Field label="Description" error={errors.description}>
            <TextInput
              style={[styles.input, styles.multiline]}
              multiline
              value={values.description}
              onChangeText={(t) => set('description', t)}
            />
          </Field>

          <Field label="Suggested action (optional)">
            <TextInput
              style={styles.input}
              value={values.suggested_action}
              onChangeText={(t) => set('suggested_action', t)}
            />
          </Field>

          <Pressable style={[styles.secondary, busy && styles.disabled]} onPress={capture} disabled={busy}>
            <Text style={styles.secondaryText}>
              {photoPath ? 'Photo attached (tap to retake)' : 'Capture photo'}
            </Text>
          </Pressable>
          <Text style={styles.note}>
            {values.severity === 'Critical'
              ? 'A photo is required for critical defects.'
              : 'A photo is optional for this severity.'}
          </Text>
        </>
      )}

      <Field label="Status">
        <ChipRow options={DEFECT_STATUSES} selected={values.status} onSelect={(s) => set('status', s)} />
      </Field>

      <Pressable style={styles.primary} onPress={save}>
        <Text style={styles.buttonText}>Save defect</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, backgroundColor: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#BBB',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  multiline: { minHeight: 100, textAlignVertical: 'top', paddingTop: 12 },
  panel: { borderRadius: 10, padding: 14, backgroundColor: '#F5F5F5', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '700' },
  body: { fontSize: 16, color: '#333', marginTop: 6 },
  muted: { fontSize: 14, color: '#666', marginTop: 6 },
  note: { color: '#666', fontSize: 14, marginBottom: 16 },
  secondary: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  secondaryText: { color: '#1F4E79', fontSize: 17, fontWeight: '600' },
  primary: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
});