import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Copy, MessageCircle, Tag, Timer, X } from 'lucide-react';
import type { PromoScreenConfig } from '../shared/types';
import { buildWhatsAppJoinUrl, computeCountdownParts } from '../shared/calculations';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function PromoScreen({
  promo,
  whatsappNumber,
  onAction,
  variant = 'inline',
  onClose,
}: {
  promo: PromoScreenConfig;
  whatsappNumber: string;
  onAction?: (action: PromoScreenConfig['ctaAction']) => void;
  variant?: 'inline' | 'popup' | 'preview';
  onClose?: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (promo.mode === 'offer') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [promo.mode]);

  if (!promo.enabled && variant !== 'preview') return null;

  const countdown = computeCountdownParts(promo.targetIsoDate, nowMs);
  const showTimer = promo.mode === 'timer' || promo.mode === 'both';
  const showOfferDetails = promo.mode === 'offer' || promo.mode === 'both';

  const whatsappMessage = [
    `Hi A3FITNESS! I saw your offer: ${promo.headline}.`,
    promo.promoCode ? `Promo code: ${promo.promoCode}.` : '',
    'I would like to join the gym. Please share membership details.',
  ]
    .filter(Boolean)
    .join(' ');

  const whatsappHref = buildWhatsAppJoinUrl(whatsappNumber, whatsappMessage);

  const handleCopyCode = async () => {
    if (!promo.promoCode) return;
    try {
      await navigator.clipboard.writeText(promo.promoCode);
    } catch {
      const input = document.createElement('input');
      input.value = promo.promoCode;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const renderCta = (compact = false) => {
    const label = promo.ctaLabel || (promo.ctaAction === 'whatsapp' ? 'Join on WhatsApp' : 'Claim Offer');
    const cls = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#7DD3FC] ${
      compact ? 'px-5 py-2.5 text-xs' : 'px-6 py-3 text-sm'
    } font-semibold text-[#05070B] hover:bg-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer`;

    if (promo.ctaAction === 'whatsapp') {
      return (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={cls}
        >
          <MessageCircle className="h-4 w-4" />
          <span>{label}</span>
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          onAction?.(promo.ctaAction);
          onClose?.();
        }}
        className={cls}
      >
        <span>{label}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    );
  };

  const timerBlocks = (
    <div
      className="flex w-full items-stretch justify-center gap-1.5 sm:gap-3.5"
      aria-live="off"
      aria-label="Offer countdown timer"
    >
      {[
        { label: 'Days', value: pad(countdown.days), accent: false },
        { label: 'Hours', value: pad(countdown.hours), accent: false },
        { label: 'Mins', value: pad(countdown.minutes), accent: false },
        { label: 'Secs', value: pad(countdown.seconds), accent: true },
      ].map((unit, idx) => (
        <React.Fragment key={unit.label}>
          <div className="flex flex-col items-center">
            <div
              className={`min-w-[50px] sm:min-w-[78px] rounded-xl px-2 sm:px-2.5 py-2.5 sm:py-4 text-center shadow-lg transition-colors ${
                unit.accent
                  ? 'bg-[#7DD3FC] text-[#05070B] shadow-[#7DD3FC]/20'
                  : 'bg-white text-[#05070B]'
              }`}
            >
              <span className="font-mono-num text-xl sm:text-4xl font-bold leading-none tracking-tight block">
                {unit.value}
              </span>
            </div>
            <span className="mt-1.5 sm:mt-2 text-[10px] sm:text-[11px] font-medium tracking-wider text-[#9BA9BC] uppercase">
              {unit.label}
            </span>
          </div>
          {idx < 3 && (
            <span
              className="self-start pt-2.5 sm:pt-4 font-mono-num text-base sm:text-3xl font-semibold text-[#7DD3FC]/80 select-none"
              aria-hidden="true"
            >
              :
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );

  const cardBody = (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[#7DD3FC]/35 bg-gradient-to-br from-[#0B1220] via-[#070B12] to-[#05070B] ${
        variant === 'popup' ? 'p-4 sm:p-10 shadow-2xl shadow-[#38BDF8]/10' : 'p-4 sm:p-9 lg:p-10'
      }`}
    >
      {/* Ambient Light Blue Radial Glow */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#38BDF8]/20 blur-3xl animate-promo-glow"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-white/8 blur-3xl"
        aria-hidden="true"
      />
      {/* Top crisp light-blue hairline accent */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#7DD3FC] to-transparent"
        aria-hidden="true"
      />

      {variant === 'popup' && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close offer screen"
          className="absolute right-4 top-4 z-20 rounded-lg border border-white/15 bg-black/50 p-2 text-white/80 hover:text-white hover:border-[#7DD3FC]/60 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {promo.mode === 'timer' ? (
        <div className="relative z-10 flex flex-col items-center text-center gap-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#7DD3FC]">
            <Timer className="h-4 w-4" />
            <span>{promo.badgeText || 'Limited-Time Countdown'}</span>
          </div>
          <div className="max-w-2xl">
            <h2
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.02]"
              style={{ textWrap: 'balance' }}
            >
              {promo.headline}
            </h2>
            {promo.subtext && (
              <p className="mt-3 text-sm sm:text-base text-[#B8C6D8] leading-relaxed">
                {promo.subtext}
              </p>
            )}
          </div>
          {countdown.expired ? (
            <p className="rounded-xl border border-[#7DD3FC]/30 bg-white/5 px-6 py-4 text-sm font-medium text-white">
              {promo.expiredMessage || 'This countdown has ended.'}
            </p>
          ) : (
            timerBlocks
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {renderCta()}
            {promo.promoCode && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-xs font-medium text-white hover:border-[#7DD3FC]/60 transition-colors cursor-pointer"
              >
                <Tag className="h-3.5 w-3.5 text-[#7DD3FC]" />
                <span className="font-mono-num tracking-wider">{promo.promoCode}</span>
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-[#7DD3FC]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#9BA9BC]" />
                )}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`relative z-10 grid grid-cols-1 ${
            showTimer ? 'lg:grid-cols-12 items-center' : 'lg:grid-cols-12 items-center'
          } gap-8`}
        >
          <div className={showTimer ? 'lg:col-span-7 space-y-4' : 'lg:col-span-8 space-y-4'}>
            <div className="flex items-center gap-2 text-xs font-medium text-[#7DD3FC]">
              {showTimer ? <Timer className="h-4 w-4" /> : <Tag className="h-4 w-4" />}
              <span>{promo.badgeText || (showTimer ? 'Limited-Time Offer' : 'Special Announcement')}</span>
            </div>

            <h2
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.02]"
              style={{ textWrap: 'balance' }}
            >
              {promo.headline}
            </h2>

            {promo.subtext && (
              <p className="text-sm sm:text-base text-[#B8C6D8] leading-relaxed max-w-2xl">
                {promo.subtext}
              </p>
            )}

            {showOfferDetails && promo.highlightPoints.length > 0 && (
              <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-xs sm:text-sm text-white/90">
                {promo.highlightPoints.slice(0, 6).map((pt, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-[#7DD3FC]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {renderCta()}
              {promo.promoCode && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label={`Copy promo code ${promo.promoCode}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-4 py-3 text-xs font-medium text-white hover:border-[#7DD3FC] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span className="text-[#9BA9BC]">Code:</span>
                  <span className="font-mono-num font-semibold tracking-wider text-white">
                    {promo.promoCode}
                  </span>
                  {copiedCode ? (
                    <span className="text-[#7DD3FC] flex items-center gap-1">
                      <Check className="h-3.5 w-3.5" /> Copied
                    </span>
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#7DD3FC]" />
                  )}
                </button>
              )}
            </div>
          </div>

          {showTimer ? (
            <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-black/35 px-3 py-4 sm:p-6">
              <p className="mb-4 text-xs font-medium tracking-wider text-[#9BA9BC] uppercase">
                {countdown.expired ? 'Offer Status' : 'Ends In'}
              </p>
              {countdown.expired ? (
                <p className="text-center text-sm font-medium text-white py-3">
                  {promo.expiredMessage || 'This offer has ended.'}
                </p>
              ) : (
                timerBlocks
              )}
            </div>
          ) : (
            <div className="lg:col-span-4 flex flex-col items-start lg:items-end justify-center gap-3 lg:border-l lg:border-white/10 lg:pl-8">
              <p className="text-xs font-medium tracking-wider text-[#7DD3FC] uppercase">
                Direct Club Access
              </p>
              <p className="font-display text-3xl sm:text-4xl font-bold text-white lg:text-right leading-tight">
                {promo.promoCode ? `Use ${promo.promoCode}` : 'Limited Seats'}
              </p>
              <p className="text-xs text-[#9BA9BC] lg:text-right">
                Show this screen at the desk or message us directly on WhatsApp to reserve your plan.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (variant === 'popup') {
    if (typeof document === 'undefined') return null;
    return createPortal(
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 sm:p-6 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={promo.headline || 'A3FITNESS Offer'}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div className="my-auto w-full max-w-4xl animate-fade-in">{cardBody}</div>
      </div>,
      document.body,
    );
  }

  return cardBody;
}
