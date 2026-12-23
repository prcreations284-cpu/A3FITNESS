import React, { useEffect, useState } from 'react';
import { Clock, Eye, Plus, Save, Tag, Timer, Trash2 } from 'lucide-react';
import type { PromoScreenConfig, WebsiteContent } from '../../shared/types';
import { apiRequest } from '../../client/api';
import { PromoScreen } from '../PromoScreen';
import { btnPrimaryClass, btnSecondaryClass, Field, inputClass } from '../ui';

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PromoControlView({
  website,
  onPublished,
  onToast,
}: {
  website: WebsiteContent;
  onPublished: (w: WebsiteContent) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [promo, setPromo] = useState<PromoScreenConfig>(website.promoBanner);
  const [whatsappNumber, setWhatsappNumber] = useState(website.whatsappNumber || '+918210758776');
  const [newPoint, setNewPoint] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPromo(website.promoBanner);
    setWhatsappNumber(website.whatsappNumber || '+918210758776');
  }, [website]);

  const setPresetDuration = (hours: number) => {
    const target = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    setPromo((p) => ({ ...p, targetIsoDate: target }));
    onToast(`Timer set to ${hours < 24 ? `${hours} hour${hours > 1 ? 's' : ''}` : `${hours / 24} day${hours > 24 ? 's' : ''}`} from now (click Save & Publish to apply live).`);
  };

  const addHighlight = () => {
    const trimmed = newPoint.trim();
    if (!trimmed) return;
    if (promo.highlightPoints.length >= 6) {
      onToast('Maximum 6 highlight points allowed.', 'err');
      return;
    }
    setPromo((p) => ({ ...p, highlightPoints: [...p.highlightPoints, trimmed] }));
    setNewPoint('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: WebsiteContent = {
        ...website,
        whatsappNumber: whatsappNumber.trim() || '+918210758776',
        promoBanner: promo,
      };
      const res = await apiRequest<{ website: WebsiteContent }>('/api/website', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      onPublished(res.website);
      onToast('Timer & Offer screen published live!');
    } catch (err: any) {
      onToast(err?.message || 'Unable to publish offer screen.', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Timer & Offers Screen</h1>
          <p className="text-xs text-[#9BA9BC] mt-0.5">
            Run a live countdown timer, display sales & offers, or combine both on the public A3FITNESS website.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPromo((p) => ({ ...p, enabled: !p.enabled }))}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              promo.enabled
                ? 'border-[#7DD3FC]/50 bg-[#7DD3FC]/15 text-[#7DD3FC]'
                : 'border-[#243247] bg-[#141B26] text-[#9BA9BC]'
            }`}
          >
            <Eye className="h-4 w-4" />
            <span>{promo.enabled ? 'Visible on Site' : 'Hidden from Site'}</span>
          </button>

          <button type="button" disabled={saving} onClick={handleSave} className={btnPrimaryClass}>
            <Save className="h-4 w-4" />
            <span>{saving ? 'Publishing...' : 'Save & Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#9BA9BC]">
          <span>Live Visitor Preview ({promo.displayStyle === 'popup' ? 'Shows as Popup Modal on Visit' : 'Shows Inline on Homepage'})</span>
          {!promo.enabled && <span className="text-[#fb923c]">Currently hidden — toggle Visible on Site to show to visitors</span>}
        </div>
        <div className={promo.enabled ? '' : 'opacity-50'}>
          <PromoScreen promo={promo} whatsappNumber={whatsappNumber} variant="preview" />
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Mode & Placement */}
        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-5">
          <h2 className="text-sm font-semibold text-white">Screen Mode & Placement</h2>

          <div>
            <p className="mb-2 text-xs font-medium text-[#9BA9BC]">What should visitors see?</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([
                { id: 'both', label: 'Timer + Offer', icon: Timer },
                { id: 'timer', label: 'Timer Only', icon: Clock },
                { id: 'offer', label: 'Offer / Sale Only', icon: Tag },
              ] as const).map((m) => {
                const Icon = m.icon;
                const active = promo.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPromo((p) => ({ ...p, mode: m.id }))}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#7DD3FC] bg-[#7DD3FC] text-[#05070B] font-semibold'
                        : 'border-[#243247] bg-[#080C12] text-[#C5D1E0] hover:border-[#7DD3FC]/50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-[#9BA9BC]">Display Placement</p>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'inline', label: 'Homepage Spotlight Banner' },
                { id: 'popup', label: 'Popup Screen on Visit' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPromo((p) => ({ ...p, displayStyle: opt.id }))}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    promo.displayStyle === opt.id
                      ? 'border-white bg-white text-[#05070B] font-semibold'
                      : 'border-[#243247] bg-[#080C12] text-[#C5D1E0] hover:border-white/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#1F2A3A] pt-4 space-y-3">
            <p className="text-xs font-medium text-[#9BA9BC]">Quick Countdown Presets</p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: '+1 Hr', hours: 1 },
                { label: '+6 Hrs', hours: 6 },
                { label: '+24 Hrs', hours: 24 },
                { label: '+3 Days', hours: 72 },
                { label: '+7 Days', hours: 168 },
                { label: '+14 Days', hours: 336 },
                { label: '+30 Days', hours: 720 },
              ].map((pre) => (
                <button
                  key={pre.label}
                  type="button"
                  onClick={() => setPresetDuration(pre.hours)}
                  className="rounded-lg border border-[#243247] bg-[#141B26] px-3 py-1.5 text-xs font-medium text-white hover:border-[#7DD3FC] hover:text-[#7DD3FC] transition-colors cursor-pointer"
                >
                  {pre.label}
                </button>
              ))}
            </div>

            <Field label="Custom End Date & Time">
              <input
                type="datetime-local"
                className={inputClass}
                value={toLocalDateTimeInput(promo.targetIsoDate)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const dt = new Date(val);
                  if (!Number.isNaN(dt.getTime())) {
                    setPromo((p) => ({ ...p, targetIsoDate: dt.toISOString() }));
                  }
                }}
              />
            </Field>

            <Field label="Message When Timer Ends">
              <input
                className={inputClass}
                value={promo.expiredMessage}
                onChange={(e) => setPromo((p) => ({ ...p, expiredMessage: e.target.value }))}
                placeholder="This offer has ended — contact us for new plans."
              />
            </Field>
          </div>
        </div>

        {/* Offer Copy & CTA */}
        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Offer Text, Promo Code & Action</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Kicker / Label">
              <input
                className={inputClass}
                value={promo.badgeText}
                onChange={(e) => setPromo((p) => ({ ...p, badgeText: e.target.value }))}
                placeholder="Limited-Time Offer"
              />
            </Field>
            <Field label="Promo / Coupon Code">
              <input
                className={`${inputClass} font-mono-num uppercase`}
                value={promo.promoCode}
                onChange={(e) => setPromo((p) => ({ ...p, promoCode: e.target.value.toUpperCase() }))}
                placeholder="A3LAUNCH"
              />
            </Field>
          </div>

          <Field label="Main Headline">
            <input
              className={inputClass}
              value={promo.headline}
              onChange={(e) => setPromo((p) => ({ ...p, headline: e.target.value }))}
              placeholder="Founders Sale — Save 25% On Annual Plans"
            />
          </Field>

          <Field label="Supporting Description">
            <textarea
              rows={2}
              className={inputClass}
              value={promo.subtext}
              onChange={(e) => setPromo((p) => ({ ...p, subtext: e.target.value }))}
              placeholder="Describe your sale, discount terms, or gym event..."
            />
          </Field>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#9BA9BC]">Offer Highlight Points</p>
            <div className="space-y-2">
              {promo.highlightPoints.map((pt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    className={`${inputClass} py-2 text-xs`}
                    value={pt}
                    onChange={(e) => {
                      const next = [...promo.highlightPoints];
                      next[i] = e.target.value;
                      setPromo((p) => ({ ...p, highlightPoints: next }));
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Remove highlight"
                    onClick={() =>
                      setPromo((p) => ({
                        ...p,
                        highlightPoints: p.highlightPoints.filter((_, idx) => idx !== i),
                      }))
                    }
                    className="rounded-lg p-2 text-[#9BA9BC] hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className={`${inputClass} py-2 text-xs`}
                placeholder="Add offer bullet (e.g. Free diet plan)"
                value={newPoint}
                onChange={(e) => setNewPoint(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addHighlight();
                  }
                }}
              />
              <button type="button" onClick={addHighlight} className={`${btnSecondaryClass} py-2 px-3 text-xs`}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#1F2A3A]">
            <Field label="Button Label">
              <input
                className={inputClass}
                value={promo.ctaLabel}
                onChange={(e) => setPromo((p) => ({ ...p, ctaLabel: e.target.value }))}
                placeholder="Claim Offer on WhatsApp"
              />
            </Field>
            <Field label="Button Action">
              <select
                className={inputClass}
                value={promo.ctaAction}
                onChange={(e) => setPromo((p) => ({ ...p, ctaAction: e.target.value as PromoScreenConfig['ctaAction'] }))}
              >
                <option value="whatsapp">Join on WhatsApp</option>
                <option value="register">Open Registration Form</option>
                <option value="plans">Jump to Membership Plans</option>
              </select>
            </Field>
          </div>

          <Field label="Connected WhatsApp Number">
            <input
              className={`${inputClass} font-mono-num`}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+918210758776"
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
