import React, { useState } from 'react';
import {
  Edit3,
  Plus,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import type {
  EnrichedMember,
  Enquiry,
  Trainer,
} from '../../shared/types';
import { formatDisplayDate, formatINR, getISTDateString } from '../../shared/calculations';
import { apiRequest, uploadImageFile } from '../../client/api';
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
          <p className="text-xs text-[#9BA9BC] mt-0.5">Manage coaching staff and trainer-wise assigned members.</p>
        </div>
        {!readOnly && (
          <button type="button" onClick={openCreate} className={btnPrimaryClass}>
            <Plus className="h-4 w-4" />
            <span>Add Trainer</span>
          </button>
        )}
      </div>

      {trainers.length === 0 ? (
        <EmptyState
          title="No trainers added yet"
          description="Add your coaching staff to assign members and display trainers on the public website."
          action={
            !readOnly ? (
              <button type="button" onClick={openCreate} className={btnPrimaryClass}>
                <Plus className="h-4 w-4" />
                <span>Add Trainer</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {trainers.map((t) => (
            <div key={t.id} className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar name={t.fullName} src={t.photoUrl} size="lg" />
                  <div>
                    <p className="text-xs font-medium text-[#7DD3FC]">{t.specialisation}</p>
                    <h2 className="text-lg font-semibold text-white">{t.fullName}</h2>
                    <p className="text-xs text-[#9BA9BC] font-mono-num">{t.phone} · {t.email}</p>
                  </div>
                </div>
                {!readOnly && (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(t)} aria-label={`Edit ${t.fullName}`} className="rounded p-1.5 text-[#9BA9BC] hover:bg-[#222] hover:text-white cursor-pointer"><Edit3 className="h-4 w-4" /></button>
                    <button type="button" onClick={() => handleDelete(t)} aria-label={`Delete ${t.fullName}`} className="rounded p-1.5 text-[#9BA9BC] hover:bg-red-500/20 hover:text-red-400 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 border-y border-[#222] py-3 text-xs">
                <div><span className="text-[#888] block">Joined</span><span className="font-mono-num text-white">{formatDisplayDate(t.joiningDate)}</span></div>
                <div><span className="text-[#888] block">Salary</span><span className="font-mono-num text-white">{formatINR(t.salary)}/mo</span></div>
                <div><span className="text-[#888] block">Assigned</span><span className="font-mono-num text-[#7DD3FC]">{t.assignedMembers.length} ({t.activeMemberCount} active)</span></div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#9BA9BC] mb-2">Trainer-wise Member List</p>
                {t.assignedMembers.length === 0 ? (
                  <p className="text-xs text-[#666]">No members assigned yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {t.assignedMembers.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOpenMember(m.id)}
                        className="w-full flex items-center justify-between rounded-lg bg-[#080C12] hover:bg-[#1A2434] px-3 py-2 text-xs text-left cursor-pointer"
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
      )}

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
        <p className="text-xs text-[#9BA9BC] mt-0.5">Submissions from the public A3FITNESS registration form.</p>
      </div>

      {enquiries.length === 0 ? (
        <EmptyState title="No enquiries yet" description="New registrations from the public website will appear here automatically." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {enquiries.map((e) => (
            <div key={e.id} className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9BA9BC]">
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
              {e.additionalInfo && <p className="text-xs text-[#9BA9BC]">{e.additionalInfo}</p>}

              {!readOnly && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex gap-1.5">
                    {(['Contacted', 'Closed'] as const).map((st) => (
                      <button key={st} type="button" onClick={() => updateStatus(e.id, st)} className="rounded-md border border-[#243247] px-2.5 py-1.5 text-xs text-[#D4D4D4] hover:bg-[#222] cursor-pointer">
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
