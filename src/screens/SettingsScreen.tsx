import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { useSession } from '../context/SessionContext';
import { Field } from '../components/FormControls';
import { SETTING_KEYS, type SettingKey } from '../repositories/SettingsRepository';
import {
  loadSettings,
  saveSettings,
  SETTING_LIMITS,
  type SettingsErrors,
  type SettingsValues,
} from '../services/SettingsService';

export default function SettingsScreen() {
  const { logout } = useSession();

  const [values, setValues] = useState<SettingsValues>(() => {
    const current = loadSettings();
    return Object.fromEntries(SETTING_KEYS.map((key) => [key, String(current[key])])) as SettingsValues;
  });
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [saved, setSaved] = useState(false);

  function save() {
    try {
      const result = saveSettings(values);
      if (!result.ok) {
        setErrors(result.errors);
        setSaved(false);
        return;
      }
      setErrors({});
      setSaved(true);
    } catch (err) {
      Alert.alert('Could not save settings', err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {SETTING_KEYS.map((key: SettingKey) => (
        <Field key={key} label={SETTING_LIMITS[key].label} error={errors[key]}>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={values[key]}
            onChangeText={(text) => {
              setSaved(false);
              setValues((prev) => ({ ...prev, [key]: text }));
            }}
          />
        </Field>
      ))}

      <Pressable style={styles.primaryButton} onPress={save}>
        <Text style={styles.buttonText}>Save settings</Text>
      </Pressable>
      {saved ? <Text style={styles.success}>Settings saved.</Text> : null}
      <Text style={styles.note}>The session timeout applies from your next login.</Text>

      <Pressable style={styles.logoutButton} onPress={logout}>
        <Text style={styles.buttonText}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, backgroundColor: '#FFFFFF' },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#BBB',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  primaryButton: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  logoutButton: {
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#444',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  success: { color: '#1B7F3B', marginTop: 12, fontSize: 16, textAlign: 'center' },
  note: { color: '#666', marginTop: 12, fontSize: 14, textAlign: 'center' },
});