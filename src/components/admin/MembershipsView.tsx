import React, { useState } from 'react';
import { Check, Edit3, Plus, Trash2 } from 'lucide-react';
import type { EnrichedMember, MembershipPlan, SubscriptionHistoryEntry } from '../../shared/types';
import { classifyExpiringBuckets, formatDisplayDate, formatINR } from '../../shared/calculations';
import { apiRequest } from '../../client/api';
import {
  Avatar,
  btnPrimaryClass,
  btnSecondaryClass,
  CopyPhoneButton,
  EmptyState,
  Field,
  inputClass,
  Modal,
} from '../ui';

export function MembershipsView({
  plans,
  renewalHistory,
  readOnly,
  onRefresh,
  onToast,
}: {
  plans: MembershipPlan[];
  renewalHistory: SubscriptionHistoryEntry[];
  readOnly: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    durationDays: '30',
    price: '',
    benefitsText: '',
    specialOffer: '',
    active: true,
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({ name: '', durationDays: '30', price: '', benefitsText: '', specialOffer: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (p: MembershipPlan) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      durationDays: String(p.durationDays),
      price: String(p.price),
      benefitsText: p.benefits.join('\n'),
      specialOffer: p.specialOffer,
      active: p.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      durationDays: Number(form.durationDays),
      price: Number(form.price),
      benefits: form.benefitsText.split('\n').map((s) => s.trim()).filter(Boolean),
      specialOffer: form.specialOffer,
      active: form.active,
    };
    try {
      if (editingId) {
        await apiRequest(`/api/plans/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        onToast('Membership plan updated.');
      } else {
        await apiRequest('/api/plans', { method: 'POST', body: JSON.stringify(payload) });
        onToast('Membership plan created.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Unable to save plan.', 'err');
    }
  };

  const handleDelete = async (p: MembershipPlan) => {
    if (!window.confirm(`Delete plan "${p.name}"?`)) return;
    try {
      await apiRequest(`/api/plans/${p.id}`, { method: 'DELETE' });
      onToast('Plan deleted.');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Cannot delete plan.', 'err');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Membership Plans</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">Plans update live on the public A3FITNESS website and registration form.</p>
        </div>
        {!readOnly && (
          <button type="button" onClick={openCreate} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            <span>Create Plan</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {plans.map((plan) => (
          <div key={plan.id} className="flex flex-col rounded-xl border border-[#242424] bg-[#151515] p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">{plan.name}</h2>
                <p className="text-xs text-[#A0A0A0]">{plan.durationDays} days · {plan.active ? 'Published' : 'Hidden'}</p>
              </div>
              {!readOnly && (
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => openEdit(plan)} aria-label={`Edit ${plan.name}`} className="rounded p-1.5 text-[#A0A0A0] hover:bg-[#222] hover:text-white cursor-pointer">
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => handleDelete(plan)} aria-label={`Delete ${plan.name}`} className="rounded p-1.5 text-[#A0A0A0] hover:bg-red-500/20 hover:text-red-400 cursor-pointer">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <p className="mt-4 font-mono-num text-2xl font-semibold text-[#B7F536]">{formatINR(plan.price)}</p>
            {plan.specialOffer && <p className="mt-1 text-xs text-[#fb923c]">{plan.specialOffer}</p>}

            <ul className="mt-4 flex-1 space-y-2 border-t border-[#222] pt-4 text-xs text-[#D0D0D0]">
              {plan.benefits.map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-[#B7F536] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Renewal History */}
      <div className="rounded-xl border border-[#242424] bg-[#151515] p-5">
        <h2 className="text-sm font-semibold text-white mb-4">Subscription & Renewal History</h2>
        {renewalHistory.length === 0 ? (
          <p className="text-xs text-[#A0A0A0]">No renewal records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#242424] text-[#A0A0A0]">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Action</th>
                  <th className="py-2.5 pr-4 font-medium">Plan</th>
                  <th className="py-2.5 pr-4 font-medium">Period</th>
                  <th className="py-2.5 pr-4 font-medium">Notes</th>
                  <th className="py-2.5 font-medium text-right">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {renewalHistory.slice(0, 20).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-medium text-white">{s.action}</td>
                    <td className="py-2.5 pr-4 text-[#D4D4D4]">{s.planName}</td>
                    <td className="py-2.5 pr-4 font-mono-num text-[#A0A0A0]">
                      {formatDisplayDate(s.startDate)} → {formatDisplayDate(s.expiryDate)}
                    </td>
                    <td className="py-2.5 pr-4 text-[#A0A0A0]">{s.notes}</td>
                    <td className="py-2.5 text-right font-mono-num text-white">{formatINR(s.totalFee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={editingId ? 'Edit Membership Plan' : 'Create Membership Plan'} onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Plan Name" required><input className={inputClass} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Duration (Days)" required><input type="number" min={1} required className={inputClass} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} /></Field>
            <Field label="Price (₹)" required><input type="number" min={0} required className={inputClass} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          </div>
          <Field label="Special Offer Label"><input className={inputClass} placeholder="e.g. Save ₹1,500 vs monthly" value={form.specialOffer} onChange={(e) => setForm({ ...form, specialOffer: e.target.value })} /></Field>
          <Field label="Benefits (one per line)" required><textarea rows={4} required className={inputClass} value={form.benefitsText} onChange={(e) => setForm({ ...form, benefitsText: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-xs text-[#D4D4D4] cursor-pointer">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
            <span>Show on public website</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Plan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ExpiringView({
  members,
  initialBucket = 'next7',
  onOpenMember,
}: {
  members: EnrichedMember[];
  initialBucket?: string;
  onOpenMember: (id: string) => void;
}) {
  const [bucket, setBucket] = useState<'today' | 'tomorrow' | 'next3' | 'next7' | 'expired'>(
    (['today', 'tomorrow', 'next3', 'next7', 'expired'].includes(initialBucket) ? initialBucket : 'next7') as any,
  );

  React.useEffect(() => {
    if (['today', 'tomorrow', 'next3', 'next7', 'expired'].includes(initialBucket)) {
      setBucket(initialBucket as any);
    }
  }, [initialBucket]);

  const buckets = classifyExpiringBuckets(members);
  const currentList =
    bucket === 'today'
      ? buckets.today
      : bucket === 'tomorrow'
        ? buckets.tomorrow
        : bucket === 'next3'
          ? buckets.next3Days
          : bucket === 'expired'
            ? buckets.expired
            : buckets.next7Days;

  const tabs = [
    { id: 'today', label: `Expiring Today (${buckets.today.length})` },
    { id: 'tomorrow', label: `Tomorrow (${buckets.tomorrow.length})` },
    { id: 'next3', label: `Next 3 Days (${buckets.next3Days.length})` },
    { id: 'next7', label: `Next 7 Days (${buckets.next7Days.length})` },
    { id: 'expired', label: `Already Expired (${buckets.expired.length})` },
  ] as const;

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Expiring & Expired Memberships</h1>
        <p className="text-xs text-[#A0A0A0] mt-0.5">Copy phone numbers to follow up manually — no automated messages are ever sent.</p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-lg border border-[#242424] bg-[#151515] p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setBucket(t.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              bucket === t.id ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {currentList.length === 0 ? (
        <EmptyState title="No members in this expiry window" description="All active memberships are comfortably outside this timeframe." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {currentList.map((m) => (
            <div key={m.id} className="rounded-xl border border-[#242424] bg-[#151515] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={() => onOpenMember(m.id)} className="flex items-center gap-3 text-left cursor-pointer group">
                  <Avatar name={m.fullName} src={m.photoUrl} size="md" />
                  <div>
                    <p className="font-semibold text-white group-hover:text-[#B7F536] transition-colors">{m.fullName}</p>
                    <p className="text-xs text-[#A0A0A0]">{m.planName}</p>
                  </div>
                </button>
                <span className={`font-mono-num text-xs font-semibold whitespace-nowrap ${m.remainingDays < 0 ? 'text-[#f87171]' : 'text-[#fb923c]'}`}>
                  {m.remainingDays < 0 ? `${Math.abs(m.remainingDays)}d overdue` : m.remainingDays === 0 ? 'Today' : `${m.remainingDays}d left`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#222] pt-3 text-xs">
                <div>
                  <span className="text-[#888] block">Phone</span>
                  <span className="font-mono-num text-white">{m.phone}</span>
                </div>
                <div>
                  <span className="text-[#888] block">Expiry Date</span>
                  <span className="font-mono-num text-white">{formatDisplayDate(m.expiryDate)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <CopyPhoneButton phone={m.phone} />
                <button type="button" onClick={() => onOpenMember(m.id)} className={`${btnSecondaryClass} flex-1 py-1.5 text-xs`}>
                  View & Renew
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
