import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Clock,
  CreditCard,
  FileText,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  Receipt,
  Settings,
  Shield,
  Timer,
  Users,
  UserSquare2,
  X,
  Dumbbell,
  ExternalLink,
} from 'lucide-react';
import type {
  ActivityLog,
  AuthUser,
  BlogPost,
  CommunicationNote,
  DashboardResponse,
  DateFilterPreset,
  EnrichedMember,
  Enquiry,
  Expense,
  MembershipPlan,
  NotificationItem,
  Payment,
  PaymentDashboardSummary,
  SubscriptionHistoryEntry,
  Trainer,
  WebsiteContent,
} from '../shared/types';
import { addDays, getISTDateString } from '../shared/calculations';
import { apiRequest, setAuthToken } from '../client/api';
import { DashboardOverview } from './admin/DashboardOverview';
import { MembersView } from './admin/MembersView';
import { ExpiringView, MembershipsView } from './admin/MembershipsView';
import { ExpensesView, PaymentsView } from './admin/FinanceView';
import { EnquiriesView, TrainersView } from './admin/OperationsView';
import { ManualCommunicationView, NotificationsView } from './admin/CommsNotificationsView';
import { WebsiteEditorView } from './admin/WebsiteEditorView';
import { BlogManagerView } from './admin/BlogManagerView';
import { PromoControlView } from './admin/PromoControlView';
import { ReportsView, SettingsView } from './admin/ReportsAndSettingsView';

type SectionId =
  | 'dashboard'
  | 'promo'
  | 'members'
  | 'enquiries'
  | 'plans'
  | 'expiring'
  | 'payments'
  | 'expenses'
  | 'trainers'
  | 'notifications'
  | 'communications'
  | 'blog'
  | 'website'
  | 'reports'
  | 'settings';

