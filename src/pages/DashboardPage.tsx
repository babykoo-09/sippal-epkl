import React from 'react';
import { useEpkl } from '../context/EpklContext';
import type { AppRoute } from '../types/epkl';
import { AdminDashboard } from './AdminDashboard';
import { GuruDashboard } from './GuruDashboard';
import { InstansiDashboard } from './InstansiDashboard';
import { SiswaDashboard } from './SiswaDashboard';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { profile } = useEpkl();

  if (!profile) return null;

  switch (profile.role) {
    case 'guru':
      return <GuruDashboard onNavigate={onNavigate} />;
    case 'instansi':
      return <InstansiDashboard onNavigate={onNavigate} />;
    case 'admin':
      return <AdminDashboard onNavigate={onNavigate} />;
    case 'siswa':
    default:
      return <SiswaDashboard onNavigate={onNavigate} />;
  }
}
