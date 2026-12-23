import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Calendar } from 'lucide-react';
import type { DashboardResponse, DateFilterPreset } from '../../shared/types';
import { formatINR } from '../../shared/calculations';

const PRESETS: { id: DateFilterPreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 days' },
  { id: 'last_30_days', label: 'Last 30 days' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'custom', label: 'Custom' },
];

const tooltipStyle = {
  backgroundColor: '#0E131B',
  border: '1px solid #243247',
  borderRadius: '8px',
  color: '#fff',
  fontSize: '12px',
};

export function DashboardOverview({
  data,
  loading,
  preset,
  customStart,
  customEnd,
  onPresetChange,
  onCustomChange,
  onNavigate,
}: {
  data: DashboardResponse | null;
  loading: boolean;
  preset: DateFilterPreset;
  customStart: string;
  customEnd: string;
  onPresetChange: (preset: DateFilterPreset) => void;
  onCustomChange: (start: string, end: string) => void;
  onNavigate: (section: string, filter?: string) => void;
}) {
  const kpis = data?.kpis;
  const charts = data?.charts;

  const cards = kpis
    ? [
        { label: 'Total Members', value: String(kpis.totalMembers), section: 'members', filter: 'all', tone: 'text-white' },
        { label: 'Active Members', value: String(kpis.activeMembers), section: 'members', filter: 'active', tone: 'text-[#7DD3FC]' },
        { label: 'Inactive Members', value: String(kpis.inactiveMembers), section: 'members', filter: 'inactive', tone: 'text-[#9BA9BC]' },
        { label: 'New Registrations', value: String(kpis.newRegistrations), section: 'members', filter: 'all', tone: 'text-[#7DD3FC]' },
        { label: "Today's Registrations", value: String(kpis.todaysRegistrations), section: 'members', filter: 'today', tone: 'text-[#7DD3FC]' },
        { label: 'Expiring Soon', value: String(kpis.expiringSoon), section: 'expiring', filter: 'next7', tone: 'text-[#fb923c]' },
        { label: 'Already Expired', value: String(kpis.alreadyExpired), section: 'expiring', filter: 'expired', tone: 'text-[#f87171]' },
        { label: "Today's Collections", value: formatINR(kpis.todaysCollections), section: 'payments', filter: 'today', tone: 'text-[#7DD3FC]' },
        { label: 'Monthly Revenue', value: formatINR(kpis.monthlyRevenue), section: 'payments', filter: 'month', tone: 'text-[#7DD3FC]' },
        { label: 'Pending Payments', value: String(kpis.totalPendingPayments), section: 'payments', filter: 'pending', tone: 'text-[#fb923c]' },
        { label: 'Outstanding Amount', value: formatINR(kpis.totalOutstandingAmount), section: 'payments', filter: 'pending', tone: 'text-[#f87171]' },
        { label: 'Monthly Expenses', value: formatINR(kpis.monthlyExpenses), section: 'expenses', filter: 'all', tone: 'text-white' },
        { label: 'Total Trainers', value: String(kpis.totalTrainers), section: 'trainers', filter: 'all', tone: 'text-white' },
        { label: 'Net Profit (Month)', value: formatINR(kpis.netProfit), section: 'reports', filter: 'all', tone: kpis.netProfit >= 0 ? 'text-[#7DD3FC]' : 'text-[#f87171]' },
      ]
    : [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Filter Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">Operations Overview</h1>
          {data && (
            <p className="text-xs text-[#9BA9BC] mt-0.5">
              Showing data for <span className="font-mono-num text-[#D4D4D4]">{data.range.start}</span> to{' '}
              <span className="font-mono-num text-[#D4D4D4]">{data.range.end}</span> · Timezone: Asia/Kolkata
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#1F2A3A] bg-[#0E131B] p-1">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPresetChange(p.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  preset === p.id
                    ? 'bg-[#7DD3FC] text-[#05070B]'
                    : 'text-[#9BA9BC] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2 rounded-lg border border-[#1F2A3A] bg-[#0E131B] px-2.5 py-1">
              <Calendar className="h-3.5 w-3.5 text-[#9BA9BC]" />
              <input
                type="date"
                aria-label="Custom start date"
                className="bg-transparent text-xs text-white focus:outline-none"
                value={customStart}
                onChange={(e) => onCustomChange(e.target.value, customEnd)}
              />
              <span className="text-xs text-[#666]">to</span>
              <input
                type="date"
                aria-label="Custom end date"
                className="bg-transparent text-xs text-white focus:outline-none"
                value={customEnd}
                onChange={(e) => onCustomChange(customStart, e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* 14 Clickable KPI Cards */}
      {loading && !data ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3">
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl border border-[#222] bg-[#0E131B] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3">
          {cards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.section, card.filter)}
              className="group text-left rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-4 hover:border-[#7DD3FC]/50 hover:bg-[#141B26] transition-colors cursor-pointer flex flex-col justify-between min-h-[96px]"
            >
              <div className="flex items-start justify-between gap-1">
                <span className="text-[11px] font-medium text-[#9BA9BC] leading-snug">{card.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#555] group-hover:text-[#7DD3FC] shrink-0 transition-colors" />
              </div>
              <p className={`mt-2 font-mono-num text-xl font-semibold tracking-tight ${card.tone}`}>
                {card.value}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Charts Grid */}
      {charts && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 1. Revenue vs Expenses */}
          <div className="lg:col-span-8 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">Revenue vs Expenses (6 Months)</h2>
                <p className="text-xs text-[#9BA9BC]">Monthly collections, operating expenses, and net profit</p>
              </div>
              {kpis && (
                <div className="text-right">
                  <p className="text-[11px] text-[#9BA9BC]">This Month Net Profit</p>
                  <p className={`font-mono-num text-sm font-semibold ${kpis.netProfit >= 0 ? 'text-[#7DD3FC]' : 'text-[#f87171]'}`}>
                    {formatINR(kpis.netProfit)}
                  </p>
                </div>
              )}
            </div>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.monthlyRevenue} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2A3A" vertical={false} />
                  <XAxis dataKey="month" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatINR(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="revenue" name="Revenue" fill="#7DD3FC" radius={[4, 4, 0, 0]} animationDuration={250} />
                  <Bar dataKey="expenses" name="Expenses" fill="#475569" radius={[4, 4, 0, 0]} animationDuration={250} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Active vs Expired */}
          <div className="lg:col-span-4 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-white">Active vs Expired Members</h2>
              <p className="text-xs text-[#9BA9BC]">Automatic status distribution</p>
            </div>
            {charts.activeVsExpired.length === 0 ? (
              <div className="flex h-[270px] flex-col items-center justify-center">
                <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[14px] border-[#1A2434]">
                  <span className="font-mono-num text-2xl font-bold text-white">{kpis?.totalMembers ?? 0}</span>
                  <span className="text-[10px] text-[#9BA9BC]">Total Members</span>
                </div>
                <p className="mt-4 text-xs text-[#777]">No members added yet.</p>
              </div>
            ) : (
              <div className="relative h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.activeVsExpired}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {charts.activeVsExpired.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} stroke="#0E131B" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
                {kpis && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-9">
                    <span className="font-mono-num text-2xl font-bold text-white">{kpis.totalMembers}</span>
                    <span className="text-[10px] text-[#9BA9BC]">Total Members</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Daily Collections */}
          <div className="lg:col-span-6 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-white">Daily Collections</h2>
              <p className="text-xs text-[#9BA9BC]">Payments recorded per day in selected range</p>
            </div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.dailyCollections}>
                  <defs>
                    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7DD3FC" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#7DD3FC" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2A3A" vertical={false} />
                  <XAxis dataKey="date" stroke="#8898AA" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#8898AA" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatINR(Number(val))} />
                  <Area type="monotone" dataKey="amount" name="Collected" stroke="#7DD3FC" fill="url(#skyGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. New Member Registrations Trend */}
          <div className="lg:col-span-6 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-white">New Member Registrations</h2>
              <p className="text-xs text-[#9BA9BC]">Sign-ups recorded across the selected period</p>
            </div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.newRegistrationsTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2A3A" vertical={false} />
                  <XAxis dataKey="date" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="count" name="Registrations" stroke="#7DD3FC" strokeWidth={2} dot={{ r: 3, fill: '#7DD3FC' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 5. Monthly Revenue Trend */}
          <div className="lg:col-span-4 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-white">Monthly Revenue Trend</h2>
              <p className="text-xs text-[#9BA9BC]">Total net payments per month</p>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.monthlyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2A3A" vertical={false} />
                  <XAxis dataKey="month" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatINR(Number(val))} />
                  <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#7DD3FC" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 6. Membership Plan Popularity */}
          <div className="lg:col-span-4 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-white">Membership Plan Popularity</h2>
              <p className="text-xs text-[#9BA9BC]">Members enrolled per plan</p>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.planPopularity} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F2A3A" horizontal={false} />
                  <XAxis type="number" stroke="#888" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="plan" stroke="#ccc" fontSize={10} width={96} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="members" name="Members" fill="#7DD3FC" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 7. Monthly Expenses Breakdown */}
          <div className="lg:col-span-4 rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-white">Expenses by Category</h2>
              <p className="text-xs text-[#9BA9BC]">Spending in selected date range</p>
            </div>
            {charts.expensesByCategory.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-xs text-[#777]">
                No expenses recorded in this range.
              </div>
            ) : (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.expensesByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F2A3A" vertical={false} />
                    <XAxis dataKey="category" stroke="#888" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatINR(Number(val))} />
                    <Bar dataKey="amount" name="Amount" fill="#fb923c" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
