import React, { useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { formatDisplayDate, formatINR, getISTDateString, addDays } from '../../shared/calculations';
import { apiRequest } from '../../client/api';
import { exportCSV, exportExcelXLS, exportTablePDF } from '../../client/exports';
import { btnPrimaryClass, btnSecondaryClass, Field, inputClass } from '../ui';

interface ReportPayload {
  range: { start: string; end: string };
  summary: {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    registrationsCount: number;
    renewalsCount: number;
    attendancePresent: number;
    attendanceAbsent: number;
    outstandingAmount: number;
  };
  datasets: {
    payments: any[];
    expenses: any[];
    pending: any[];
    expired: any[];
    active: any[];
    registrations: any[];
    renewals: any[];
    attendance: any[];
    trainers: any[];
  };
}

const REPORT_TYPES = [
  { id: 'payments', label: 'Collections & Payments' },
  { id: 'pnl', label: 'Profit & Loss Summary' },
  { id: 'pending', label: 'Pending Payments' },
  { id: 'active', label: 'Active Memberships' },
  { id: 'expired', label: 'Expired Memberships' },
  { id: 'registrations', label: 'New Registrations' },
  { id: 'renewals', label: 'Membership Renewals' },
  { id: 'attendance', label: 'Attendance Records' },
  { id: 'trainers', label: 'Trainer Performance' },
  { id: 'expenses', label: 'Operating Expenses' },
] as const;

type ReportKey = (typeof REPORT_TYPES)[number]['id'];

export function ReportsView({ onToast }: { onToast: (msg: string, tone?: 'ok' | 'err') => void }) {
  const today = getISTDateString();
  const [start, setStart] = useState(`${today.slice(0, 7)}-01`);
  const [end, setEnd] = useState(today);
  const [reportType, setReportType] = useState<ReportKey>('payments');
  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const load = React.useCallback(async (s: string, e: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<ReportPayload>(`/api/reports?start=${s}&end=${e}`);
      setData(res);
    } catch (err: any) {
      onToast(err?.message || 'Unable to generate report.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  React.useEffect(() => {
    load(start, end);
  }, [start, end, load]);

  const setQuickRange = (preset: 'daily' | 'weekly' | 'monthly' | 'yearly') => {
    if (preset === 'daily') { setStart(today); setEnd(today); }
    else if (preset === 'weekly') { setStart(addDays(today, -6)); setEnd(today); }
    else if (preset === 'monthly') { setStart(`${today.slice(0, 7)}-01`); setEnd(today); }
    else { setStart(`${today.slice(0, 4)}-01-01`); setEnd(today); }
  };

  const getTable = (): { title: string; headers: string[]; rows: unknown[][] } => {
    if (!data) return { title: 'Report', headers: [], rows: [] };
    switch (reportType) {
      case 'payments':
        return {
          title: 'Collections & Payments Report',
          headers: ['Receipt', 'Member', 'Date', 'Method', 'Status', 'Amount (INR)'],
          rows: data.datasets.payments.map((p) => [p.receiptNumber, p.memberName, p.paymentDate, p.paymentMethod, p.status, p.amount]),
        };
      case 'pnl':
        return {
          title: 'Profit & Loss Report',
          headers: ['Metric', 'Amount (INR)'],
          rows: [
            ['Total Revenue (Selected Range)', data.summary.totalRevenue],
            ['Total Expenses (Selected Range)', data.summary.totalExpenses],
            ['Net Profit / (Loss)', data.summary.netProfit],
            ['Outstanding Pending Balances', data.summary.outstandingAmount],
          ],
        };
      case 'pending':
        return {
          title: 'Pending Payments Report',
          headers: ['Member ID', 'Name', 'Phone', 'Total Fee', 'Paid', 'Balance'],
          rows: data.datasets.pending.map((m) => [m.memberCode, m.fullName, m.phone, m.totalFee, m.amountPaid, m.remainingBalance]),
        };
      case 'active':
        return {
          title: 'Active Memberships Report',
          headers: ['Member ID', 'Name', 'Phone', 'Plan', 'Expiry', 'Status'],
          rows: data.datasets.active.map((m) => [m.memberCode, m.fullName, m.phone, m.planName, m.expiryDate, m.status]),
        };
      case 'expired':
        return {
          title: 'Expired Memberships Report',
          headers: ['Member ID', 'Name', 'Phone', 'Plan', 'Expiry', 'Days Overdue'],
          rows: data.datasets.expired.map((m) => [m.memberCode, m.fullName, m.phone, m.planName, m.expiryDate, Math.abs(m.remainingDays)]),
        };
      case 'registrations':
        return {
          title: 'New Registrations Report',
          headers: ['Member ID', 'Name', 'Phone', 'Plan', 'Joined', 'Total Fee'],
          rows: data.datasets.registrations.map((m) => [m.memberCode, m.fullName, m.phone, m.planName, m.registrationDate, m.totalFee]),
        };
      case 'renewals':
        return {
          title: 'Membership Renewals Report',
          headers: ['Plan', 'Action', 'Start', 'Expiry', 'Fee', 'Notes'],
          rows: data.datasets.renewals.map((r) => [r.planName, r.action, r.startDate, r.expiryDate, r.totalFee, r.notes]),
        };
      case 'attendance':
        return {
          title: 'Attendance Report',
          headers: ['Member ID', 'Name', 'Date', 'Check-in', 'Status'],
          rows: data.datasets.attendance.map((a) => [a.memberCode, a.memberName, a.date, a.checkInTime, a.status]),
        };
      case 'trainers':
        return {
          title: 'Trainer Performance Report',
          headers: ['Trainer', 'Specialisation', 'Assigned', 'Active', 'Revenue', 'Salary'],
          rows: data.datasets.trainers.map((t) => [t.trainer, t.specialisation, t.totalMembers, t.activeMembers, t.revenueGenerated, t.salary]),
        };
      case 'expenses':
        return {
          title: 'Expenses Report',
          headers: ['Title', 'Category', 'Date', 'Method', 'Amount (INR)'],
          rows: data.datasets.expenses.map((e) => [e.title, e.category, e.date, e.paymentMethod, e.amount]),
        };
    }
  };

  const table = getTable();

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Reports & Analytics</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">Filter by custom date range and export to PDF, Excel, or CSV.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#242424] bg-[#151515] p-1">
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
              <button key={p} type="button" onClick={() => setQuickRange(p)} className="rounded px-2.5 py-1 text-xs capitalize text-[#A0A0A0] hover:bg-[#222] hover:text-white cursor-pointer">
                {p}
              </button>
            ))}
          </div>
          <input type="date" aria-label="Report start date" className={`${inputClass} w-auto py-1.5 text-xs`} value={start} onChange={(e) => setStart(e.target.value)} />
          <span className="text-xs text-[#666]">to</span>
          <input type="date" aria-label="Report end date" className={`${inputClass} w-auto py-1.5 text-xs`} value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
            <p className="text-xs text-[#A0A0A0]">Revenue</p>
            <p className="mt-1 font-mono-num text-xl font-semibold text-[#4ade80]">{formatINR(data.summary.totalRevenue)}</p>
          </div>
          <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
            <p className="text-xs text-[#A0A0A0]">Expenses</p>
            <p className="mt-1 font-mono-num text-xl font-semibold text-[#fb923c]">{formatINR(data.summary.totalExpenses)}</p>
          </div>
          <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
            <p className="text-xs text-[#A0A0A0]">Net Profit</p>
            <p className={`mt-1 font-mono-num text-xl font-semibold ${data.summary.netProfit >= 0 ? 'text-[#B7F536]' : 'text-[#f87171]'}`}>
              {formatINR(data.summary.netProfit)}
            </p>
          </div>
          <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
            <p className="text-xs text-[#A0A0A0]">Registrations / Renewals</p>
            <p className="mt-1 font-mono-num text-xl font-semibold text-white">
              {data.summary.registrationsCount} / {data.summary.renewalsCount}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <select
          aria-label="Report type"
          className={`${inputClass} max-w-xs`}
          value={reportType}
          onChange={(e) => setReportType(e.target.value as ReportKey)}
        >
          {REPORT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => exportCSV(`a3fitness-${reportType}-${start}-${end}`, table.headers, table.rows)} className={btnSecondaryClass}>
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button type="button" onClick={() => exportExcelXLS(`a3fitness-${reportType}-${start}-${end}`, table.title, table.headers, table.rows)} className={btnSecondaryClass}>
            <Download className="h-4 w-4" />
            <span>Export Excel</span>
          </button>
          <button type="button" onClick={() => exportTablePDF(table.title, `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`, table.headers, table.rows)} className={btnPrimaryClass}>
            <Download className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#888]">Generating report...</div>
        ) : table.rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#888]">No records found in this date range for {table.title}.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
                <tr>
                  {table.headers.map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {table.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#1a1a1a]">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-4 py-2.5 text-xs text-[#D4D4D4] font-mono-num whitespace-nowrap">
                        {String(cell ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsView({ onToast }: { onToast: (msg: string, tone?: 'ok' | 'err') => void }) {
  const [owner, setOwner] = useState<{ name: string; email: string } | null>(null);
  const [form, setForm] = useState({ name: 'Gym Owner', email: 'owner@a3fitness.in', password: '' });
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    apiRequest<{ owner: { name: string; email: string } | null }>('/api/auth/owner-account')
      .then((res) => {
        if (res.owner) {
          setOwner(res.owner);
          setForm({ name: res.owner.name, email: res.owner.email, password: '' });
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ owner: { name: string; email: string } }>('/api/auth/owner-account', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setOwner(res.owner);
      setForm((f) => ({ ...f, password: '' }));
      onToast('Owner read-only credentials updated.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to update owner account.', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Access & Settings</h1>
        <p className="text-xs text-[#A0A0A0] mt-0.5">Manage the separate read-only login for the gym owner.</p>
      </div>

      <div className="rounded-xl border border-[#242424] bg-[#151515] p-6 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#B7F536] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-white">Owner Dashboard (Strictly Read-Only)</h2>
            <p className="text-xs text-[#A0A0A0] mt-1">
              {owner ? `Active owner login: ${owner.email}. ` : 'No owner login configured yet. '}
              Every write endpoint on the server rejects owner sessions with HTTP 403 Forbidden.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Owner Display Name" required>
            <input className={inputClass} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Owner Email" required>
            <input type="email" className={inputClass} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label={owner ? 'New Password (min 6 chars)' : 'Set Password (min 6 chars)'} required>
            <input type="password" minLength={6} className={inputClass} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <button type="submit" disabled={saving} className={btnPrimaryClass}>
            {saving ? 'Saving...' : owner ? 'Update Owner Credentials' : 'Create Owner Account'}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-[#242424] bg-[#151515] p-6 space-y-2">
        <h2 className="text-sm font-semibold text-white">Backend Storage</h2>
        <p className="text-xs text-[#A0A0A0] leading-relaxed">
          All member records, payments, receipts, expenses, attendance, trainers, notifications, and website edits are currently persisted server-side inside <span className="font-mono text-white">data/a3fitness-db.json</span> (outside browser storage). When you are ready to connect Supabase PostgreSQL and Storage, supply your credentials in <span className="font-mono text-white">.env</span>.
        </p>
      </div>
    </div>
  );
}
