export interface SavedBiometricProfile {
  credentialId: string;
  uid: string;
  email: string;
  displayName: string;
  provider: 'google' | 'email';
  createdAt: string;
}

const BIOMETRIC_STORAGE_KEY = 'sitepilot_biometric_profile_v1';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomChallenge(length = 32): ArrayBuffer {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength);
}

export function isWebAuthnAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

export async function isPlatformBiometricSupported(): Promise<boolean> {
  if (!isWebAuthnAvailable()) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getSavedBiometricProfile(): SavedBiometricProfile | null {
  try {
    const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBiometricProfile>;
    if (!parsed.credentialId || !parsed.email || !parsed.uid) return null;
    return {
      credentialId: parsed.credentialId,
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName || parsed.email,
      provider: parsed.provider === 'google' ? 'google' : 'email',
      createdAt: parsed.createdAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveBiometricProfile(profile: SavedBiometricProfile): void {
  try {
    localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearBiometricProfile(): void {
  try {
    localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function registerDeviceBiometric(input: {
  uid: string;
  email: string;
  displayName: string;
  provider: 'google' | 'email';
  rpName?: string;
}): Promise<{ ok: true; profile: SavedBiometricProfile } | { ok: false; message: string }> {
  if (!isWebAuthnAvailable()) {
    return {
      ok: false,
      message: 'هذا المتصفح أو الجهاز لا يدعم التحقق بالبصمة (WebAuthn).',
    };
  }

  try {
    const userIdBytes = new TextEncoder().encode(input.uid.slice(0, 64));
    const userBuffer = userIdBytes.buffer.slice(
      userIdBytes.byteOffset,
      userIdBytes.byteOffset + userIdBytes.byteLength
    );

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(),
        rp: {
          name: input.rpName || 'SitePilot',
          id: window.location.hostname,
        },
        user: {
          id: userBuffer,
          name: input.email,
          displayName: input.displayName || input.email,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, message: 'لم يكتمل تسجيل البصمة على الجهاز.' };
    }

    const profile: SavedBiometricProfile = {
      credentialId: toBase64Url(new Uint8Array(credential.rawId)),
      uid: input.uid,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName || input.email,
      provider: input.provider,
      createdAt: new Date().toISOString(),
    };
    saveBiometricProfile(profile);
    return { ok: true, profile };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError') {
      return {
        ok: false,
        message: 'تم إلغاء طلب البصمة أو انتهت مهلة التحقق على الجهاز.',
      };
    }
    if (name === 'SecurityError') {
      return {
        ok: false,
        message: 'لتفعيل البصمة، افتح الصفحة مباشرة في متصفح الهاتف أو الحاسوب (خارج الإطار المدمج).',
      };
    }
    return {
      ok: false,
      message: 'تعذّر ربط بصمة الجهاز حالياً. تأكد من تفعيل البصمة أو قفل الشاشة في جهازك.',
    };
  }
}

export async function verifyDeviceBiometric(): Promise<
  | { ok: true; profile: SavedBiometricProfile }
  | { ok: false; code: 'NO_PROFILE' | 'UNSUPPORTED' | 'CANCELLED' | 'IFRAME_BLOCKED' | 'FAILED'; message: string }
> {
  const saved = getSavedBiometricProfile();
  if (!saved) {
    return {
      ok: false,
      code: 'NO_PROFILE',
      message: 'لم يتم ربط بصمة هذا الجهاز بعد. سجّل الدخول لمرة واحدة لتفعيل البصمة فوراً.',
    };
  }

  if (!isWebAuthnAvailable()) {
    return {
      ok: false,
      code: 'UNSUPPORTED',
      message: 'المتصفح الحالي لا يدعم مستشعر البصمة.',
    };
  }

  try {
    const credBytes = fromBase64Url(saved.credentialId);
    const credIdBuffer = new ArrayBuffer(credBytes.byteLength);
    new Uint8Array(credIdBuffer).set(credBytes);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(),
        allowCredentials: [
          {
            id: credIdBuffer,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return {
        ok: false,
        code: 'FAILED',
        message: 'تعذّر التحقق من البصمة. حاول مرة أخرى.',
      };
    }

    return { ok: true, profile: saved };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError') {
      return {
        ok: false,
        code: 'CANCELLED',
        message: 'تم إلغاء التحقق بالبصمة أو انتهت المهلة.',
      };
    }
    if (name === 'SecurityError') {
      return {
        ok: false,
        code: 'IFRAME_BLOCKED',
        message: 'يتطلب التحقق بالبصمة فتح الموقع مباشرة في المتصفح (خارج نافذة المعاينة).',
      };
    }
    return {
      ok: false,
      code: 'FAILED',
      message: 'تعذّر قراءة البصمة. يمكنك الدخول عبر البريد أو Google.',
    };
  }
}
