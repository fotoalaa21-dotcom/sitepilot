const BIOMETRIC_STORAGE_KEY = 'sitepilot_biometric_profile_v1';

export function clearBiometricProfile(): void {
  try {
    localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
