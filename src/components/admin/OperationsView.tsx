import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AttendanceRecord,
  EnrichedMember,
  Enquiry,
  Trainer,
} from '../../shared/types';
import { formatDisplayDate, formatINR, getISTDateString } from '../../shared/calculations';
import { apiRequest, uploadImageFile } from '../../client/api';
import { exportCSV, exportTablePDF } from '../../client/exports';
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

export function AttendanceView({
  members,
  records,
  stats,
  notVisitedRecently,
  selectedDate,
  readOnly,
  onDateChange,
  onRefresh,
  onToast,
}: {
  members: EnrichedMember[];
  records: AttendanceRecord[];
  stats: { totalMarked: number; present: number; absent: number; percentage: number };
  notVisitedRecently: EnrichedMember[];
  selectedDate: string;
  readOnly: boolean;
  onDateChange: (d: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'mark' | 'history' | 'inactive'>('mark');

  const dateRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) {
      if (r.date === selectedDate) map.set(r.memberId, r);
    }
    return map;
  }, [records, selectedDate]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter(
      (m) =>
        !m.cancelled &&
        (!q || m.fullName.toLowerCase().includes(q) || m.phone.includes(q) || m.memberCode.toLowerCase().includes(q)),
    );
  }, [members, search]);

  const mark = async (memberId: string, status: 'Present' | 'Absent') => {
    try {
      await apiRequest('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ memberId, date: selectedDate, status }),
      });
      await onRefresh();
      onToast(`Marked ${status}.`);
    } catch (err: any) {
      onToast(err?.message || 'Unable to mark attendance.', 'err');
    }
  };

  const handleExportCSV = () => {
    exportCSV(
      `a3fitness-attendance-${selectedDate}`,
      ['Member ID', 'Member Name', 'Date', 'Check-in Time', 'Status'],
      records.map((r) => [r.memberCode, r.memberName, r.date, r.checkInTime, r.status]),
    );
  };

  const handleExportPDF = () => {
    exportTablePDF(
      'Attendance Report',
      `Exported ${selectedDate}`,
      ['Member ID', 'Member Name', 'Date', 'Time', 'Status'],
      records.slice(0, 120).map((r) => [r.memberCode, r.memberName, r.date, r.checkInTime, r.status]),
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Attendance Management</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">Mark, verify, correct, and export daily gym attendance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Attendance date"
            className={`${inputClass} w-auto py-2 text-xs`}
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
          />
          <button type="button" onClick={handleExportCSV} className={`${btnSecondaryClass} py-2 text-xs`}>
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button type="button" onClick={handleExportPDF} className={`${btnSecondaryClass} py-2 text-xs`}>
            <Download className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
          <p className="text-xs text-[#A0A0A0]">Total Marked ({formatDisplayDate(selectedDate)})</p>
          <p className="mt-1.5 font-mono-num text-2xl font-semibold text-white">{stats.totalMarked}</p>
        </div>
        <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
          <p className="text-xs text-[#A0A0A0]">Present Members</p>
          <p className="mt-1.5 font-mono-num text-2xl font-semibold text-[#4ade80]">{stats.present}</p>
        </div>
        <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
          <p className="text-xs text-[#A0A0A0]">Absent Members</p>
          <p className="mt-1.5 font-mono-num text-2xl font-semibold text-[#f87171]">{stats.absent}</p>
        </div>
        <div className="rounded-xl border border-[#242424] bg-[#151515] p-4">
          <p className="text-xs text-[#A0A0A0]">Attendance Rate</p>
          <p className="mt-1.5 font-mono-num text-2xl font-semibold text-[#B7F536]">{stats.percentage}%</p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#242424] bg-[#151515] p-1 w-fit">
          <button type="button" onClick={() => setTab('mark')} className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${tab === 'mark' ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'}`}>
            Mark Attendance
          </button>
          <button type="button" onClick={() => setTab('history')} className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${tab === 'history' ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'}`}>
            History ({records.length})
          </button>
          <button type="button" onClick={() => setTab('inactive')} className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${tab === 'inactive' ? 'bg-[#B7F536] text-[#080808]' : 'text-[#A0A0A0] hover:text-white'}`}>
            Absent 7+ Days ({notVisitedRecently.length})
          </button>
        </div>

        {tab === 'mark' && (
          <div className="relative max-w-xs w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#777]" />
            <input
              type="text"
              placeholder="Search name or phone..."
              className={`${inputClass} pl-9`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {tab === 'mark' && (
        <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
                <tr>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Status ({selectedDate})</th>
                  <th className="px-4 py-3 font-medium">Check-in</th>
                  {!readOnly && <th className="px-4 py-3 font-medium text-right">Mark</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {filteredMembers.map((m) => {
                  const rec = dateRecordMap.get(m.id);
                  return (
                    <tr key={m.id} className="hover:bg-[#1a1a1a]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={m.fullName} src={m.photoUrl} size="sm" />
                          <div>
                            <p className="font-medium text-white">{m.fullName}</p>
                            <p className="font-mono-num text-[11px] text-[#888]">{m.memberCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-xs text-[#D4D4D4]">{m.phone}</td>
                      <td className="px-4 py-3">{rec ? <StatusText status={rec.status} /> : <span className="text-xs text-[#666]">Not marked</span>}</td>
                      <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0]">{rec?.checkInTime || '—'}</td>
                      {!readOnly && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => mark(m.id, 'Present')}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                rec?.status === 'Present'
                                  ? 'bg-[#B7F536] text-[#080808]'
                                  : 'border border-[#2c2c2c] bg-[#1a1a1a] text-white hover:bg-[#242424]'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Present</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => mark(m.id, 'Absent')}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                rec?.status === 'Absent'
                                  ? 'bg-red-500/80 text-white'
                                  : 'border border-[#2c2c2c] bg-[#1a1a1a] text-[#A0A0A0] hover:text-white'
                              }`}
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Absent</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-xl border border-[#242424] bg-[#151515] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#242424] bg-[#121212] text-xs text-[#A0A0A0]">
                <tr>
                  <th className="px-4 py-3 font-medium">Member ID</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Check-in</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#888]">{r.memberCode}</td>
                    <td className="px-4 py-3 text-sm text-white">{r.memberName}</td>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0]">{formatDisplayDate(r.date)}</td>
                    <td className="px-4 py-3 font-mono-num text-xs text-[#A0A0A0]">{r.checkInTime}</td>
                    <td className="px-4 py-3"><StatusText status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inactive' && (
        notVisitedRecently.length === 0 ? (
          <EmptyState title="Everyone has visited recently" description="All active members have checked in within the last 7 days." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {notVisitedRecently.map((m) => (
              <div key={m.id} className="rounded-xl border border-[#242424] bg-[#151515] p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Avatar name={m.fullName} src={m.photoUrl} size="md" />
                  <div>
                    <p className="font-semibold text-white">{m.fullName}</p>
                    <p className="text-xs text-[#A0A0A0]">Last visit: {m.lastAttendanceDate ? formatDisplayDate(m.lastAttendanceDate) : 'Never'}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#222]">
                  <span className="font-mono-num text-xs text-[#D4D4D4]">{m.phone}</span>
                  <CopyPhoneButton phone={m.phone} compact />
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

interface TrainerWithMembers extends Trainer {
  assignedMembers: EnrichedMember[];
  activeMemberCount: number;
}

export function TrainersView({
  trainers,
  readOnly,
  onOpenMember,
  onRefresh,
  onToast,
}: {
  trainers: TrainerWithMembers[];
  readOnly: boolean;
  onOpenMember: (id: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const today = getISTDateString();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    photoUrl: '',
    phone: '',
    email: '',
    specialisation: '',
    joiningDate: today,
    salary: '',
    notes: '',
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({ fullName: '', photoUrl: '', phone: '', email: '', specialisation: '', joiningDate: today, salary: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (t: Trainer) => {
    setEditingId(t.id);
    setForm({
      fullName: t.fullName,
      photoUrl: t.photoUrl,
      phone: t.phone,
      email: t.email,
      specialisation: t.specialisation,
      joiningDate: t.joiningDate,
      salary: String(t.salary),
      notes: t.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, salary: Number(form.salary || 0) };
      if (editingId) {
        await apiRequest(`/api/trainers/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        onToast('Trainer updated.');
      } else {
        await apiRequest('/api/trainers', { method: 'POST', body: JSON.stringify(payload) });
        onToast('Trainer added.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Unable to save trainer.', 'err');
    }
  };

  const handleDelete = async (t: Trainer) => {
    if (!window.confirm(`Remove trainer ${t.fullName}?`)) return;
    try {
      await apiRequest(`/api/trainers/${t.id}`, { method: 'DELETE' });
      await onRefresh();
      onToast('Trainer removed.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to delete trainer.', 'err');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Trainers</h1>
          <p className="text-xs text-[#A0A0A0] mt-0.5">Manage coaching staff and trainer-wise assigned members.</p>
        </div>
        {!readOnly && (
          <button type="button" onClick={openCreate} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            <span>Add Trainer</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {trainers.map((t) => (
          <div key={t.id} className="rounded-xl border border-[#242424] bg-[#151515] p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={t.fullName} src={t.photoUrl} size="lg" />
                <div>
                  <p className="text-xs font-medium text-[#B7F536]">{t.specialisation}</p>
                  <h2 className="text-lg font-semibold text-white">{t.fullName}</h2>
                  <p className="text-xs text-[#A0A0A0] font-mono-num">{t.phone} · {t.email}</p>
                </div>
              </div>
              {!readOnly && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => openEdit(t)} aria-label={`Edit ${t.fullName}`} className="rounded p-1.5 text-[#A0A0A0] hover:bg-[#222] hover:text-white cursor-pointer"><Edit3 className="h-4 w-4" /></button>
                  <button type="button" onClick={() => handleDelete(t)} aria-label={`Delete ${t.fullName}`} className="rounded p-1.5 text-[#A0A0A0] hover:bg-red-500/20 hover:text-red-400 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 border-y border-[#222] py-3 text-xs">
              <div><span className="text-[#888] block">Joined</span><span className="font-mono-num text-white">{formatDisplayDate(t.joiningDate)}</span></div>
              <div><span className="text-[#888] block">Salary</span><span className="font-mono-num text-white">{formatINR(t.salary)}/mo</span></div>
              <div><span className="text-[#888] block">Assigned</span><span className="font-mono-num text-[#B7F536]">{t.assignedMembers.length} ({t.activeMemberCount} active)</span></div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#A0A0A0] mb-2">Trainer-wise Member List</p>
              {t.assignedMembers.length === 0 ? (
                <p className="text-xs text-[#666]">No members assigned yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {t.assignedMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onOpenMember(m.id)}
                      className="w-full flex items-center justify-between rounded-lg bg-[#101010] hover:bg-[#1c1c1c] px-3 py-2 text-xs text-left cursor-pointer"
                    >
                      <span className="text-white font-medium">{m.fullName} <span className="font-mono-num text-[#777]">({m.memberCode})</span></span>
                      <StatusText status={m.status} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} title={editingId ? 'Edit Trainer' : 'Add Trainer'} onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={form.fullName || 'Coach'} src={form.photoUrl} size="lg" />
            <label className={`${btnSecondaryClass} text-xs cursor-pointer`}>
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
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
                    setForm((p) => ({ ...p, photoUrl: url }));
                    onToast('Photo uploaded.');
                  } catch (err: any) {
                    onToast(err?.message || 'Upload failed.', 'err');
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name" required><input className={inputClass} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="Specialisation" required><input className={inputClass} required value={form.specialisation} onChange={(e) => setForm({ ...form, specialisation: e.target.value })} /></Field>
            <Field label="Phone" required><input className={inputClass} required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Email" required><input type="email" className={inputClass} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Joining Date" required><input type="date" className={inputClass} required value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></Field>
            <Field label="Monthly Salary (₹)" required><input type="number" min={0} className={inputClass} required value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></Field>
          </div>
          <Field label="Notes"><textarea rows={2} className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Trainer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

interface EnquiryRow extends Enquiry {
  preferredPlanName?: string;
}

export function EnquiriesView({
  enquiries,
  readOnly,
  onConvertToMember,
  onRefresh,
  onToast,
}: {
  enquiries: EnquiryRow[];
  readOnly: boolean;
  onConvertToMember: (e: EnquiryRow) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const updateStatus = async (id: string, status: Enquiry['status']) => {
    try {
      await apiRequest(`/api/enquiries/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
      onToast(`Enquiry marked as ${status}.`);
    } catch (err: any) {
      onToast(err?.message || 'Update failed.', 'err');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Website Registration Enquiries</h1>
        <p className="text-xs text-[#A0A0A0] mt-0.5">Submissions from the public A3FITNESS registration form.</p>
      </div>

      {enquiries.length === 0 ? (
        <EmptyState title="No enquiries yet" description="New registrations from the public website will appear here automatically." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {enquiries.map((e) => (
            <div key={e.id} className="rounded-xl border border-[#242424] bg-[#151515] p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#A0A0A0]">
                    <StatusText status={e.status} /> · {e.preferredPlanName}
                  </p>
                  <h2 className="mt-0.5 text-lg font-semibold text-white">{e.fullName}</h2>
                  <p className="font-mono-num text-xs text-[#D4D4D4]">{e.phone} · {e.age} yrs · {e.gender}</p>
                </div>
                <CopyPhoneButton phone={e.phone} compact />
              </div>

              <div className="grid grid-cols-2 gap-2 border-y border-[#222] py-3 text-xs text-[#B8B8B8]">
                <div><span className="text-[#888]">Goal:</span> {e.fitnessGoal}</div>
                <div><span className="text-[#888]">Stats:</span> <span className="font-mono-num">{e.heightCm} cm / {e.weightKg} kg</span></div>
                <div><span className="text-[#888]">Occupation:</span> {e.occupation || '—'}</div>
                <div><span className="text-[#888]">Address:</span> {e.address || '—'}</div>
              </div>
              {e.additionalInfo && <p className="text-xs text-[#A0A0A0]">{e.additionalInfo}</p>}

              {!readOnly && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex gap-1.5">
                    {(['Contacted', 'Closed'] as const).map((st) => (
                      <button key={st} type="button" onClick={() => updateStatus(e.id, st)} className="rounded-md border border-[#2c2c2c] px-2.5 py-1.5 text-xs text-[#D4D4D4] hover:bg-[#222] cursor-pointer">
                        Mark {st}
                      </button>
                    ))}
                  </div>
                  {e.status !== 'Converted' && (
                    <button type="button" onClick={() => onConvertToMember(e)} className={`${btnPrimaryClass} py-1.5 px-3 text-xs`}>
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Convert to Member</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
