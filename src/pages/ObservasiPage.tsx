import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  MapPin,
  MessageSquareText,
  Search,
  Users,
} from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import type { JurnalEntry, JurnalKategori } from '../types/epkl';
import { filterJurnalsByScope, filterStudentsByScope } from '../utils/rbac';

const KATEGORI_STYLE: Record<JurnalKategori, { label: string; cls: string }> = {
  hadir: {
    label: 'Hadir',
    cls: 'text-[#196B19]',
  },
  sakit: {
    label: 'Sakit',
    cls: 'text-[#8A6500]',
  },
  izin: {
    label: 'Izin',
    cls: 'text-[#2B5B84]',
  },
  alpa: {
    label: 'Alpa',
    cls: 'text-[#990000]',
  },
};

export function ObservasiPage() {
  const { profile, staffUsers, staffJurnals, saveObservasiJurnal } = useEpkl();

  const [searchName, setSearchName] = useState('');
  const [filterKategori, setFilterKategori] = useState<string>('ALL');
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string>('');

  const interns = useMemo(
    () => filterStudentsByScope(staffUsers, profile),
    [staffUsers, profile]
  );

  const visibleLogs: JurnalEntry[] = useMemo(() => {
    const scoped = filterJurnalsByScope(staffJurnals, staffUsers, profile);
    const q = searchName.trim().toLowerCase();
    return scoped.filter((j) => {
      if (j.isDraft) return false;
      if (filterKategori !== 'ALL' && j.kategori !== filterKategori) return false;
      if (q && !j.siswaNama.toLowerCase().includes(q) && !j.deskripsi.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [staffJurnals, staffUsers, profile, searchName, filterKategori]);

  const handleSaveObservation = async (jurnal: JurnalEntry) => {
    const draft = (notesMap[jurnal.id] ?? jurnal.komentarGuru ?? '').trim();
    if (!draft) return;
    setSavingId(jurnal.id);
    setSavedFeedback('');
    try {
      await saveObservasiJurnal(jurnal.id, draft);
      setSavedFeedback(`Catatan observasi untuk ${jurnal.siswaNama} (${jurnal.tanggal}) tersimpan.`);
    } finally {
      setSavingId(null);
    }
  };

  if (!profile) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2">
            <Eye className="w-5 h-5 text-[#228B22]" />
            <span>Observasi Anak PKL</span>
          </h1>
          <p className="text-xs text-[#4A554A] mt-0.5">
            Pantau aktivitas harian, kehadiran geofence, dan dokumentasi siswa yang PKL di{' '}
            <strong className="text-[#1A221A]">{profile.idukaNama || 'instansi Anda'}</strong>.
          </p>
        </div>

        <div className="epkl-card inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1A221A]">
          <Users className="w-4 h-4 text-[#228B22]" />
          <span className="font-mono tabular-nums">{interns.length}</span>
          <span>Siswa Aktif di Instansi</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="epkl-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#6B766B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            placeholder="Cari nama siswa atau uraian aktivitas..."
            className="epkl-input w-full h-11 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={filterKategori}
          onChange={(e) => setFilterKategori(e.target.value)}
          aria-label="Filter kategori kehadiran"
          className="epkl-input h-11 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Kehadiran</option>
          <option value="hadir">Hadir</option>
          <option value="sakit">Sakit</option>
          <option value="izin">Izin</option>
          <option value="alpa">Alpa</option>
        </select>
      </div>

      {savedFeedback && (
        <div className="p-3 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#228B22]" />
          <span>{savedFeedback}</span>
        </div>
      )}

      {!profile.idukaNama && (
        <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-xs text-[#7A5900]">
          Nama instansi pada akun Anda belum diatur oleh Admin. Hubungi Koordinator PKL agar daftar
          siswa yang PKL di tempat Anda tampil sesuai penempatan.
        </div>
      )}

      {visibleLogs.length === 0 ? (
        <div className="epkl-card p-10 text-center space-y-2">
          <Eye className="w-10 h-10 text-[#6B766B] mx-auto" />
          <h2 className="text-base font-bold text-[#1A221A]">
            Belum Ada Catatan Aktivitas Siswa di Instansi Ini
          </h2>
          <p className="text-sm text-[#4A554A] max-w-md mx-auto">
            Aktivitas harian siswa yang ditempatkan di {profile.idukaNama || 'instansi Anda'} akan
            tampil di sini untuk keperluan observasi pembimbing lapangan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleLogs.map((j) => {
            const studentMeta = interns.find((s) => s.uid === j.ownerId);
            const badge = KATEGORI_STYLE[j.kategori] || KATEGORI_STYLE.hadir;
            const noteValue = notesMap[j.id] ?? j.komentarGuru ?? '';

            return (
              <article key={j.id} className="epkl-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-bold ${badge.cls}`}>{badge.label}</span>
                    <span aria-hidden="true" className="text-[#DCE2D8]">
                      ·
                    </span>
                    <strong className="text-sm text-[#1A221A]">{j.siswaNama}</strong>
                    {studentMeta?.kelas && (
                      <span className="text-[#4A554A]">
                        · {studentMeta.kelas} ({studentMeta.jurusan})
                      </span>
                    )}
                    <span className="text-[#2B5B84] font-mono tabular-nums">· {j.tanggal}</span>
                  </div>

                  {j.geoVerified && (
                    <span className="inline-flex items-center gap-1 text-[#196B19] font-medium font-mono tabular-nums">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Dalam Radius ({j.geoDistanceM ?? 0} m)</span>
                    </span>
                  )}
                </div>

                <p className="text-xs font-semibold text-[#2B5B84]">
                  Elemen CP: {j.elemenJudul}
                </p>

                <p className="text-sm text-[#4A554A] leading-relaxed">{j.deskripsi}</p>

                {j.fotoUrl && (
                  <div className="max-w-xs rounded-lg overflow-hidden border border-[#DCE2D8]">
                    <img
                      src={j.fotoUrl}
                      alt={j.fotoNama || 'Dokumentasi kegiatan siswa'}
                      className="w-full h-36 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                <div className="pt-3 border-t border-[#DCE2D8] space-y-2">
                  <label className="text-xs font-semibold text-[#1A221A] flex items-center gap-1.5">
                    <MessageSquareText className="w-3.5 h-3.5 text-[#228B22]" />
                    <span>Catatan Observasi Pembimbing Instansi</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteValue}
                      onChange={(e) => setNotesMap((prev) => ({ ...prev, [j.id]: e.target.value }))}
                      maxLength={400}
                      placeholder="Tulis catatan hasil observasi (sikap kerja, kedisiplinan, keterampilan)..."
                      className="epkl-input flex-1 min-w-[220px] h-11 px-3.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingId === j.id || !noteValue.trim()}
                      onClick={() => void handleSaveObservation(j)}
                      className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{savingId === j.id ? 'Menyimpan...' : 'Simpan Observasi'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
