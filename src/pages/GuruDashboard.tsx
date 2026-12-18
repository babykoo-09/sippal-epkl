import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Users,
  XCircle,
} from 'lucide-react';
import { ProfileEditModal } from '../components/ProfileEditModal';
import { useEpkl } from '../context/EpklContext';
import { formatTanggalIso } from '../data/epklReference';
import type { AppRoute, JurusanCode } from '../types/epkl';
import { filterStudentsByScope } from '../utils/rbac';

interface GuruDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

export function GuruDashboard({ onNavigate }: GuruDashboardProps) {
  const {
    profile,
    staffUsers,
    staffJurnals,
    staffAbsensis,
    validateJurnal,
    mentorSignatureDataUrl,
    serverClock,
    webSettings,
  } = useEpkl();
  const [filterJur, setFilterJur] = useState<'ALL' | JurusanCode>('ALL');
  const [filterKelas, setFilterKelas] = useState<string>('ALL');
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const todayIso = serverClock?.wibDate || formatTanggalIso();

  const allBimbingan = useMemo(
    () => filterStudentsByScope(staffUsers, profile),
    [staffUsers, profile]
  );

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    allBimbingan.forEach((s) => {
      if ((filterJur === 'ALL' || s.jurusan === filterJur) && s.kelas) {
        set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [allBimbingan, filterJur]);

  const bimbinganStudents = useMemo(() => {
    return allBimbingan.filter((s) => {
      if (filterJur !== 'ALL' && s.jurusan !== filterJur) return false;
      if (filterKelas !== 'ALL' && (s.kelas || '') !== filterKelas) return false;
      return true;
    });
  }, [allBimbingan, filterJur, filterKelas]);

  const bimbinganIds = useMemo(
    () => new Set(bimbinganStudents.map((s) => s.uid)),
    [bimbinganStudents]
  );

  const pendingJurnals = useMemo(
    () =>
      staffJurnals.filter(
        (j) => !j.isDraft && j.statusValidasi === 'pending' && bimbinganIds.has(j.ownerId)
      ),
    [staffJurnals, bimbinganIds]
  );

  const approvedCount = useMemo(
    () =>
      staffJurnals.filter(
        (j) => j.statusValidasi === 'approved' && bimbinganIds.has(j.ownerId)
      ).length,
    [staffJurnals, bimbinganIds]
  );

  const todaySubmittedIds = useMemo(() => {
    const ids = new Set<string>();
    staffJurnals.forEach((j) => {
      if (j.tanggal === todayIso && !j.isDraft && bimbinganIds.has(j.ownerId)) {
        ids.add(j.ownerId);
      }
    });
    staffAbsensis.forEach((a) => {
      if (a.tanggal === todayIso && bimbinganIds.has(a.ownerId)) {
        ids.add(a.ownerId);
      }
    });
    return ids;
  }, [staffJurnals, staffAbsensis, todayIso, bimbinganIds]);

  const supervisionRows = useMemo(() => {
    return bimbinganStudents.map((s) => {
      const logs = staffJurnals.filter((j) => j.ownerId === s.uid);
      const absList = staffAbsensis.filter((a) => a.ownerId === s.uid);
      const todayLog = logs.find((j) => j.tanggal === todayIso && !j.isDraft);
      const todayAbs = absList.find((a) => a.tanggal === todayIso);
      const approved = logs.filter((j) => j.statusValidasi === 'approved').length;
      const alpaDays = new Set<string>();
      logs.forEach((j) => {
        if (j.kategori === 'alpa') alpaDays.add(j.tanggal);
      });
      absList.forEach((a) => {
        if (a.status === 'alpa') alpaDays.add(a.tanggal);
        else alpaDays.delete(a.tanggal);
      });
      return {
        student: s,
        todayLog,
        todayAbs,
        totalLogs: logs.length,
        approved,
        alpa: alpaDays.size,
      };
    });
  }, [bimbinganStudents, staffJurnals, staffAbsensis, todayIso]);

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
              Portal Guru Pembimbing · {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}
            </p>
            <h1 className="text-2xl font-bold text-[#1A221A] mt-1">{profile.nama}</h1>
            <p className="text-xs text-[#4A554A] mt-1 max-w-[65ch]">
              Mengawasi kedisiplinan, kehadiran geofence, dokumentasi foto, serta validasi jurnal
              harian untuk{' '}
              <strong className="text-[#1A221A]">{allBimbingan.length} siswa bimbingan</strong> Anda.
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
            onClick={() => onNavigate('validasi')}
            className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Lihat Jurnal Kerja &amp; TTD ({pendingJurnals.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('galeri')}
            className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Galeri Foto Siswa</span>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Siswa Bimbingan</p>
          <p className="text-3xl font-bold font-mono text-[#1A221A] tabular-nums mt-1">
            {bimbinganStudents.length}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Sudah Lapor Hari Ini</p>
          <p className="text-3xl font-bold font-mono text-[#196B19] tabular-nums mt-1">
            {todaySubmittedIds.size}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Menunggu Validasi</p>
          <p className="text-3xl font-bold font-mono text-[#CC5500] tabular-nums mt-1">
            {pendingJurnals.length}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Jurnal Disetujui</p>
          <p className="text-3xl font-bold font-mono text-[#2B5B84] tabular-nums mt-1">
            {approvedCount}
          </p>
        </div>
      </section>

      {/* Tabel Pengawasan Siswa Bimbingan */}
      <section className="epkl-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#228B22]" />
              <span>Pengawasan Siswa Bimbingan Anda</span>
            </h2>
            <p className="text-xs text-[#4A554A]">
              Daftar siswa yang ditugaskan Admin kepada Anda (<span className="font-mono">{todayIso}</span>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterJur}
              onChange={(e) => {
                setFilterJur(e.target.value as 'ALL' | JurusanCode);
                setFilterKelas('ALL');
              }}
              className="epkl-input h-10 px-3 text-xs font-semibold"
            >
              <option value="ALL">Semua Jurusan</option>
              <option value="PPLG">PPLG</option>
              <option value="TKR">TKR</option>
              <option value="AKL">AKL</option>
            </select>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="epkl-input h-10 px-3 text-xs font-semibold"
            >
              <option value="ALL">Semua Kelas</option>
              {kelasOptions.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                <th className="py-2.5 px-3 font-semibold">Kelas</th>
                <th className="py-2.5 px-3 font-semibold">IDUKA Penempatan</th>
                <th className="py-2.5 px-3 font-semibold">Status Hari Ini</th>
                <th className="py-2.5 px-3 font-semibold text-right">Disetujui</th>
                <th className="py-2.5 px-3 font-semibold text-right">Alpa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2D8]">
              {supervisionRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#6B766B]">
                    {allBimbingan.length === 0
                      ? 'Belum ada siswa bimbingan yang ditugaskan kepada Anda oleh Admin.'
                      : 'Tidak ada siswa bimbingan pada filter jurusan/kelas ini.'}
                  </td>
                </tr>
              ) : (
                supervisionRows.map(({ student, todayLog, todayAbs, totalLogs, approved, alpa }) => {
                  const activeStatus = todayAbs?.status || todayLog?.kategori;
                  const activeGeo = todayAbs?.geoVerified || todayLog?.geoVerified;
                  return (
                    <tr key={student.uid} className="hover:bg-[#F6F8F4] transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-[#1A221A]">
                        {student.nama}{' '}
                        <span className="text-xs font-normal text-[#6B766B]">({student.jurusan})</span>
                      </td>
                      <td className="py-2.5 px-3 text-[#4A554A]">{student.kelas || '-'}</td>
                      <td className="py-2.5 px-3 text-[#4A554A]">
                        {student.idukaNama || 'Belum dipetakan'}
                      </td>
                      <td className="py-2.5 px-3">
                        {activeStatus ? (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              activeStatus === 'alpa' ? 'text-[#990000]' : 'text-[#196B19]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span className="capitalize">
                              {activeStatus === 'hadir' ? 'Berangkat' : activeStatus}
                            </span>
                            {activeGeo && (
                              <MapPin className="w-3 h-3 text-[#4682B4] ml-0.5" />
                            )}
                          </span>
                        ) : (
                          <span className="text-[#8A6500] font-medium">Belum Mengisi</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#1A221A]">
                        {approved} / {totalLogs}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#CC0000]">
                        {alpa}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Antrean Validasi Jurnal */}
      <section className="epkl-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#4682B4]" />
            <span>Antrean Validasi Jurnal Bimbingan</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('validasi')}
            className="text-xs font-semibold text-[#2B5B84] hover:underline cursor-pointer"
          >
            Buka Jurnal Kerja &amp; Kanvas TTD →
          </button>
        </div>

        {pendingJurnals.length === 0 ? (
          <p className="text-sm text-[#4A554A] py-3">
            Semua jurnal siswa pada filter ini sudah divalidasi. Klik{' '}
            <button
              type="button"
              onClick={() => onNavigate('validasi')}
              className="text-[#196B19] font-semibold hover:underline cursor-pointer"
            >
              Jurnal &amp; TTD
            </button>{' '}
            untuk melihat seluruh jurnal kerja atau menandatangani jurnal siswa.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingJurnals.slice(0, 4).map((j) => (
              <div
                key={j.id}
                className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-xs text-[#4A554A]">
                    <strong className="text-[#1A221A]">{j.siswaNama}</strong> ·{' '}
                    <span className="font-mono tabular-nums text-[#2B5B84]">{j.tanggal}</span> ·{' '}
                    {j.elemenJudul}
                  </p>
                  <p className="text-sm text-[#1A221A] line-clamp-2">{j.deskripsi}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void validateJurnal(
                        j.id,
                        'approved',
                        'Disetujui guru pembimbing.',
                        mentorSignatureDataUrl || undefined
                      )
                    }
                    className="epkl-btn-primary min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{mentorSignatureDataUrl ? 'Setujui & TTD' : 'Setujui'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void validateJurnal(j.id, 'rejected', 'Mohon lengkapi uraian.')}
                    className="epkl-btn-danger min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Revisi</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
