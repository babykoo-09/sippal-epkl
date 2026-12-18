import React, { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthPortal } from './components/AuthPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingScreen } from './components/LoadingScreen';
import { EpklProvider, useEpkl } from './context/EpklContext';
import { AbsensiPage } from './pages/AbsensiPage';
import { AdminKoordinatorPage } from './pages/AdminKoordinatorPage';
import { GaleriPage, KeamananPage, PublicInfoView, ValidasiPage } from './pages/AdminSecurityPages';
import { DashboardPage } from './pages/DashboardPage';
import { JurnalPage } from './pages/JurnalPage';
import { LocationPage, NilaiPage } from './pages/NilaiLokasiPage';
import { ObservasiPage } from './pages/ObservasiPage';
import { RiwayatPage } from './pages/RiwayatPage';
import type { AppRoute, UserRole } from './types/epkl';
import { canAccessRoute, getPortalPath, getRoleFromPath } from './utils/rbac';

function MainRouter() {
  const { authReady, firebaseUser, isDemoMode, profile } = useEpkl();
  const [splashDone, setSplashDone] = useState(false);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [publicPage, setPublicPage] = useState<'privacy' | 'terms' | 'cookedby' | null>(null);
  const [portalRole, setPortalRole] = useState<UserRole>(
    () => getRoleFromPath(window.location.pathname) || 'siswa'
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashDone(true), 850);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = getRoleFromPath(window.location.pathname);
      if (next) setPortalRole(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectPortalRole = (nextRole: UserRole) => {
    setPortalRole(nextRole);
    const nextPath = getPortalPath(nextRole);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  const isAuthenticated = Boolean(firebaseUser || isDemoMode) && Boolean(profile);
  const isHydratingSession = !authReady || (Boolean(firebaseUser) && !isDemoMode && !profile);

  useEffect(() => {
    if (!isAuthenticated || !profile?.role) return;
    setPublicPage(null);
    setActiveRoute('dashboard');
    const rolePath = getPortalPath(profile.role);
    if (window.location.pathname !== rolePath) {
      window.history.replaceState({}, '', rolePath);
    }
  }, [isAuthenticated, profile?.role, profile?.uid]);

  if (!splashDone || isHydratingSession) {
    return (
      <LoadingScreen
        message={
          firebaseUser && !profile
            ? 'Memuat profil & mengarahkan ke dashboard...'
            : 'Menyiapkan SIPPAL (Sistem Presensi Prakerin Al-Fatah)...'
        }
      />
    );
  }

  if (!isAuthenticated) {
    if (publicPage) {
      return (
        <div className="min-h-[100dvh] bg-[#F6F8F4] text-[#1A221A]">
          <PublicInfoView page={publicPage} onBack={() => setPublicPage(null)} />
        </div>
      );
    }
    return (
      <AuthPortal
        portalRole={portalRole}
        onSelectPortalRole={handleSelectPortalRole}
        onOpenPublicPage={(page) => setPublicPage(page)}
      />
    );
  }

  const safeRoute: AppRoute = canAccessRoute(profile?.role, activeRoute)
    ? activeRoute
    : 'dashboard';

  const renderPage = () => {
    switch (safeRoute) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveRoute} />;
      case 'absensi':
        return <AbsensiPage />;
      case 'jurnal':
        return <JurnalPage mode="list" onNavigate={setActiveRoute} />;
      case 'jurnal-tambah':
        return <JurnalPage mode="tambah" onNavigate={setActiveRoute} />;
      case 'riwayat':
        return <RiwayatPage />;
      case 'location':
        return <LocationPage />;
      case 'keamanan':
        return <KeamananPage />;
      case 'nilai':
        return <NilaiPage />;
      case 'validasi':
        return <ValidasiPage />;
      case 'observasi':
        return <ObservasiPage />;
      case 'galeri':
        return <GaleriPage />;
      case 'koordinator':
        return <AdminKoordinatorPage />;
      case 'privacy':
      case 'terms':
      case 'cookedby':
        return (
          <PublicInfoView page={safeRoute} onBack={() => setActiveRoute('dashboard')} />
        );
      default:
        return <DashboardPage onNavigate={setActiveRoute} />;
    }
  };

  return (
    <AppShell activeRoute={safeRoute} onNavigate={setActiveRoute}>
      {renderPage()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EpklProvider>
        <MainRouter />
      </EpklProvider>
    </ErrorBoundary>
  );
}
