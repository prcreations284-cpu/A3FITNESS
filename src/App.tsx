import { useCallback, useEffect, useState } from 'react';
import type { AuthUser, MembershipPlan, UserRole, WebsiteContent } from './shared/types';
import { apiRequest } from './client/api';
import { PublicWebsite } from './components/PublicWebsite';
import { AuthScreen } from './components/AuthScreen';
import { PortalShell } from './components/PortalShell';

interface PublicPayload {
  website: WebsiteContent;
  plans: MembershipPlan[];
  trainers: {
    id: string;
    fullName: string;
    photoUrl: string;
    specialisation: string;
    notes: string;
  }[];
}

export default function App() {
  const [view, setView] = useState<'public' | 'auth' | 'portal'>('public');
  const [preferredRole, setPreferredRole] = useState<UserRole>('agency_admin');
  const [publicData, setPublicData] = useState<PublicPayload | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bootError, setBootError] = useState('');

  const loadPublic = useCallback(async () => {
    try {
      const [site, auth] = await Promise.all([
        apiRequest<PublicPayload>('/api/public/site'),
        apiRequest<{ setupRequired: boolean; user: AuthUser | null }>('/api/auth/status'),
      ]);
      setPublicData(site);
      setSetupRequired(auth.setupRequired);
      if (auth.user) setUser(auth.user);
    } catch (err: any) {
      setBootError(err?.message || 'Unable to connect to A3FITNESS server.');
    }
  }, []);

  useEffect(() => {
    loadPublic();
  }, [loadPublic]);

  const handleOpenAuth = (role: UserRole = 'agency_admin') => {
    setPreferredRole(role);
    if (user && (user.role === role || user.role === 'agency_admin')) {
      setView('portal');
    } else {
      setView('auth');
    }
  };

  if (bootError) {
    return (
      <div className="min-h-screen bg-[#05070B] flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-500/30 bg-[#0E131B] p-6 text-center">
          <h1 className="font-display text-2xl font-bold text-white">A3FITNESS</h1>
          <p className="mt-2 text-sm text-red-400">{bootError}</p>
          <button
            type="button"
            onClick={() => {
              setBootError('');
              loadPublic();
            }}
            className="mt-4 rounded-lg bg-[#7DD3FC] px-4 py-2 text-xs font-semibold text-[#05070B] cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!publicData) {
    return (
      <div className="min-h-screen bg-[#05070B] flex items-center justify-center">
        <div className="text-center">
          <p className="font-display text-4xl font-bold tracking-tight text-white">
            A3<span className="text-[#7DD3FC]">FITNESS</span>
          </p>
          <p className="mt-2 text-xs text-[#888]">Loading platform...</p>
        </div>
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <AuthScreen
        setupRequired={setupRequired}
        preferredRole={preferredRole}
        heroImageUrl={publicData.website.heroImageUrl}
        onSuccess={(signedInUser) => {
          setUser(signedInUser);
          setSetupRequired(false);
          setView('portal');
        }}
        onBack={() => setView('public')}
      />
    );
  }

  if (view === 'portal' && user) {
    return (
      <PortalShell
        user={user}
        onLogout={() => {
          setUser(null);
          setView('public');
          loadPublic();
        }}
        onViewPublicSite={() => {
          loadPublic();
          setView('public');
        }}
        onWebsiteUpdated={(w) =>
          setPublicData((prev) => (prev ? { ...prev, website: w } : prev))
        }
      />
    );
  }

  return (
    <PublicWebsite
      website={publicData.website}
      plans={publicData.plans}
      trainers={publicData.trainers}
      onOpenAuth={handleOpenAuth}
    />
  );
}
