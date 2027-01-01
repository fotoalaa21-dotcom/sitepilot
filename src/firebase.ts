import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  indexedDBLocalPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
} from 'firebase/firestore/lite';
import defaultFirebaseConfig from '../firebase-applet-config.json';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
const pickEnv = (key: string, fallback = ''): string => {
  const val = env[key];
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
};

const firebaseConfig = {
  projectId: pickEnv('VITE_FIREBASE_PROJECT_ID', defaultFirebaseConfig.projectId),
  appId: pickEnv('VITE_FIREBASE_APP_ID', defaultFirebaseConfig.appId),
  apiKey: pickEnv('VITE_FIREBASE_API_KEY', defaultFirebaseConfig.apiKey),
  authDomain: pickEnv('VITE_FIREBASE_AUTH_DOMAIN', defaultFirebaseConfig.authDomain),
  firestoreDatabaseId: pickEnv(
    'VITE_FIREBASE_DATABASE_ID',
    defaultFirebaseConfig.firestoreDatabaseId
  ),
  storageBucket: pickEnv('VITE_FIREBASE_STORAGE_BUCKET', defaultFirebaseConfig.storageBucket),
  messagingSenderId: pickEnv(
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    defaultFirebaseConfig.messagingSenderId
  ),
  measurementId: pickEnv(
    'VITE_FIREBASE_MEASUREMENT_ID',
    defaultFirebaseConfig.measurementId || ''
  ),
};

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const SUPER_ADMIN_EMAIL = pickEnv('VITE_SUPER_ADMIN_EMAIL', 'fotoalaa21@gmail.com');

const app = initializeApp(firebaseConfig);

export const MASTER_EMAIL_STORAGE_KEY = 'master_last_email_v1';

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Explicitly persist Firebase Auth sessions in IndexedDB (fallback to localStorage) across reloads & restarts
let persistenceReadyPromise: Promise<void> | null = null;

export function ensureAuthPersistence(): Promise<void> {
  if (!persistenceReadyPromise) {
    persistenceReadyPromise = setPersistence(auth, indexedDBLocalPersistence)
      .catch(() => setPersistence(auth, browserLocalPersistence))
      .catch(() => {
        // Non-fatal in restricted/incognito environments
      });
  }
  return persistenceReadyPromise;
}

ensureAuthPersistence();

