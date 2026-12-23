import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  ExternalLink,
  MessageSquarePlus,
  Phone,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  ActivityLog,
  CommunicationNote,
  EnrichedMember,
  NotificationItem,
} from '../../shared/types';
import { formatDisplayDate, formatINR, sanitizePhoneForLink } from '../../shared/calculations';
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
  StatusText,
} from '../ui';

export function NotificationsView({
  notifications,
  activityLogs,
  readOnly,
  onOpenMember,
  onOpenEnquiries,
  onRefresh,
  onToast,
}: {
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
  readOnly: boolean;
  onOpenMember: (id: string) => void;
  onOpenEnquiries: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [tab, setTab] = useState<'notifications' | 'activity'>('notifications');

  const markRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Action failed.', 'err');
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
      await onRefresh();
      onToast('All notifications marked read.');
    } catch (err: any) {
      onToast(err?.message || 'Action failed.', 'err');
    }
  };

  const dismiss = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/dismiss`, { method: 'POST' });
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Action failed.', 'err');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Notifications & Activity Log</h1>
          <p className="text-xs text-[#9BA9BC] mt-0.5">Internal gym updates for the management desk. Dismissing never deletes underlying records.</p>
        </div>
        {!readOnly && notifications.some((n) => !n.read) && (
          <button type="button" onClick={markAllRead} className={btnSecondaryClass}>
            <CheckCheck className="h-4 w-4" />
            <span>Mark All Read</span>
          </button>
        )}
      </div>

      <div className="inline-flex items-center gap-1 rounded-lg border border-[#1F2A3A] bg-[#0E131B] p-1">
        <button type="button" onClick={() => setTab('notifications')} className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${tab === 'notifications' ? 'bg-[#7DD3FC] text-[#05070B]' : 'text-[#9BA9BC] hover:text-white'}`}>
          Alerts ({notifications.length})
        </button>
        <button type="button" onClick={() => setTab('activity')} className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${tab === 'activity' ? 'bg-[#7DD3FC] text-[#05070B]' : 'text-[#9BA9BC] hover:text-white'}`}>
          Activity Log ({activityLogs.length})
        </button>
      </div>

      {tab === 'notifications' ? (
        notifications.length === 0 ? (
          <EmptyState title="All caught up" description="No active internal alerts right now." />
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.read ? 'border-[#192231] bg-[#0B0F16]' : 'border-[#7DD3FC]/40 bg-[#171717]'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white">
                    {!n.read && <span className="text-[#7DD3FC] mr-1.5">Unread ·</span>}
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#9BA9BC]">{n.message}</p>
                  <p className="mt-1 font-mono-num text-[11px] text-[#666]">
                    {new Date(n.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {n.memberId && (
                    <button type="button" onClick={() => onOpenMember(n.memberId!)} className="rounded-md border border-[#243247] px-2.5 py-1.5 text-xs text-[#7DD3FC] hover:bg-[#222] cursor-pointer">
                      Open Member
                    </button>
                  )}
                  {n.enquiryId && (
                    <button type="button" onClick={onOpenEnquiries} className="rounded-md border border-[#243247] px-2.5 py-1.5 text-xs text-[#7DD3FC] hover:bg-[#222] cursor-pointer">
                      Open Enquiries
                    </button>
                  )}
                  {!readOnly && !n.read && (
                    <button type="button" onClick={() => markRead(n.id)} className="rounded-md border border-[#243247] px-2.5 py-1.5 text-xs text-[#D4D4D4] hover:bg-[#222] cursor-pointer">
                      Mark Read
                    </button>
                  )}
                  {!readOnly && (
                    <button type="button" onClick={() => dismiss(n.id)} aria-label="Dismiss notification" className="rounded-md p-1.5 text-[#777] hover:bg-red-500/20 hover:text-red-400 cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] divide-y divide-[#192231]">
          {activityLogs.map((log) => (
            <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-white">
                  {log.action} <span className="text-xs font-normal text-[#888]">by {log.actorName}</span>
                </p>
                <p className="text-xs text-[#9BA9BC] mt-0.5">{log.details}</p>
              </div>
              <span className="font-mono-num text-[11px] text-[#666] whitespace-nowrap">
                {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ManualCommunicationView({
  members,
  notes,
  readOnly,
  onOpenMember,
  onRefresh,
  onToast,
}: {
  members: EnrichedMember[];
  notes: CommunicationNote[];
  readOnly: boolean;
  onOpenMember: (id: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [search, setSearch] = useState('');
  const [noteMember, setNoteMember] = useState<EnrichedMember | null>(null);
  const [outcome, setOutcome] = useState<CommunicationNote['outcome']>('Called about renewal');
  const [noteText, setNoteText] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter(
      (m) => !q || m.fullName.toLowerCase().includes(q) || m.phone.includes(q) || m.memberCode.toLowerCase().includes(q),
    );
  }, [members, search]);

  const notesByMember = useMemo(() => {
    const map = new Map<string, CommunicationNote[]>();
    for (const n of notes) {
      const list = map.get(n.memberId) ?? [];
      list.push(n);
      map.set(n.memberId, list);
    }
    return map;
  }, [notes]);

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteMember) return;
    try {
      await apiRequest('/api/communications', {
        method: 'POST',
        body: JSON.stringify({ memberId: noteMember.id, outcome, note: noteText }),
      });
      setNoteMember(null);
      setNoteText('');
      await onRefresh();
      onToast('Communication note saved to member history.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to save note.', 'err');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Manual Member Communication Centre</h1>
          <p className="text-xs text-[#9BA9BC] mt-0.5">
            Direct contact directory only — no automated messaging or bots. Copy numbers, dial, or open WhatsApp manually.
          </p>
        </div>
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#777]" />
          <input
            type="text"
            placeholder="Search member or phone..."
            className={`${inputClass} pl-9`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((m) => {
          const memberNotes = notesByMember.get(m.id) ?? [];
          const cleanWa = sanitizePhoneForLink(m.phone);
          return (
            <div key={m.id} className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <Avatar name={m.fullName} src={m.photoUrl} size="md" />
                  <div>
                    <button type="button" onClick={() => onOpenMember(m.id)} className="text-sm font-semibold text-white hover:text-[#7DD3FC] cursor-pointer">
                      {m.fullName}
                    </button>
                    <p className="text-xs text-[#9BA9BC]">
                      <span className="font-mono-num text-white">{m.phone}</span> · <StatusText status={m.status} /> · Expires {formatDisplayDate(m.expiryDate)}
                    </p>
                    <p className="text-xs text-[#888] mt-0.5">
                      Pending: <span className={`font-mono-num ${m.remainingBalance > 0 ? 'text-[#f87171]' : 'text-[#7DD3FC]'}`}>{formatINR(m.remainingBalance)}</span>
                      {' · '}Last contact: <span className="font-mono-num">{m.lastCommunicationDate ? formatDisplayDate(m.lastCommunicationDate) : 'Not contacted yet'}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CopyPhoneButton phone={m.phone} compact />
                  <a
                    href={`tel:${m.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#243247] bg-[#141B26] hover:bg-[#1F2A3A] px-3 py-1.5 text-xs text-white transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#9BA9BC]" />
                    <span>Dial</span>
                  </a>
                  <a
                    href={`https://wa.me/${cleanWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#243247] bg-[#141B26] hover:bg-[#1F2A3A] px-3 py-1.5 text-xs text-[#7DD3FC] transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open WhatsApp</span>
                  </a>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setNoteMember(m);
                        setNoteText('');
                        setOutcome(m.remainingBalance > 0 ? 'Discussed pending payment' : 'Called about renewal');
                      }}
                      className={`${btnPrimaryClass} py-1.5 px-3 text-xs`}
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      <span>Log Note</span>
                    </button>
                  )}
                </div>
              </div>

              {memberNotes.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#222] text-xs text-[#B8B8B8]">
                  <span className="font-medium text-white">{memberNotes[0].outcome}:</span> {memberNotes[0].note}{' '}
                  <span className="font-mono-num text-[#777]">({formatDisplayDate(memberNotes[0].date)})</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={Boolean(noteMember)} title="Save Communication Note" subtitle={noteMember ? `${noteMember.fullName} · ${noteMember.phone}` : ''} onClose={() => setNoteMember(null)} maxWidth="max-w-lg">
        <form onSubmit={submitNote} className="space-y-4">
          <Field label="Outcome" required>
            <select className={inputClass} value={outcome} onChange={(e) => setOutcome(e.target.value as CommunicationNote['outcome'])}>
              <option>Called about renewal</option>
              <option>Discussed pending payment</option>
              <option>Member requested more time</option>
              <option>Member confirmed renewal</option>
              <option>Follow-up required</option>
              <option>General update</option>
            </select>
          </Field>
          <Field label="Notes" required>
            <textarea rows={3} required className={inputClass} placeholder="Write summary of your call or conversation..." value={noteText} onChange={(e) => setNoteText(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNoteMember(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Note</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
