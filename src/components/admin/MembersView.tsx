import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import type {
  ActivityLog,
  AttendanceRecord,
  CommunicationNote,
  EnrichedMember,
  MembershipPlan,
  Payment,
  PaymentMethod,
  SubscriptionHistoryEntry,
  Trainer,
  WeightRecord,
} from '../../shared/types';
import { addDays, formatDisplayDate, formatINR, getISTDateString } from '../../shared/calculations';
import { apiRequest, uploadImageFile } from '../../client/api';
import { downloadPaymentReceiptPDF } from '../../client/exports';
import {
  Avatar,
  btnPrimaryClass,
  btnSecondaryClass,
  CopyPhoneButton,
  EmptyState,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui';

interface MemberProfilePayload {
  member: EnrichedMember;
  payments: Payment[];
  attendance: AttendanceRecord[];
  attendanceStats: { total: number; present: number; absent: number; percentage: number; lastVisit: string | null };
  weightRecords: WeightRecord[];
  communications: CommunicationNote[];
  subscriptionHistory: SubscriptionHistoryEntry[];
  activityLogs: ActivityLog[];
}

export function MembersView({
  members,
  plans,
  trainers,
  readOnly,
  initialFilter = 'all',
  selectedMemberId,
  prefillEnquiry,
  onClearPrefill,
  onSelectMember,
  onRefresh,
  onToast,
}: {
  members: EnrichedMember[];
  plans: MembershipPlan[];
  trainers: Trainer[];
  readOnly: boolean;
  initialFilter?: string;
  selectedMemberId: string | null;
  prefillEnquiry?: {
    id: string;
    fullName: string;
    phone: string;
    age: number;
    gender: 'Male' | 'Female' | 'Other';
    heightCm: number;
    weightKg: number;
    fitnessGoal: string;
    occupation: string;
    preferredPlanId: string;
    address: string;
    additionalInfo: string;
  } | null;
  onClearPrefill?: () => void;
  onSelectMember: (id: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const today = getISTDateString();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter);
  const [showAdd, setShowAdd] = useState(Boolean(prefillEnquiry));
  const [profile, setProfile] = useState<MemberProfilePayload | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [weightNote, setWeightNote] = useState('');
  const [uploading, setUploading] = useState(false);

  const defaultPlan = plans.find((p) => p.id === prefillEnquiry?.preferredPlanId) || plans[0];

  const [newForm, setNewForm] = useState(() => ({
    fullName: prefillEnquiry?.fullName || '',
    photoUrl: '',
    phone: prefillEnquiry?.phone || '',
    email: '',
    dateOfBirth: '',
    age: prefillEnquiry ? String(prefillEnquiry.age) : '',
    gender: (prefillEnquiry?.gender || 'Male') as 'Male' | 'Female' | 'Other',
    heightCm: prefillEnquiry ? String(prefillEnquiry.heightCm) : '',
    weightKg: prefillEnquiry ? String(prefillEnquiry.weightKg) : '',
    occupation: prefillEnquiry?.occupation || '',
    address: prefillEnquiry?.address || '',
    emergencyContact: '',
    fitnessGoal: prefillEnquiry?.fitnessGoal || 'Build Strength & Fitness',
    medicalNotes: '',
    planId: defaultPlan?.id || '',
    startDate: today,
    expiryDate: defaultPlan ? addDays(today, defaultPlan.durationDays) : addDays(today, 30),
    totalFee: defaultPlan ? String(defaultPlan.price) : '0',
    amountPaid: defaultPlan ? String(defaultPlan.price) : '0',
    paymentMethod: 'UPI' as PaymentMethod,
    transactionId: '',
    assignedTrainerId: trainers[0]?.id || '',
    notes: prefillEnquiry?.additionalInfo || '',
    enquiryId: prefillEnquiry?.id,
  }));

  const [editForm, setEditForm] = useState<any>({});
  const [subForm, setSubForm] = useState({
    action: 'Renewed' as 'Renewed' | 'Upgraded' | 'Downgraded' | 'Extended' | 'Paused' | 'Resumed' | 'Cancelled',
    planId: defaultPlan?.id || '',
    extendDays: '14',
    additionalFee: '',
    notes: '',
  });
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentDate: today,
    paymentMethod: 'UPI' as PaymentMethod,
    transactionId: '',
    notes: '',
  });

  // Load selected member profile
  React.useEffect(() => {
    setStatusFilter(initialFilter);
  }, [initialFilter]);

  React.useEffect(() => {
    if (prefillEnquiry) {
      const p = plans.find((x) => x.id === prefillEnquiry.preferredPlanId) || plans[0];
      setNewForm({
        fullName: prefillEnquiry.fullName,
        photoUrl: '',
        phone: prefillEnquiry.phone,
        email: '',
        dateOfBirth: '',
        age: String(prefillEnquiry.age),
        gender: prefillEnquiry.gender,
        heightCm: String(prefillEnquiry.heightCm),
        weightKg: String(prefillEnquiry.weightKg),
        occupation: prefillEnquiry.occupation,
        address: prefillEnquiry.address,
        emergencyContact: '',
        fitnessGoal: prefillEnquiry.fitnessGoal,
        medicalNotes: '',
        planId: p?.id || '',
        startDate: today,
        expiryDate: p ? addDays(today, p.durationDays) : addDays(today, 30),
        totalFee: p ? String(p.price) : '0',
        amountPaid: '',
        paymentMethod: 'UPI',
        transactionId: '',
        assignedTrainerId: trainers[0]?.id || '',
        notes: prefillEnquiry.additionalInfo,
        enquiryId: prefillEnquiry.id,
      });
      setShowAdd(true);
    }
  }, [prefillEnquiry, plans, trainers, today]);

  const loadProfile = React.useCallback(async (id: string) => {
    setProfileLoading(true);
    try {
      const data = await apiRequest<MemberProfilePayload>(`/api/members/${id}`);
      setProfile(data);
    } catch (err: any) {
      onToast(err?.message || 'Unable to load member profile.', 'err');
    } finally {
      setProfileLoading(false);
    }
  }, [onToast]);

  React.useEffect(() => {
    if (selectedMemberId) {
      loadProfile(selectedMemberId);
    } else {
      setProfile(null);
    }
  }, [selectedMemberId, loadProfile]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter === 'active' && m.status !== 'Active' && m.status !== 'Expiring Soon') return false;
      if (statusFilter === 'inactive' && m.status !== 'Expired' && m.status !== 'Paused' && m.status !== 'Cancelled') return false;
      if (statusFilter === 'expiring' && m.status !== 'Expiring Soon') return false;
      if (statusFilter === 'expired' && m.status !== 'Expired') return false;
      if (statusFilter === 'pending' && m.remainingBalance <= 0) return false;
      if (statusFilter === 'today' && m.registrationDate !== today) return false;
      if (q) {
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.phone.toLowerCase().includes(q) ||
          m.memberCode.toLowerCase().includes(q) ||
          m.planName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [members, search, statusFilter, today]);

  const handlePlanChangeInAdd = (planId: string, startDate: string) => {
    const plan = plans.find((p) => p.id === planId);
    setNewForm((prev) => ({
      ...prev,
      planId,
      startDate,
      expiryDate: plan ? addDays(startDate, plan.durationDays) : prev.expiryDate,
      totalFee: plan ? String(plan.price) : prev.totalFee,
    }));
  };

  const handlePhotoUpload = async (file: File | undefined, target: 'new' | 'edit') => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      if (target === 'new') setNewForm((p) => ({ ...p, photoUrl: url }));
      else setEditForm((p: any) => ({ ...p, photoUrl: url }));
      onToast('Photograph uploaded.');
    } catch (err: any) {
      onToast(err?.message || 'Upload failed.', 'err');
    } finally {
      setUploading(false);
    }
  };

  const submitNewMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ member: EnrichedMember }>('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          ...newForm,
          age: Number(newForm.age),
          heightCm: Number(newForm.heightCm || 0),
          weightKg: Number(newForm.weightKg || 0),
          totalFee: Number(newForm.totalFee || 0),
          amountPaid: Number(newForm.amountPaid || 0),
          assignedTrainerId: newForm.assignedTrainerId || null,
        }),
      });
      setShowAdd(false);
      onClearPrefill?.();
      await onRefresh();
      onToast(`Registered ${res.member.fullName} (${res.member.memberCode}).`);
      onSelectMember(res.member.id);
    } catch (err: any) {
      onToast(err?.message || 'Failed to add member.', 'err');
    }
  };

  const submitEditMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await apiRequest(`/api/members/${profile.member.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...editForm,
          age: Number(editForm.age),
          heightCm: Number(editForm.heightCm || 0),
          weightKg: Number(editForm.weightKg || 0),
          assignedTrainerId: editForm.assignedTrainerId || null,
        }),
      });
      setEditOpen(false);
      await onRefresh();
      await loadProfile(profile.member.id);
      onToast('Member profile updated.');
    } catch (err: any) {
      onToast(err?.message || 'Failed to update member.', 'err');
    }
  };

  const submitSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await apiRequest(`/api/members/${profile.member.id}/subscription`, {
        method: 'POST',
        body: JSON.stringify({
          action: subForm.action,
          planId: subForm.planId || profile.member.planId,
          extendDays: Number(subForm.extendDays || 7),
          additionalFee: subForm.additionalFee !== '' ? Number(subForm.additionalFee) : undefined,
          notes: subForm.notes,
        }),
      });
      setSubModalOpen(false);
      await onRefresh();
      await loadProfile(profile.member.id);
      onToast(`Subscription ${subForm.action.toLowerCase()}.`);
    } catch (err: any) {
      onToast(err?.message || 'Failed to update subscription.', 'err');
    }
  };

  const submitQuickPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      const res = await apiRequest<{ balances: { remainingBalance: number } }>('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          memberId: profile.member.id,
          amount: Number(payForm.amount),
          paymentDate: payForm.paymentDate,
          paymentMethod: payForm.paymentMethod,
          transactionId: payForm.transactionId,
          notes: payForm.notes,
        }),
      });
      setPayModalOpen(false);
      setPayForm({ amount: '', paymentDate: today, paymentMethod: 'UPI', transactionId: '', notes: '' });
      await onRefresh();
      await loadProfile(profile.member.id);
      onToast(
        res.balances.remainingBalance > 0
          ? `Partial payment recorded. Remaining: ${formatINR(res.balances.remainingBalance)}.`
          : 'Payment completed. Balance cleared.',
      );
    } catch (err: any) {
      onToast(err?.message || 'Unable to record payment.', 'err');
    }
  };

  const submitWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !weightInput) return;
    try {
      await apiRequest(`/api/members/${profile.member.id}/weights`, {
        method: 'POST',
        body: JSON.stringify({ weightKg: Number(weightInput), notes: weightNote }),
      });
      setWeightInput('');
      setWeightNote('');
      await onRefresh();
      await loadProfile(profile.member.id);
      onToast('Weight progress saved.');
    } catch (err: any) {
      onToast(err?.message || 'Failed to save weight.', 'err');
    }
  };

  const handleDeleteMember = async () => {
    if (!profile) return;
    if (!window.confirm(`Delete ${profile.member.fullName} (${profile.member.memberCode})? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/members/${profile.member.id}`, { method: 'DELETE' });
      onSelectMember(null);
      await onRefresh();
      onToast('Member removed.');
    } catch (err: any) {
      onToast(err?.message || 'Failed to delete member.', 'err');
    }
  };

  // ==================== INDIVIDUAL MEMBER PROFILE VIEW ====================
  if (selectedMemberId) {
    if (profileLoading || !profile) {
      return (
        <div className="space-y-4 animate-fade-in">
          <button type="button" onClick={() => onSelectMember(null)} className={btnSecondaryClass}>
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Members</span>
          </button>
          <div className="h-64 rounded-xl border border-[#242424] bg-[#151515] animate-pulse" />
        </div>
      );
    }

    const m = profile.member;
    const firstWeight = profile.weightRecords[0]?.weightKg;
    const weightDelta = firstWeight !== undefined ? Number((m.weightKg - firstWeight).toFixed(1)) : 0;

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => onSelectMember(null)} className={btnSecondaryClass}>
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Members</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <CopyPhoneButton phone={m.phone} />
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditForm({
                      fullName: m.fullName,
                      photoUrl: m.photoUrl,
                      phone: m.phone,
                      email: m.email,
                      dateOfBirth: m.dateOfBirth,
                      age: String(m.age),
                      gender: m.gender,
                      heightCm: String(m.heightCm),
                      weightKg: String(m.weightKg),
                      occupation: m.occupation,
                      address: m.address,
                      emergencyContact: m.emergencyContact,
                      fitnessGoal: m.fitnessGoal,
                      medicalNotes: m.medicalNotes,
                      assignedTrainerId: m.assignedTrainerId || '',
                      notes: m.notes,
                    });
                    setEditOpen(true);
                  }}
                  className={btnSecondaryClass}
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubForm({ action: 'Renewed', planId: m.planId, extendDays: '14', additionalFee: '', notes: '' });
                    setSubModalOpen(true);
                  }}
                  className={btnSecondaryClass}
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Manage Plan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPayForm({ amount: m.remainingBalance > 0 ? String(m.remainingBalance) : '', paymentDate: today, paymentMethod: 'UPI', transactionId: '', notes: '' });
                    setPayModalOpen(true);
                  }}
                  className={btnPrimaryClass}
                >
                  <Plus className="h-4 w-4" />
                  <span>Record Payment</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMember}
                  aria-label="Delete member"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-red-400 hover:bg-red-500/20 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Profile Header */}
        <div className="rounded-xl border border-[#242424] bg-[#151515] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <Avatar name={m.fullName} src={m.photoUrl} size="xl" />
            <div>
              <p className="text-xs text-[#A0A0A0]">
                <span className="font-mono-num text-[#B7F536]">{m.memberCode}</span> · <StatusText status={m.status} /> · {m.planName}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-white">{m.fullName}</h1>
              <p className="mt-1 text-sm text-[#A0A0A0]">
                <span className="font-mono-num text-white">{m.phone}</span>
                {m.email ? ` · ${m.email}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 border-t md:border-t-0 md:border-l border-[#242424] pt-4 md:pt-0 md:pl-6">
            <div>
              <p className="text-xs text-[#A0A0A0]">Total Fee</p>
              <p className="font-mono-num text-lg font-semibold text-white">{formatINR(m.totalFee)}</p>
            </div>
            <div>
              <p className="text-xs text-[#A0A0A0]">Paid</p>
              <p className="font-mono-num text-lg font-semibold text-[#4ade80]">{formatINR(m.amountPaid)}</p>
            </div>
            <div>
              <p className="text-xs text-[#A0A0A0]">Balance</p>
              <p className={`font-mono-num text-lg font-semibold ${m.remainingBalance > 0 ? 'text-[#f87171]' : 'text-[#4ade80]'}`}>
                {formatINR(m.remainingBalance)}
              </p>
              <StatusText status={m.paymentSummaryStatus} />
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-[#242424] bg-[#151515] p-5">
            <h2 className="text-sm font-semibold text-white mb-4">Personal Information</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-xs text-[#A0A0A0]">Age / Gender</dt><dd className="text-white">{m.age} yrs · {m.gender}</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Height / Weight</dt><dd className="font-mono-num text-white">{m.heightCm} cm · {m.weightKg} kg</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Occupation</dt><dd className="text-white">{m.occupation || '—'}</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Fitness Goal</dt><dd className="text-white">{m.fitnessGoal || '—'}</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Emergency Contact</dt><dd className="text-white">{m.emergencyContact || '—'}</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Assigned Trainer</dt><dd className="text-white">{m.trainerName}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-[#A0A0A0]">Address</dt><dd className="text-white">{m.address || '—'}</dd></div>
              {m.medicalNotes && (
                <div className="col-span-2">
                  <dt className="text-xs text-[#A0A0A0]">Medical Notes</dt>
                  <dd className={/^(none|n\/a|-)$/i.test(m.medicalNotes.trim()) ? 'text-[#A0A0A0]' : 'text-[#fb923c]'}>
                    {m.medicalNotes}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-xl border border-[#242424] bg-[#151515] p-5">
            <h2 className="text-sm font-semibold text-white mb-4">Membership & Attendance Summary</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-xs text-[#A0A0A0]">Registration Date</dt><dd className="font-mono-num text-white">{formatDisplayDate(m.registrationDate)}</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Start Date</dt><dd className="font-mono-num text-white">{formatDisplayDate(m.startDate)}</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Expiry Date</dt><dd className="font-mono-num text-white">{formatDisplayDate(m.expiryDate)}</dd></div>
              <div>
                <dt className="text-xs text-[#A0A0A0]">Remaining Days</dt>
                <dd className={`font-mono-num font-semibold ${m.remainingDays < 0 ? 'text-[#f87171]' : m.remainingDays <= 7 ? 'text-[#fb923c]' : 'text-[#4ade80]'}`}>
                  {m.remainingDays < 0 ? `Expired ${Math.abs(m.remainingDays)}d ago` : `${m.remainingDays} days`}
                </dd>
              </div>
              <div><dt className="text-xs text-[#A0A0A0]">Attendance Rate</dt><dd className="font-mono-num text-white">{profile.attendanceStats.percentage}% ({profile.attendanceStats.present} present / {profile.attendanceStats.absent} absent)</dd></div>
              <div><dt className="text-xs text-[#A0A0A0]">Last Visit</dt><dd className="font-mono-num text-white">{profile.attendanceStats.lastVisit ? formatDisplayDate(profile.attendanceStats.lastVisit) : 'No visits yet'}</dd></div>
            </dl>
          </div>
        </div>

        {/* Payment History */}
        <div className="rounded-xl border border-[#242424] bg-[#151515] p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Payment History</h2>
          {profile.payments.length === 0 ? (
            <p className="text-xs text-[#A0A0A0]">No payments recorded yet for this member.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#242424] text-xs text-[#A0A0A0]">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Receipt</th>
                    <th className="py-2.5 pr-4 font-medium">Date</th>
                    <th className="py-2.5 pr-4 font-medium">Method</th>
                    <th className="py-2.5 pr-4 font-medium">Ref ID</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Amount</th>
                    <th className="py-2.5 font-medium text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]">
                  {profile.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#1a1a1a]">
                      <td className="py-3 pr-4 font-mono-num text-xs text-white">{p.receiptNumber}</td>
                      <td className="py-3 pr-4 font-mono-num text-xs text-[#A0A0A0]">{formatDisplayDate(p.paymentDate)}</td>
                      <td className="py-3 pr-4 text-xs text-[#D4D4D4]">{p.paymentMethod}</td>
                      <td className="py-3 pr-4 font-mono-num text-xs text-[#A0A0A0]">{p.transactionId}</td>
                      <td className="py-3 pr-4"><StatusText status={p.status} /></td>
                      <td className="py-3 pr-4 text-right font-mono-num font-medium text-white">{formatINR(p.amount)}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            downloadPaymentReceiptPDF({
                              payment: p,
                              memberCode: m.memberCode,
                              memberPhone: m.phone,
                              totalFee: m.totalFee,
                              totalPaid: m.amountPaid,
                              remainingBalance: m.remainingBalance,
                            })
                          }
                          aria-label={`Download receipt ${p.receiptNumber}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#2c2c2c] px-2 py-1 text-xs text-[#B7F536] hover:bg-[#222] cursor-pointer"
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
          )}
        </div>

        {/* Weight Progress & Activity History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-[#242424] bg-[#151515] p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Weight Progress</h2>
                <p className="text-xs text-[#A0A0A0]">
                  Current: <span className="font-mono-num text-white">{m.weightKg} kg</span>
                  {profile.weightRecords.length > 1 && (
                    <span> · Change: <span className="font-mono-num text-[#B7F536]">{weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg</span></span>
                  )}
                </p>
              </div>
            </div>

            {profile.weightRecords.length > 0 && (
              <div className="h-[190px] w-full mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={profile.weightRecords}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#242424" vertical={false} />
                    <XAxis dataKey="date" stroke="#888" fontSize={10} tickFormatter={(d) => String(d).slice(5)} />
                    <YAxis stroke="#888" fontSize={10} domain={['dataMin - 2', 'dataMax + 2']} />
                    <Tooltip contentStyle={{ backgroundColor: '#151515', border: '1px solid #2e2e2e', fontSize: '12px' }} />
                    <Line type="monotone" dataKey="weightKg" name="Weight (kg)" stroke="#B7F536" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {!readOnly && (
              <form onSubmit={submitWeight} className="flex flex-wrap gap-2">
                <input
                  type="number"
                  step="0.1"
                  required
                  placeholder="Weight kg"
                  className={`${inputClass} w-28`}
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Progress note"
                  className={`${inputClass} flex-1 min-w-[140px]`}
                  value={weightNote}
                  onChange={(e) => setWeightNote(e.target.value)}
                />
                <button type="submit" className={btnSecondaryClass}>Log</button>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-[#242424] bg-[#151515] p-5">
            <h2 className="text-sm font-semibold text-white mb-4">Activity & Renewal History</h2>
            <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
              {profile.activityLogs.length === 0 && profile.subscriptionHistory.length === 0 && (
                <p className="text-xs text-[#A0A0A0]">No activity logged yet.</p>
              )}
              {profile.activityLogs.map((log) => (
                <div key={log.id} className="border-b border-[#202020] pb-2.5 last:border-0">
                  <p className="text-xs font-medium text-white">{log.action}</p>
                  <p className="text-xs text-[#A0A0A0] mt-0.5">{log.details}</p>
                  <p className="text-[11px] font-mono-num text-[#666] mt-0.5">
                    {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modals for Profile */}
        <Modal open={editOpen} title="Edit Member Profile" onClose={() => setEditOpen(false)}>
          <form onSubmit={submitEditMember} className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar name={editForm.fullName || m.fullName} src={editForm.photoUrl} size="lg" />
              <label className={`${btnSecondaryClass} text-xs cursor-pointer`}>
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? 'Uploading...' : 'Replace Photo'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'edit')} />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name" required><input className={inputClass} required value={editForm.fullName || ''} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} /></Field>
              <Field label="Phone" required><input className={inputClass} required value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></Field>
              <Field label="Email"><input type="email" className={inputClass} value={editForm.email || ''} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></Field>
              <Field label="Assigned Trainer">
                <select className={inputClass} value={editForm.assignedTrainerId || ''} onChange={(e) => setEditForm({ ...editForm, assignedTrainerId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {trainers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
              </Field>
              <Field label="Age" required><input type="number" className={inputClass} required value={editForm.age || ''} onChange={(e) => setEditForm({ ...editForm, age: e.target.value })} /></Field>
              <Field label="Fitness Goal"><input className={inputClass} value={editForm.fitnessGoal || ''} onChange={(e) => setEditForm({ ...editForm, fitnessGoal: e.target.value })} /></Field>
              <Field label="Height (cm)"><input type="number" className={inputClass} value={editForm.heightCm || ''} onChange={(e) => setEditForm({ ...editForm, heightCm: e.target.value })} /></Field>
              <Field label="Weight (kg)"><input type="number" step="0.1" className={inputClass} value={editForm.weightKg || ''} onChange={(e) => setEditForm({ ...editForm, weightKg: e.target.value })} /></Field>
            </div>
            <Field label="Address"><input className={inputClass} value={editForm.address || ''} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} /></Field>
            <Field label="Medical Notes"><input className={inputClass} value={editForm.medicalNotes || ''} onChange={(e) => setEditForm({ ...editForm, medicalNotes: e.target.value })} /></Field>
            <Field label="Additional Notes"><textarea rows={2} className={inputClass} value={editForm.notes || ''} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditOpen(false)} className={btnSecondaryClass}>Cancel</button>
              <button type="submit" className={btnPrimaryClass}>Save Changes</button>
            </div>
          </form>
        </Modal>

        <Modal open={subModalOpen} title="Manage Subscription" subtitle={`${m.fullName} · Current expiry: ${formatDisplayDate(m.expiryDate)}`} onClose={() => setSubModalOpen(false)} maxWidth="max-w-lg">
          <form onSubmit={submitSubscription} className="space-y-4">
            <Field label="Action" required>
              <select className={inputClass} value={subForm.action} onChange={(e) => setSubForm({ ...subForm, action: e.target.value as any })}>
                <option value="Renewed">Renew Membership</option>
                <option value="Upgraded">Upgrade Plan</option>
                <option value="Downgraded">Downgrade Plan</option>
                <option value="Extended">Extend Expiry Date</option>
                <option value="Paused">Pause / Freeze Membership</option>
                <option value="Resumed">Resume Membership</option>
                <option value="Cancelled">Cancel Membership</option>
              </select>
            </Field>
            {['Renewed', 'Upgraded', 'Downgraded'].includes(subForm.action) && (
              <>
                <Field label="Plan">
                  <select className={inputClass} value={subForm.planId} onChange={(e) => setSubForm({ ...subForm, planId: e.target.value })}>
                    {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price)} ({p.durationDays}d)</option>)}
                  </select>
                </Field>
                <Field label="Additional Fee (leave blank for full plan price)">
                  <input type="number" className={inputClass} placeholder="₹ amount" value={subForm.additionalFee} onChange={(e) => setSubForm({ ...subForm, additionalFee: e.target.value })} />
                </Field>
              </>
            )}
            {subForm.action === 'Extended' && (
              <Field label="Extend By (Days)">
                <input type="number" min={1} className={inputClass} value={subForm.extendDays} onChange={(e) => setSubForm({ ...subForm, extendDays: e.target.value })} />
              </Field>
            )}
            <Field label="Notes">
              <textarea rows={2} className={inputClass} value={subForm.notes} onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSubModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
              <button type="submit" className={btnPrimaryClass}>Apply Update</button>
            </div>
          </form>
        </Modal>

        <Modal open={payModalOpen} title="Record Member Payment" subtitle={`Balance due: ${formatINR(m.remainingBalance)}`} onClose={() => setPayModalOpen(false)} maxWidth="max-w-lg">
          <form onSubmit={submitQuickPayment} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Amount (₹)" required>
                <input type="number" min={1} required className={inputClass} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
              </Field>
              <Field label="Date" required>
                <input type="date" required className={inputClass} value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Method" required>
                <select className={inputClass} value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value as PaymentMethod })}>
                  <option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Other</option>
                </select>
              </Field>
              <Field label="Transaction / Ref ID">
                <input className={inputClass} value={payForm.transactionId} onChange={(e) => setPayForm({ ...payForm, transactionId: e.target.value })} />
              </Field>
            </div>
            <Field label="Notes">
              <textarea rows={2} className={inputClass} value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} />
            </Field>
            {Number(payForm.amount) > 0 && Number(payForm.amount) < m.remainingBalance && (
              <p className="text-xs text-[#fb923c]">
                Partial payment: {formatINR(m.remainingBalance - Number(payForm.amount))} will remain pending automatically.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
              <button type="submit" className={btnPrimaryClass}>Save Payment</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // ==================== MEMBERS DIRECTORY ====================
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Members</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">{members.length} total registered members</p>
        </div>
        {!readOnly && (
          <button type="button" onClick={() => setShowAdd(true)} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            <span>Add New Member</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#777]" />
          <input
            type="text"
            placeholder="Search name, phone, ID, or plan..."
            className={`${inputClass} pl-9`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#242424] bg-[#151515] p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'expiring', label: 'Expiring Soon' },
            { id: 'expired', label: 'Expired' },
            { id: 'pending', label: 'Pending Dues' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === f.id ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No members match this filter"
          description="Try clearing the search query or registering a new member."
          action={!readOnly ? <button type="button" onClick={() => setShowAdd(true)} className={btnPrimaryClass}>Add New Member</button> : undefined}
        />
      ) : (
        <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
                <tr>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Expiry</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Paid / Fee</th>
                  <th className="px-4 py-3 font-medium text-right">Balance</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {filtered.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onSelectMember(m.id)}
                    className="hover:bg-[#1a1a1a] transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.fullName} src={m.photoUrl} size="sm" />
                        <div>
                          <p className="font-medium text-white whitespace-nowrap">{m.fullName}</p>
                          <p className="font-mono-num text-[11px] text-[#888]">{m.memberCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#D4D4D4] whitespace-nowrap">{m.phone}</td>
                    <td className="px-4 py-3 text-xs text-[#D4D4D4] whitespace-nowrap">{m.planName}</td>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0] whitespace-nowrap">
                      {formatDisplayDate(m.expiryDate)}
                      <span className="block text-[10px]">
                        {m.remainingDays < 0 ? `${Math.abs(m.remainingDays)}d overdue` : `${m.remainingDays}d left`}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusText status={m.status} /></td>
                    <td className="px-4 py-3 text-right font-mono-num text-xs text-[#D4D4D4] whitespace-nowrap">
                      {formatINR(m.amountPaid)} / {formatINR(m.totalFee)}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono-num text-xs font-semibold whitespace-nowrap ${m.remainingBalance > 0 ? 'text-[#fb923c]' : 'text-[#4ade80]'}`}>
                      {m.remainingBalance > 0 ? formatINR(m.remainingBalance) : 'Paid'}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <CopyPhoneButton phone={m.phone} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      <Modal
        open={showAdd}
        title={prefillEnquiry ? `Convert Enquiry: ${prefillEnquiry.fullName}` : 'Add New Member'}
        subtitle="Creates unique member ID, membership record, and optional initial payment receipt."
        onClose={() => {
          setShowAdd(false);
          onClearPrefill?.();
        }}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={submitNewMember} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={newForm.fullName || 'New'} src={newForm.photoUrl} size="lg" />
            <label className={`${btnSecondaryClass} text-xs cursor-pointer`}>
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Profile Photo'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e.target.files?.[0], 'new')} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Full Name" required><input className={inputClass} required value={newForm.fullName} onChange={(e) => setNewForm({ ...newForm, fullName: e.target.value })} /></Field>
            <Field label="Phone Number" required><input className={inputClass} required value={newForm.phone} onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })} /></Field>
            <Field label="Email Address"><input type="email" className={inputClass} value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} /></Field>
            <Field label="Date of Birth"><input type="date" className={inputClass} value={newForm.dateOfBirth} onChange={(e) => setNewForm({ ...newForm, dateOfBirth: e.target.value })} /></Field>
            <Field label="Age" required><input type="number" required min={12} max={100} className={inputClass} value={newForm.age} onChange={(e) => setNewForm({ ...newForm, age: e.target.value })} /></Field>
            <Field label="Gender" required>
              <select className={inputClass} value={newForm.gender} onChange={(e) => setNewForm({ ...newForm, gender: e.target.value as any })}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </Field>
            <Field label="Height (cm)"><input type="number" className={inputClass} value={newForm.heightCm} onChange={(e) => setNewForm({ ...newForm, heightCm: e.target.value })} /></Field>
            <Field label="Current Weight (kg)"><input type="number" step="0.1" className={inputClass} value={newForm.weightKg} onChange={(e) => setNewForm({ ...newForm, weightKg: e.target.value })} /></Field>
            <Field label="Occupation"><input className={inputClass} value={newForm.occupation} onChange={(e) => setNewForm({ ...newForm, occupation: e.target.value })} /></Field>
            <Field label="Emergency Contact"><input className={inputClass} value={newForm.emergencyContact} onChange={(e) => setNewForm({ ...newForm, emergencyContact: e.target.value })} /></Field>
            <Field label="Fitness Goal"><input className={inputClass} value={newForm.fitnessGoal} onChange={(e) => setNewForm({ ...newForm, fitnessGoal: e.target.value })} /></Field>
            <Field label="Assigned Trainer">
              <select className={inputClass} value={newForm.assignedTrainerId} onChange={(e) => setNewForm({ ...newForm, assignedTrainerId: e.target.value })}>
                <option value="">Unassigned</option>
                {trainers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Address"><input className={inputClass} value={newForm.address} onChange={(e) => setNewForm({ ...newForm, address: e.target.value })} /></Field>
            <Field label="Medical Notes (optional)"><input className={inputClass} value={newForm.medicalNotes} onChange={(e) => setNewForm({ ...newForm, medicalNotes: e.target.value })} /></Field>
          </div>

          <div className="border-t border-[#262626] pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Membership Plan" required>
              <select className={inputClass} value={newForm.planId} onChange={(e) => handlePlanChangeInAdd(e.target.value, newForm.startDate)}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price)} ({p.durationDays}d)</option>)}
              </select>
            </Field>
            <Field label="Start Date" required>
              <input type="date" required className={inputClass} value={newForm.startDate} onChange={(e) => handlePlanChangeInAdd(newForm.planId, e.target.value)} />
            </Field>
            <Field label="Expiry Date" required>
              <input type="date" required className={inputClass} value={newForm.expiryDate} onChange={(e) => setNewForm({ ...newForm, expiryDate: e.target.value })} />
            </Field>
            <Field label="Total Fee (₹)" required>
              <input type="number" min={0} required className={inputClass} value={newForm.totalFee} onChange={(e) => setNewForm({ ...newForm, totalFee: e.target.value })} />
            </Field>
            <Field label="Amount Paid Now (₹)">
              <input type="number" min={0} className={inputClass} value={newForm.amountPaid} onChange={(e) => setNewForm({ ...newForm, amountPaid: e.target.value })} />
            </Field>
            <Field label="Remaining Balance">
              <div className="rounded-lg border border-[#2c2c2c] bg-[#101010] px-3 py-2.5 font-mono-num text-sm font-semibold text-[#fb923c]">
                {formatINR(Math.max(0, Number(newForm.totalFee || 0) - Number(newForm.amountPaid || 0)))}
              </div>
            </Field>
            <Field label="Payment Method">
              <select className={inputClass} value={newForm.paymentMethod} onChange={(e) => setNewForm({ ...newForm, paymentMethod: e.target.value as PaymentMethod })}>
                <option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Other</option>
              </select>
            </Field>
            <Field label="Transaction ID">
              <input className={inputClass} value={newForm.transactionId} onChange={(e) => setNewForm({ ...newForm, transactionId: e.target.value })} />
            </Field>
            <Field label="Notes">
              <input className={inputClass} value={newForm.notes} onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })} />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setShowAdd(false); onClearPrefill?.(); }} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Register Member</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
