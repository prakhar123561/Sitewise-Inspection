import type { Transport } from './SyncService';

let failing = false;

export function setSimulatedFailure(on: boolean): void {
  failing = on;
}

export function isSimulatedFailure(): boolean {
  return failing;
}

// Pretends to upload a payload. Takes about half a second, so the Uploading state is visible.
export const sendToCentral: Transport = async () => {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return failing ? { ok: false, error: 'Simulated network failure' } : { ok: true };
};