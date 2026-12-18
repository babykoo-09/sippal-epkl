import React, { useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  Clock,
  ExternalLink,
  FolderKanban,
  History,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import { ELEMEN_CP_LIST } from '../data/epklReference';
import type { ProyekEntry } from '../types/epkl';

type RiwayatTab = 'absensi' | 'galeri' | 'nilai-proyek';

export function RiwayatPage() {
  const {
    profile,
    jurnals,
    absensis,
    proyeks,
    nilais,
    saveProyek,
    deleteProyek,
    runAutoAlpaSweep,
    serverClock,
  } = useEpkl();

  const [tab, setTab] = useState<RiwayatTab>('absensi');
  const [sweepingAlpa, setSweepingAlpa] = useState(false);
  const [alpaNotice, setAlpaNotice] = useState('');

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );

  // Project form
  const [showProyekForm, setShowProyekForm] = useState(false);
  const [editingProyek, setEditingProyek] = useState<ProyekEntry | null>(null);
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [tautan, setTautan] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const attendanceRows = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    if (!year || !month) return [];

    const daysInMonth = new Date(year, month, 0).getDate();
    const hariPkl = profile?.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const todayIso = serverClock?.wibDate || new Date().toISOString().slice(0, 10);

    const rows = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month - 1, d);
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayName = dayNames[dateObj.getDay()];
      const absEntry = absensis.find((a) => a.tanggal === iso);
      const entry = jurnals.find((j) => j.tanggal === iso && !j.isDraft);

      let kode: '✓' | 'S' | 'I' | 'A' | 'L' | '-' = '-';
      let ket = 'Belum terisi';

      if (absEntry) {
        const wib = absEntry.waktuWib ? ` (${absEntry.waktuWib} WIB)` : '';
        if (absEntry.status === 'hadir') {
          kode = '✓';
          ket = `Berangkat${wib} · GPS ${absEntry.geoDistanceM ?? 0} m`;
        } else if (absEntry.status === 'sakit') {
          kode = 'S';
          ket = `Sakit${wib}${absEntry.suratKeteranganNama ? ` · Surat: ${absEntry.suratKeteranganNama}` : ''}`;
        } else if (absEntry.status === 'izin') {
          kode = 'I';
          ket = `Izin${wib}${absEntry.suratKeteranganNama ? ` · Surat: ${absEntry.suratKeteranganNama}` : ''}`;
        } else if (absEntry.status === 'alpa') {
          kode = 'A';
          ket = absEntry.tanpaSurat
            ? `Alpa${wib} (Tanpa Surat Keterangan)`
            : `Alpa${wib} — ${absEntry.keterangan}`;
        }
      } else if (entry) {
        if (entry.kategori === 'hadir') {
          kode = '✓';
          ket = 'Hadir (Jurnal Terisi)';
        } else if (entry.kategori === 'sakit') {
          kode = 'S';
          ket = 'Sakit';
        } else if (entry.kategori === 'izin') {
          kode = 'I';
          ket = 'Izin';
        } else if (entry.kategori === 'alpa') {
          kode = 'A';
          ket = entry.autoAlpa ? 'Alpa Otomatis (18.00 WIB)' : 'Alpa';
        }
      } else if (!hariPkl.includes(dayName)) {
        kode = 'L';
        ket = 'Libur PKL';
      } else if (iso < todayIso || (iso === todayIso && serverClock?.isAfterCutoff18)) {
        kode = 'A';
        ket = 'Alpa (Tidak Mengisi Absensi/Jurnal s.d. 18.00 WIB)';
      }

      rows.push({ iso, dayName, kode, ket });
    }
    return rows;
  }, [selectedMonth, absensis, jurnals, profile?.hariPkl, serverClock]);

  const summary = useMemo(() => {
    return attendanceRows.reduce(
      (acc, r) => {
        if (r.kode === '✓') acc.hadir += 1;
        if (r.kode === 'S') acc.sakit += 1;
        if (r.kode === 'I') acc.izin += 1;
        if (r.kode === 'A') acc.alpa += 1;
        if (r.kode === 'L') acc.libur += 1;
        return acc;
      },
      { hadir: 0, sakit: 0, izin: 0, alpa: 0, libur: 0 }
    );
  }, [attendanceRows]);

  const photos = useMemo(
    () => jurnals.filter((j) => Boolean(j.fotoUrl || j.fotoNama)),
    [jurnals]
  );

  const avgNilai = useMemo(() => {
    if (nilais.length === 0) return null;
    return (nilais.reduce((acc, n) => acc + n.skor, 0) / nilais.length).toFixed(1);
  }, [nilais]);

  const visibleElemens = useMemo(
    () =>
      ELEMEN_CP_LIST.filter(
        (e) => e.jurusan === 'UMUM' || e.jurusan === (profile?.jurusan || 'PPLG')
      ),
    [profile?.jurusan]
  );

  const handleTriggerAlpaSweep = async () => {
    setSweepingAlpa(true);
    setAlpaNotice('');
    try {
      const added = await runAutoAlpaSweep();
      setAlpaNotice(
        added > 0
          ? `${added} hari kerja tanpa jurnal melewati batas 18.00 WIB tercatat sebagai Alpa otomatis.`
          : 'Tidak ada hari kerja aktif yang terlewat melewati cutoff 18.00 WIB.'
      );
    } finally {
      setSweepingAlpa(false);
    }
  };

  const handleSaveProyek = async (status: 'draft' | 'submitted') => {
    setErrorMsg('');
    if (judul.trim().length < 3 || deskripsi.trim().length < 10) {
      setErrorMsg('Judul proyek minimal 3 karakter dan deskripsi minimal 10 karakter.');
      return;
    }
    setSaving(true);
    try {
      await saveProyek(
        {
          judul: judul.trim(),
          deskripsi: deskripsi.trim(),
          tautan: tautan.trim() || undefined,
          status,
        },
        editingProyek?.id
      );
      setShowProyekForm(false);
      setEditingProyek(null);
      setJudul('');
      setDeskripsi('');
      setTautan('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2">
            <History className="w-5 h-5 text-[#228B22]" />
            <span>Riwayat PKL Siswa</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            Rekap absensi harian, galeri dokumentasi foto, transkrip nilai, dan proyek PKL Anda.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F0F0F0] border border-[#DCE2D8]">
          <button
            type="button"
            onClick={() => setTab('absensi')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'absensi'
                ? 'bg-white text-[#196B19] shadow-xs'
                : 'text-[#4A554A] hover:text-[#1A221A]'
            }`}
          >
            Absensi Harian
          </button>
          <button
            type="button"
            onClick={() => setTab('galeri')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'galeri'
                ? 'bg-white text-[#196B19] shadow-xs'
                : 'text-[#4A554A] hover:text-[#1A221A]'
            }`}
          >
            Galeri Foto ({photos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('nilai-proyek')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'nilai-proyek'
                ? 'bg-white text-[#196B19] shadow-xs'
                : 'text-[#4A554A] hover:text-[#1A221A]'
            }`}
          >
            Nilai &amp; Proyek
          </button>
        </div>
      </div>

      {/* TAB 1: ABSENSI HARIAN */}
      {tab === 'absensi' && (
        <div className="epkl-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#4A554A] font-mono tabular-nums">
              <span>
                Hadir (✓):{' '}
                <strong className="text-[#196B19]">{summary.hadir}</strong>
              </span>
              <span>
                Sakit (S):{' '}
                <strong className="text-[#8A6500]">{summary.sakit}</strong>
              </span>
              <span>
                Izin (I): <strong className="text-[#2B5B84]">{summary.izin}</strong>
              </span>
              <span>
                Alpa (A): <strong className="text-[#990000]">{summary.alpa}</strong>
              </span>
              <span>
                Libur (L): <strong className="text-[#1A221A]">{summary.libur}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="epkl-input h-11 px-3 text-sm font-mono tabular-nums"
              />
              <button
                type="button"
                disabled={sweepingAlpa}
                onClick={() => void handleTriggerAlpaSweep()}
                className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5 text-[#8A6500]" />
                <span>{sweepingAlpa ? 'Mengecek...' : 'Cek Auto-Alpa'}</span>
              </button>
            </div>
          </div>

          {alpaNotice && (
            <div className="p-3 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] text-xs text-[#1A221A]">
              {alpaNotice}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Hari</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2D8]">
                {attendanceRows.map((row) => (
                  <tr key={row.iso} className="hover:bg-[#F6F8F4] transition-colors">
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#1A221A]">{row.iso}</td>
                    <td className="py-2.5 px-3 text-[#4A554A]">{row.dayName}</td>
                    <td className="py-2.5 px-3 text-center font-bold font-mono tabular-nums">
                      <span
                        className={
                          row.kode === '✓'
                            ? 'text-[#196B19]'
                            : row.kode === 'S'
                            ? 'text-[#8A6500]'
                            : row.kode === 'I'
                            ? 'text-[#2B5B84]'
                            : row.kode === 'A'
                            ? 'text-[#990000]'
                            : 'text-[#6B766B]'
                        }
                      >
                        {row.kode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#4A554A]">
                      {row.ket}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: GALERI FOTO */}
      {tab === 'galeri' && (
        <div>
          {photos.length === 0 ? (
            <div className="epkl-card p-10 text-center space-y-2">
              <ImageIcon className="w-10 h-10 text-[#6B766B] mx-auto" />
              <h2 className="text-base font-bold text-[#1A221A]">
                Belum Ada Dokumentasi Foto
              </h2>
              <p className="text-sm text-[#4A554A]">
                Lampirkan foto saat menulis jurnal harian agar tercatat otomatis di galeri riwayat Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {photos.map((item) => (
                <div
                  key={item.id}
                  className="epkl-card p-4 space-y-2.5"
                >
                  {item.fotoUrl ? (
                    <div className="h-44 rounded-lg overflow-hidden bg-[#F6F8F4] border border-[#DCE2D8]">
                      <img
                        src={item.fotoUrl}
                        alt={item.fotoNama || item.elemenJudul}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <div className="h-44 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] flex flex-col items-center justify-center text-[#4A554A] p-3 text-center">
                      <ImageIcon className="w-7 h-7 mb-1.5 text-[#4682B4]" />
                      <span className="text-xs font-mono truncate max-w-full">{item.fotoNama}</span>
                    </div>
                  )}
                  <p className="text-xs font-mono tabular-nums text-[#6B766B]">
                    {item.tanggal}
                  </p>
                  <p className="text-sm font-semibold text-[#1A221A] line-clamp-2">
                    {item.elemenJudul}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NILAI & PROYEK & PANDUAN ELEMEN CP */}
      {tab === 'nilai-proyek' && (
        <div className="space-y-6">
          {/* Nilai PKL */}
          <div className="epkl-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#228B22]" />
                  <span>Transkrip Nilai PKL</span>
                </h2>
                <p className="text-xs text-[#4A554A]">
                  Nilai resmi dari Guru Pembimbing dan Pembimbing IDUKA.
                </p>
              </div>
            </div>

            {nilais.length === 0 ? (
              <p className="text-sm text-[#4A554A]">
                Nilai akhir belum diterbitkan oleh pembimbing.
              </p>
            ) : (
              <>
                <div className="text-xs text-[#4A554A]">
                  Rata-rata Nilai Akhir:{' '}
                  <strong className="text-lg font-extrabold font-mono text-[#228B22] tabular-nums">
                    {avgNilai}
                  </strong>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                        <th className="py-2 px-3">Elemen CP</th>
                        <th className="py-2 px-3 text-right">Skor</th>
                        <th className="py-2 px-3">Predikat</th>
                        <th className="py-2 px-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE2D8]">
                      {nilais.map((n) => (
                        <tr key={n.id} className="hover:bg-[#F6F8F4] transition-colors">
                          <td className="py-2.5 px-3 font-medium text-[#1A221A]">{n.elemenJudul}</td>
                          <td className="py-2.5 px-3 text-right font-bold font-mono tabular-nums text-[#1A221A]">{n.skor}</td>
                          <td className="py-2.5 px-3 text-[#196B19] font-semibold">
                            {n.predikat}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#4A554A]">
                            {n.catatan || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Self Project */}
          <div className="epkl-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-[#4682B4]" />
                <span>Portofolio / Self Project PKL</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowProyekForm((v) => !v)}
                className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{showProyekForm ? 'Tutup Form' : 'Tambah Proyek'}</span>
              </button>
            </div>

            {showProyekForm && (
              <div className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3">
                {errorMsg && <p className="text-xs text-[#990000]">{errorMsg}</p>}
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Judul proyek PKL..."
                  className="epkl-input w-full h-11 px-3 text-sm"
                />
                <textarea
                  rows={3}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Deskripsi fitur & peran Anda..."
                  className="epkl-input w-full p-3 text-sm"
                />
                <input
                  type="url"
                  value={tautan}
                  onChange={(e) => setTautan(e.target.value)}
                  placeholder="Tautan demo/repository (opsional)..."
                  className="epkl-input w-full h-11 px-3 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveProyek('draft')}
                    className="epkl-btn-outline min-h-[44px] px-4 text-xs cursor-pointer"
                  >
                    Simpan Draf
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveProyek('submitted')}
                    className="epkl-btn-primary min-h-[44px] px-4 text-xs cursor-pointer"
                  >
                    Serahkan Proyek
                  </button>
                </div>
              </div>
            )}

            {proyeks.length === 0 ? (
              <p className="text-sm text-[#4A554A]">
                Belum ada proyek ditambahkan.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {proyeks.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-[#2B5B84]">
                          {p.status}
                        </span>
                        <h3 className="text-sm font-bold text-[#1A221A]">
                          {p.judul}
                        </h3>
                      </div>
                      {p.status !== 'reviewed' && (
                        <button
                          type="button"
                          onClick={() => void deleteProyek(p.id)}
                          className="p-2 text-[#CC0000] hover:text-[#990000] cursor-pointer"
                          aria-label="Hapus proyek"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#4A554A]">{p.deskripsi}</p>
                    {p.tautan && (
                      <a
                        href={p.tautan}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B5B84] hover:underline"
                      >
                        <span>Buka Tautan</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ringkasan Elemen CP */}
          <div className="epkl-card p-6 space-y-3">
            <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[#8B4513]" />
              <span>Panduan Elemen CP ({profile?.jurusan})</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleElemens.map((el) => (
                <div
                  key={el.id}
                  className="p-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-1"
                >
                  <p className="text-xs font-bold text-[#1A221A]">{el.elemen}</p>
                  <p className="text-xs text-[#4A554A] leading-relaxed">
                    {el.tujuan}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
