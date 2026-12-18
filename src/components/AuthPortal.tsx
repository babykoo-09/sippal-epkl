import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import type { AppRoute, JurusanCode, UserRole } from '../types/epkl';
import { RiverContourAccent } from './BotanicalSymbols';

interface AuthPortalProps {
  portalRole: UserRole;
  onSelectPortalRole: (role: UserRole) => void;
  onOpenPublicPage: (page: Extract<AppRoute, 'privacy' | 'terms' | 'cookedby'>) => void;
}

const PORTAL_META: Record<UserRole, { title: string; subtitle: string; previewLabel: string }> = {
  siswa: {
    title: 'Masuk Portal Siswa PKL',
    subtitle: 'Presensi kehadiran geofence, jurnal harian, dan riwayat prakerin',
    previewLabel: 'Pratinjau Siswa',
  },
  guru: {
    title: 'Masuk Guru Pembimbing',
    subtitle: 'Pengawasan kehadiran, foto kegiatan, dan validasi jurnal bimbingan',
    previewLabel: 'Pratinjau Guru',
  },
  instansi: {
    title: 'Masuk Instansi / IDUKA',
    subtitle: 'Penilaian kompetensi dan observasi siswa magang di instansi',
    previewLabel: 'Pratinjau Instansi',
  },
  admin: {
    title: 'Masuk Admin & Koordinator',
    subtitle: 'Pemetaan lokasi IDUKA, jadwal kerja, foto tampilan web, dan kelola pengguna',
    previewLabel: 'Pratinjau Admin',
  },
};

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = (err as { message?: string })?.message || '';
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format alamat email tidak valid.';
  }
  if (code === 'auth/weak-password') {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter (disarankan 8+ karakter).';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Email atau password salah. Periksa kembali kredensial Anda.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat lalu coba lagi.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela login Google ditutup sebelum proses selesai.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Provider Email & Password belum diaktifkan di Firebase Console. Silakan gunakan Masuk Google atau Pratinjau.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Tidak dapat terhubung ke jaringan. Periksa koneksi internet Anda.';
  }
  return msg || 'Terjadi kesalahan saat memproses autentikasi.';
}

