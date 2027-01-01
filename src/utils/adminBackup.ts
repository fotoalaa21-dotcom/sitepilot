import { auth, isSuperAdminUser } from '../firebase';
import { formatIstanbulDate } from './formatters';

export interface ServerBackupDownloadResult {
  filename: string;
  documents: number;
  subcollections: number;
  estimatedReads: number;
  readUnits: number;
}

function parseFilenameFromHeader(header: string | null): string {
  if (header) {
    const match = /filename="?([a-zA-Z0-9._-]+\.json)"?/i.exec(header);
    if (match?.[1]) {
      return match[1];
    }
  }
  const datePart = formatIstanbulDate(new Date()) || new Date().toISOString().slice(0, 10);
  return `sitepilot-firestore-backup-${datePart}.json`;
}

/**
 * Super Admin only, strictly read-only Firestore JSON backup download via server route.
 * Does NOT write, update, or delete anything in Firestore or local state.
 */
export async function downloadServerFirestoreBackup(): Promise<ServerBackupDownloadResult> {
  const user = auth.currentUser;
  if (!user || !isSuperAdminUser(user)) {
    throw new Error('هذه العملية مخصصة لحساب المدير العام المعتمد فقط.');
  }

  const idToken = await user.getIdToken();
  const resp = await fetch('/api/admin/firestore-backup', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!resp.ok) {
    let errMsg = 'تعذّر تنزيل النسخة الاحتياطية من الخادم.';
    try {
      const errJson = (await resp.json()) as { error?: unknown };
      if (typeof errJson.error === 'string' && errJson.error.trim()) {
        errMsg = errJson.error.trim();
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errMsg);
  }

  const blob = await resp.blob();
  const filename = parseFilenameFromHeader(resp.headers.get('Content-Disposition'));
  const documents = Number(resp.headers.get('X-Backup-Documents') || 0) || 0;
  const subcollections = Number(resp.headers.get('X-Backup-Subcollections') || 0) || 0;
  const estimatedReads = Number(resp.headers.get('X-Backup-Estimated-Reads') || 0) || 0;
  const readUnits = Number(resp.headers.get('X-Backup-Read-Units') || 0) || 0;

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    filename,
    documents,
    subcollections,
    estimatedReads,
    readUnits,
  };
}
