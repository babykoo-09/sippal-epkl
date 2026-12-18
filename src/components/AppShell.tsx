import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  Check,
  ClipboardCheck,
  Eye,
  Grid,
  History,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import { formatTanggalIso } from '../data/epklReference';
import type { AppRoute } from '../types/epkl';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ReactNode;
}

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  const {
    profile,
    jurnals,
    logout,
    isOnline,
    serverClock,
    webSettings,
    notifications,
    markNotificationRead,
  } = useEpkl();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const role = profile?.role || 'siswa';
  const todayIso = serverClock?.wibDate || formatTanggalIso();

  const hasTodayJurnal = useMemo(
    () => jurnals.some((j) => j.tanggal === todayIso && !j.isDraft),
    [jurnals, todayIso]
  );

  const activeAlerts = useMemo(() => {
    const list = [...notifications];
    if (role === 'siswa' && !hasTodayJurnal && serverClock?.isReminder16) {
      list.unshift({
        id: 'auto-reminder-16',
        targetUid: profile?.uid || '',
        title: 'Pengingat 16.00 WIB: Jurnal Belum Diisi',
        message: `Segera lengkapi jurnal kegiatan hari ini (${todayIso}) sebelum pukul 18.00 WIB.`,
        type: 'reminder',
        read: false,
      });
    }
    return list;
  }, [notifications, role, profile?.uid, hasTodayJurnal, serverClock?.isReminder16, todayIso]);

  const unreadCount = activeAlerts.filter((n) => !n.read).length;

  const navItems: NavItem[] = useMemo(() => {
    if (role === 'siswa') {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: <Grid className="w-4 h-4" /> },
        { id: 'absensi', label: 'Absensi', icon: <CalendarCheck className="w-4 h-4" /> },
        { id: 'jurnal', label: 'Jurnal', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'riwayat', label: 'Riwayat', icon: <History className="w-4 h-4" /> },
        { id: 'location', label: 'Lokasi', icon: <MapPin className="w-4 h-4" /> },
        { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
      ];
    }
    if (role === 'guru') {
      return [
        { id: 'dashboard', label: 'Pengawasan', icon: <Grid className="w-4 h-4" /> },
        { id: 'validasi', label: 'Jurnal & TTD', icon: <ClipboardCheck className="w-4 h-4" /> },
        { id: 'galeri', label: 'Galeri', icon: <ImageIcon className="w-4 h-4" /> },
        { id: 'location', label: 'Lokasi PKL', icon: <MapPin className="w-4 h-4" /> },
        { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
      ];
    }
    if (role === 'instansi') {
      return [
        { id: 'dashboard', label: 'Penilaian', icon: <Award className="w-4 h-4" /> },
        { id: 'observasi', label: 'Observasi', icon: <Eye className="w-4 h-4" /> },
        { id: 'location', label: 'Lokasi IDUKA', icon: <MapPin className="w-4 h-4" /> },
        { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
      ];
    }
    return [
      { id: 'dashboard', label: 'Dashboard', icon: <Grid className="w-4 h-4" /> },
      { id: 'koordinator', label: 'Koordinator', icon: <ShieldCheck className="w-4 h-4" /> },
      { id: 'location', label: 'Geofence', icon: <MapPin className="w-4 h-4" /> },
      { id: 'galeri', label: 'Galeri', icon: <ImageIcon className="w-4 h-4" /> },
      { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
    ];
  }, [role]);

  const mobileBottomItems: NavItem[] = useMemo(() => {
    if (role === 'siswa') {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: <Grid className="w-4 h-4" /> },
        { id: 'absensi', label: 'Absensi', icon: <CalendarCheck className="w-4 h-4" /> },
        { id: 'jurnal', label: 'Jurnal', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'riwayat', label: 'Riwayat', icon: <History className="w-4 h-4" /> },
        { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
      ];
    }
    if (role === 'guru') {
      return [
        { id: 'dashboard', label: 'Siswa', icon: <Grid className="w-4 h-4" /> },
        { id: 'validasi', label: 'Jurnal', icon: <ClipboardCheck className="w-4 h-4" /> },
        { id: 'galeri', label: 'Galeri', icon: <ImageIcon className="w-4 h-4" /> },
        { id: 'location', label: 'Lokasi', icon: <MapPin className="w-4 h-4" /> },
        { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
      ];
    }
    if (role === 'instansi') {
      return [
        { id: 'dashboard', label: 'Nilai', icon: <Award className="w-4 h-4" /> },
        { id: 'observasi', label: 'Observasi', icon: <Eye className="w-4 h-4" /> },
        { id: 'location', label: 'Lokasi', icon: <MapPin className="w-4 h-4" /> },
        { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
      ];
    }
    return [
      { id: 'dashboard', label: 'Home', icon: <Grid className="w-4 h-4" /> },
      { id: 'koordinator', label: 'Jadwal', icon: <ShieldCheck className="w-4 h-4" /> },
      { id: 'location', label: 'Lokasi', icon: <MapPin className="w-4 h-4" /> },
      { id: 'galeri', label: 'Galeri', icon: <ImageIcon className="w-4 h-4" /> },
      { id: 'keamanan', label: 'Akun', icon: <User className="w-4 h-4" /> },
    ];
  }, [role, navItems]);

  const handleNav = (id: AppRoute) => {
    onNavigate(id);
    setDrawerOpen(false);
    setNotifOpen(false);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F6F8F4] text-[#1A221A] overflow-x-hidden">
      {/* Desktop Sticky Top Navbar — Clean 3-Zone Contract */}
      <header className="hidden lg:block sticky top-0 z-[100] border-b border-[#DCE2D8] bg-white/95 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={webSettings.logoUrl || '/logo-smk-alfatah.png'}
              alt="Logo SMK Al-Fatah"
              className="w-8 h-8 object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg tracking-[-0.02em] text-[#1A221A]">
              SIPPAL · Al-Fatah
            </span>
          </button>

          <nav aria-label="Navigasi utama" className="flex items-center gap-2 overflow-x-auto">
            {navItems.map((item) => {
              const active =
                activeRoute === item.id ||
                (item.id === 'jurnal' && activeRoute === 'jurnal-tambah');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#228B22] text-white font-semibold'
                      : 'text-[#4A554A] font-medium hover:text-[#1A221A] hover:bg-[#F0F0F0]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Pusat Notifikasi"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] text-[#4A554A] hover:text-[#1A221A] hover:border-[#4682B4] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full bg-[#CC0000] text-white text-[10px] font-bold tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CC0000]/25 bg-[#FDF0F0] text-xs font-semibold text-[#990000] hover:bg-[#FBE2E2] cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-[100] h-14 px-4 border-b border-[#DCE2D8] bg-white/95 backdrop-blur-md flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Buka menu navigasi"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center -ml-2 rounded-lg text-[#1A221A] cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <img
            src={webSettings.logoUrl || '/logo-smk-alfatah.png'}
            alt="SMK Al-Fatah"
            className="w-6 h-6 object-contain"
            referrerPolicy="no-referrer"
          />
          <span className="font-display text-base tracking-[-0.02em] text-[#1A221A]">
            SIPPAL · Al-Fatah
          </span>
        </div>
        <button
          type="button"
          onClick={() => setNotifOpen((v) => !v)}
          aria-label="Notifikasi"
          className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#1A221A] cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 px-1 rounded-full bg-[#CC0000] text-white text-[9px] font-bold">
              {unreadCount}
            </span>
          )}
        </button>
      </header>

      {/* Notification Popover */}
      {notifOpen && (
        <div className="fixed inset-x-4 top-16 lg:left-auto lg:right-6 lg:top-20 lg:w-96 z-[300] epkl-card p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#DCE2D8] pb-2">
            <h2 className="text-sm font-bold text-[#1A221A]">
              Notifikasi ({unreadCount} baru)
            </h2>
            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="p-1.5 rounded-lg text-[#6B766B] hover:bg-[#F0F0F0] hover:text-[#1A221A] cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {activeAlerts.length === 0 ? (
            <p className="text-xs text-[#6B766B] py-4 text-center">
              Tidak ada notifikasi baru saat ini.
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {activeAlerts.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    n.read
                      ? 'border-[#DCE2D8] bg-[#F6F8F4] opacity-80'
                      : 'border-[#4682B4]/35 bg-[#EEF4F9]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[#1A221A]">{n.title}</p>
                    {!n.read && n.id !== 'auto-reminder-16' && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="text-[#228B22] hover:underline shrink-0 cursor-pointer"
                        title="Tandai sudah dibaca"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[#4A554A] leading-relaxed">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[300] flex">
          <div className="fixed inset-0 bg-[#1A221A]/40 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] h-full bg-white border-r border-[#DCE2D8] p-4 flex flex-col justify-between z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#DCE2D8]">
                <div className="flex items-center gap-2.5">
                  <img
                    src={webSettings.logoUrl || '/logo-smk-alfatah.png'}
                    alt="Logo SMK Al-Fatah"
                    className="w-8 h-8 object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <span className="font-display text-lg tracking-[-0.02em] text-[#1A221A]">
                    SIPPAL · Al-Fatah
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Tutup menu"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#4A554A] hover:text-[#1A221A] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-2 py-1 text-xs text-[#4A554A] flex items-center justify-between">
                <span className="capitalize font-semibold text-[#1A221A]">{role}</span>
                {serverClock && (
                  <span className="font-mono tabular-nums text-[#2B5B84] font-medium">
                    {serverClock.wibTime} WIB
                  </span>
                )}
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const active =
                    activeRoute === item.id ||
                    (item.id === 'jurnal' && activeRoute === 'jurnal-tambah');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#228B22] text-white font-semibold'
                          : 'text-[#4A554A] font-medium hover:bg-[#F0F0F0] hover:text-[#1A221A]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="mt-4 w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-[#990000] hover:bg-[#FDF0F0] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-6 space-y-6 pb-24 lg:pb-12">
        {/* Contextual Workspace Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A554A] border-b border-[#DCE2D8] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#196B19] capitalize">{role}</span>
            <span aria-hidden="true">·</span>
            <span>{profile?.jurusan || 'PKL'}</span>
            {profile?.kelas && (
              <>
                <span aria-hidden="true">·</span>
                <span>{profile.kelas}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}</span>
          </div>
          {serverClock && (
            <div className="font-mono tabular-nums text-[#2B5B84] font-semibold">
              {serverClock.dayNameWib}, {serverClock.wibDate} · {serverClock.wibTime} WIB
            </div>
          )}
        </div>

        {!isOnline && (
          <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-[#7A5900] text-xs flex items-center gap-2.5">
            <WifiOff className="w-4 h-4 shrink-0 text-[#8A6500]" />
            <span>
              Koneksi terputus (Mode Offline). Draf jurnal tetap dapat disimpan di perangkat Anda.
            </span>
          </div>
        )}

        {webSettings.pengumuman && (
          <div className="p-3.5 rounded-lg bg-[#EEF4F9] border border-[#4682B4]/35 text-[#1D3E5B] text-xs">
            <strong className="font-semibold">Pengumuman Koordinator:</strong>{' '}
            {webSettings.pengumuman}
          </div>
        )}

        {role === 'siswa' && !hasTodayJurnal && serverClock?.isReminder16 && (
          <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-[#7A5900] text-xs flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong className="font-semibold">Pengingat 16.00 WIB:</strong> Jurnal harian hari ini
              belum diisi. Segera isi sebelum batas waktu pukul 18.00 WIB.
            </span>
            <button
              type="button"
              onClick={() => handleNav('jurnal-tambah')}
              className="epkl-btn-primary min-h-[38px] px-3.5 py-1.5 text-xs cursor-pointer whitespace-nowrap"
            >
              Isi Jurnal Sekarang
            </button>
          </div>
        )}

        <div className="epkl-reveal">{children}</div>

        <footer className="hidden lg:flex items-center justify-between pt-6 mt-8 border-t border-[#DCE2D8] text-xs text-[#6B766B]">
          <span>
            © {new Date().getFullYear()} SIPPAL (Sistem Presensi Prakerin Al-Fatah) ·{' '}
            {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleNav('privacy')}
              className="hover:text-[#1A221A] hover:underline cursor-pointer"
            >
              Kebijakan Privasi
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleNav('terms')}
              className="hover:text-[#1A221A] hover:underline cursor-pointer"
            >
              Syarat Penggunaan
            </button>
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[100] border-t border-[#DCE2D8] bg-white/95 backdrop-blur-md px-2 py-1"
      >
        <div
          className={`grid gap-1 ${
            mobileBottomItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
          }`}
        >
          {mobileBottomItems.map((item) => {
            const active =
              activeRoute === item.id ||
              (item.id === 'jurnal' && activeRoute === 'jurnal-tambah');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  active ? 'text-[#228B22] bg-[#EEF7EE]' : 'text-[#4A554A]'
                }`}
              >
                {item.icon}
                <span className="mt-0.5 truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
