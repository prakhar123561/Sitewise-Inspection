import ReactNativeBiometrics from 'react-native-biometrics';

const rnBiometrics = new ReactNativeBiometrics();

export type AuthResult = { ok: true } | { ok: false; reason: string };

export async function authenticate(): Promise<AuthResult> {
  const sensor = await rnBiometrics.isSensorAvailable();
  if (!sensor.available) {
    return {
      ok: false,
      reason: 'Biometric unlock is not set up. Add a fingerprint in your device settings, then try again.',
    };
  }

  const { success, error } = await rnBiometrics.simplePrompt({
    promptMessage: 'Unlock Sitewise',
    cancelButtonText: 'Cancel',
  });

  return success ? { ok: true } : { ok: false, reason: error ?? 'Authentication failed.' };
}