import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, Eye, Pencil, Users } from 'lucide-react';
import { ProfileEditModal } from '../components/ProfileEditModal';
import { useEpkl } from '../context/EpklContext';
import { ELEMEN_CP_LIST, formatTanggalIso } from '../data/epklReference';
import type { AppRoute } from '../types/epkl';
import { filterJurnalsByScope, filterStudentsByScope } from '../utils/rbac';

interface InstansiDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

const HARI_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function InstansiDashboard({ onNavigate }: InstansiDashboardProps) {
  const {
    profile,
    staffUsers,
    staffJurnals,
    staffLokasis,
    saveNilai,
    saveInstansiKetentuan,
    serverClock,
    webSettings,
  } = useEpkl();

  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const todayIso = serverClock?.wibDate || formatTanggalIso();

  const interns = useMemo(
    () => filterStudentsByScope(staffUsers, profile),
    [staffUsers, profile]
  );

  const scopedLogs = useMemo(
    () => filterJurnalsByScope(staffJurnals, staffUsers, profile),
    [staffJurnals, staffUsers, profile]
  );

  const todayLogs = useMemo(
    () => scopedLogs.filter((j) => j.tanggal === todayIso && !j.isDraft),
    [scopedLogs, todayIso]
  );

  const observedLogsCount = useMemo(
    () => scopedLogs.filter((j) => Boolean(j.komentarGuru && j.komentarGuru.trim())).length,
    [scopedLogs]
  );

  const companyLokasi = useMemo(() => {
    const key = (profile?.idukaNama || '').trim().toLowerCase();
    if (!key) return null;
    return staffLokasis.find((l) => l.namaIduka.trim().toLowerCase() === key) || null;
  }, [staffLokasis, profile?.idukaNama]);

  const [targetUid, setTargetUid] = useState('');
  const [elemenJudul, setElemenJudul] = useState(ELEMEN_CP_LIST[0].elemen);
  const [skor, setSkor] = useState('90');
  const [catatan, setCatatan] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [submittedThisSession, setSubmittedThisSession] = useState<
    Array<{ id: string; siswaNama: string; elemenJudul: string; skor: number; predikat: string }>
  >([]);

  const [hariPkl, setHariPkl] = useState<string[]>(
    companyLokasi?.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']
  );
  const [jamMulai, setJamMulai] = useState(companyLokasi?.jamMulai || '08:00');
  const [jamSelesai, setJamSelesai] = useState(companyLokasi?.jamSelesai || '16:00');
  const [alamatInstansi, setAlamatInstansi] = useState(
    companyLokasi?.alamat || 'Banjarnegara, Jawa Tengah'
  );
  const [ketentuanPkl, setKetentuanPkl] = useState(
    companyLokasi?.ketentuanPkl || 'Wajib hadir 10 menit sebelum jam kerja dimulai dan berpakaian rapi.'
  );
  const [savingRule, setSavingRule] = useState(false);
  const [ruleFeedback, setRuleFeedback] = useState('');

  if (!profile) return null;

  const cardPhotoSrc =
    profile.avatarUrl ||
    (webSettings.tampilkanFotoHero !== false
      ? webSettings.heroImageUrl || '/src/assets/images/hero_sekolah_pkl_1797487381801.jpg'
      : '');

  const computePredikat = (val: number): string => {
    if (val >= 90) return 'Sangat Baik (A)';
    if (val >= 80) return 'Baik (B+)';
    if (val >= 75) return 'Cukup (B)';
    return 'Perlu Bimbingan (C)';
  };

  const handleSubmitGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenUid = targetUid || interns[0]?.uid;
    if (!chosenUid) return;
    const student = interns.find((s) => s.uid === chosenUid);
    if (!student) return;

    const numSkor = Math.max(0, Math.min(100, Number(skor) || 0));
    const predikat = computePredikat(numSkor);

    setSavingGrade(true);
    setGradeFeedback('');
    try {
      await saveNilai({
        ownerId: chosenUid,
        siswaNama: student.nama,
        elemenJudul,
        skor: numSkor,
        predikat,
        catatan: catatan.trim() || undefined,
      });
      setCatatan('');
      setSubmittedThisSession((prev) => [
        {
          id: `${Date.now()}`,
          siswaNama: student.nama,
          elemenJudul,
          skor: numSkor,
          predikat,
        },
        ...prev.slice(0, 4),
      ]);
      setGradeFeedback(
        `Nilai ${numSkor} (${predikat}) untuk ${student.nama} berhasil dikirim ke sistem sekolah.`
      );
    } finally {
      setSavingGrade(false);
    }
  };

  const toggleHari = (hari: string) => {
    setHariPkl((prev) =>
      prev.includes(hari) ? prev.filter((h) => h !== hari) : [...prev, hari]
    );
  };

  const handleSaveKetentuan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.idukaNama) return;
    setSavingRule(true);
    setRuleFeedback('');
    try {
      await saveInstansiKetentuan({
        namaIduka: profile.idukaNama,
        alamat: alamatInstansi,
        pembimbingLapangan: profile.nama,
        hariPkl: hariPkl.length > 0 ? hariPkl : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
        jamMulai,
        jamSelesai,
        ketentuanPkl,
      });
      setRuleFeedback(
        'Ketentuan & jam kerja instansi berhasil disimpan. Admin sekolah dapat langsung mengimpor ketentuan ini ke jadwal siswa.'
      );
    } finally {
      setSavingRule(false);
    }
  };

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
              Portal Instansi / Pembimbing IDUKA · {webSettings.namaSekolah || 'SMK Al-Fatah'}
            </p>
            <h1 className="text-2xl font-bold text-[#1A221A] mt-1">
              {profile.idukaNama || 'Mitra Industri PKL'}
            </h1>
            <p className="text-xs text-[#4A554A] mt-1">
              Pembimbing Lapangan: <strong className="text-[#1A221A]">{profile.nama}</strong> · Nilai
              kinerja siswa yang PKL di instansi ini &amp; lakukan observasi kegiatan lapangan.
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
            onClick={() => onNavigate('observasi')}
            className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4" />
            <span>Observasi Anak PKL ({scopedLogs.length})</span>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Anak PKL di Instansi Ini</p>
          <p className="text-3xl font-bold font-mono text-[#1A221A] tabular-nums mt-1">
            {interns.length}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Aktivitas Masuk Hari Ini</p>
          <p className="text-3xl font-bold font-mono text-[#196B19] tabular-nums mt-1">
            {todayLogs.length}
          </p>
        </div>
        <div className="epkl-card p-5">
          <p className="text-xs text-[#4A554A]">Catatan Observasi Tersimpan</p>
          <p className="text-3xl font-bold font-mono text-[#2B5B84] tabular-nums mt-1">
            {observedLogsCount}
          </p>
        </div>
      </section>

      {!profile.idukaNama && (
        <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-xs text-[#7A5900]">
          Akun instansi Anda belum ditautkan ke nama mitra IDUKA oleh Admin. Hubungi Koordinator PKL
          untuk mengatur nama instansi agar hanya siswa PKL di instansi Anda yang muncul di bawah.
        </div>
      )}

      {/* Form Input Nilai */}
      <form onSubmit={handleSubmitGrade} className="epkl-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#228B22]" />
            <span>Beri Nilai Anak PKL ({profile.idukaNama || 'Instansi Anda'})</span>
          </h2>
          <p className="text-xs text-[#4A554A] mt-0.5">
            Pilih siswa yang sedang melaksanakan PKL di instansi Anda untuk memberikan penilaian
            kompetensi kerja dan kedisiplinan.
          </p>
        </div>

        {gradeFeedback && (
          <div className="p-3 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#228B22]" />
            <span>{gradeFeedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={targetUid || interns[0]?.uid || ''}
            onChange={(e) => setTargetUid(e.target.value)}
            disabled={interns.length === 0}
            aria-label="Pilih siswa PKL di instansi"
            className="epkl-input h-11 px-3 text-sm"
          >
            {interns.length === 0 ? (
              <option value="">Belum ada siswa PKL di instansi ini</option>
            ) : (
              interns.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {s.nama} ({s.kelas || s.jurusan})
                </option>
              ))
            )}
          </select>
          <select
            value={elemenJudul}
            onChange={(e) => setElemenJudul(e.target.value)}
            disabled={interns.length === 0}
            aria-label="Pilih aspek atau elemen penilaian"
            className="epkl-input h-11 px-3 text-sm"
          >
            {ELEMEN_CP_LIST.map((el) => (
              <option key={el.id} value={el.elemen}>
                {el.elemen}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={100}
            value={skor}
            onChange={(e) => setSkor(e.target.value)}
            disabled={interns.length === 0}
            aria-label="Skor penilaian 0 sampai 100"
            required
            className="epkl-input h-11 px-3 text-sm font-mono tabular-nums"
          />
          <button
            type="submit"
            disabled={savingGrade || interns.length === 0}
            className="epkl-btn-primary min-h-[44px] px-4 text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {savingGrade ? 'Mengirim Nilai...' : 'Kirim Nilai PKL'}
          </button>
        </div>

        <input
          type="text"
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          disabled={interns.length === 0}
          maxLength={300}
          placeholder="Catatan pembimbing lapangan (kedisiplinan, inisiatif, ketepatan kerja)..."
          className="epkl-input w-full h-11 px-3.5 text-sm"
        />

        {submittedThisSession.length > 0 && (
          <div className="pt-2 border-t border-[#DCE2D8] space-y-1.5">
            <p className="text-xs font-semibold text-[#4A554A]">Riwayat Kiriman Sesi Ini</p>
            <div className="flex flex-wrap gap-2">
              {submittedThisSession.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-1.5 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] text-xs"
                >
                  <strong className="text-[#1A221A]">{item.siswaNama}</strong> ·{' '}
                  <span className="text-[#196B19] font-bold font-mono tabular-nums">
                    {item.skor} ({item.predikat})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Daftar Peserta Magang */}
      <section className="epkl-card p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#4682B4]" />
            <span>Siswa PKL di {profile.idukaNama || 'Instansi Anda'}</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('observasi')}
            className="text-xs font-semibold text-[#196B19] hover:underline cursor-pointer"
          >
            Buka Observasi Anak PKL &rarr;
          </button>
        </div>

        {interns.length === 0 ? (
          <p className="text-xs text-[#6B766B] py-6 text-center">
            Belum ada siswa yang dipetakan ke instansi ini oleh Admin PKL.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                  <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                  <th className="py-2.5 px-3 font-semibold">Jurusan / Kelas</th>
                  <th className="py-2.5 px-3 font-semibold">Jadwal Kerja</th>
                  <th className="py-2.5 px-3 font-semibold">Status Hari Ini</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2D8]">
                {interns.map((s) => {
                  const todayEntry = todayLogs.find((l) => l.ownerId === s.uid);
                  return (
                    <tr key={s.uid} className="hover:bg-[#F6F8F4] transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-[#1A221A]">{s.nama}</td>
                      <td className="py-2.5 px-3 text-[#4A554A]">
                        {s.jurusan} · {s.kelas || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#4A554A]">
                        {s.jamMulai || '08:00'} - {s.jamSelesai || '16:00'} WIB
                      </td>
                      <td className="py-2.5 px-3 capitalize">
                        {todayEntry ? (
                          <span className="font-semibold text-[#196B19]">
                            {todayEntry.kategori}
                          </span>
                        ) : (
                          <span className="text-[#6B766B]">Belum mengisi</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onNavigate('observasi')}
                          className="text-xs font-semibold text-[#2B5B84] hover:underline cursor-pointer"
                        >
                          Observasi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ketentuan & Jam Kerja Instansi */}
      <form onSubmit={handleSaveKetentuan} className="epkl-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#CC5500]" />
            <span>Ketentuan &amp; Jam Kerja Instansi</span>
          </h2>
          <p className="text-xs text-[#4A554A] mt-0.5">
            Atur hari kerja, jam masuk/pulang, dan tata tertib PKL di instansi Anda agar Admin
            sekolah dapat langsung mengimpornya ke jadwal siswa.
          </p>
        </div>

        {ruleFeedback && (
          <div className="p-3 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19]">
            {ruleFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-semibold text-[#1A221A]">Alamat Instansi</label>
            <input
              type="text"
              value={alamatInstansi}
              onChange={(e) => setAlamatInstansi(e.target.value)}
              required
              className="epkl-input w-full h-11 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#1A221A]">Jam Masuk</label>
            <input
              type="time"
              value={jamMulai}
              onChange={(e) => setJamMulai(e.target.value)}
              required
              className="epkl-input w-full h-11 px-3 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#1A221A]">Jam Pulang</label>
            <input
              type="time"
              value={jamSelesai}
              onChange={(e) => setJamSelesai(e.target.value)}
              required
              className="epkl-input w-full h-11 px-3 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#1A221A] block">Hari Kerja PKL</label>
          <div className="flex flex-wrap gap-2">
            {HARI_OPTIONS.map((hari) => {
              const active = hariPkl.includes(hari);
              return (
                <button
                  key={hari}
                  type="button"
                  onClick={() => toggleHari(hari)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-[#228B22] text-white border-[#228B22]'
                      : 'bg-[#F0F0F0] text-[#4A554A] border-[#C8D2C4] hover:border-[#4682B4]'
                  }`}
                >
                  {hari}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={ketentuanPkl}
            onChange={(e) => setKetentuanPkl(e.target.value)}
            maxLength={400}
            placeholder="Ketentuan tambahan / tata tertib PKL di instansi..."
            className="epkl-input flex-1 min-w-[220px] h-11 px-3.5 text-sm"
          />
          <button
            type="submit"
            disabled={savingRule || !profile.idukaNama}
            className="epkl-btn-primary min-h-[44px] px-5 py-2 text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {savingRule ? 'Menyimpan...' : 'Simpan Ketentuan Instansi'}
          </button>
        </div>
      </form>
    </div>
  );
}
