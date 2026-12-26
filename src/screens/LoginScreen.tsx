import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../context/SessionContext';

export default function LoginScreen() {
  const { login } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onPress = async () => {
    setBusy(true);
    setError(null);
    const message = await login();
    if (message) setError(message);
    setBusy(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sitewise Inspection</Text>
      <Pressable style={[styles.button, busy && styles.disabled]} onPress={onPress} disabled={busy}>
        <Text style={styles.buttonText}>{busy ? 'Checking...' : 'Unlock with biometrics'}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

// NFR-4: large touch targets for gloved use.
const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 32 },
  button: {
    minHeight: 64,
    minWidth: 260,
    borderRadius: 12,
    backgroundColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  error: { marginTop: 20, color: '#B00020', textAlign: 'center', fontSize: 16 },
});