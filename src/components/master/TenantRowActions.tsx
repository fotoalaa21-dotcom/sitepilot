import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PlatformState, Tenant } from '../../types';
import { buildImpersonateUrl } from '../../utils/router';
import { TenantHoverEyeButton } from './TenantHoverEyeButton';
import {
  Calendar,
  Copy,
  KeyRound,
  LayoutDashboard,
  Mail,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Trash2,
  Wand2,
} from 'lucide-react';

interface TenantRowActionsProps {
  tenant: Tenant;
  state: PlatformState;
  isLight: boolean;
  showRenewalReminder: boolean;
  renewalReminderUrl: string;
  onOpenLiveEditor: () => void;
  onOpenPermissions: () => void;
  onOpenEmail: () => void;
  onOpenExtend: () => void;
  onOpenClone: () => void;
  onToggleSuspend: () => void;
  onRequestDelete: () => void;
}

interface TooltipPortalProps {
  label: string;
  coords: { top: number; left: number; below: boolean };
  isLight: boolean;
  danger?: boolean;
}

const TooltipPortal: React.FC<TooltipPortalProps> = ({ label, coords, isLight, danger }) => {
  if (typeof document === 'undefined') return null;
  const bgClass = danger
    ? 'bg-rose-600 text-white'
    : isLight
    ? 'bg-[#1e2268] text-white'
    : 'bg-slate-800 text-white border border-slate-700';

  return createPortal(
    <div
      dir="rtl"
      role="tooltip"
      style={{
        position: 'fixed',
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        transform: coords.below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        zIndex: 9999,
      }}
      className={`editor-isolated pointer-events-none px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shadow-lg ${bgClass}`}
    >
      {label}
    </div>,
    document.body
  );
};

interface IconActionProps {
  label: string;
  isLight: boolean;
  className: string;
  danger?: boolean;
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

const IconAction: React.FC<IconActionProps> = ({
  label,
  isLight,
  className,
  danger,
  href,
  onClick,
  children,
}) => {
  const ref = useRef<HTMLElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; below: boolean }>({
    top: 0,
    left: 0,
    below: false,
  });

  const show = () => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const below = rect.top < 48;
    const clampedLeft = Math.max(84, Math.min(window.innerWidth - 84, rect.left + rect.width / 2));
    setCoords({
      top: below ? rect.bottom + 8 : rect.top - 8,
      left: clampedLeft,
      below,
    });
    setHovered(true);
  };

  const hide = () => setHovered(false);

  if (href) {
    return (
      <>
        <a
          ref={(node) => {
            ref.current = node;
          }}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          onMouseEnter={show}
          onMouseLeave={hide}
          onFocus={show}
          onBlur={hide}
          className={className}
        >
          {children}
        </a>
        {hovered && <TooltipPortal label={label} coords={coords} isLight={isLight} danger={danger} />}
      </>
    );
  }

  return (
    <>
      <button
        ref={(node) => {
          ref.current = node;
        }}
        type="button"
        onClick={() => {
          hide();
          onClick?.();
        }}
        aria-label={label}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className={className}
      >
        {children}
      </button>
      {hovered && <TooltipPortal label={label} coords={coords} isLight={isLight} danger={danger} />}
    </>
  );
};