export function PortalShell({
  user,
  onLogout,
  onViewPublicSite,
  onOpenPublicBlog,
  onWebsiteUpdated,
}: {
  user: AuthUser;
  onLogout: () => void;
  onViewPublicSite: () => void;
  onOpenPublicBlog?: (post: BlogPost) => void;
  onWebsiteUpdated: (w: WebsiteContent) => void;
}) {
  const readOnly = user.role === 'owner';
  const today = getISTDateString();

  const [section, setSection] = useState<SectionId>('dashboard');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [prefillEnquiry, setPrefillEnquiry] = useState<any>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [preset, setPreset] = useState<DateFilterPreset>('this_month');
  const [customStart, setCustomStart] = useState(addDays(today, -29));
  const [customEnd, setCustomEnd] = useState(today);

  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);

  // Server state
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [members, setMembers] = useState<EnrichedMember[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [renewalHistory, setRenewalHistory] = useState<SubscriptionHistoryEntry[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<PaymentDashboardSummary | null>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [pendingMembers, setPendingMembers] = useState<EnrichedMember[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [trainers, setTrainers] = useState<(Trainer & { assignedMembers: EnrichedMember[]; activeMemberCount: number })[]>([]);
  const [enquiries, setEnquiries] = useState<(Enquiry & { preferredPlanName?: string })[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [commNotes, setCommNotes] = useState<CommunicationNote[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [website, setWebsite] = useState<WebsiteContent | null>(null);

  const showToast = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3500);
  }, []);

  const loadDashboard = useCallback(async (p: DateFilterPreset, s: string, e: string) => {
    setDashLoading(true);
    try {
      const qs = p === 'custom' ? `preset=custom&start=${s}&end=${e}` : `preset=${p}`;
      const res = await apiRequest<DashboardResponse & { unreadNotifications: number }>(`/api/dashboard?${qs}`);
      setDashboard(res);
      setUnreadCount(res.unreadNotifications);
    } catch (err: any) {
      showToast(err?.message || 'Unable to load dashboard.', 'err');
    } finally {
      setDashLoading(false);
    }
  }, [showToast]);

  const loadAll = useCallback(async () => {
    try {
      const [mRes, plRes, payRes, expRes, trRes, enqRes, nRes, cRes, wRes, bRes] = await Promise.all([
        apiRequest<{ members: EnrichedMember[] }>('/api/members'),
        apiRequest<{ plans: MembershipPlan[]; renewalHistory: SubscriptionHistoryEntry[] }>('/api/plans'),
        apiRequest<{ summary: PaymentDashboardSummary; payments: Payment[]; pendingMembers: EnrichedMember[] }>('/api/payments'),
        apiRequest<{ expenses: Expense[] }>('/api/expenses'),
        apiRequest<{ trainers: any[] }>('/api/trainers'),
        apiRequest<{ enquiries: any[] }>('/api/enquiries'),
        apiRequest<{ notifications: NotificationItem[]; unreadCount: number; activityLogs: ActivityLog[] }>('/api/notifications'),
        apiRequest<{ notes: CommunicationNote[] }>('/api/communications'),
        apiRequest<{ website: WebsiteContent }>('/api/website'),
        apiRequest<{ blogs: BlogPost[] }>('/api/blogs').catch(() => ({ blogs: [] as BlogPost[] })),
      ]);
      setMembers(mRes.members);
      setPlans(plRes.plans);
      setRenewalHistory(plRes.renewalHistory);
      setPaymentSummary(payRes.summary);
      setPayments(payRes.payments);
      setPendingMembers(payRes.pendingMembers);
      setExpenses(expRes.expenses);
      setTrainers(trRes.trainers);
      setEnquiries(enqRes.enquiries);
      setNotifications(nRes.notifications);
      setUnreadCount(nRes.unreadCount);
      setActivityLogs(nRes.activityLogs);
      setCommNotes(cRes.notes);
      setWebsite(wRes.website);
      setBlogs(bRes.blogs || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to sync gym records.', 'err');
    }
  }, [showToast]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadDashboard(preset, customStart, customEnd), loadAll()]);
  }, [loadDashboard, loadAll, preset, customStart, customEnd]);

  useEffect(() => {
    loadDashboard(preset, customStart, customEnd);
  }, [preset, customStart, customEnd, loadDashboard]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const navigate = (sec: string, filter = 'all') => {
    setSection(sec as SectionId);
    setSectionFilter(filter);
    setSelectedMemberId(null);
    setMobileNavOpen(false);
  };

  const openMemberProfile = (id: string) => {
    setSection('members');
    setSelectedMemberId(id);
    setMobileNavOpen(false);
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    onLogout();
  };

  const newEnquiryCount = enquiries.filter((e) => e.status === 'New').length;

  const navItems: { id: SectionId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; agencyOnly?: boolean }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'promo', label: 'Timer & Offers', icon: Timer, agencyOnly: true },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'enquiries', label: 'Enquiries', icon: Inbox, badge: newEnquiryCount },
    { id: 'expiring', label: 'Expiring', icon: Clock },
    { id: 'plans', label: 'Plans', icon: Dumbbell },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'expenses', label: 'Expenses', icon: Receipt },
    { id: 'trainers', label: 'Trainers', icon: UserSquare2 },
    { id: 'communications', label: 'Manual Contact', icon: Phone },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'blog', label: 'Blog & SEO', icon: FileText, agencyOnly: true },
    { id: 'website', label: 'Website Editor', icon: Globe, agencyOnly: true },
    { id: 'settings', label: 'Access & Settings', icon: Settings, agencyOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !readOnly || !item.agencyOnly);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#080C12] border-r border-[#1A2434]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#1A2434]">
        <div>
          <p className="font-display text-2xl font-bold tracking-tight text-white">
            A3<span className="text-[#7DD3FC]">FITNESS</span>
          </p>
          <p className="text-[11px] text-[#9BA9BC]">
            {readOnly ? 'Owner + Trainer Panel' : 'Agency Control Centre'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden rounded p-1 text-[#9BA9BC] hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Dashboard navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#7DD3FC] text-[#05070B] font-semibold'
                  : 'text-[#C5D1E0] hover:bg-[#141B26] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    active ? 'bg-[#05070B] text-[#7DD3FC]' : 'bg-[#1A2332] text-[#7DD3FC]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#1A2434] p-3 space-y-2">
        <button
          type="button"
          onClick={onViewPublicSite}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#C5D1E0] hover:bg-[#141B26] hover:text-white transition-colors cursor-pointer"
        >
          <ExternalLink className="h-4 w-4" />
          <span>View Public Website</span>
        </button>

        <div className="rounded-lg bg-[#0E131B] border border-[#1F2A3A] px-3 py-2.5">
          <p className="text-xs font-medium text-white truncate">{user.name}</p>
          <p className="text-[11px] text-[#9BA9BC] truncate">{user.email}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#f87171] hover:bg-red-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#05070B] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-black/75" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Context Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#1A2434] bg-[#05070B]/95 backdrop-blur px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden rounded-lg border border-[#243247] p-2 text-white cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs text-[#9BA9BC] truncate">
              <span>{readOnly ? 'Owner + Trainer' : 'Agency Admin'}</span>
              <span className="mx-2 text-[#334155]">/</span>
              <span className="text-white font-medium capitalize">
                {navItems.find((n) => n.id === section)?.label || section}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {readOnly && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#9BA9BC]">
                <Shield className="h-3.5 w-3.5 text-[#7DD3FC]" />
                <span>View & Add Members</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative rounded-lg border border-[#243247] bg-[#0E131B] p-2 text-[#D6E2F0] hover:text-white cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#7DD3FC] px-1 font-mono-num text-[9px] font-bold text-[#05070B]">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-7 max-w-[1520px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardOverview
              data={dashboard}
              loading={dashLoading}
              preset={preset}
              customStart={customStart}
              customEnd={customEnd}
              onPresetChange={setPreset}
              onCustomChange={(s, e) => {
                setCustomStart(s);
                setCustomEnd(e);
              }}
              onNavigate={navigate}
            />
          )}

          {section === 'promo' && !readOnly && website && (
            <PromoControlView
              website={website}
              onPublished={(w) => {
                setWebsite(w);
                onWebsiteUpdated(w);
                refreshAll();
              }}
              onToast={showToast}
            />
          )}

          {section === 'members' && (
            <MembersView
              members={members}
              plans={plans}
              trainers={trainers}
              readOnly={readOnly}
              canAddMembers
              initialFilter={sectionFilter}
              selectedMemberId={selectedMemberId}
              prefillEnquiry={prefillEnquiry}
              onClearPrefill={() => setPrefillEnquiry(null)}
              onSelectMember={setSelectedMemberId}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'enquiries' && (
            <EnquiriesView
              enquiries={enquiries}
              readOnly={readOnly}
              onConvertToMember={(enq) => {
                setPrefillEnquiry(enq);
                setSection('members');
                setSelectedMemberId(null);
              }}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'plans' && (
            <MembershipsView
              plans={plans}
              renewalHistory={renewalHistory}
              readOnly={readOnly}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'expiring' && (
            <ExpiringView
              members={members}
              initialBucket={sectionFilter}
              onOpenMember={openMemberProfile}
            />
          )}

          {section === 'payments' && (
            <PaymentsView
              summary={paymentSummary}
              payments={payments}
              members={members}
              pendingMembers={pendingMembers}
              readOnly={readOnly}
              initialFilter={sectionFilter}
              onRefresh={refreshAll}
              onOpenMember={openMemberProfile}
              onToast={showToast}
            />
          )}

          {section === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              readOnly={readOnly}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'trainers' && (
            <TrainersView
              trainers={trainers}
              readOnly={readOnly}
              onOpenMember={openMemberProfile}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              activityLogs={activityLogs}
              readOnly={readOnly}
              onOpenMember={openMemberProfile}
              onOpenEnquiries={() => navigate('enquiries')}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'communications' && (
            <ManualCommunicationView
              members={members}
              notes={commNotes}
              readOnly={readOnly}
              onOpenMember={openMemberProfile}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          )}

          {section === 'blog' && !readOnly && (
            <BlogManagerView
              blogs={blogs}
              onRefresh={refreshAll}
              onOpenPublicBlog={(post) => {
                if (onOpenPublicBlog) onOpenPublicBlog(post);
                else window.open(`/blog/${encodeURIComponent(post.slug)}`, '_self');
              }}
              onToast={showToast}
            />
          )}

          {section === 'website' && !readOnly && website && (
            <WebsiteEditorView
              initialWebsite={website}
              plans={plans}
              blogs={blogs}
              trainers={trainers.map((t) => ({
                id: t.id,
                fullName: t.fullName,
                photoUrl: t.photoUrl,
                specialisation: t.specialisation,
                notes: t.notes,
              }))}
              onPublished={(w) => {
                setWebsite(w);
                onWebsiteUpdated(w);
                refreshAll();
              }}
              onToast={showToast}
            />
          )}

          {section === 'reports' && <ReportsView onToast={showToast} />}

          {section === 'settings' && !readOnly && <SettingsView onToast={showToast} />}
        </main>
      </div>

      {/* Live Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-3 text-xs font-medium shadow-xl animate-fade-in ${
            toast.tone === 'err'
              ? 'border-red-500/40 bg-[#1a1014] text-red-300'
              : 'border-[#7DD3FC]/40 bg-[#0E131B] text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
