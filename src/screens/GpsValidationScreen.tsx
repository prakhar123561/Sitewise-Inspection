import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getClient } from '../database/connection';
import type { GpsFix } from '../models/Inspection';
import type { AssetsStackParamList } from '../navigation/types';
import { ensureLocationPermission, getCurrentPosition } from '../services/LocationService';
import { measureProximity, startInspection, type Proximity } from '../services/InspectionService';
import { errorText } from '../utils/errors';

type Props = NativeStackScreenProps<AssetsStackParamList, 'GpsValidation'>;

export default function GpsValidationScreen({ navigation, route }: Props) {
  const { assetId } = route.params;
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [proximity, setProximity] = useState<Proximity | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readPosition = useCallback(async () => {
    setReading(true);
    setError(null);
    try {
      const granted = await ensureLocationPermission();
      if (!granted) {
        setError('Location permission is needed to confirm you are on site.');
        return;
      }
      const position = await getCurrentPosition();
      setFix(position);
      setProximity(measureProximity(getClient(), assetId, position));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setReading(false);
    }
  }, [assetId]);

  useEffect(() => {
    readPosition();
  }, [readPosition]);

  function begin() {
    if (!fix) return;
    try {
      const result = startInspection(getClient(), assetId, fix);
      if (result.ok) {
        navigation.replace('Inspection', { inspectionId: result.id });
      } else {
        Alert.alert('Cannot start inspection', result.problems.join('\n'));
      }
    } catch (err) {
      Alert.alert('Something went wrong', errorText(err));
    }
  }

  const inRange = proximity?.withinRadius ?? false;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Confirm you are on site</Text>

      {reading ? <ActivityIndicator size="large" /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {proximity ? (
        <View style={[styles.panel, inRange ? styles.ok : styles.far]}>
          <Text style={styles.distance}>{Math.round(proximity.distance)} m</Text>
          <Text style={styles.line}>
            {inRange
              ? `Within the ${proximity.radius} m limit.`
              : `Outside the ${proximity.radius} m limit. Move closer to the building.`}
          </Text>
        </View>
      ) : null}

      <Pressable
        style={[styles.primary, !inRange && styles.disabled]}
        disabled={!inRange}
        onPress={begin}
      >
        <Text style={styles.buttonText}>Start inspection</Text>
      </Pressable>

      <Pressable style={styles.secondary} onPress={readPosition} disabled={reading}>
        <Text style={styles.secondaryText}>Refresh location</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#FFFFFF' },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 24 },
  error: { color: '#B00020', textAlign: 'center', marginBottom: 16, fontSize: 16 },
  panel: { borderRadius: 14, padding: 20, alignItems: 'center', marginBottom: 24 },
  ok: { backgroundColor: '#E6F4EA' },
  far: { backgroundColor: '#FBE3E6' },
  distance: { fontSize: 44, fontWeight: '700', color: '#222' },
  line: { fontSize: 16, color: '#333', marginTop: 4, textAlign: 'center' },
  primary: {
    minHeight: 64,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  secondary: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  secondaryText: { color: '#1F4E79', fontSize: 17, fontWeight: '600' },
});