export function AuthPortal({
  portalRole,
  onSelectPortalRole,
  onOpenPublicPage,
}: AuthPortalProps) {
  const {
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    enterDemoMode,
    webSettings,
  } = useEpkl();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const meta = PORTAL_META[portalRole];
  const registrationEnabled = webSettings.izinkanRegistrasi !== false;

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  const [regNama, setRegNama] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regJurusan, setRegJurusan] = useState<JurusanCode>('PPLG');
  const [regKelas, setRegKelas] = useState('XII PPLG 1');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);

  const handleJurusanChange = (val: JurusanCode) => {
    setRegJurusan(val);
    if (val === 'PPLG' && regKelas.startsWith('XII ')) setRegKelas('XII PPLG 1');
    if (val === 'TKR' && regKelas.startsWith('XII ')) setRegKelas('XII TKR 1');
    if (val === 'AKL' && regKelas.startsWith('XII ')) setRegKelas('XII AKL 1');
  };

  const switchToMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
    if (nextMode === 'register' && portalRole !== 'siswa') {
      onSelectPortalRole('siswa');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!loginEmail.trim() || !loginPassword) {
      setErrorMsg('Email dan password wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      await loginWithEmail(loginEmail, loginPassword);
      setSuccessMsg('Berhasil masuk! Mengarahkan ke dashboard Anda...');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (regNama.trim().length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!regEmail.trim().includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }
    if (!agreeTerms) {
      setErrorMsg('Harap setujui Kebijakan Privasi & Syarat Penggunaan SIPPAL.');
      return;
    }

    setLoading(true);
    try {
      await registerWithEmail({
        nama: regNama,
        email: regEmail,
        password: regPassword,
        kelas: regKelas,
        jurusan: regJurusan,
      });
      setSuccessMsg('Registrasi berhasil! Mengarahkan ke dashboard siswa...');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
      setSuccessMsg('Berhasil masuk dengan Google! Mengarahkan ke dashboard...');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between bg-[#F6F8F4] text-[#1A221A] overflow-x-hidden">
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
        <div className="w-full max-w-[460px] space-y-5 epkl-reveal">
          {/* App Identity Header */}
          <div className="text-center space-y-2">
            <img
              src={webSettings.logoUrl || '/logo-smk-alfatah.png'}
              alt={`Logo ${webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}`}
              className="w-12 h-12 object-contain mx-auto"
              referrerPolicy="no-referrer"
            />
            <div className="space-y-0.5">
              <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-[-0.025em] text-[#1A221A]">
                SIPPAL
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#196B19]">
                Sistem Presensi Prakerin Al-Fatah
              </p>
              <p className="text-xs text-[#4A554A]">
                {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'} · TA{' '}
                <span className="font-mono tabular-nums text-[#2B5B84]">
                  {webSettings.tahunAjaran || '2025/2026'}
                </span>
              </p>
            </div>
            <RiverContourAccent className="w-28 h-3.5 mx-auto opacity-80" />
          </div>

          {webSettings.pengumuman && (
            <div className="epkl-card p-3.5 bg-[#FFFBEB] border-[#FFD700] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#7A5900] shrink-0 mt-0.5" />
              <div className="text-xs text-[#7A5900] leading-relaxed">
                <span className="font-semibold">Pengumuman Koordinator: </span>
                <span>{webSettings.pengumuman}</span>
              </div>
            </div>
          )}

          {/* Focused Login / Register Card */}
          <div className="epkl-card p-6 sm:p-7 space-y-5">
            {/* Primary Mode Tabs: Masuk | Daftar Akun */}
            <div
              role="tablist"
              aria-label="Pilih mode autentikasi"
              className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#F0F0F0] border border-[#DCE2D8]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchToMode('login')}
                className={`min-h-[42px] rounded-md text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#228B22] text-white shadow-xs'
                    : 'text-[#4A554A] hover:text-[#1A221A] hover:bg-white/70'
                }`}
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>Masuk</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchToMode('register')}
                className={`min-h-[42px] rounded-md text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#228B22] text-white shadow-xs'
                    : 'text-[#4A554A] hover:text-[#1A221A] hover:bg-white/70'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Daftar Akun</span>
              </button>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-lg bg-[#FDF0F0] border border-[#CC0000]/30 text-[#990000] text-sm flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#CC0000]" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-[#196B19] text-sm flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#228B22]" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                {/* Portal Role Selector */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#4A554A]">Portal Peran</p>
                  <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8]">
                    {(
                      [
                        ['siswa', 'Siswa'],
                        ['guru', 'Guru'],
                        ['instansi', 'Instansi'],
                        ['admin', 'Admin'],
                      ] as const
                    ).map(([r, label]) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setErrorMsg('');
                          setSuccessMsg('');
                          onSelectPortalRole(r);
                        }}
                        className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          portalRole === r
                            ? 'bg-white text-[#1A221A] shadow-xs border border-[#DCE2D8]'
                            : 'text-[#4A554A] hover:text-[#1A221A] hover:bg-white/60'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-0.5 pb-3 border-b border-[#DCE2D8]">
                  <h2 className="text-lg font-bold tracking-[-0.02em] text-[#1A221A]">
                    {meta.title}
                  </h2>
                  <p className="text-xs text-[#4A554A]">{meta.subtitle}</p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-[#1A221A]"
                  >
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-[#6B766B] absolute left-3.5 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nama@email.com"
                      disabled={loading}
                      required
                      className="epkl-input w-full h-11 pl-10 pr-4 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-[#1A221A]"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-[#6B766B] absolute left-3.5 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password"
                      disabled={loading}
                      required
                      className="epkl-input w-full h-11 pl-10 pr-11 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-1.5 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B766B] hover:text-[#1A221A] cursor-pointer"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="epkl-btn-primary w-full min-h-[44px] py-3 text-sm cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Memproses...' : 'Masuk ke SIPPAL'}
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#DCE2D8]" />
                  <span className="shrink mx-3 text-xs text-[#6B766B]">atau</span>
                  <div className="flex-grow border-t border-[#DCE2D8]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="epkl-btn-outline min-h-[44px] px-4 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#4682B4] shrink-0" />
                    <span>Masuk Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => enterDemoMode(portalRole)}
                    className="epkl-btn-accent min-h-[44px] px-4 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>{meta.previewLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                <p className="text-center text-xs text-[#4A554A] pt-3 border-t border-[#DCE2D8]">
                  {registrationEnabled ? (
                    <>
                      Belum punya akun?{' '}
                      <button
                        type="button"
                        onClick={() => switchToMode('register')}
                        className="font-semibold text-[#228B22] hover:underline cursor-pointer"
                      >
                        Daftar sekarang
                      </button>
                    </>
                  ) : (
                    'Pendaftaran akun siswa mandiri sedang ditutup oleh Koordinator PKL.'
                  )}
                </p>
              </form>
            ) : !registrationEnabled ? (
              <div className="space-y-4 py-2 text-center">
                <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-xs text-[#7A5900] leading-relaxed">
                  Pendaftaran akun siswa mandiri sedang ditutup oleh Admin/Koordinator PKL. Silakan
                  hubungi pembimbing sekolah untuk pembuatan akun atau masuk menggunakan akun yang
                  sudah ada.
                </div>
                <button
                  type="button"
                  onClick={() => switchToMode('login')}
                  className="epkl-btn-primary w-full min-h-[44px] py-2.5 text-sm cursor-pointer"
                >
                  Kembali ke Halaman Masuk
                </button>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                <div className="space-y-0.5 pb-3 border-b border-[#DCE2D8]">
                  <h2 className="text-lg font-bold tracking-[-0.02em] text-[#1A221A] flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-[#228B22]" />
                    <span>Daftar Akun Siswa PKL</span>
                  </h2>
                  <p className="text-xs text-[#4A554A]">
                    Lengkapi data berikut untuk membuat akun SIPPAL dan langsung menuju dashboard.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-nama"
                    className="block text-sm font-medium text-[#1A221A]"
                  >
                    Nama Lengkap
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-[#6B766B] absolute left-3.5 pointer-events-none" />
                    <input
                      id="reg-nama"
                      type="text"
                      value={regNama}
                      onChange={(e) => setRegNama(e.target.value)}
                      placeholder="Contoh: Siti Rahmawati"
                      disabled={loading}
                      maxLength={100}
                      required
                      className="epkl-input w-full h-11 pl-10 pr-4 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-jurusan"
                      className="block text-sm font-medium text-[#1A221A]"
                    >
                      Jurusan
                    </label>
                    <select
                      id="reg-jurusan"
                      value={regJurusan}
                      onChange={(e) => handleJurusanChange(e.target.value as JurusanCode)}
                      disabled={loading}
                      className="epkl-input w-full h-11 px-3 text-sm"
                    >
                      <option value="PPLG">PPLG</option>
                      <option value="TKR">TKR</option>
                      <option value="AKL">AKL</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-kelas"
                      className="block text-sm font-medium text-[#1A221A]"
                    >
                      Kelas
                    </label>
                    <input
                      id="reg-kelas"
                      type="text"
                      value={regKelas}
                      onChange={(e) => setRegKelas(e.target.value)}
                      placeholder="XII PPLG 1"
                      disabled={loading}
                      maxLength={40}
                      className="epkl-input w-full h-11 px-3.5 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-[#1A221A]"
                  >
                    Alamat Email
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-[#6B766B] absolute left-3.5 pointer-events-none" />
                    <input
                      id="reg-email"
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="peserta@email.com"
                      disabled={loading}
                      maxLength={160}
                      required
                      className="epkl-input w-full h-11 pl-10 pr-4 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-[#1A221A]"
                    >
                      Password
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-[#6B766B] absolute left-3.5 pointer-events-none" />
                      <input
                        id="reg-password"
                        type={showRegPass ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        disabled={loading}
                        minLength={6}
                        required
                        className="epkl-input w-full h-11 pl-10 pr-11 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        aria-label={showRegPass ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B766B] hover:text-[#1A221A] cursor-pointer"
                      >
                        {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="reg-confirm-password"
                      className="block text-sm font-medium text-[#1A221A]"
                    >
                      Konfirmasi Password
                    </label>
                    <input
                      id="reg-confirm-password"
                      type={showRegPass ? 'text' : 'password'}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Ulangi password"
                      disabled={loading}
                      minLength={6}
                      required
                      className="epkl-input w-full h-11 px-3.5 text-sm"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#4A554A] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 rounded border-[#C8D2C4] accent-[#228B22]"
                  />
                  <span>
                    Saya menyetujui{' '}
                    <button
                      type="button"
                      onClick={() => onOpenPublicPage('privacy')}
                      className="text-[#4682B4] underline cursor-pointer"
                    >
                      Kebijakan Privasi
                    </button>{' '}
                    dan{' '}
                    <button
                      type="button"
                      onClick={() => onOpenPublicPage('terms')}
                      className="text-[#4682B4] underline cursor-pointer"
                    >
                      Syarat Penggunaan
                    </button>{' '}
                    SIPPAL.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="epkl-btn-primary w-full min-h-[44px] py-3 text-sm cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Mendaftarkan Akun...' : 'Daftar & Masuk ke Dashboard'}
                </button>

                <p className="text-center text-xs text-[#4A554A] pt-3 border-t border-[#DCE2D8]">
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchToMode('login')}
                    className="font-semibold text-[#228B22] hover:underline cursor-pointer"
                  >
                    Masuk di sini
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Quiet Compact Footer */}
      <footer className="py-5 px-4 text-center text-xs text-[#6B766B] border-t border-[#DCE2D8] bg-white/80">
        <div className="max-w-[460px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            © {new Date().getFullYear()} SIPPAL · {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenPublicPage('privacy')}
              className="hover:text-[#1A221A] transition-colors cursor-pointer"
            >
              Privasi
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenPublicPage('terms')}
              className="hover:text-[#1A221A] transition-colors cursor-pointer"
            >
              Syarat
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenPublicPage('cookedby')}
              className="hover:text-[#1A221A] transition-colors cursor-pointer"
            >
              Tentang SIPPAL
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
