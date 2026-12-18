import React, { useMemo, useState } from 'react';
import { Globe, Image as ImageIcon, MapPin, Pencil, ShieldCheck } from 'lucide-react';
import { JurnalChartsPanel } from '../components/JurnalChartsPanel';
import { ProfileEditModal } from '../components/ProfileEditModal';
import { useEpkl } from '../context/EpklContext';
import type { AppRoute } from '../types/epkl';

interface AdminDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const { profile, staffUsers, staffJurnals, staffLokasis, inviteCodes, webSettings } = useEpkl();
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const students = useMemo(() => staffUsers.filter((u) => u.role === 'siswa'), [staffUsers]);
  const pendingLokasis = useMemo(
    () => staffLokasis.filter((l) => (l.approvalStatus || 'pending') === 'pending').length,
    [staffLokasis]
  );
  const activeInvites = useMemo(
    () => inviteCodes.filter((c) => !c.used).length,
    [inviteCodes]
  );

  if (!profile) return null;

  const cardPhotoSrc =
    profile.avatarUrl ||
    (webSettings.tampilkanFotoHero !== false
      ? webSettings.heroImageUrl || '/src/assets/images/hero_sekolah_pkl_1797487381801.jpg'
      : '');

  return (
    <div className="space-y-6">
      <ProfileEditModal open={editProfileOpen} onClose={() => setEditProfileOpen(false)} />

      <section className="epkl-card p-6 sm:p-7 relative overflow-hidden flex flex-wrap items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 relative flex-1 min-w-0">
          {cardPhotoSrc && (
            <div className="w-full sm:w-40 aspect-[4/3] rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F0F0F0] shrink-0">
              <img
                src={cardPhotoSrc}
                alt={`Foto ${profile.nama}`}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#196B19]">
              Admin &amp; Pengelola Web · {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}
            </p>
            <h1 className="text-2xl font-bold text-[#1A221A] mt-1">{profile.nama}</h1>
            <p className="text-xs text-[#4A554A] mt-1 max-w-[65ch]">
              Tetapkan tempat PKL, guru pembimbing siswa &amp; jam kerja PKL, pantau
              grafik jurnal, dan kelola tampilan foto serta sistem web.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 relative">
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-4 h-4 text-[#228B22]" />
            <span>Ubah Profil</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('koordinator')}
            className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Atur Pembimbing, PKL &amp; Web</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('galeri')}
            className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Kelola Foto &amp; Galeri</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('location')}
            className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            <span>Peta &amp; Geofence</span>
          </button>
        </div>
      </section>

      <section className="epkl-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#EEF4F9] border border-[#4682B4]/30 text-[#4682B4] flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#1A221A]">
              Status Sistem Web ({webSettings.tahunAjaran || '2025/2026'})
            </p>
            <p className="text-xs text-[#4A554A] mt-0.5">
              Registrasi Mandiri Siswa:{' '}
              <strong
                className={
                  webSettings.izinkanRegistrasi !== false ? 'text-[#196B19]' : 'text-[#8A6500]'
                }
              >
                {webSettings.izinkanRegistrasi !== false ? 'Aktif' : 'Ditutup Sementara'}
              </strong>{' '}
              · Pengumuman Global:{' '}
              <strong className="text-[#1A221A]">
                {webSettings.pengumuman ? 'Aktif ditampilkan' : 'Tidak ada'}
              </strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('koordinator')}
          className="epkl-btn-outline min-h-[44px] px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
        >
          Kelola Pengaturan &amp; Pemetaan
        </button>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Total Siswa PKL</p>
          <p className="text-3xl font-bold font-mono text-[#1A221A] tabular-nums mt-1">
            {students.length}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Jurnal Terkumpul</p>
          <p className="text-3xl font-bold font-mono text-[#2B5B84] tabular-nums mt-1">
            {staffJurnals.length}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">IDUKA Pending</p>
          <p className="text-3xl font-bold font-mono text-[#CC5500] tabular-nums mt-1">
            {pendingLokasis}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Kode Undangan Aktif</p>
          <p className="text-3xl font-bold font-mono text-[#196B19] tabular-nums mt-1">
            {activeInvites}
          </p>
        </div>
      </section>

      <JurnalChartsPanel students={students} jurnals={staffJurnals} />
    </div>
  );
}
