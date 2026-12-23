import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2, Upload } from 'lucide-react';
import type {
  EnrichedMember,
  Expense,
  ExpenseCategory,
  Payment,
  PaymentDashboardSummary,
  PaymentMethod,
} from '../../shared/types';
import { formatDisplayDate, formatINR, getISTDateString } from '../../shared/calculations';
import { apiRequest, uploadImageFile } from '../../client/api';
import { downloadPaymentReceiptPDF } from '../../client/exports';
import {
  Avatar,
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui';

interface PaymentRow extends Payment {
  memberPhotoUrl?: string;
  memberCode?: string;
  memberPhone?: string;
  memberTotalFee?: number;
  memberTotalPaid?: number;
  memberRemainingBalance?: number;
}

export function PaymentsView({
  summary,
  payments,
  members,
  pendingMembers,
  readOnly,
  initialFilter = 'all',
  onRefresh,
  onOpenMember,
  onToast,
}: {
  summary: PaymentDashboardSummary | null;
  payments: PaymentRow[];
  members: EnrichedMember[];
  pendingMembers: EnrichedMember[];
  readOnly: boolean;
  initialFilter?: string;
  onRefresh: () => Promise<void>;
  onOpenMember: (id: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const today = getISTDateString();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'history' | 'pending'>(initialFilter === 'pending' ? 'pending' : 'history');
  const [modalOpen, setModalOpen] = useState(false);

  React.useEffect(() => {
    if (initialFilter === 'pending') setTab('pending');
  }, [initialFilter]);

  const [form, setForm] = useState({
    memberId: members[0]?.id || '',
    amount: '',
    paymentDate: today,
    paymentMethod: 'UPI' as PaymentMethod,
    transactionId: '',
    isRefund: false,
    isAdvance: false,
    notes: '',
  });

  const selectedMember = members.find((m) => m.id === form.memberId);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (!q) return true;
      return (
        p.memberName.toLowerCase().includes(q) ||
        p.receiptNumber.toLowerCase().includes(q) ||
        p.transactionId.toLowerCase().includes(q) ||
        p.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [payments, search]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ payment: Payment; balances: { remainingBalance: number } }>('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          memberId: form.memberId,
          amount: Number(form.amount),
          paymentDate: form.paymentDate,
          paymentMethod: form.paymentMethod,
          transactionId: form.transactionId,
          isRefund: form.isRefund,
          isAdvance: form.isAdvance,
          notes: form.notes,
        }),
      });
      setModalOpen(false);
      setForm({ memberId: members[0]?.id || '', amount: '', paymentDate: today, paymentMethod: 'UPI', transactionId: '', isRefund: false, isAdvance: false, notes: '' });
      await onRefresh();
      onToast(
        form.isRefund
          ? `Refund ${res.payment.receiptNumber} recorded.`
          : res.balances.remainingBalance > 0
            ? `Partial payment saved. Balance remaining: ${formatINR(res.balances.remainingBalance)}.`
            : `Full payment received (${res.payment.receiptNumber}).`,
      );
    } catch (err: any) {
      onToast(err?.message || 'Unable to record payment.', 'err');
    }
  };

  const openForMember = (m: EnrichedMember) => {
    setForm({
      memberId: m.id,
      amount: String(m.remainingBalance > 0 ? m.remainingBalance : ''),
      paymentDate: today,
      paymentMethod: 'UPI',
      transactionId: '',
      isRefund: false,
      isAdvance: false,
      notes: '',
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Payments & Collections</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">Partial payments always keep the remaining balance open until fully settled.</p>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={() => {
              setForm({ memberId: members[0]?.id || '', amount: '', paymentDate: today, paymentMethod: 'UPI', transactionId: '', isRefund: false, isAdvance: false, notes: '' });
              setModalOpen(true);
            }}
            className={btnPrimaryClass}
          >
            <Plus className="h-4 w-4" />
            <span>Record Payment</span>
          </button>
        )}
      </div>

      {/* 11 Financial Metrics */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {[
            { label: "Today's Collection", value: summary.todaysCollection, tone: 'text-[#B7F536]' },
            { label: "Yesterday's Collection", value: summary.yesterdaysCollection, tone: 'text-white' },
            { label: 'This Week', value: summary.thisWeeksCollection, tone: 'text-white' },
            { label: 'This Month', value: summary.thisMonthsCollection, tone: 'text-[#4ade80]' },
            { label: 'Total Revenue', value: summary.totalRevenue, tone: 'text-[#4ade80]' },
            { label: 'Pending Members', value: summary.pendingPaymentsCount, raw: true, tone: 'text-[#fb923c]' },
            { label: 'Outstanding Amount', value: summary.totalOutstandingAmount, tone: 'text-[#f87171]' },
            { label: 'Advance Payments', value: summary.advancePayments, tone: 'text-white' },
            { label: 'Refunds', value: summary.refunds, tone: 'text-[#f87171]' },
            { label: 'Total Expenses', value: summary.totalExpenses, tone: 'text-[#fb923c]' },
            { label: 'Net Revenue', value: summary.netRevenue, tone: summary.netRevenue >= 0 ? 'text-[#B7F536]' : 'text-[#f87171]' },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-[#242424] bg-[#151515] p-3.5">
              <p className="text-[11px] text-[#A0A0A0]">{s.label}</p>
              <p className={`mt-1.5 font-mono-num text-lg font-semibold ${s.tone}`}>
                {s.raw ? s.value : formatINR(s.value)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#242424] bg-[#151515] p-1 w-fit">
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${tab === 'history' ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'}`}
          >
            Payment History ({payments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('pending')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${tab === 'pending' ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'}`}
          >
            Pending Balances ({pendingMembers.length})
          </button>
        </div>

        {tab === 'history' && (
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#777]" />
            <input
              type="text"
              placeholder="Search member, receipt, ref ID..."
              className={`${inputClass} pl-9`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {tab === 'pending' ? (
        pendingMembers.length === 0 ? (
          <EmptyState title="No pending balances" description="Every active member's fee has been paid in full." />
        ) : (
          <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Member</th>
                    <th className="px-4 py-3 font-medium text-right">Total Fee</th>
                    <th className="px-4 py-3 font-medium text-right">Amount Paid</th>
                    <th className="px-4 py-3 font-medium text-right">Remaining</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]">
                  {pendingMembers.map((m) => (
                    <tr key={m.id} className="hover:bg-[#1a1a1a]">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => onOpenMember(m.id)} className="flex items-center gap-3 text-left cursor-pointer hover:text-[#B7F536]">
                          <Avatar name={m.fullName} src={m.photoUrl} size="sm" />
                          <div>
                            <p className="font-medium text-white">{m.fullName}</p>
                            <p className="font-mono-num text-[11px] text-[#888]">{m.memberCode} · {m.phone}</p>
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs text-[#D4D4D4]">{formatINR(m.totalFee)}</td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs text-[#4ade80]">{formatINR(m.amountPaid)}</td>
                      <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-[#f87171]">{formatINR(m.remainingBalance)}</td>
                      <td className="px-4 py-3"><StatusText status={m.paymentSummaryStatus} /></td>
                      <td className="px-4 py-3 text-right">
                        {!readOnly ? (
                          <button type="button" onClick={() => openForMember(m)} className={`${btnPrimaryClass} py-1.5 px-3 text-xs`}>
                            Collect Due
                          </button>
                        ) : (
                          <button type="button" onClick={() => onOpenMember(m.id)} className={`${btnSecondaryClass} py-1.5 px-3 text-xs`}>
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
                <tr>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">Transaction ID</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1a1a1a]">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => onOpenMember(p.memberId)} className="flex items-center gap-2.5 text-left cursor-pointer">
                        <Avatar name={p.memberName} src={p.memberPhotoUrl} size="sm" />
                        <div>
                          <p className="font-medium text-white hover:text-[#B7F536]">{p.memberName}</p>
                          <p className="font-mono-num text-[11px] text-[#888]">{p.receiptNumber}</p>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0] whitespace-nowrap">{formatDisplayDate(p.paymentDate)}</td>
                    <td className="px-4 py-3 text-xs text-[#D4D4D4] whitespace-nowrap">{p.paymentMethod}</td>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0] whitespace-nowrap">{p.transactionId}</td>
                    <td className="px-4 py-3"><StatusText status={p.status} /></td>
                    <td className={`px-4 py-3 text-right font-mono-num text-xs font-semibold whitespace-nowrap ${p.isRefund || p.status === 'Refunded' ? 'text-[#f87171]' : 'text-white'}`}>
                      {p.isRefund || p.status === 'Refunded' ? `-${formatINR(p.amount)}` : formatINR(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          downloadPaymentReceiptPDF({
                            payment: p,
                            memberCode: p.memberCode || p.memberId,
                            memberPhone: p.memberPhone || '',
                            totalFee: p.memberTotalFee ?? p.amount,
                            totalPaid: p.memberTotalPaid ?? p.amount,
                            remainingBalance: p.memberRemainingBalance ?? 0,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#2c2c2c] px-2.5 py-1 text-xs text-[#B7F536] hover:bg-[#222] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal open={modalOpen} title="Record Payment" subtitle="Automatically updates member balance and generates a PDF-ready receipt." onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleRecord} className="space-y-4">
          <Field label="Member" required>
            <select className={inputClass} value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode}) — Due: {formatINR(m.remainingBalance)}
                </option>
              ))}
            </select>
          </Field>

          {selectedMember && (
            <div className="rounded-lg border border-[#262626] bg-[#101010] px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-[#A0A0A0]">Total Fee: <span className="font-mono-num text-white">{formatINR(selectedMember.totalFee)}</span></span>
              <span className="text-[#A0A0A0]">Paid: <span className="font-mono-num text-[#4ade80]">{formatINR(selectedMember.amountPaid)}</span></span>
              <span className="text-[#A0A0A0]">Remaining: <span className="font-mono-num text-[#fb923c]">{formatINR(selectedMember.remainingBalance)}</span></span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Field label="Payment Amount (₹)" required>
              <input type="number" min={1} required className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label="Payment Date" required>
              <input type="date" required className={inputClass} value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Payment Method" required>
              <select className={inputClass} value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}>
                <option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Other</option>
              </select>
            </Field>
            <Field label="Transaction ID">
              <input className={inputClass} value={form.transactionId} onChange={(e) => setForm({ ...form, transactionId: e.target.value })} />
            </Field>
          </div>
          <div className="flex items-center gap-5 text-xs text-[#D4D4D4]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isAdvance} onChange={(e) => setForm({ ...form, isAdvance: e.target.checked, isRefund: false })} />
              <span>Advance payment</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isRefund} onChange={(e) => setForm({ ...form, isRefund: e.target.checked, isAdvance: false })} />
              <span>Record as refund</span>
            </label>
          </div>
          <Field label="Additional Notes">
            <textarea rows={2} className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Electricity',
  'Rent',
  'Equipment',
  'Maintenance',
  'Staff salaries',
  'Marketing',
  'Cleaning',
  'Other',
];

export function ExpensesView({
  expenses,
  readOnly,
  onRefresh,
  onToast,
}: {
  expenses: Expense[];
  readOnly: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const today = getISTDateString();
  const [modalOpen, setModalOpen] = useState(false);
  const [catFilter, setCatFilter] = useState('All');
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Electricity' as ExpenseCategory,
    amount: '',
    date: today,
    paymentMethod: 'UPI' as PaymentMethod,
    description: '',
    receiptUrl: '',
  });

  const filtered = expenses.filter((e) => catFilter === 'All' || e.category === catFilter);
  const total = filtered.reduce((s, e) => s + e.amount, 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      setModalOpen(false);
      setForm({ title: '', category: 'Electricity', amount: '', date: today, paymentMethod: 'UPI', description: '', receiptUrl: '' });
      await onRefresh();
      onToast('Expense recorded.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to save expense.', 'err');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this expense record?')) return;
    try {
      await apiRequest(`/api/expenses/${id}`, { method: 'DELETE' });
      await onRefresh();
      onToast('Expense deleted.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to delete expense.', 'err');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Gym Expenses</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">
            Filtered total: <span className="font-mono-num text-white">{formatINR(total)}</span>
          </p>
        </div>
        {!readOnly && (
          <button type="button" onClick={() => setModalOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['All', ...EXPENSE_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              catFilter === cat ? 'bg-[#B7F536] text-[#080808]' : 'bg-[#151515] border border-[#242424] text-[#A0A0A0] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 font-medium text-right">Amount</th>
                {!readOnly && <th className="px-4 py-3 font-medium text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]">
              {filtered.map((ex) => (
                <tr key={ex.id} className="hover:bg-[#1a1a1a]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{ex.title}</p>
                    {ex.description && <p className="text-xs text-[#888]">{ex.description}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#D4D4D4]">{ex.category}</td>
                  <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0]">{formatDisplayDate(ex.date)}</td>
                  <td className="px-4 py-3 text-xs text-[#D4D4D4]">{ex.paymentMethod}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-[#fb923c]">{formatINR(ex.amount)}</td>
                  {!readOnly && (
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => handleDelete(ex.id)} aria-label={`Delete ${ex.title}`} className="rounded p-1.5 text-[#888] hover:bg-red-500/20 hover:text-red-400 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Add Gym Expense" onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Expense Title" required><input className={inputClass} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Category" required>
              <select className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Amount (₹)" required>
              <input type="number" min={1} required className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label="Date" required><input type="date" required className={inputClass} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Payment Method">
              <select className={inputClass} value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}>
                <option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Other</option>
              </select>
            </Field>
          </div>
          <Field label="Description"><textarea rows={2} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <label className={`${btnSecondaryClass} text-xs cursor-pointer w-fit`}>
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading...' : form.receiptUrl ? 'Receipt Uploaded' : 'Upload Supporting Receipt'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                try {
                  const url = await uploadImageFile(file);
                  setForm((p) => ({ ...p, receiptUrl: url }));
                  onToast('Receipt image attached.');
                } catch (err: any) {
                  onToast(err?.message || 'Upload failed.', 'err');
                } finally {
                  setUploading(false);
                }
              }}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Expense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