export const TenantRowActions: React.FC<TenantRowActionsProps> = ({
  tenant,
  state,
  isLight,
  showRenewalReminder,
  renewalReminderUrl,
  onOpenLiveEditor,
  onOpenPermissions,
  onOpenEmail,
  onOpenExtend,
  onOpenClone,
  onToggleSuspend,
  onRequestDelete,
}) => {
  const baseBtn =
    'h-8 w-8 rounded-lg border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer';

  const primaryEditorCls = isLight
    ? 'h-8 w-8 rounded-lg bg-[#1e2268] hover:bg-[#161952] text-white border border-[#1e2268] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer'
    : 'h-8 w-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-500 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer';

  const neutralBtn = isLight
    ? `${baseBtn} bg-white border-slate-200 text-slate-600`
    : `${baseBtn} bg-slate-900 border-slate-700 text-slate-300`;

  const dividerCls = isLight
    ? 'w-px h-4 bg-slate-200 mx-0.5 shrink-0'
    : 'w-px h-4 bg-slate-700/80 mx-0.5 shrink-0';

  const isActive = tenant.subscriptionStatus === 'active';

  return (
    <div className="preview-isolated flex items-center gap-1 flex-nowrap">
      {/* Primary Group: Live Editor, Live Site Hover Eye, Client Dashboard */}
      <IconAction
        label="المحرر الحي — تعديل تصميم الموقع"
        isLight={isLight}
        onClick={onOpenLiveEditor}
        className={primaryEditorCls}
      >
        <Wand2 className="w-4 h-4" />
      </IconAction>

      <TenantHoverEyeButton
        tenant={tenant}
        state={state}
        iconOnly
        isLight={isLight}
      />

      <IconAction
        label="فتح لوحة تحكم العميل"
        isLight={isLight}
        href={buildImpersonateUrl(tenant.id)}
        className={`${neutralBtn} ${
          isLight
            ? 'hover:bg-orange-50 hover:text-[#f15a29] hover:border-orange-200'
            : 'hover:bg-orange-500/15 hover:text-orange-300 hover:border-orange-500/40'
        }`}
      >
        <LayoutDashboard className="w-4 h-4" />
      </IconAction>

      <span className={dividerCls} aria-hidden="true" />

      {/* Management Group: Permissions, Email, Extend, Clone, WhatsApp Reminder */}
      <IconAction
        label="الصلاحيات والوحدات"
        isLight={isLight}
        onClick={onOpenPermissions}
        className={`${neutralBtn} ${
          isLight
            ? 'hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200'
            : 'hover:bg-amber-500/15 hover:text-amber-300 hover:border-amber-500/40'
        }`}
      >
        <KeyRound className="w-3.5 h-3.5" />
      </IconAction>

      <IconAction
        label="تعديل بريد دخول العميل"
        isLight={isLight}
        onClick={onOpenEmail}
        className={`${neutralBtn} ${
          isLight
            ? 'hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
            : 'hover:bg-emerald-500/15 hover:text-emerald-300 hover:border-emerald-500/40'
        }`}
      >
        <Mail className="w-3.5 h-3.5" />
      </IconAction>

      <IconAction
        label="تمديد الاشتراك"
        isLight={isLight}
        onClick={onOpenExtend}
        className={`${neutralBtn} ${
          isLight
            ? 'hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
            : 'hover:bg-indigo-500/15 hover:text-indigo-300 hover:border-indigo-500/40'
        }`}
      >
        <Calendar className="w-3.5 h-3.5" />
      </IconAction>

      <IconAction
        label="استنساخ الموقع لمشترك جديد"
        isLight={isLight}
        onClick={onOpenClone}
        className={`${neutralBtn} ${
          isLight
            ? 'hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200'
            : 'hover:bg-sky-500/15 hover:text-sky-300 hover:border-sky-500/40'
        }`}
      >
        <Copy className="w-3.5 h-3.5" />
      </IconAction>

      {showRenewalReminder && (
        <IconAction
          label="إرسال تذكير تجديد (واتساب)"
          isLight={isLight}
          href={renewalReminderUrl}
          className={`${baseBtn} ${
            isLight
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
        </IconAction>
      )}

      <span className={dividerCls} aria-hidden="true" />

      {/* Status & Danger Group: Suspend/Activate, Permanent Cloud Delete */}
      <IconAction
        label={isActive ? 'إيقاف مؤقت للموقع' : 'تفعيل الموقع'}
        isLight={isLight}
        onClick={onToggleSuspend}
        className={`${neutralBtn} ${
          isActive
            ? isLight
              ? 'hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200'
              : 'hover:bg-amber-500/15 hover:text-amber-300 hover:border-amber-500/40'
            : isLight
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
        }`}
      >
        {isActive ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
      </IconAction>

      <IconAction
        label="حذف نهائي من السحابة"
        isLight={isLight}
        danger
        onClick={onRequestDelete}
        className={`${baseBtn} ${
          isLight
            ? 'bg-white border-slate-200 text-rose-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200'
            : 'bg-slate-900 border-slate-700 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/40'
        }`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </IconAction>
    </div>
  );
};
