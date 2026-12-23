import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Dumbbell, X } from 'lucide-react';
import type { MembershipStatus, PaymentRecordStatus } from '../shared/types';

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#141B26] via-[#0B0F16] to-[#05070B] text-[#64748B] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Dumbbell className="h-7 w-7 opacity-40" />
        {fallbackLabel && (
          <span className="mt-2 px-3 text-center text-xs text-[#9BA9BC]">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const initials = (name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : size === 'xl'
          ? 'h-20 w-20 text-xl'
          : 'h-10 w-10 text-xs';

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-full bg-[#141B26] border border-[#243247] flex items-center justify-center font-semibold text-[#7DD3FC]`}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-full object-cover object-top border border-[#243247]`}
    />
  );
}

export function StatusText({ status }: { status: MembershipStatus | PaymentRecordStatus | 'Paid' | 'New' | 'Contacted' | 'Converted' | 'Closed' | 'Present' | 'Absent' }) {
  let color = 'text-[#9BA9BC]';
  switch (status) {
    case 'Active':
    case 'Completed':
    case 'Paid':
    case 'Converted':
    case 'Present':
      color = 'text-[#4ade80]';
      break;
    case 'Expiring Soon':
    case 'Partially Paid':
    case 'Pending':
    case 'Upcoming':
    case 'Contacted':
      color = 'text-[#fb923c]';
      break;
    case 'Expired':
    case 'Cancelled':
    case 'Refunded':
    case 'Absent':
      color = 'text-[#f87171]';
      break;
    case 'New':
      color = 'text-[#7DD3FC]';
      break;
    default:
      color = 'text-[#9BA9BC]';
  }
  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{status}</span>;
}

export function CopyPhoneButton({ phone, compact = false }: { phone: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const input = document.createElement('input');
      input.value = phone;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `Copied ${phone}` : `Copy phone number ${phone}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-[#243247] bg-[#141B26] hover:bg-[#1A2332] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-xs'
      }`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-[#7DD3FC]" /> : <Copy className="h-3.5 w-3.5 text-[#9BA9BC]" />}
      <span>{copied ? 'Copied' : compact ? 'Copy' : 'Copy Number'}</span>
    </button>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative my-auto w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-xl bg-[#0E131B] border border-[#1F2A3A] shadow-2xl animate-fade-in`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2A3A] px-6 py-4 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#9BA9BC]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#9BA9BC] hover:bg-[#1A2332] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-[#9BA9BC]">
        {label}
        {required && <span className="ml-1 text-[#7DD3FC]">*</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-[#243247] bg-[#080C12] px-3 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#7DD3FC] focus:outline-none transition-colors';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#7DD3FC] px-4 py-2.5 text-sm font-semibold text-[#05070B] hover:bg-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const btnWhiteClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#05070B] hover:bg-[#E2E8F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-[#243247] bg-[#141B26] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1A2332] hover:border-[#7DD3FC]/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#1F2A3A] bg-[#0B0F16] px-6 py-12 text-center">
      <p className="text-sm font-medium text-white">{title}</p>
      <p className="mt-1 text-xs text-[#9BA9BC] max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
