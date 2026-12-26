import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChipRow, Field } from '../components/FormControls';
import { CONSTRUCTION_STAGES, ZONES } from '../constants/assetOptions';
import { getClient } from '../database/connection';
import { useLiveQuery } from '../hooks/useLiveQuery';
import type { BuildingAsset } from '../models/BuildingAsset';
import type { AssetsStackParamList } from '../navigation/types';
import { createAsset, deleteAsset, getAsset, listProjects, updateAsset } from '../services/AssetService';
import { findOpenInspectionId } from '../services/InspectionService';
import { ensureLocationPermission, getCurrentPosition } from '../services/LocationService';
import type { AssetFormValues, FieldErrors } from '../validation/assetValidation';

type Props = NativeStackScreenProps<AssetsStackParamList, 'AssetDetail'>;

function blankValues(defaultProjectId: number): AssetFormValues {
  return {
    project_id: defaultProjectId,
    building_name: '',
    building_code: '',
    floor_number: '',
    zone: '',
    gps_latitude: '',
    gps_longitude: '',
    construction_stage: '',
    notes: '',
  };
}

function valuesFrom(asset: BuildingAsset): AssetFormValues {
  return {
    project_id: asset.project_id,
    building_name: asset.building_name,
    building_code: asset.building_code,
    floor_number: asset.floor_number === null ? '' : String(asset.floor_number),
    zone: asset.zone ?? '',
    gps_latitude: String(asset.gps_latitude),
    gps_longitude: String(asset.gps_longitude),
    construction_stage: asset.construction_stage ?? '',
    notes: asset.notes ?? '',
  };
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export default function AssetDetailScreen({ navigation, route }: Props) {
  const assetId = route.params?.assetId;

  // Loaded once when the screen opens. Live updates would overwrite what the user is typing.
  const [projects] = useState(() => listProjects());
  const [initial] = useState(() => (assetId === undefined ? null : getAsset(assetId)));
  const [values, setValues] = useState<AssetFormValues>(() =>
    initial ? valuesFrom(initial) : blankValues(projects[0]?.project_id ?? 0),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  // Shows whether this building has an inspection in progress. Hooks must run before the early return below.
  const openInspectionId = useLiveQuery(
    () => (assetId === undefined ? null : findOpenInspectionId(getClient(), assetId)),
    [assetId],
  );

  if (assetId !== undefined && !initial) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>This building could not be found.</Text>
      </View>
    );
  }

  const set = <K extends keyof AssetFormValues>(key: K, value: AssetFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const selectedProjectName = projects.find((p) => p.project_id === values.project_id)?.project_name ?? '';

  async function captureLocation() {
    setBusy(true);
    try {
      const granted = await ensureLocationPermission();
      if (!granted) {
        Alert.alert('Location needed', 'Allow location access to capture this building coordinates.');
        return;
      }
      const pos = await getCurrentPosition();
      setValues((prev) => ({
        ...prev,
        gps_latitude: pos.latitude.toFixed(6),
        gps_longitude: pos.longitude.toFixed(6),
      }));
    } catch (err) {
      Alert.alert('Could not read GPS', errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function save() {
    try {
      const result = assetId === undefined ? createAsset(values) : updateAsset(assetId, values);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert('Could not save', errorText(err));
    }
  }

  function remove() {
    if (assetId === undefined) return;
    Alert.alert('Delete building?', 'It will be hidden from lists. Its history is kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            deleteAsset(assetId);
            navigation.goBack();
          } catch (err) {
            Alert.alert('Could not delete', errorText(err));
          }
        },
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Field label="Project" error={errors.project_id}>
        <ChipRow
          options={projects.map((p) => p.project_name)}
          selected={selectedProjectName}
          onSelect={(name) =>
            set('project_id', projects.find((p) => p.project_name === name)?.project_id ?? 0)
          }
        />
      </Field>

      <Field label="Building name" error={errors.building_name}>
        <TextInput style={styles.input} value={values.building_name} onChangeText={(t) => set('building_name', t)} />
      </Field>

      <Field label="Building code" error={errors.building_code}>
        <TextInput
          style={styles.input}
          autoCapitalize="characters"
          value={values.building_code}
          onChangeText={(t) => set('building_code', t)}
        />
      </Field>

      <Field label="Floor (optional)" error={errors.floor_number}>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          value={values.floor_number}
          onChangeText={(t) => set('floor_number', t)}
        />
      </Field>

      <Field label="Zone">
        <ChipRow options={ZONES} selected={values.zone} onSelect={(z) => set('zone', z)} />
      </Field>

      <Field label="Construction stage">
        <ChipRow
          options={CONSTRUCTION_STAGES}
          selected={values.construction_stage}
          onSelect={(s) => set('construction_stage', s)}
        />
      </Field>

      <Pressable style={styles.secondaryButton} onPress={captureLocation} disabled={busy}>
        <Text style={styles.secondaryText}>{busy ? 'Reading GPS...' : 'Use current location'}</Text>
      </Pressable>

      <Field label="Latitude" error={errors.gps_latitude}>
        <TextInput
          style={styles.input}
          keyboardType="numbers-and-punctuation"
          value={values.gps_latitude}
          onChangeText={(t) => set('gps_latitude', t)}
        />
      </Field>

      <Field label="Longitude" error={errors.gps_longitude}>
        <TextInput
          style={styles.input}
          keyboardType="numbers-and-punctuation"
          value={values.gps_longitude}
          onChangeText={(t) => set('gps_longitude', t)}
        />
      </Field>

      <Field label="Notes">
        <TextInput
          style={[styles.input, styles.multiline]}
          multiline
          value={values.notes}
          onChangeText={(t) => set('notes', t)}
        />
      </Field>

      <Pressable style={styles.primaryButton} onPress={save}>
        <Text style={styles.buttonText}>Save building</Text>
      </Pressable>

      {assetId !== undefined ? (
        <Pressable
          style={styles.primaryButton}
          onPress={() =>
            openInspectionId !== null
              ? navigation.navigate('Inspection', { inspectionId: openInspectionId })
              : navigation.navigate('GpsValidation', { assetId })
          }
        >
          <Text style={styles.buttonText}>
            {openInspectionId !== null ? 'Resume inspection' : 'Start inspection'}
          </Text>
        </Pressable>
      ) : null}

      {assetId !== undefined ? (
        <Pressable style={styles.deleteButton} onPress={remove}>
          <Text style={styles.buttonText}>Delete building</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, backgroundColor: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  muted: { color: '#666', fontSize: 16 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#BBB',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  multiline: { minHeight: 100, textAlignVertical: 'top', paddingTop: 12 },
  secondaryButton: {
    minHeight: 56,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  secondaryText: { color: '#1F4E79', fontSize: 17, fontWeight: '600' },
  primaryButton: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  deleteButton: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#B00020',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
});