export function getRememberedMasterEmail(): string {
  try {
    return localStorage.getItem(MASTER_EMAIL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveRememberedMasterEmail(email: string): void {
  try {
    const clean = email.trim().toLowerCase();
    if (clean) {
      localStorage.setItem(MASTER_EMAIL_STORAGE_KEY, clean);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearRememberedMasterEmail(): void {
  try {
    localStorage.removeItem(MASTER_EMAIL_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const verifiedAdminUidCache = new Set<string>();

export function markVerifiedAdminUid(uid: string): void {
  if (uid) verifiedAdminUidCache.add(uid);
}

export function clearVerifiedAdminUidCache(): void {
  verifiedAdminUidCache.clear();
}

export function isSuperAdminUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.uid && verifiedAdminUidCache.has(user.uid)) return true;
  return Boolean(
    user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
  );
}

const GOOGLE_REDIRECT_PENDING_KEY = 'sp_google_redirect_pending_v1';
let pendingRedirectPromise: Promise<{ user: User | null; error?: unknown }> | null = null;

function isTopLevelWindow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

function isPopupBlockedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return String(err).includes('popup-blocked');
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message || '') : '';
  return code === 'auth/popup-blocked' || msg.includes('popup-blocked');
}

export function consumePendingGoogleRedirect(): Promise<{ user: User | null; error?: unknown }> {
  if (typeof window === 'undefined') {
    return Promise.resolve({ user: null });
  }
  if (pendingRedirectPromise) {
    return pendingRedirectPromise;
  }
  let hadPending = false;
  try {
    hadPending = sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === '1';
    if (hadPending) {
      sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    }
  } catch {
    return Promise.resolve({ user: null });
  }
  if (!hadPending) {
    return Promise.resolve({ user: null });
  }
  pendingRedirectPromise = getRedirectResult(auth)
    .then((result) => ({ user: result?.user ?? null }))
    .catch((error) => ({ user: null, error }));
  return pendingRedirectPromise;
}

export async function signInWithGoogleUnified(loginHint?: string): Promise<User> {
  // Do NOT await persistence here: awaiting breaks the browser user-gesture context
  // and causes Safari/iOS & Chrome to block the Google sign-in popup.
  void ensureAuthPersistence();

  const provider = new GoogleAuthProvider();
  const params: Record<string, string> = {};
  if (loginHint && loginHint.includes('@')) {
    params.login_hint = loginHint.trim().toLowerCase();
  } else {
    params.prompt = 'select_account';
  }
  provider.setCustomParameters(params);

  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err) {
    if (isPopupBlockedError(err) && isTopLevelWindow()) {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      await signInWithRedirect(auth, provider);
      throw new Error('auth/redirect-initiated');
    }
    throw err;
  }
}

export async function resetPasswordUnified(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmailUnified(targetUser?: User | null): Promise<void> {
  const user = targetUser || auth.currentUser;
  if (!user) {
    throw new Error('auth/no-current-user');
  }
  await sendEmailVerification(user);
}

export async function signInWithEmailUnified(email: string, password: string): Promise<User> {
  await ensureAuthPersistence();
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmailUnified(email: string, password: string): Promise<User> {
  await ensureAuthPersistence();
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  sendEmailVerification(result.user).catch(() => {
    // Non-fatal if verification email cannot be sent immediately
  });
  return result.user;
}

export async function signInWithCustomTokenUnified(customToken: string): Promise<User> {
  await ensureAuthPersistence();
  const result = await signInWithCustomToken(auth, customToken.trim());
  return result.user;
}

export function translateFirebaseAuthError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (
    msg.includes('popup-closed-by-user') ||
    msg.includes('cancelled-popup-request') ||
    msg.includes('redirect-initiated')
  ) {
    return '';
  }
  if (msg.includes('popup-blocked')) {
    return 'المتصفح منع فتح نافذة Google المنبثقة. افتح الرابط في Chrome أو Safari، أو اسمح بالنوافذ المنبثقة، أو سجّل الدخول بالبريد وكلمة المرور.';
  }
  if (msg.includes('account-exists-with-different-credential')) {
    return 'هذا البريد مسجل مسبقاً بطريقة دخول أخرى. استخدم Google أو البريد وكلمة المرور.';
  }
  if (msg.includes('invalid-email') || msg.includes('missing-email')) {
    return 'يرجى إدخال بريد إلكتروني صحيح.';
  }
  if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (msg.includes('email-already-in-use')) {
    return 'هذا البريد الإلكتروني مسجل مسبقاً في المنصة. استخدم تسجيل الدخول.';
  }
  if (msg.includes('weak-password')) {
    return 'كلمة المرور ضعيفة جداً. يجب أن تكون 6 أحرف على الأقل.';
  }
  if (msg.includes('operation-not-allowed')) {
    return 'مزوّد الدخول هذا غير مفعّل في إعدادات Firebase حالياً — يمكنك المتابعة فوراً عبر Google أو البريد الإلكتروني.';
  }
  if (msg.includes('unauthorized-domain')) {
    return 'هذا النطاق غير مضاف في قائمة النطاقات المصرح بها في Firebase Auth.';
  }
  if (msg.includes('too-many-requests')) {
    return 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. حاول مرة أخرى بعد قليل.';
  }
  return 'تعذّر إتمام تسجيل الدخول. تأكد من بياناتك أو استخدم الدخول عبر Google.';
}

export async function signOutUnified(): Promise<void> {
  clearVerifiedAdminUidCache();
  await signOut(auth);
}

export async function getFirebaseIdToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  // Skip extra Firestore read on public NFC/QR bio visits (served via cached /api/public/site)
  if (window.location.pathname.startsWith('/booking-view')) return;
  const sessionKey = 'sp_fs_conn_checked_v1';
  try {
    if (sessionStorage.getItem(sessionKey) === '1') return;
    sessionStorage.setItem(sessionKey, '1');
  } catch {
    // Ignore restricted storage environments
  }
  try {
    await getDoc(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();
