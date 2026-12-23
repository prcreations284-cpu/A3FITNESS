import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildWhatsAppJoinUrl,
  classifyExpiringBuckets,
  computeAttendancePercentage,
  computeCountdownParts,
  computeDashboardAnalytics,
  computeMembershipStatus,
  computePaymentBalances,
  computeRemainingDays,
  getDateRange,
  sanitizePhoneForLink,
} from './calculations';
import type { EnrichedMember } from './types';

test('computeRemainingDays calculates exact day deltas across month boundaries', () => {
  assert.equal(computeRemainingDays('2026-12-22', '2026-12-22'), 0);
  assert.equal(computeRemainingDays('2026-12-25', '2026-12-22'), 3);
  assert.equal(computeRemainingDays('2026-12-19', '2026-12-22'), -3);
  assert.equal(computeRemainingDays('2027-01-01', '2026-12-30'), 2);
});

test('computeMembershipStatus covers all automatic statuses', () => {
  const today = '2026-12-22';
  assert.equal(computeMembershipStatus({ startDate: '2026-11-01', expiryDate: '2027-01-20', paused: false, cancelled: false }, today), 'Active');
  assert.equal(computeMembershipStatus({ startDate: '2026-11-01', expiryDate: '2026-12-29', paused: false, cancelled: false }, today), 'Expiring Soon');
  assert.equal(computeMembershipStatus({ startDate: '2026-11-01', expiryDate: '2026-12-22', paused: false, cancelled: false }, today), 'Expiring Soon');
  assert.equal(computeMembershipStatus({ startDate: '2026-11-01', expiryDate: '2026-12-21', paused: false, cancelled: false }, today), 'Expired');
  assert.equal(computeMembershipStatus({ startDate: '2026-12-25', expiryDate: '2027-01-24', paused: false, cancelled: false }, today), 'Upcoming');
  assert.equal(computeMembershipStatus({ startDate: '2026-11-01', expiryDate: '2027-01-20', paused: true, cancelled: false }, today), 'Paused');
  assert.equal(computeMembershipStatus({ startDate: '2026-11-01', expiryDate: '2027-01-20', paused: false, cancelled: true }, today), 'Cancelled');
});

test('computePaymentBalances never marks member paid when balance exists', () => {
  const partial = computePaymentBalances(5000, [
    { amount: 2000, status: 'Partially Paid' },
  ]);
  assert.equal(partial.amountPaid, 2000);
  assert.equal(partial.remainingBalance, 3000);
  assert.equal(partial.paymentSummaryStatus, 'Partially Paid');

  const settled = computePaymentBalances(5000, [
    { amount: 2000, status: 'Completed' },
    { amount: 3000, status: 'Completed' },
  ]);
  assert.equal(settled.amountPaid, 5000);
  assert.equal(settled.remainingBalance, 0);
  assert.equal(settled.paymentSummaryStatus, 'Paid');

  const unpaid = computePaymentBalances(5000, []);
  assert.equal(unpaid.amountPaid, 0);
  assert.equal(unpaid.remainingBalance, 5000);
  assert.equal(unpaid.paymentSummaryStatus, 'Pending');

  const refunded = computePaymentBalances(5000, [
    { amount: 5000, status: 'Completed' },
    { amount: 1500, status: 'Refunded', isRefund: true },
  ]);
  assert.equal(refunded.amountPaid, 3500);
  assert.equal(refunded.remainingBalance, 1500);
  assert.equal(refunded.paymentSummaryStatus, 'Partially Paid');
});

