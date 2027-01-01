import React, { useMemo, useState } from 'react';
import { AuditLogEntry, PlatformState } from '../../types';
import { STORAGE_KEY, appendAuditLog, todayISO } from '../../store/platformStore';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  DatabaseBackup,
  Download,
  FileWarning,
  Clock as History,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { auth, isSuperAdminUser } from '../../firebase';
import {
  downloadServerFirestoreBackup,
  type ServerBackupDownloadResult,
} from '../../utils/adminBackup';
import {
  BACKUP_SCHEMA_VERSION,
  BackupEnvelope,
  BookingConflictChoice,
  BookingConflictItem,
  CloudRestoreReport,
  ConflictAnalysisResult,
  ConflictResolutionChoice,
  analyzeTenantConflicts,
  applySafeMerge,
  buildLocalBackupEnvelope,
  detectBookingConflicts,
  fetchCloudFirestoreBackupSnapshot,
  filterDemoTenants,
  restoreSnapshotToFirestore,
  validateBackupEnvelope,
} from '../../utils/migrationUtils';

interface MasterAuditLogTabProps {
  state: PlatformState;
  isLight: boolean;
}

export const MasterAuditLogTab: React.FC<MasterAuditLogTabProps> = ({ state, isLight }) => {
  const [sevFilter, setSevFilter] = useState<'all' | AuditLogEntry['severity']>('all');
  const [query, setQuery] = useState('');

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const inputBg = isLight
    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
    : 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const logs = (state.auditLogs || []).filter((l) => {
    if (sevFilter !== 'all' && l.severity !== sevFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      l.action.toLowerCase().includes(q) ||
      l.target.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className={`border rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
          <div className="text-xs">
            <p className="font-extrabold text-sm">عزل البيانات وأمان الصلاحيات مفعّل</p>
            <p className={mutedText}>
              يتم توثيق كل تعديل إداري تلقائياً (إنشاء موقع، تعديل صلاحيات، تمديد اشتراك، إصدار فواتير، واستعادة نسخ احتياطية).
            </p>
          </div>
        </div>
        <span className="text-xs font-mono-num font-bold text-amber-500">
          {(state.auditLogs || []).length} عملية مسجلة
        </span>
      </div>

      <div className={`border rounded-xl overflow-hidden ${cardBg}`}>
        <div className={`p-5 border-b ${borderCol} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
          <div className={`inline-flex items-center p-1 rounded-lg border text-xs ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
            {(
              [
                ['all', 'الكل'],
                ['success', 'عمليات ناجحة'],
                ['info', 'تعديلات عامة'],
                ['warning', 'تنبيهات وإيقاف'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSevFilter(val)}
                className={`px-3 py-1.5 rounded-md font-semibold ${
                  sevFilter === val ? 'bg-amber-500 text-slate-950 font-extrabold' : mutedText
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في سجل العمليات..."
              className={`ps-9 pe-3 py-2 text-xs border rounded-lg focus:outline-none focus:border-amber-500 w-56 ${inputBg}`}
            />
          </div>
        </div>

        {logs.length === 0 ? (
          <div className={`p-10 text-center text-xs ${mutedText}`}>
            لا توجد عمليات مطابقة للبحث.
          </div>
        ) : (
          <div className={`divide-y ${borderCol}`}>
            {logs.map((log) => (
              <div key={log.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <History
                      className={`w-3.5 h-3.5 shrink-0 ${
                        log.severity === 'success'
                          ? 'text-emerald-500'
                          : log.severity === 'warning'
                          ? 'text-rose-500'
                          : 'text-amber-500'
                      }`}
                    />
                    <span className="font-extrabold">{log.action}</span>
                    <span className={mutedText}>·</span>
                    <span className="font-semibold text-amber-500">{log.target}</span>
                  </div>
                  <p className={mutedText}>{log.details}</p>
                </div>
                <div className={`text-[11px] font-mono-num shrink-0 sm:text-end ${mutedText}`}>
                  <p>{log.timestamp}</p>
                  <p>{log.actor}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface MasterBackupTabProps {
  state: PlatformState;
  isLight: boolean;
  onUpdateState: (next: PlatformState) => void;
  onNotify: (msg: string) => void;
}

export const MasterBackupTab: React.FC<MasterBackupTabProps> = ({
  state,
  isLight,
  onUpdateState,
  onNotify,
}) => {
  const [importEnvelope, setImportEnvelope] = useState<BackupEnvelope | null>(null);
  const [integrityVerified, setIntegrityVerified] = useState(false);
  const [importError, setImportError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const [cloudBackupBusy, setCloudBackupBusy] = useState(false);
  const [serverFullBackupBusy, setServerFullBackupBusy] = useState(false);
  const [lastServerBackupMeta, setLastServerBackupMeta] = useState<
    (ServerBackupDownloadResult & { exportedAt: string }) | null
  >(null);
  const [lastCloudExportMeta, setLastCloudExportMeta] = useState<{
    exportedAt: string;
    tenants: number;
    realTenants: number;
    demoTenants: number;
    bookings: number;
    integrityHash: string;
  } | null>(null);

  const [tenantConflicts, setTenantConflicts] = useState<ConflictAnalysisResult | null>(null);
  const [bookingConflicts, setBookingConflicts] = useState<BookingConflictItem[]>([]);
  const [tenantResolutions, setTenantResolutions] = useState<Record<string, ConflictResolutionChoice>>({});
  const [bookingResolutions, setBookingResolutions] = useState<Record<string, BookingConflictChoice>>({});
  const [bookingConflictsReviewed, setBookingConflictsReviewed] = useState(false);

  // Partial restore & isolation controls
  const [excludeDemoTenants, setExcludeDemoTenants] = useState(true);
  const [includeBookings, setIncludeBookings] = useState(true);
  const [includeSettings, setIncludeSettings] = useState(false);
  const [useSelectiveTenants, setUseSelectiveTenants] = useState(false);
  const [selectedTenantIds, setSelectedTenantIds] = useState<string[]>([]);

  // Guarded Overwrite confirmation state
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const [overwriteAckChecked, setOverwriteAckChecked] = useState(false);

  // Cloud Firestore Restore state
  const [cloudRestoreBusy, setCloudRestoreBusy] = useState(false);
  const [allowCloudOverwriteChosen, setAllowCloudOverwriteChosen] = useState(false);
  const [cloudRestoreReport, setCloudRestoreReport] = useState<CloudRestoreReport | null>(null);

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900 border-slate-800 text-slate-100';
  const subPanelBg = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : 'bg-slate-950 border-slate-800 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const borderCol = isLight ? 'border-slate-200' : 'border-slate-800';

  const currentSplit = useMemo(() => filterDemoTenants(state.tenants), [state.tenants]);

  const importedSplit = useMemo(
    () => (importEnvelope ? filterDemoTenants(importEnvelope.data.tenants) : { realTenants: [], demoTenants: [] }),
    [importEnvelope]
  );

  const candidateCloudTenants = useMemo(() => {
    if (!importEnvelope) return [];
    return excludeDemoTenants ? importedSplit.realTenants : importEnvelope.data.tenants;
  }, [importEnvelope, excludeDemoTenants, importedSplit]);

  const triggerJsonDownload = (filename: string, data: unknown) => {
    const payload = JSON.stringify(data, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadServerFullBackup = async () => {
    if (serverFullBackupBusy || !isSuperAdminUser(auth.currentUser)) return;
    setServerFullBackupBusy(true);
    try {
      const result = await downloadServerFirestoreBackup();
      setLastServerBackupMeta({
        ...result,
        exportedAt: new Date().toISOString(),
      });
      onNotify(
        `تم تنزيل النسخة الاحتياطية الكاملة (${result.documents} وثيقة، ${result.subcollections} مجموعة فرعية، ~${result.readUnits} وحدة قراءة) دون أي تعديل على القاعدة.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      onNotify(`تعذّر تنزيل النسخة الاحتياطية من الخادم: ${msg}`);
    } finally {
      setServerFullBackupBusy(false);
    }
  };

  const handleExportCloudFirestore = async () => {
    setCloudBackupBusy(true);
    try {
      const envelope = await fetchCloudFirestoreBackupSnapshot(
        state.settings,
        state.plans,
        state.modules
      );
      const filename = `firestore-cloud-backup-${todayISO()}.json`;
      triggerJsonDownload(filename, envelope);

      setLastCloudExportMeta({
        exportedAt: envelope.exportedAt,
        tenants: envelope.counts.tenants,
        realTenants: envelope.counts.realTenants,
        demoTenants: envelope.counts.demoTenants,
        bookings: envelope.counts.bookings,
        integrityHash: envelope.integrityHash,
      });

      const logged = appendAuditLog(state, {
        actor: 'مدير المنصة (Master)',
        action: 'تصدير نسخة احتياطية سحابية من Firestore',
        target: filename,
        details: `مصدر: ${envelope.sourceLabel} · قاعدة: SitePilot Cloud · ${envelope.counts.realTenants} موقع حقيقي و${envelope.counts.demoTenants} قالب تجريبي و${envelope.counts.bookings} حجز (إصدار ${envelope.schemaVersion})`,
        severity: 'success',
      });
      onUpdateState(logged);
      onNotify('تم تصدير النسخة الاحتياطية السحابية المباشرة من Firestore بنجاح (بدون كلمات مرور أو أسرار).');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      onNotify(`تعذّر تصدير النسخة السحابية من Firestore: ${msg}`);
    } finally {
      setCloudBackupBusy(false);
    }
  };

  const handleExportLocalJson = () => {
    const envelope = buildLocalBackupEnvelope(state);
    const filename = `local-cache-backup-${todayISO()}.json`;
    triggerJsonDownload(filename, envelope);

    const logged = appendAuditLog(state, {
      actor: 'مدير المنصة (Master)',
      action: 'تصدير نسخة احتياطية محلية (Local Cache)',
      target: filename,
      details: `تصدير ذاكرة المتصفح المحلية: ${envelope.counts.realTenants} موقع حقيقي، ${envelope.counts.demoTenants} قالب تجريبي، ${envelope.counts.bookings} حجز (إصدار ${envelope.schemaVersion})`,
      severity: 'info',
    });
    onUpdateState(logged);
    onNotify('تم تحميل ملف النسخة الاحتياطية المحلية (ذاكرة المتصفح) بنجاح.');
  };

  const resetImportState = () => {
    setImportEnvelope(null);
    setIntegrityVerified(false);
    setImportError('');
    setTenantConflicts(null);
    setBookingConflicts([]);
    setTenantResolutions({});
    setBookingResolutions({});
    setBookingConflictsReviewed(false);
    setShowOverwriteConfirm(false);
    setOverwriteAckChecked(false);
    setCloudRestoreReport(null);
    setUseSelectiveTenants(false);
    setSelectedTenantIds([]);
    setAllowCloudOverwriteChosen(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    resetImportState();
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackupEnvelope(String(reader.result || ''));
      if (!result.ok) {
        setImportError(result.error);
        return;
      }

      const env = result.envelope;
      const tConflicts = analyzeTenantConflicts(state.tenants, env.data.tenants);
      const bConflicts = detectBookingConflicts(state.bookings, env.data.bookings);

      const defaultTenantRes: Record<string, ConflictResolutionChoice> = {};
      for (const c of tConflicts.conflictingTenants) {
        defaultTenantRes[c.id] = 'keep_current';
      }

      const defaultBookingRes: Record<string, BookingConflictChoice> = {};
      for (const bc of bConflicts) {
        defaultBookingRes[bc.key] = 'keep_current';
      }

      const { realTenants } = filterDemoTenants(env.data.tenants);
      setImportEnvelope(env);
      setIntegrityVerified(result.integrityVerified);
      setTenantConflicts(tConflicts);
      setBookingConflicts(bConflicts);
      setTenantResolutions(defaultTenantRes);
      setBookingResolutions(defaultBookingRes);
      setBookingConflictsReviewed(bConflicts.length === 0);
      setSelectedTenantIds(realTenants.map((t) => t.id));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleToggleSelectedTenant = (tenantId: string) => {
    setSelectedTenantIds((prev) =>
      prev.includes(tenantId) ? prev.filter((id) => id !== tenantId) : [...prev, tenantId]
    );
  };

  const handleSafeMerge = () => {
    if (!importEnvelope) return;
    if (bookingConflicts.length > 0 && !bookingConflictsReviewed) {
      onNotify('يرجى مراجعة تعارضات الحجوزات وتفعيل خيار تأكيد المراجعة قبل تنفيذ الدمج الآمن.');
      return;
    }

    const res = applySafeMerge(state, importEnvelope.data, {
      tenantResolutions,
      bookingResolutions,
      excludeDemoTenants,
      includeBookings,
      includeSettings,
    });

    const logged = appendAuditLog(res.mergedState, {
      actor: 'مدير المنصة (Master)',
      action: 'دمج محلي آمن من نسخة احتياطية',
      target: importEnvelope.sourceLabel,
      details: `أُضيف ${res.addedTenants} موقع · حُدّث بموافقة ${res.updatedTenants} · أُبقي الحالي ${res.keptCurrentTenants} · استُبعد تجريبي ${res.excludedDemoCount} · حجوزات مضافة ${res.addedBookings} · محدثة ${res.updatedBookings} · متخطاة لتعارض ${res.skippedConflictingBookings}`,
      severity: 'success',
    });

    onUpdateState(logged);
    resetImportState();
    onNotify(
      `تم الدمج الآمن بنجاح: +${res.addedTenants} موقع جديد، ${res.keptCurrentTenants} محفوظ بدون تعديل، +${res.addedBookings} حجز جديد.`
    );
  };

  const handleGuardedOverwrite = () => {
    if (!importEnvelope || !overwriteAckChecked) return;

    const { realTenants } = filterDemoTenants(importEnvelope.data.tenants);
    const nextTenants = excludeDemoTenants ? realTenants : importEnvelope.data.tenants;
    const allowedIds = new Set(nextTenants.map((t) => t.id));
    const nextBookings = includeBookings
      ? (importEnvelope.data.bookings || []).filter((b) => !excludeDemoTenants || allowedIds.has(b.tenantId))
      : state.bookings;

    const targetState: PlatformState = {
      ...importEnvelope.data,
      tenants: nextTenants,
      bookings: nextBookings,
      settings: includeSettings ? importEnvelope.data.settings : state.settings,
      plans: includeSettings && importEnvelope.data.plans.length > 0 ? importEnvelope.data.plans : state.plans,
      modules: includeSettings && importEnvelope.data.modules.length > 0 ? importEnvelope.data.modules : state.modules,
    };

    const logged = appendAuditLog(targetState, {
      actor: 'مدير المنصة (Master)',
      action: 'استبدال شامل محمي (Guarded Overwrite)',
      target: importEnvelope.sourceLabel,
      details: `استبدال مؤكد صراحةً: ${state.tenants.length}→${targetState.tenants.length} موقع · ${state.bookings.length}→${targetState.bookings.length} حجز (استبعاد التجريبي: ${excludeDemoTenants ? 'نعم' : 'لا'})`,
      severity: 'warning',
    });

    onUpdateState(logged);
    resetImportState();
    onNotify('تم تنفيذ الاستبدال الشامل المحلي بعد التأكيد الصريح.');
  };

  const handleCloudFirestoreRestore = async () => {
    if (!importEnvelope) return;
    if (useSelectiveTenants && selectedTenantIds.length === 0) {
      onNotify('يرجى تحديد موقع واحد على الأقل للاستعادة الجزئية إلى Firestore.');
      return;
    }

    setCloudRestoreBusy(true);
    setCloudRestoreReport(null);
    try {
      const overwriteTenantIds = allowCloudOverwriteChosen
        ? Object.entries(tenantResolutions)
            .filter(([, choice]) => choice === 'use_imported')
            .map(([id]) => id)
        : [];
      const overwriteBookingIds = allowCloudOverwriteChosen
        ? bookingConflicts
            .filter((bc) => bookingResolutions[bc.key] === 'use_imported')
            .map((bc) => bc.incomingBooking.id)
        : [];

      const report = await restoreSnapshotToFirestore(importEnvelope, auth.currentUser, {
        excludeDemoTenants,
        selectedTenantIds: useSelectiveTenants ? selectedTenantIds : undefined,
        includeBookings,
        includeSettings,
        overwriteTenantIds,
        overwriteBookingIds,
        rollbackOnFailure: true,
      });

      setCloudRestoreReport(report);

      const logged = appendAuditLog(state, {
        actor: 'مدير المنصة (Master)',
        action: report.ok
          ? 'استعادة سحابية آمنة إلى Firestore'
          : 'فشل استعادة سحابية وتفعيل التراجع (Rollback)',
        target: 'SitePilot Cloud DB',
        details: report.ok
          ? `إنشاء ${report.createdTenants} موقع · تحديث ${report.updatedTenants} · تخطي موجود ${report.skippedTenants} · استبعاد تجريبي ${report.excludedDemoTenants} · حجوزات: +${report.createdBookings} / تخطي ${report.skippedBookings}`
          : `خطأ: ${report.error || 'غير معروف'} · التراجع التلقائي: ${report.rolledBack ? `نعم (${report.rollbackCount} عنصر)` : 'لم يلزم'}`,
        severity: report.ok ? 'success' : 'warning',
      });
      onUpdateState(logged);

      if (report.ok) {
        onNotify(
          `اكتملت الاستعادة السحابية بأمان: أُنشئ ${report.createdTenants} موقع وتخطّى ${report.skippedTenants} موقع موجود مسبقاً دون استبدال.`
        );
      } else {
        onNotify(
          `توقفت الاستعادة السحابية (${report.error || 'خطأ'}) ${report.rolledBack ? `وتم التراجع التلقائي عن ${report.rollbackCount} عنصر.` : ''}`
        );
      }
    } finally {
      setCloudRestoreBusy(false);
    }
  };

  const handleFactoryReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    window.location.reload();
  };

  return (
    <div className="space-y-6">
      {/* Cloud Isolation Banner */}
      <div className={`border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${cardBg}`}>
        <div className="flex items-center gap-3">
          <Cloud className="w-5 h-5 text-emerald-500 shrink-0" />
          <div>
            <p className="font-extrabold">قاعدة بيانات المنصة الفرعية المعزولة (Firestore)</p>
            <p className={mutedText}>
              المنصة: <span className="font-mono-num font-bold">{state.settings.platformName || 'SitePilot'}</span> · القاعدة:{' '}
              <span className="font-mono-num font-bold">SitePilot Cloud</span> · إصدار البنية:{' '}
              <span className="font-mono-num font-bold">v{BACKUP_SCHEMA_VERSION}</span>
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 font-bold text-[11px]">
          عزل كامل عن الموقع الأساسي
        </span>
      </div>

      {/* Data Snapshot Metrics (with Real vs Demo separation) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs ${mutedText}`}>مواقع حقيقية (محلياً)</p>
          <p className="text-2xl font-extrabold font-mono-num mt-1 text-emerald-500">
            {currentSplit.realTenants.length}
          </p>
          <p className={`text-[11px] mt-1 ${mutedText}`}>
            مفصولة عن القوالب التجريبية
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs ${mutedText}`}>قوالب تجريبية (Demo)</p>
          <p className="text-2xl font-extrabold font-mono-num mt-1 text-amber-500">
            {currentSplit.demoTenants.length}
          </p>
          <p className={`text-[11px] mt-1 ${mutedText}`}>
            الإجمالي: {state.tenants.length} موقع
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs ${mutedText}`}>الحجوزات المحفوظة</p>
          <p className="text-2xl font-extrabold font-mono-num mt-1">{state.bookings.length}</p>
          <p className={`text-[11px] mt-1 ${mutedText}`}>
            الفواتير: {(state.invoices || []).length}
          </p>
        </div>
        <div className={`border rounded-xl p-5 ${cardBg}`}>
          <p className={`text-xs ${mutedText}`}>الدعم وسجل التدقيق</p>
          <p className="text-2xl font-extrabold font-mono-num mt-1">
            {(state.supportTickets || []).length + (state.auditLogs || []).length}
          </p>
          <p className={`text-[11px] mt-1 ${mutedText}`}>
            تذاكر: {(state.supportTickets || []).length} · سجل: {(state.auditLogs || []).length}
          </p>
        </div>
      </div>

      {/* Protected Server-Side Full Read-Only Firestore Backup (Super Admin Only) */}
      {isSuperAdminUser(auth.currentUser) && (
        <div className={`border rounded-xl p-6 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-500">
              <DatabaseBackup className="w-5 h-5 shrink-0" />
              <div>
                <h3 className="text-sm font-extrabold">
                  تنزيل نسخة احتياطية كاملة من Firestore (مع المجموعات الفرعية)
                </h3>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  تعمل عبر مسار خادم محمي بتحقق المدير العام · للقراءة فقط ولا تعدّل أو تحذف أي بيانات · تستبعد تلقائياً كلمات المرور والرموز والمفاتيح السرية.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={serverFullBackupBusy}
              onClick={handleDownloadServerFullBackup}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {serverFullBackupBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{serverFullBackupBusy ? 'جاري تجهيز ملف JSON...' : 'تنزيل نسخة احتياطية'}</span>
            </button>
          </div>

          {lastServerBackupMeta && (
            <div className={`p-3 rounded-lg border text-[11px] flex flex-wrap items-center gap-x-5 gap-y-1 ${subPanelBg}`}>
              <span className="font-bold text-emerald-500">آخر تنزيل ناجح:</span>
              <span>
                الملف: <bdi dir="ltr" className="font-mono-num font-semibold">{lastServerBackupMeta.filename}</bdi>
              </span>
              <span>
                الوثائق: <span className="font-mono-num font-bold">{lastServerBackupMeta.documents}</span>
              </span>
              <span>
                المجموعات الفرعية: <span className="font-mono-num font-bold">{lastServerBackupMeta.subcollections}</span>
              </span>
              <span>
                القراءات التقريبية: <span className="font-mono-num font-bold">{lastServerBackupMeta.readUnits}</span> وحدة
              </span>
            </div>
          )}
        </div>
      )}

      {/* Export Cards: Cloud Firestore vs Local Cache */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className={`border rounded-xl p-6 space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-500">
              <CloudDownload className="w-5 h-5" />
              <h3 className="text-sm font-extrabold">تصدير نسخة احتياطية سحابية (Firestore)</h3>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
              مباشر من السحابة
            </span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedText}`}>
            يقرأ البيانات الحقيقية مباشرةً من قاعدة Firestore السحابية المعزولة، ويسجل مصدر النسخة وتاريخ التصدير وإصدار البنية وبصمة السلامة (Checksum)، مع حذف كلمات المرور والأسرار تلقائياً.
          </p>
          <button
            type="button"
            disabled={cloudBackupBusy}
            onClick={handleExportCloudFirestore}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2"
          >
            {cloudBackupBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudDownload className="w-4 h-4" />
            )}
            <span>
              {cloudBackupBusy ? 'جاري قراءة قاعدة Firestore...' : 'تحميل النسخة السحابية من Firestore (JSON)'}
            </span>
          </button>

          {lastCloudExportMeta && (
            <div className={`p-3 rounded-lg border text-[11px] space-y-1 ${subPanelBg}`}>
              <p className="font-bold text-emerald-500">آخر تصدير سحابي ناجح:</p>
              <p>
                التاريخ: <span className="font-mono-num">{lastCloudExportMeta.exportedAt}</span>
              </p>
              <p>
                السجلات: {lastCloudExportMeta.realTenants} حقيقي · {lastCloudExportMeta.demoTenants} تجريبي ·{' '}
                {lastCloudExportMeta.bookings} حجز
              </p>
              <p className="truncate">
                بصمة السلامة: <span className="font-mono-num">{lastCloudExportMeta.integrityHash}</span>
              </p>
            </div>
          )}
        </div>

        <div className={`border rounded-xl p-6 space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-500">
              <DatabaseBackup className="w-5 h-5" />
              <h3 className="text-sm font-extrabold">تصدير نسخة محلية (ذاكرة المتصفح)</h3>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/30">
              Local Cache
            </span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedText}`}>
            يحفظ نسخة منظّفة (بدون كلمات مرور أو أسرار) من الحالة المحلية المخزنة في متصفحك مع توثيق المصدر وتاريخ الإنشاء وبصمة السلامة. ملاحظة: هذه النسخة محلية ولا تُغني عن النسخة السحابية.
          </p>
          <button
            type="button"
            onClick={handleExportLocalJson}
            className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>تحميل النسخة المحلية (JSON)</span>
          </button>
        </div>
      </div>

      {/* Import, Conflict Analysis, Safe Merge, Cloud Restore & Guarded Overwrite */}
      <div className={`border rounded-xl p-6 space-y-5 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-500">
            <Upload className="w-5 h-5" />
            <h3 className="text-sm font-extrabold">استعادة نسخة احتياطية (مع كشف التعارضات والاستعادة السحابية الآمنة)</h3>
          </div>
          {importEnvelope && (
            <button
              type="button"
              onClick={resetImportState}
              className={`px-3 py-1.5 rounded-md border text-xs font-bold ${borderCol} ${mutedText}`}
            >
              مسح الملف المحدد
            </button>
          )}
        </div>

        <label
          className={`w-full py-3 px-4 rounded-lg border border-dashed text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            isLight
              ? 'border-slate-300 hover:border-amber-500 bg-slate-50 text-slate-700'
              : 'border-slate-700 hover:border-amber-500 bg-slate-950 text-slate-200'
          }`}
        >
          <Upload className="w-4 h-4 text-amber-500" />
          <span>اختيار ملف نسخة احتياطية (.json) للفحص والمعاينة قبل التنفيذ</span>
          <input type="file" accept=".json,application/json" onChange={handleFileSelect} className="hidden" />
        </label>

        {importError && (
          <div className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
            <FileWarning className="w-4 h-4 shrink-0" />
            <span>{importError}</span>
          </div>
        )}

        {importEnvelope && (
          <div className="space-y-5">
            {/* Metadata & Integrity Verification Card */}
            <div className={`p-4 rounded-lg border space-y-2 text-xs ${subPanelBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تم فحص الملف بنجاح — {importEnvelope.sourceLabel}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    integrityVerified
                      ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30'
                      : 'bg-amber-500/10 text-amber-500 border border-amber-500/30'
                  }`}
                >
                  {integrityVerified ? 'بصمة السلامة متطابقة (Checksum OK)' : 'ملف قديم بدون بصمة Checksum'}
                </span>
              </div>
              <div className={`grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] ${mutedText}`}>
                <p>التاريخ: <span className="font-mono-num font-semibold">{importEnvelope.exportedAt}</span></p>
                <p>الإصدار: <span className="font-mono-num font-semibold">v{importEnvelope.schemaVersion}</span></p>
                <p>مواقع حقيقية: <span className="font-mono-num font-bold text-emerald-500">{importedSplit.realTenants.length}</span></p>
                <p>قوالب تجريبية: <span className="font-mono-num font-bold text-amber-500">{importedSplit.demoTenants.length}</span></p>
                <p>الحجوزات: <span className="font-mono-num font-bold">{importEnvelope.data.bookings.length}</span></p>
                <p>الفواتير: <span className="font-mono-num font-bold">{importEnvelope.data.invoices.length}</span></p>
                <p className="sm:col-span-2 truncate">
                  البيئة المسجلة: <span className="font-mono-num">{importEnvelope.sourceLabel || 'SitePilot Cloud'}</span>
                </p>
              </div>
            </div>

            {/* Tenant Conflict Detection & Per-Item Resolution */}
            {tenantConflicts && (
              <div className={`p-4 rounded-lg border space-y-3 text-xs ${subPanelBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-extrabold">تقرير كشف تعارضات المواقع (Tenants)</p>
                  <div className="flex flex-wrap gap-3 text-[11px]">
                    <span className="text-emerald-500 font-bold">جديد: {tenantConflicts.newIncomingCount}</span>
                    <span className={mutedText}>متطابق: {tenantConflicts.identicalCount}</span>
                    <span className={mutedText}>محلي فقط: {tenantConflicts.localOnlyCount}</span>
                    <span className={tenantConflicts.hasConflicts ? 'text-rose-500 font-bold' : 'text-emerald-500 font-bold'}>
                      تعارضات: {tenantConflicts.conflictingTenants.length + tenantConflicts.duplicateSlugConflicts.length}
                    </span>
                  </div>
                </div>

                {tenantConflicts.duplicateSlugConflicts.length > 0 && (
                  <div className="p-3 rounded-md border border-rose-500/40 bg-rose-500/10 text-rose-500 text-[11px] space-y-1">
                    <p className="font-extrabold">تنبيه: تكرار في الروابط (Duplicate Slugs) لمعرّفات مختلفة:</p>
                    {tenantConflicts.duplicateSlugConflicts.map((ds) => (
                      <p key={`${ds.slug}-${ds.incomingTenantId}`}>
                        · الرابط <span className="font-mono-num font-bold">/{ds.slug}</span> مستخدم في ({ds.currentTenantId}) ويأتي بمعرّف مختلف ({ds.incomingTenantId})
                      </p>
                    ))}
                  </div>
                )}

                {tenantConflicts.conflictingTenants.length === 0 ? (
                  <p className="text-emerald-500 text-[11px] font-semibold">
                    لا توجد اختلافات متعارضة في مواقع بنفس المعرّف (ID).
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto ps-1">
                    <p className={`text-[11px] ${mutedText}`}>
                      لن يتم استبدال أي موقع تلقائياً. اختر القرار لكل موقع متعارض (الافتراضي: الاحتفاظ بالحالي):
                    </p>
                    {tenantConflicts.conflictingTenants.map((c) => {
                      const choice = tenantResolutions[c.id] || 'keep_current';
                      return (
                        <div
                          key={c.id}
                          className={`p-3 rounded-lg border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${borderCol}`}
                        >
                          <div className="space-y-1 text-[11px]">
                            <p className="font-extrabold">
                              {c.current.name} <span className={`font-mono-num ${mutedText}`}>({c.id})</span>
                            </p>
                            <p className="text-amber-500 font-semibold">
                              الحقول المختلفة: {c.changedFields.join('، ')}
                            </p>
                            <p className={mutedText}>
                              الحالي: {c.current.name} ({c.current.planId} / {c.current.subscriptionStatus}) ⟵ المستورد:{' '}
                              {c.incoming.name} ({c.incoming.planId} / {c.incoming.subscriptionStatus})
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setTenantResolutions((prev) => ({ ...prev, [c.id]: 'keep_current' }))
                              }
                              className={`px-3 py-1.5 rounded-md text-[11px] font-bold border ${
                                choice === 'keep_current'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : `${borderCol} ${mutedText}`
                              }`}
                            >
                              الاحتفاظ بالحالي
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTenantResolutions((prev) => ({ ...prev, [c.id]: 'use_imported' }))
                              }
                              className={`px-3 py-1.5 rounded-md text-[11px] font-bold border ${
                                choice === 'use_imported'
                                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                                  : `${borderCol} ${mutedText}`
                              }`}
                            >
                              استخدام المستورد
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Booking Conflict Detection & Resolution */}
            <div className={`p-4 rounded-lg border space-y-3 text-xs ${subPanelBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold">فحص تعارضات الحجوزات (التاريخ / الوقت / المدة / المختص / الحالة)</p>
                <span
                  className={`text-[11px] font-bold ${
                    bookingConflicts.length > 0 ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {bookingConflicts.length > 0
                    ? `تم اكتشاف ${bookingConflicts.length} تعارض حجز`
                    : 'لا توجد تعارضات حجوزات'}
                </span>
              </div>

              {bookingConflicts.length > 0 && (
                <div className="space-y-2.5">
                  <div className="space-y-2 max-h-64 overflow-y-auto ps-1">
                    {bookingConflicts.map((bc) => {
                      const choice = bookingResolutions[bc.key] || 'keep_current';
                      return (
                        <div
                          key={bc.key}
                          className={`p-3 rounded-lg border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${borderCol}`}
                        >
                          <div className="space-y-1 text-[11px]">
                            <p className="font-bold text-rose-500">
                              {bc.kind === 'id_conflict' ? 'تعارض نفس المعرّف' : 'تداخل موعد/مدة'} · {bc.date} الساعة{' '}
                              {bc.time}
                            </p>
                            <p className={mutedText}>{bc.reason}</p>
                            <p className={mutedText}>
                              الحالي: {bc.existingBooking.customerName} ({bc.existingBooking.status}) · المستورد:{' '}
                              {bc.incomingBooking.customerName} ({bc.incomingBooking.status})
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setBookingResolutions((prev) => ({ ...prev, [bc.key]: 'keep_current' }))
                              }
                              className={`px-3 py-1.5 rounded-md text-[11px] font-bold border ${
                                choice !== 'use_imported'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : `${borderCol} ${mutedText}`
                              }`}
                            >
                              الاحتفاظ بالحالي
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBookingResolutions((prev) => ({ ...prev, [bc.key]: 'use_imported' }))
                              }
                              className={`px-3 py-1.5 rounded-md text-[11px] font-bold border ${
                                choice === 'use_imported'
                                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                                  : `${borderCol} ${mutedText}`
                              }`}
                            >
                              استخدام المستورد
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={bookingConflictsReviewed}
                      onChange={(e) => setBookingConflictsReviewed(e.target.checked)}
                      className="rounded accent-emerald-500"
                    />
                    <span>أؤكد أنني راجعت تعارضات الحجوزات أعلاه واخترت القرار المناسب لكل منها.</span>
                  </label>
                </div>
              )}
            </div>

            {/* Partial Restore & Demo Separation Options */}
            <div className={`p-4 rounded-lg border space-y-3 text-xs ${subPanelBg}`}>
              <p className="font-extrabold">خيارات الاستعادة الجزئية وعزل البيانات التجريبية</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeDemoTenants}
                    onChange={(e) => setExcludeDemoTenants(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span className="font-semibold">
                    استبعاد القوالب التجريبية ({importedSplit.demoTenants.length})
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBookings}
                    onChange={(e) => setIncludeBookings(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span className="font-semibold">تضمين الحجوزات ({importEnvelope.data.bookings.length})</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSettings}
                    onChange={(e) => setIncludeSettings(e.target.checked)}
                    className="rounded accent-amber-500"
                  />
                  <span className="font-semibold">تضمين إعدادات المنصة والباقات</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useSelectiveTenants}
                    onChange={(e) => setUseSelectiveTenants(e.target.checked)}
                    className="rounded accent-sky-500"
                  />
                  <span className="font-semibold">تحديد مواقع معينة للاستعادة السحابية</span>
                </label>
              </div>

              {useSelectiveTenants && (
                <div className={`p-3 rounded-lg border space-y-2 ${borderCol}`}>
                  <p className={`text-[11px] font-bold ${mutedText}`}>
                    اختر المواقع المطلوب استعادتها جزئياً إلى Firestore ({selectedTenantIds.length} محدد):
                  </p>
                  {candidateCloudTenants.length === 0 ? (
                    <p className={`text-[11px] ${mutedText}`}>لا توجد مواقع متاحة وفق الفلتر الحالي.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                      {candidateCloudTenants.map((t) => (
                        <label key={t.id} className="flex items-center gap-2 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedTenantIds.includes(t.id)}
                            onChange={() => handleToggleSelectedTenant(t.id)}
                            className="rounded accent-emerald-500"
                          />
                          <span className="truncate">{t.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 text-[11px] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={allowCloudOverwriteChosen}
                  onChange={(e) => setAllowCloudOverwriteChosen(e.target.checked)}
                  className="rounded accent-amber-500"
                />
                <span className={mutedText}>
                  السماح بتحديث السجلات السحابية الموجودة مسبقاً فقط للعناصر التي اخترت لها "استخدام المستورد" (الافتراضي: تخطي الموجود دون استبدال).
                </span>
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSafeMerge}
                disabled={bookingConflicts.length > 0 && !bookingConflictsReviewed}
                className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>دمج محلي آمن (بدون استبدال تلقائي)</span>
              </button>

              <button
                type="button"
                disabled={cloudRestoreBusy}
                onClick={handleCloudFirestoreRestore}
                className="px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-2"
              >
                {cloudRestoreBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CloudUpload className="w-4 h-4" />
                )}
                <span>
                  {cloudRestoreBusy
                    ? 'جاري الاستعادة الآمنة إلى Firestore...'
                    : 'استعادة سحابية آمنة إلى Firestore (مع Rollback تلقائي)'}
                </span>
              </button>

              <button
                type="button"
                disabled={!importEnvelope}
                onClick={() => {
                  setShowOverwriteConfirm((v) => !v);
                  setOverwriteAckChecked(false);
                }}
                className="px-4 py-2.5 rounded-lg border border-rose-500/50 text-rose-500 hover:bg-rose-500/10 disabled:opacity-40 text-xs font-extrabold inline-flex items-center gap-2"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>استبدال شامل محمي (Overwrite)</span>
              </button>
            </div>

            {/* Guarded Overwrite Confirmation Panel */}
            {showOverwriteConfirm && (
              <div className="p-4 rounded-xl border-2 border-rose-500/60 bg-rose-500/10 space-y-3 text-xs">
                <div className="flex items-center gap-2 text-rose-500 font-extrabold">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>تحذير حرج قبل تنفيذ الاستبدال الشامل (Overwrite)</span>
                </div>
                <p className="leading-relaxed">
                  سيؤدي الاستبدال الشامل إلى استبدال البيانات المحلية الحالية بمحتوى ملف النسخة الاحتياطية وقد يسبب فقدان التعديلات المحلية غير المحفوظة:
                </p>
                <div className="grid sm:grid-cols-3 gap-2 text-[11px] font-bold">
                  <div className={`p-2.5 rounded-lg border ${borderCol} ${cardBg}`}>
                    المواقع المتأثرة: {state.tenants.length} حالياً ⟵{' '}
                    {excludeDemoTenants ? importedSplit.realTenants.length : importEnvelope.data.tenants.length} بعد الاستبدال
                  </div>
                  <div className={`p-2.5 rounded-lg border ${borderCol} ${cardBg}`}>
                    الحجوزات المتأثرة: {state.bookings.length} حالياً ⟵{' '}
                    {includeBookings ? importEnvelope.data.bookings.length : state.bookings.length} بعد الاستبدال
                  </div>
                  <div className={`p-2.5 rounded-lg border ${borderCol} ${cardBg}`}>
                    الأقسام المستبدلة: المواقع{includeBookings ? '، الحجوزات' : ''}
                    {includeSettings ? '، الإعدادات والباقات' : ''}، الفواتير، التذاكر
                  </div>
                </div>
                <label className="flex items-center gap-2 font-bold text-rose-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overwriteAckChecked}
                    onChange={(e) => setOverwriteAckChecked(e.target.checked)}
                    className="rounded accent-rose-600"
                  />
                  <span>أقرّ بفهم احتمال فقدان البيانات المحلية غير المحفوظة وأوافق صراحةً على تنفيذ الاستبدال الشامل.</span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!overwriteAckChecked}
                    onClick={handleGuardedOverwrite}
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-extrabold"
                  >
                    تأكيد تنفيذ الاستبدال الشامل الآن
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOverwriteConfirm(false);
                      setOverwriteAckChecked(false);
                    }}
                    className={`px-3 py-2 rounded-lg border font-bold ${borderCol} ${mutedText}`}
                  >
                    تراجع وإلغاء
                  </button>
                </div>
              </div>
            )}

            {/* Cloud Restore Result & Per-Document Log */}
            {cloudRestoreReport && (
              <div
                className={`p-4 rounded-xl border space-y-3 text-xs ${
                  cloudRestoreReport.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-rose-500/40 bg-rose-500/10'
                }`}
              >
                <p
                  className={`font-extrabold ${
                    cloudRestoreReport.ok ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {cloudRestoreReport.ok
                    ? 'تقرير الاستعادة السحابية إلى Firestore (مكتملة بأمان)'
                    : `تقرير الاستعادة السحابية — توقفت بخطأ: ${cloudRestoreReport.error || 'غير معروف'}`}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-semibold">
                  <span>مواقع أُنشئت: {cloudRestoreReport.createdTenants}</span>
                  <span>مواقع حُدّثت: {cloudRestoreReport.updatedTenants}</span>
                  <span>مواقع تخطّيت (موجودة): {cloudRestoreReport.skippedTenants}</span>
                  <span>قوالب تجريبية مستبعدة: {cloudRestoreReport.excludedDemoTenants}</span>
                  <span>حجوزات أُنشئت: {cloudRestoreReport.createdBookings}</span>
                  <span>حجوزات حُدّثت: {cloudRestoreReport.updatedBookings}</span>
                  <span>حجوزات تخطّيت: {cloudRestoreReport.skippedBookings}</span>
                  <span>
                    التراجع التلقائي: {cloudRestoreReport.rolledBack ? `تم (${cloudRestoreReport.rollbackCount})` : 'غير مطلوب'}
                  </span>
                </div>
                {cloudRestoreReport.logs.length > 0 && (
                  <div className={`max-h-40 overflow-y-auto rounded-lg border p-2.5 space-y-1 font-mono-num text-[11px] ${subPanelBg}`}>
                    {cloudRestoreReport.logs.map((entry, idx) => (
                      <div key={`${entry.path}-${idx}`} className="flex flex-wrap items-center justify-between gap-2">
                        <span>{entry.path}</span>
                        <span className={mutedText}>
                          [{entry.action}] {entry.detail || ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Factory Reset */}
      <div className={`border rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-2 text-rose-500 font-extrabold">
            <AlertTriangle className="w-4 h-4" />
            <span>إعادة ضبط بيانات المتصفح المحلية إلى الوضع الافتراضي</span>
          </div>
          <p className={mutedText}>
            يمسح التعديلات المخزنة محلياً في المتصفح فقط (لا يمس قاعدة Firestore السحابية). يُنصح بتصدير نسخة احتياطية قبل التنفيذ.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة الضبط</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0 text-xs">
            <button
              type="button"
              onClick={handleFactoryReset}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-extrabold"
            >
              تأكيد المسح والإعادة
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className={`px-3 py-2 rounded-lg border ${borderCol} ${mutedText}`}
            >
              تراجع
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
