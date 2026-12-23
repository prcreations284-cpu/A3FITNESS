import type {
  AttendanceRecord,
  CommunicationNote,
  DashboardCharts,
  DashboardKPIs,
  DateFilterPreset,
  EnrichedMember,
  Expense,
  Member,
  MembershipPlan,
  MembershipStatus,
  Payment,
  PaymentDashboardSummary,
  Trainer,
} from './types';

export const APP_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns YYYY-MM-DD in Asia/Kolkata timezone.
 */
export function getISTDateString(input: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(input);
}

/**
 * Returns HH:mm (24-hour) in Asia/Kolkata timezone.
 */
export function getISTTimeString(input: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(input);
}

/**
 * Parse a YYYY-MM-DD string into UTC midnight milliseconds so day math never drifts by DST or timezone.
 */
export function parseDateUTC(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y || 1970, (m || 1) - 1, d || 1);
}

export function addDays(dateStr: string, days: number): string {
  const ms = parseDateUTC(dateStr) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  return Math.round((parseDateUTC(toDateStr) - parseDateUTC(fromDateStr)) / 86_400_000);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const dt = new Date(parseDateUTC(dateStr));
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function sanitizePhoneForLink(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppJoinUrl(phone: string, message?: string): string {
  const clean = sanitizePhoneForLink(phone || '+918210758776');
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${clean}${text}`;
}

export function computeCountdownParts(
  targetIsoDate: string,
  nowMs: number = Date.now(),
): {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
} {
  const targetMs = Date.parse(targetIsoDate);
  if (!Number.isFinite(targetMs)) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 };
  }
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { expired: false, days, hours, minutes, seconds, totalMs: diff };
}

export function getDateRange(
  preset: DateFilterPreset,
  todayStr: string,
  customStart?: string,
  customEnd?: string,
): { start: string; end: string; preset: DateFilterPreset } {
  const [year, month] = todayStr.split('-').map(Number);
  switch (preset) {
    case 'today':
      return { start: todayStr, end: todayStr, preset };
    case 'yesterday': {
      const y = addDays(todayStr, -1);
      return { start: y, end: y, preset };
    }
    case 'last_7_days':
      return { start: addDays(todayStr, -6), end: todayStr, preset };
    case 'last_30_days':
      return { start: addDays(todayStr, -29), end: todayStr, preset };
    case 'this_month': {
      const start = `${year}-${String(month).padStart(2, '0')}-01`;
      return { start, end: todayStr, preset };
    }
    case 'last_month': {
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonth = month === 1 ? 12 : month - 1;
      const start = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
      const end = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      return { start, end, preset };
    }
    case 'custom': {
      const start = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : addDays(todayStr, -29);
      const end = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : todayStr;
      return start <= end ? { start, end, preset } : { start: end, end: start, preset };
    }
    default:
      return { start: `${year}-${String(month).padStart(2, '0')}-01`, end: todayStr, preset: 'this_month' };
  }
}

export function computeRemainingDays(expiryDate: string, todayStr: string): number {
  if (!expiryDate) return 0;
  return diffDays(todayStr, expiryDate);
}

export function computeMembershipStatus(
  member: Pick<Member, 'startDate' | 'expiryDate' | 'paused' | 'cancelled'>,
  todayStr: string,
): MembershipStatus {
  if (member.cancelled) return 'Cancelled';
  if (member.paused) return 'Paused';
  if (member.startDate > todayStr) return 'Upcoming';
  const remaining = computeRemainingDays(member.expiryDate, todayStr);
  if (remaining < 0) return 'Expired';
  if (remaining <= 7) return 'Expiring Soon';
  return 'Active';
}

export function computePaymentBalances(
  totalFee: number,
  payments: Pick<Payment, 'amount' | 'status' | 'isRefund'>[],
): {
  amountPaid: number;
  remainingBalance: number;
  paymentSummaryStatus: 'Paid' | 'Partially Paid' | 'Pending';
} {
  const safeTotal = Math.max(0, Number(totalFee) || 0);
  const netPaid = payments.reduce((sum, p) => {
    const amt = Math.max(0, Number(p.amount) || 0);
    if (p.isRefund || p.status === 'Refunded') return sum - amt;
    if (p.status === 'Pending') return sum;
    return sum + amt;
  }, 0);
  const amountPaid = Math.max(0, Math.round(netPaid));
  const remainingBalance = Math.max(0, Math.round(safeTotal - amountPaid));

  // Strict rule: never mark a member as fully paid when an outstanding balance exists.
  let paymentSummaryStatus: 'Paid' | 'Partially Paid' | 'Pending';
  if (safeTotal > 0 && remainingBalance === 0) {
    paymentSummaryStatus = 'Paid';
  } else if (safeTotal === 0 && amountPaid >= 0) {
    paymentSummaryStatus = 'Paid';
  } else if (amountPaid > 0 && remainingBalance > 0) {
    paymentSummaryStatus = 'Partially Paid';
  } else {
    paymentSummaryStatus = 'Pending';
  }

  return { amountPaid, remainingBalance, paymentSummaryStatus };
}

export function computeAttendancePercentage(
  records: Pick<AttendanceRecord, 'status'>[],
): number {
  if (records.length === 0) return 0;
  const present = records.filter((r) => r.status === 'Present').length;
  return Math.round((present / records.length) * 100);
}

export function enrichMembers(
  members: Member[],
  plans: MembershipPlan[],
  trainers: Trainer[],
  payments: Payment[],
  attendance: AttendanceRecord[],
  communications: CommunicationNote[],
  todayStr: string,
): EnrichedMember[] {
  const planMap = new Map(plans.map((p) => [p.id, p]));
  const trainerMap = new Map(trainers.map((t) => [t.id, t]));

  const paymentsByMember = new Map<string, Payment[]>();
  for (const p of payments) {
    const list = paymentsByMember.get(p.memberId) ?? [];
    list.push(p);
    paymentsByMember.set(p.memberId, list);
  }

  const attendanceByMember = new Map<string, AttendanceRecord[]>();
  for (const a of attendance) {
    if (a.status !== 'Present') continue;
    const list = attendanceByMember.get(a.memberId) ?? [];
    list.push(a);
    attendanceByMember.set(a.memberId, list);
  }

  const commByMember = new Map<string, string>();
  for (const c of communications) {
    const prev = commByMember.get(c.memberId);
    if (!prev || c.date > prev) commByMember.set(c.memberId, c.date);
  }

  return members.map((m) => {
    const memberPayments = paymentsByMember.get(m.id) ?? [];
    const { amountPaid, remainingBalance, paymentSummaryStatus } = computePaymentBalances(
      m.totalFee,
      memberPayments,
    );
    const presentRecords = attendanceByMember.get(m.id) ?? [];
    const lastAttendanceDate = presentRecords.reduce<string | null>(
      (latest, r) => (!latest || r.date > latest ? r.date : latest),
      null,
    );
    return {
      ...m,
      planName: planMap.get(m.planId)?.name ?? 'Unassigned Plan',
      trainerName: m.assignedTrainerId ? (trainerMap.get(m.assignedTrainerId)?.fullName ?? 'Unassigned') : 'Unassigned',
      remainingDays: computeRemainingDays(m.expiryDate, todayStr),
      status: computeMembershipStatus(m, todayStr),
      amountPaid,
      remainingBalance,
      paymentSummaryStatus,
      lastAttendanceDate,
      attendanceCount: presentRecords.length,
      lastCommunicationDate: commByMember.get(m.id) ?? null,
    };
  });
}

export function classifyExpiringBuckets(enriched: EnrichedMember[]) {
  const activeOrExpiring = enriched.filter((m) => !m.cancelled && !m.paused);
  return {
    today: activeOrExpiring.filter((m) => m.remainingDays === 0),
    tomorrow: activeOrExpiring.filter((m) => m.remainingDays === 1),
    next3Days: activeOrExpiring.filter((m) => m.remainingDays >= 0 && m.remainingDays <= 3),
    next7Days: activeOrExpiring.filter((m) => m.remainingDays >= 0 && m.remainingDays <= 7),
    expired: activeOrExpiring.filter((m) => m.remainingDays < 0),
  };
}

export function computePaymentDashboardSummary(
  payments: Payment[],
  expenses: Expense[],
  enrichedMembers: EnrichedMember[],
  todayStr: string,
): PaymentDashboardSummary {
  const yesterdayStr = addDays(todayStr, -1);
  const weekStartStr = addDays(todayStr, -6);
  const monthPrefix = getMonthKey(todayStr);

  const signedNet = (p: Payment) => {
    if (p.status === 'Pending') return 0;
    return p.isRefund || p.status === 'Refunded' ? -Math.abs(p.amount) : p.amount;
  };

  let todaysCollection = 0;
  let yesterdaysCollection = 0;
  let thisWeeksCollection = 0;
  let thisMonthsCollection = 0;
  let totalRevenue = 0;
  let advancePayments = 0;
  let refunds = 0;

  for (const p of payments) {
    const val = signedNet(p);
    totalRevenue += val;
    if (p.paymentDate === todayStr && val > 0) todaysCollection += val;
    if (p.paymentDate === yesterdayStr && val > 0) yesterdaysCollection += val;
    if (p.paymentDate >= weekStartStr && p.paymentDate <= todayStr && val > 0) thisWeeksCollection += val;
    if (p.paymentDate.startsWith(monthPrefix) && val > 0) thisMonthsCollection += val;
    if (p.isAdvance && p.status !== 'Refunded') advancePayments += p.amount;
    if (p.isRefund || p.status === 'Refunded') refunds += Math.abs(p.amount);
  }

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const pendingMembers = enrichedMembers.filter((m) => !m.cancelled && m.remainingBalance > 0);
  const totalOutstandingAmount = pendingMembers.reduce((s, m) => s + m.remainingBalance, 0);

  return {
    todaysCollection: Math.round(todaysCollection),
    yesterdaysCollection: Math.round(yesterdaysCollection),
    thisWeeksCollection: Math.round(thisWeeksCollection),
    thisMonthsCollection: Math.round(thisMonthsCollection),
    totalRevenue: Math.round(totalRevenue),
    pendingPaymentsCount: pendingMembers.length,
    totalOutstandingAmount: Math.round(totalOutstandingAmount),
    advancePayments: Math.round(advancePayments),
    refunds: Math.round(refunds),
    totalExpenses: Math.round(totalExpenses),
    netRevenue: Math.round(totalRevenue - totalExpenses),
  };
}

export function computeDashboardAnalytics(
  enriched: EnrichedMember[],
  plans: MembershipPlan[],
  payments: Payment[],
  expenses: Expense[],
  attendance: AttendanceRecord[],
  trainers: Trainer[],
  todayStr: string,
  range: { start: string; end: string; preset: DateFilterPreset },
): { kpis: DashboardKPIs; charts: DashboardCharts } {
  const monthPrefix = getMonthKey(todayStr);

  const activeMembers = enriched.filter((m) => m.status === 'Active' || m.status === 'Expiring Soon').length;
  const expiringSoon = enriched.filter((m) => m.status === 'Expiring Soon').length;
  const alreadyExpired = enriched.filter((m) => m.status === 'Expired').length;
  const inactiveMembers = enriched.filter(
    (m) => m.status === 'Expired' || m.status === 'Paused' || m.status === 'Cancelled',
  ).length;
  const todaysRegistrations = enriched.filter((m) => m.registrationDate === todayStr).length;
  const newRegistrations = enriched.filter(
    (m) => m.registrationDate >= range.start && m.registrationDate <= range.end,
  ).length;

  const netPaymentValue = (p: Payment) => {
    if (p.status === 'Pending') return 0;
    return p.isRefund || p.status === 'Refunded' ? -Math.abs(p.amount) : p.amount;
  };

  const todaysCollections = payments
    .filter((p) => p.paymentDate === todayStr && netPaymentValue(p) > 0)
    .reduce((sum, p) => sum + netPaymentValue(p), 0);

  const monthlyRevenue = payments
    .filter((p) => p.paymentDate.startsWith(monthPrefix))
    .reduce((sum, p) => sum + netPaymentValue(p), 0);

  const rangeCollections = payments
    .filter((p) => p.paymentDate >= range.start && p.paymentDate <= range.end)
    .reduce((sum, p) => sum + netPaymentValue(p), 0);

  const monthlyExpenses = expenses
    .filter((e) => e.date.startsWith(monthPrefix))
    .reduce((sum, e) => sum + e.amount, 0);

  const rangeExpenses = expenses
    .filter((e) => e.date >= range.start && e.date <= range.end)
    .reduce((sum, e) => sum + e.amount, 0);

  const membersWithPending = enriched.filter((m) => !m.cancelled && m.remainingBalance > 0);
  const totalPendingPayments = membersWithPending.length;
  const totalOutstandingAmount = membersWithPending.reduce((sum, m) => sum + m.remainingBalance, 0);

  const todaysAttendance = attendance.filter((a) => a.date === todayStr && a.status === 'Present').length;

  const kpis: DashboardKPIs = {
    totalMembers: enriched.length,
    activeMembers,
    inactiveMembers,
    newRegistrations,
    todaysRegistrations,
    expiringSoon,
    alreadyExpired,
    todaysCollections: Math.round(todaysCollections),
    monthlyRevenue: Math.round(monthlyRevenue),
    totalPendingPayments,
    totalOutstandingAmount: Math.round(totalOutstandingAmount),
    monthlyExpenses: Math.round(monthlyExpenses),
    totalTrainers: trainers.length,
    todaysAttendance,
    netProfit: Math.round(monthlyRevenue - monthlyExpenses),
    rangeCollections: Math.round(rangeCollections),
    rangeExpenses: Math.round(rangeExpenses),
  };

  // Monthly revenue vs expenses (last 6 months ending this month)
  const [curYear, curMonth] = todayStr.split('-').map(Number);
  const monthlySeries: { month: string; revenue: number; expenses: number; profit: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(curYear, curMonth - 1 - i, 1));
    const key = dt.toISOString().slice(0, 7);
    const rev = payments
      .filter((p) => p.paymentDate.startsWith(key))
      .reduce((sum, p) => sum + netPaymentValue(p), 0);
    const exp = expenses
      .filter((e) => e.date.startsWith(key))
      .reduce((sum, e) => sum + e.amount, 0);
    monthlySeries.push({
      month: getMonthLabel(key),
      revenue: Math.round(rev),
      expenses: Math.round(exp),
      profit: Math.round(rev - exp),
    });
  }

  // Daily collections & registrations across selected range (capped cleanly to last 14 days for readability if range > 31 days)
  const daySpan = Math.min(31, Math.max(7, diffDays(range.start, range.end) + 1));
  const chartStart = diffDays(range.start, range.end) + 1 > 31 ? addDays(range.end, -30) : range.start;
  const dailyCollections: { date: string; amount: number }[] = [];
  const newRegistrationsTrend: { date: string; count: number }[] = [];
  const actualDays = Math.min(daySpan, diffDays(chartStart, range.end) + 1);
  for (let i = 0; i < actualDays; i++) {
    const d = addDays(chartStart, i);
    const label = d.slice(5); // MM-DD
    const amt = payments
      .filter((p) => p.paymentDate === d && netPaymentValue(p) > 0)
      .reduce((sum, p) => sum + netPaymentValue(p), 0);
    const count = enriched.filter((m) => m.registrationDate === d).length;
    dailyCollections.push({ date: label, amount: Math.round(amt) });
    newRegistrationsTrend.push({ date: label, count });
  }

  const activeVsExpired = [
    { name: 'Active', value: enriched.filter((m) => m.status === 'Active').length, color: '#7DD3FC' },
    { name: 'Expiring Soon', value: expiringSoon, color: '#F97316' },
    { name: 'Expired', value: alreadyExpired, color: '#EF4444' },
    {
      name: 'Paused / Cancelled',
      value: enriched.filter((m) => m.status === 'Paused' || m.status === 'Cancelled').length,
      color: '#525252',
    },
  ].filter((x) => x.value > 0);

  const planPopularity = plans.map((plan) => {
    const membersOnPlan = enriched.filter((m) => m.planId === plan.id);
    const revenue = membersOnPlan.reduce((sum, m) => sum + m.amountPaid, 0);
    return {
      plan: plan.name,
      members: membersOnPlan.length,
      revenue: Math.round(revenue),
    };
  });

  const categoryTotals = new Map<string, number>();
  for (const e of expenses) {
    if (e.date >= range.start && e.date <= range.end) {
      categoryTotals.set(e.category, (categoryTotals.get(e.category) ?? 0) + e.amount);
    }
  }
  const expensesByCategory = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({ category, amount: Math.round(amount) }))
    .sort((a, b) => b.amount - a.amount);

  return {
    kpis,
    charts: {
      monthlyRevenue: monthlySeries,
      dailyCollections,
      newRegistrationsTrend,
      activeVsExpired,
      planPopularity,
      expensesByCategory,
    },
  };
}