test('classifyExpiringBuckets separates today, tomorrow, 3d, 7d, and expired accurately', () => {
  const make = (id: string, remainingDays: number, cancelled = false, paused = false): EnrichedMember =>
    ({ id, remainingDays, cancelled, paused } as EnrichedMember);
  const buckets = classifyExpiringBuckets([
    make('a', 0),
    make('b', 1),
    make('c', 3),
    make('d', 7),
    make('e', -2),
    make('f', 0, true), // cancelled excluded
    make('g', 2, false, true), // paused excluded
  ]);
  assert.deepEqual(buckets.today.map((m) => m.id), ['a']);
  assert.deepEqual(buckets.tomorrow.map((m) => m.id), ['b']);
  assert.deepEqual(buckets.next3Days.map((m) => m.id), ['a', 'b', 'c']);
  assert.deepEqual(buckets.next7Days.map((m) => m.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(buckets.expired.map((m) => m.id), ['e']);
});

test('computeAttendancePercentage handles empty and mixed records', () => {
  assert.equal(computeAttendancePercentage([]), 0);
  assert.equal(
    computeAttendancePercentage([
      { status: 'Present' },
      { status: 'Present' },
      { status: 'Present' },
      { status: 'Absent' },
    ]),
    75,
  );
});

test('getDateRange computes presets correctly', () => {
  assert.deepEqual(getDateRange('yesterday', '2026-12-22'), {
    start: '2026-12-21',
    end: '2026-12-21',
    preset: 'yesterday',
  });
  assert.deepEqual(getDateRange('last_7_days', '2026-12-22'), {
    start: '2026-12-16',
    end: '2026-12-22',
    preset: 'last_7_days',
  });
  assert.deepEqual(getDateRange('this_month', '2026-12-22'), {
    start: '2026-12-01',
    end: '2026-12-22',
    preset: 'this_month',
  });
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('sanitizePhoneForLink formats Indian 10-digit numbers cleanly', () => {
  assert.equal(sanitizePhoneForLink('98765 43210'), '919876543210');
  assert.equal(sanitizePhoneForLink('+91-98765-43210'), '919876543210');
});

test('computeDashboardAnalytics calculates live KPIs and net profit strictly from records', () => {
  const today = '2026-12-22';
  const members = [
    {
      id: 'm1',
      planId: 'p1',
      registrationDate: today,
      status: 'Active',
      cancelled: false,
      remainingBalance: 3000,
      amountPaid: 2000,
    },
    {
      id: 'm2',
      planId: 'p1',
      registrationDate: '2026-12-01',
      status: 'Expired',
      cancelled: false,
      remainingBalance: 0,
      amountPaid: 5000,
    },
  ] as EnrichedMember[];

  const result = computeDashboardAnalytics(
    members,
    [{ id: 'p1', name: 'Quarterly', durationDays: 90, price: 5000, benefits: [], specialOffer: '', active: true, createdAt: '', updatedAt: '' }],
    [
      { id: 'pay1', receiptNumber: 'R1', memberId: 'm1', memberName: 'A', amount: 2000, paymentDate: today, paymentMethod: 'UPI', transactionId: 'T1', status: 'Partially Paid', notes: '', createdAt: '' },
      { id: 'pay2', receiptNumber: 'R2', memberId: 'm2', memberName: 'B', amount: 5000, paymentDate: '2026-12-05', paymentMethod: 'Cash', transactionId: 'T2', status: 'Completed', notes: '', createdAt: '' },
    ],
    [
      { id: 'exp1', title: 'Electricity', category: 'Electricity', amount: 1500, date: '2026-12-10', paymentMethod: 'Bank Transfer', description: '', receiptUrl: '', createdAt: '' },
    ],
    [
      { id: 'att1', memberId: 'm1', memberCode: 'A3F-1', memberName: 'A', date: today, checkInTime: '07:15', status: 'Present', createdAt: '' },
    ],
    [{ id: 't1', fullName: 'Coach', photoUrl: '', phone: '9999999999', email: 'c@a3.in', specialisation: 'Strength', joiningDate: '2025-01-01', salary: 35000, notes: '', createdAt: '' }],
    today,
    getDateRange('this_month', today),
  );

  assert.equal(result.kpis.totalMembers, 2);
  assert.equal(result.kpis.activeMembers, 1);
  assert.equal(result.kpis.alreadyExpired, 1);
  assert.equal(result.kpis.todaysRegistrations, 1);
  assert.equal(result.kpis.todaysCollections, 2000);
  assert.equal(result.kpis.monthlyRevenue, 7000);
  assert.equal(result.kpis.monthlyExpenses, 1500);
  assert.equal(result.kpis.netProfit, 5500);
  assert.equal(result.kpis.totalPendingPayments, 1);
  assert.equal(result.kpis.totalOutstandingAmount, 3000);
  assert.equal(result.kpis.todaysAttendance, 1);
});

test('buildWhatsAppJoinUrl creates encoded wa.me link with Indian country code', () => {
  assert.equal(
    buildWhatsAppJoinUrl('+918210758776', 'Hi A3FITNESS! I want to join.'),
    'https://wa.me/918210758776?text=Hi%20A3FITNESS!%20I%20want%20to%20join.',
  );
  assert.equal(buildWhatsAppJoinUrl('8210758776'), 'https://wa.me/918210758776');
});

test('computeCountdownParts splits remaining milliseconds accurately and handles expired dates', () => {
  const base = Date.parse('2026-12-23T12:00:00.000Z');
  const future = new Date(base + ((2 * 86400 + 5 * 3600 + 14 * 60 + 9) * 1000)).toISOString();
  const res = computeCountdownParts(future, base);
  assert.equal(res.expired, false);
  assert.equal(res.days, 2);
  assert.equal(res.hours, 5);
  assert.equal(res.minutes, 14);
  assert.equal(res.seconds, 9);

  const past = computeCountdownParts('2026-12-23T11:59:59.000Z', base);
  assert.equal(past.expired, true);
  assert.equal(past.totalMs, 0);

  const bad = computeCountdownParts('invalid-date', base);
  assert.equal(bad.expired, true);
});

