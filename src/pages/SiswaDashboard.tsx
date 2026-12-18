import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  GraduationCap,
  MapPin,
  Pencil,
  UserCheck,
} from 'lucide-react';
import { ProfileEditModal } from '../components/ProfileEditModal';
import { useEpkl } from '../context/EpklContext';
import { formatTanggalIso, KODE_HARI, SEMUA_HARI } from '../data/epklReference';
import type { AppRoute } from '../types/epkl';

interface SiswaDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

const HARI_MINGGU_MAP = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function SiswaDashboard({ onNavigate }: SiswaDashboardProps) {
  const { profile, privateInfo, jurnals, absensis, lokasis, serverClock, webSettings } = useEpkl();
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const todayIso = serverClock?.wibDate || formatTanggalIso();
  const hariIni = serverClock?.dayNameWib || HARI_MINGGU_MAP[new Date().getDay()];
  const hariPklAktif = profile?.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const isHariKerja = hariPklAktif.includes(hariIni);

  const jurnalHariIni = useMemo(
    () => jurnals.find((j) => j.tanggal === todayIso),
    [jurnals, todayIso]
  );

  const absensiHariIni = useMemo(
    () => absensis.find((a) => a.tanggal === todayIso) || null,
    [absensis, todayIso]
  );

  const stats = useMemo(() => {
    const dayStatusMap = new Map<string, string>();
    jurnals.forEach((j) => {
      if (!j.isDraft) dayStatusMap.set(j.tanggal, j.kategori);
    });
    absensis.forEach((a) => {
      dayStatusMap.set(a.tanggal, a.status);
    });

    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    dayStatusMap.forEach((st) => {
      if (st === 'hadir') hadir += 1;
      if (st === 'sakit') sakit += 1;
      if (st === 'izin') izin += 1;
      if (st === 'alpa') alpa += 1;
    });
    const approved = jurnals.filter((j) => j.statusValidasi === 'approved').length;
    return { total: jurnals.length, hadir, sakit, izin, alpa, approved };
  }, [jurnals, absensis]);

  if (!profile) return null;

  const activeIduka = lokasis[0]?.namaIduka || profile.idukaNama || 'Belum ditetapkan';
  const activePembimbing =
    lokasis[0]?.pembimbingLapangan || profile.pembimbingNama || 'Belum ditentukan';
  const activeGuruPembimbing = profile.pembimbingGuruNama || 'Belum ditetapkan Admin';
  const cardPhotoSrc =
    profile.avatarUrl ||
    (webSettings.tampilkanFotoHero !== false
      ? webSettings.heroImageUrl || '/src/assets/images/hero_sekolah_pkl_1797487381801.jpg'
      : '');

  return (
    <div className="space-y-6">
      <ProfileEditModal open={editProfileOpen} onClose={() => setEditProfileOpen(false)} />

      {/* Hero Banner */}
      <section className="epkl-card p-6 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center gap-5 relative">
          {cardPhotoSrc ? (
            <div className="w-full md:w-44 aspect-[4/3] rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F0F0F0] shrink-0">
              <img
                src={cardPhotoSrc}
                alt={`Foto ${profile.nama}`}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-lg bg-[#228B22] text-white flex items-center justify-center text-2xl font-bold shrink-0">
              {profile.nama.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-xs font-semibold text-[#196B19] tracking-wide">
              Peserta PKL · {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1A221A] tracking-tight truncate">
              {profile.nama}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#4A554A]">
              <span>Jurusan {profile.jurusan}</span>
              <span aria-hidden="true">·</span>
              <span>Kelas {profile.kelas || '-'}</span>
              {privateInfo?.email && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-[#2B5B84]">{privateInfo.email}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditProfileOpen(true)}
              className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-4 h-4 text-[#228B22]" />
              <span>Ubah Profil</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('absensi')}
              className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm whitespace-nowrap cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4 text-[#4682B4]" />
              <span>
                {absensiHariIni
                  ? `Absensi: ${absensiHariIni.status === 'hadir' ? 'Berangkat' : absensiHariIni.status.toUpperCase()}`
                  : 'Isi Absensi'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jurnal-tambah')}
              className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>{jurnalHariIni ? 'Lihat Jurnal Hari Ini' : 'Isi Jurnal Hari Ini'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Asymmetric Placement & Schedule Grid */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-5 epkl-card p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#4682B4]" />
              <h2 className="text-sm font-bold text-[#1A221A]">Tempat PKL &amp; Pembimbing</h2>
            </div>
            <span className="text-xs text-[#6B766B]">Ditetapkan Sekolah</span>
          </div>

          <div className="space-y-1.5">
            <p className="text-base font-bold text-[#1A221A] truncate">{activeIduka}</p>
            <p className="text-xs text-[#4A554A] flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 shrink-0 text-[#228B22]" />
              <span>
                Guru Pembimbing:{' '}
                <strong className="text-[#1A221A]">{activeGuruPembimbing}</strong>
              </span>
            </p>
            <p className="text-xs text-[#4A554A] flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#8B4513]" />
              <span>Pembimbing IDUKA: {activePembimbing}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('location')}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B5B84] hover:underline cursor-pointer w-fit"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Cek Peta &amp; Geofence</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="md:col-span-4 epkl-card p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#228B22]" />
              <h2 className="text-sm font-bold text-[#1A221A]">Hari PKL</h2>
            </div>
            <span className="text-xs text-[#6B766B]">Jadwal Resmi</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {SEMUA_HARI.map((day) => {
              const active = hariPklAktif.includes(day);
              const isToday = day === hariIni;
              return (
                <div
                  key={day}
                  title={day}
                  className={`py-2 rounded-md text-xs font-semibold text-center border ${
                    active
                      ? 'bg-[#228B22] text-white border-[#228B22]'
                      : 'bg-[#F0F0F0] text-[#6B766B] border-[#DCE2D8]'
                  } ${isToday ? 'ring-2 ring-[#FFD700] ring-offset-1 ring-offset-white' : ''}`}
                >
                  {KODE_HARI[day]}
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#4A554A]">
            Hari ini ({hariIni}):{' '}
            <strong className={isHariKerja ? 'text-[#196B19]' : 'text-[#8A6500]'}>
              {isHariKerja ? 'Jadwal Berangkat PKL' : 'Libur PKL'}
            </strong>
          </p>
        </div>

        <div className="md:col-span-3 epkl-card p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#CC5500]" />
              <h2 className="text-sm font-bold text-[#1A221A]">Jam Kerja</h2>
            </div>
            <span className="text-xs text-[#6B766B]">WIB</span>
          </div>

          <div className="text-xl font-bold font-mono text-[#1A221A] tabular-nums">
            {profile.jamMulai || '08:00'} <span className="text-[#6B766B] font-normal">→</span>{' '}
            {profile.jamSelesai || '16:00'}
          </div>

          <p className="text-xs text-[#4A554A]">
            Batas pengisian jurnal pukul <span className="font-mono font-semibold text-[#CC5500]">18.00</span> WIB.
          </p>
        </div>
      </section>

      {/* Attendance & Journal Summary */}
      <section className="epkl-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-bold text-[#1A221A]">
              Ringkasan Kehadiran &amp; Jurnal
            </h2>
            <p className="text-xs text-[#4A554A]">
              Data tersinkron otomatis dari jurnal harian Anda.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('jurnal')}
              className="text-xs font-semibold text-[#2B5B84] hover:underline cursor-pointer"
            >
              Daftar Jurnal
            </button>
            <span aria-hidden="true" className="text-[#DCE2D8]">
              |
            </span>
            <button
              type="button"
              onClick={() => onNavigate('riwayat')}
              className="text-xs font-semibold text-[#196B19] hover:underline cursor-pointer"
            >
              Lihat Riwayat &amp; Absensi
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="p-4 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8]">
            <p className="text-xs text-[#4A554A]">Total Jurnal</p>
            <p className="text-2xl font-bold font-mono text-[#1A221A] tabular-nums mt-1">
              {stats.total}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30">
            <p className="text-xs text-[#196B19]">Hadir</p>
            <p className="text-2xl font-bold font-mono text-[#196B19] tabular-nums mt-1">
              {stats.hadir}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FFD700]">
            <p className="text-xs text-[#7A5900]">Sakit</p>
            <p className="text-2xl font-bold font-mono text-[#8A6500] tabular-nums mt-1">
              {stats.sakit}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#EEF4F9] border border-[#4682B4]/35">
            <p className="text-xs text-[#1D3E5B]">Izin</p>
            <p className="text-2xl font-bold font-mono text-[#2B5B84] tabular-nums mt-1">
              {stats.izin}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#FDF0F0] border border-[#CC0000]/30">
            <p className="text-xs text-[#990000]">Alpa</p>
            <p className="text-2xl font-bold font-mono text-[#CC0000] tabular-nums mt-1">
              {stats.alpa}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F6F8F4] border border-[#8B4513]/30">
            <p className="text-xs text-[#8B4513]">Tervalidasi</p>
            <p className="text-2xl font-bold font-mono text-[#8B4513] tabular-nums mt-1">
              {stats.approved}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
