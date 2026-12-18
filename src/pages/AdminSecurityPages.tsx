import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MailCheck,
  MapPin,
  PenTool,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { SignatureCanvas } from '../components/SignatureCanvas';
import { useEpkl } from '../context/EpklContext';
import type { JurusanCode, WebPhotoItem } from '../types/epkl';
import { uploadProfileAvatar, uploadWebDisplayPhoto } from '../utils/imageWatermark';
import { exportAbsensiPdf, exportJurnalPdf } from '../utils/pdfExport';
import {
  filterAbsensisByScope,
  filterJurnalsByScope,
  filterStudentsByScope,
  hasPermission,
  ROLE_LABELS,
} from '../utils/rbac';

export function ValidasiPage() {
  const {
    profile,
    jurnals,
    staffUsers,
    staffJurnals,
    staffAbsensis,
    validateJurnal,
    bulkValidateJurnals,
    signJurnal,
    bulkSignJurnals,
    mentorSignatureDataUrl,
    setMentorSignatureDataUrl,
    serverClock,
  } = useEpkl();

  const [komentarMap, setKomentarMap] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkComment, setBulkComment] = useState('');
  const [filterJurusan, setFilterJurusan] = useState<string>('ALL');
  const [filterKelas, setFilterKelas] = useState<string>('ALL');
  const [filterStudentUid, setFilterStudentUid] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [showSignPad, setShowSignPad] = useState<boolean>(true);
  const [suratModal, setSuratModal] = useState<{
    url: string;
    name: string;
    siswaNama: string;
    tanggal: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const canValidate = hasPermission(profile?.role, 'jurnal:validate');

  const scopedStudents = useMemo(
    () => filterStudentsByScope(staffUsers, profile),
    [staffUsers, profile]
  );

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    scopedStudents.forEach((s) => {
      if (filterJurusan === 'ALL' || s.jurusan === filterJurusan) {
        if (s.kelas) set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [scopedStudents, filterJurusan]);

  const studentFilterOptions = useMemo(() => {
    return scopedStudents.filter((s) => {
      if (filterJurusan !== 'ALL' && s.jurusan !== filterJurusan) return false;
      if (filterKelas !== 'ALL' && (s.kelas || '') !== filterKelas) return false;
      return true;
    });
  }, [scopedStudents, filterJurusan, filterKelas]);

  const visibleJurnals = useMemo(() => {
    const base = canValidate ? staffJurnals : jurnals;
    const scoped = filterJurnalsByScope(base, staffUsers, profile);
    return scoped.filter((j) => {
      if (j.isDraft) return false;
      if (filterJurusan !== 'ALL' && (j.jurusan || 'PPLG') !== filterJurusan) return false;
      if (filterKelas !== 'ALL') {
        const owner = scopedStudents.find((s) => s.uid === j.ownerId);
        if ((owner?.kelas || '') !== filterKelas) return false;
      }
      if (filterStudentUid !== 'ALL' && j.ownerId !== filterStudentUid) return false;
      if (filterStatus === 'pending' && j.statusValidasi !== 'pending') return false;
      if (filterStatus === 'approved' && j.statusValidasi !== 'approved') return false;
      if (filterStatus === 'rejected' && j.statusValidasi !== 'rejected') return false;
      if (filterStatus === 'unsigned' && Boolean(j.ttdGuruDataUrl)) return false;
      return true;
    });
  }, [
    canValidate,
    staffJurnals,
    jurnals,
    staffUsers,
    profile,
    filterJurusan,
    filterKelas,
    filterStudentUid,
    filterStatus,
    scopedStudents,
  ]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const ensureSignatureReady = (): boolean => {
    if (!mentorSignatureDataUrl || !mentorSignatureDataUrl.startsWith('data:image/')) {
      setShowSignPad(true);
      setErrorMsg('Silakan goreskan tanda tangan digital guru di kotak kanvas terlebih dahulu.');
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const handleBulk = async (status: 'approved' | 'rejected') => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await bulkValidateJurnals(
        selectedIds,
        status,
        bulkComment.trim() ||
          (status === 'approved'
            ? 'Validasi Guru: aktivitas kerja harian disetujui.'
            : 'Validasi Guru: mohon lengkapi detail kegiatan kerja.'),
        status === 'approved' ? mentorSignatureDataUrl || undefined : undefined
      );
      setFeedback(
        status === 'approved'
          ? `${selectedIds.length} jurnal siswa disetujui${mentorSignatureDataUrl ? ' & ditandatangani' : ''}.`
          : `${selectedIds.length} jurnal siswa ditandai revisi.`
      );
      setSelectedIds([]);
      setBulkComment('');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkSignOnly = async () => {
    if (selectedIds.length === 0) return;
    if (!ensureSignatureReady()) return;
    setBusy(true);
    setFeedback('');
    try {
      await bulkSignJurnals(selectedIds, mentorSignatureDataUrl);
      setFeedback(`${selectedIds.length} jurnal siswa berhasil ditandatangani secara digital.`);
      setSelectedIds([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menandatangani jurnal.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignSingle = async (jurnalId: string, siswaNama: string) => {
    if (!ensureSignatureReady()) return;
    setBusy(true);
    setFeedback('');
    try {
      await signJurnal(jurnalId, mentorSignatureDataUrl);
      setFeedback(`Jurnal ${siswaNama} berhasil ditandatangani oleh ${profile?.nama || 'Guru'}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menandatangani jurnal.');
    } finally {
      setBusy(false);
    }
  };

  const scopedAbsensis = useMemo(() => {
    const scoped = filterAbsensisByScope(staffAbsensis, staffUsers, profile);
    return scoped.filter((a) => {
      if (filterJurusan !== 'ALL' && (a.jurusan || 'PPLG') !== filterJurusan) return false;
      if (filterKelas !== 'ALL') {
        const owner = scopedStudents.find((s) => s.uid === a.ownerId);
        if ((owner?.kelas || '') !== filterKelas) return false;
      }
      if (filterStudentUid !== 'ALL' && a.ownerId !== filterStudentUid) return false;
      return true;
    });
  }, [staffAbsensis, staffUsers, profile, filterJurusan, filterKelas, filterStudentUid, scopedStudents]);

  const handleExportStudentPdf = async () => {
    if (!canValidate) return;
    const targetStudent =
      scopedStudents.find((s) => s.uid === filterStudentUid) ||
      scopedStudents.find((s) => s.uid === visibleJurnals[0]?.ownerId);
    if (!targetStudent) return;
    const studentLogs = visibleJurnals.filter((j) => j.ownerId === targetStudent.uid);
    const sigToUse =
      mentorSignatureDataUrl || studentLogs.find((j) => j.ttdGuruDataUrl)?.ttdGuruDataUrl;
    await exportJurnalPdf(targetStudent, studentLogs, sigToUse);
  };

  const handleExportAbsensiPdf = async () => {
    if (!canValidate) return;
    const targetStudent =
      scopedStudents.find((s) => s.uid === filterStudentUid) ||
      scopedStudents.find((s) => s.uid === scopedAbsensis[0]?.ownerId) ||
      scopedStudents[0];
    if (!targetStudent) return;

    const todayIso = serverClock?.wibDate || new Date().toISOString().slice(0, 10);
    const monthLabel = todayIso.slice(0, 7);
    const [yStr, mStr] = monthLabel.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const daysInMonth = new Date(year, month, 0).getDate();
    const hariPkl = targetStudent.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    const sAbs = staffAbsensis.filter((a) => a.ownerId === targetStudent.uid);
    const sLogs = staffJurnals.filter((j) => j.ownerId === targetStudent.uid && !j.isDraft);
    const rows: Array<{ iso: string; dayName: string; kode: string; ket: string }> = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month - 1, d);
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayName = dayNames[dateObj.getDay()];
      const absEntry = sAbs.find((a) => a.tanggal === iso);
      const jEntry = sLogs.find((j) => j.tanggal === iso);

      let kode = '-';
      let ket = 'Belum terisi';
      if (absEntry) {
        kode =
          absEntry.status === 'hadir'
            ? '✓'
            : absEntry.status === 'sakit'
            ? 'S'
            : absEntry.status === 'izin'
            ? 'I'
            : 'A';
        ket = absEntry.tanpaSurat ? 'Alpa (Tanpa Surat Keterangan)' : absEntry.keterangan;
      } else if (jEntry) {
        kode =
          jEntry.kategori === 'hadir'
            ? '✓'
            : jEntry.kategori === 'sakit'
            ? 'S'
            : jEntry.kategori === 'izin'
            ? 'I'
            : 'A';
        ket = `Jurnal: ${jEntry.kategori}`;
      } else if (!hariPkl.includes(dayName)) {
        kode = 'L';
        ket = 'Libur PKL';
      } else if (iso < todayIso || (iso === todayIso && serverClock?.isAfterCutoff18)) {
        kode = 'A';
        ket = 'Alpa (Tidak mengisi s.d. 18.00 WIB)';
      }
      rows.push({ iso, dayName, kode, ket });
    }

    const sigToUse =
      mentorSignatureDataUrl || sLogs.find((j) => j.ttdGuruDataUrl)?.ttdGuruDataUrl;
    await exportAbsensiPdf(targetStudent, monthLabel, rows, sigToUse);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2 tracking-[-0.02em]">
            <ClipboardCheck className="w-5 h-5 text-[#228B22]" />
            <span>Jurnal Kerja, Absensi &amp; Tanda Tangan Guru</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            Panel {profile ? ROLE_LABELS[profile.role] : 'Guru Pembimbing'} untuk meninjau jurnal
            kerja siswa, absensi harian, memberi validasi, dan mengekspor PDF + QR bertanda tangan.
          </p>
        </div>

        {canValidate && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSignPad((v) => !v)}
              className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                mentorSignatureDataUrl
                  ? 'border-[#228B22]/35 bg-[#EEF7EE] text-[#196B19]'
                  : 'border-[#C8D2C4] bg-white text-[#1A221A] hover:bg-[#F6F8F4]'
              }`}
            >
              <PenTool className="w-4 h-4" />
              <span>{mentorSignatureDataUrl ? 'Tanda Tangan Siap' : 'Buat Tanda Tangan Guru'}</span>
            </button>

            {scopedStudents.length > 0 && (
              <button
                type="button"
                onClick={() => void handleExportAbsensiPdf()}
                className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-[#4682B4]" />
                <span>Unduh PDF Absensi + QR</span>
              </button>
            )}

            {visibleJurnals.length > 0 && (
              <button
                type="button"
                onClick={() => void handleExportStudentPdf()}
                className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Unduh PDF Jurnal + QR</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="epkl-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={filterJurusan}
          onChange={(e) => {
            setFilterJurusan(e.target.value);
            setFilterKelas('ALL');
            setFilterStudentUid('ALL');
          }}
          aria-label="Filter Jurusan"
          className="epkl-input h-11 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Jurusan</option>
          <option value="PPLG">PPLG</option>
          <option value="TKR">TKR</option>
          <option value="AKL">AKL</option>
        </select>

        <select
          value={filterKelas}
          onChange={(e) => {
            setFilterKelas(e.target.value);
            setFilterStudentUid('ALL');
          }}
          aria-label="Filter Kelas"
          className="epkl-input h-11 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Kelas</option>
          {kelasOptions.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>

        <select
          value={filterStudentUid}
          onChange={(e) => setFilterStudentUid(e.target.value)}
          aria-label="Filter Siswa"
          className="epkl-input h-11 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Siswa ({studentFilterOptions.length})</option>
          {studentFilterOptions.map((s) => (
            <option key={s.uid} value={s.uid}>
              {s.nama} ({s.kelas || s.jurusan})
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          aria-label="Filter Status Jurnal"
          className="epkl-input h-11 px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Status Jurnal</option>
          <option value="pending">Menunggu Validasi</option>
          <option value="approved">Tervalidasi</option>
          <option value="rejected">Perlu Revisi</option>
          <option value="unsigned">Belum Ditandatangani</option>
        </select>
      </div>

      {/* Digital Signature Canvas for Guru */}
      {canValidate && showSignPad && (
        <div className="epkl-card p-5 max-w-xl">
          <SignatureCanvas
            value={mentorSignatureDataUrl}
            onChange={(val) => {
              setMentorSignatureDataUrl(val);
              if (val) setErrorMsg('');
            }}
            label={`Tanda Tangan Digital Guru (${profile?.nama || 'Pembimbing'})`}
          />
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-[#FDF0F0] border border-[#CC0000]/30 text-xs text-[#990000]">
          {errorMsg}
        </div>
      )}

      {feedback && (
        <div className="p-3 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19]">
          {feedback}
        </div>
      )}

      {!canValidate && (
        <div className="epkl-card p-4 text-xs text-[#4A554A]">
          Halaman ini khusus untuk Guru Pembimbing.
        </div>
      )}

      {/* Bulk Action Toolbar */}
      {canValidate && selectedIds.length > 0 && (
        <div className="rounded-lg border border-[#4682B4]/35 bg-[#EEF4F9] p-4 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-[#2B5B84]">
            {selectedIds.length} jurnal dipilih
          </span>
          <input
            type="text"
            value={bulkComment}
            onChange={(e) => setBulkComment(e.target.value)}
            placeholder="Catatan massal (opsional)..."
            className="epkl-input flex-1 min-w-[180px] h-10 px-3 text-xs"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulkSignOnly()}
            className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <PenTool className="w-4 h-4" />
            <span>Tandatangani Massal</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulk('approved')}
            className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Setujui &amp; TTD Massal</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulk('rejected')}
            className="epkl-btn-danger min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <XCircle className="w-4 h-4" />
            <span>Revisi Massal</span>
          </button>
        </div>
      )}

      <div className="space-y-4">
        {visibleJurnals.length === 0 ? (
          <div className="epkl-card p-10 text-center text-sm text-[#4A554A]">
            {canValidate && scopedStudents.length === 0
              ? 'Belum ada siswa bimbingan yang ditugaskan Admin kepada Anda.'
              : 'Belum ada jurnal kerja siswa pada filter ini.'}
          </div>
        ) : (
          visibleJurnals.map((j) => {
            const studentMeta = scopedStudents.find((s) => s.uid === j.ownerId);
            return (
              <div
                key={j.id}
                className="epkl-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A554A]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {canValidate && (
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(j.id)}
                        onChange={() => toggleSelect(j.id)}
                        aria-label={`Pilih jurnal ${j.siswaNama}`}
                        className="w-4 h-4 accent-[#228B22] cursor-pointer"
                      />
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-[#F6F8F4] border border-[#DCE2D8] font-semibold uppercase text-[#1A221A]">
                      {j.kategori}
                    </span>
                    <span>
                      <strong className="text-[#1A221A]">{j.siswaNama}</strong>
                      {studentMeta?.kelas ? ` · ${studentMeta.kelas}` : ''}
                      {j.jurusan ? ` (${j.jurusan})` : ''} ·{' '}
                      <span className="font-mono tabular-nums">{j.tanggal}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {j.geoVerified && (
                      <span className="inline-flex items-center gap-1 text-[#196B19] font-medium">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>GPS {j.geoDistanceM ?? 0} m</span>
                      </span>
                    )}
                    {j.ttdGuruDataUrl && (
                      <span className="inline-flex items-center gap-1 text-[#2B5B84] font-semibold">
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Sudah TTD</span>
                      </span>
                    )}
                    <span
                      className={`font-semibold uppercase ${
                        j.statusValidasi === 'approved'
                          ? 'text-[#196B19]'
                          : j.statusValidasi === 'rejected'
                          ? 'text-[#990000]'
                          : 'text-[#8A6500]'
                      }`}
                    >
                      {j.statusValidasi === 'approved'
                        ? 'Tervalidasi'
                        : j.statusValidasi === 'rejected'
                        ? 'Revisi'
                        : 'Menunggu'}
                    </span>
                  </div>
                </div>

                <p className="text-xs font-semibold text-[#2B5B84]">
                  Elemen CP: {j.elemenJudul}
                </p>

                <p className="text-sm text-[#1A221A] leading-relaxed whitespace-pre-wrap">
                  {j.deskripsi}
                </p>

                {j.fotoUrl && (
                  <div className="max-w-xs rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F6F8F4]">
                    <img
                      src={j.fotoUrl}
                      alt={j.fotoNama || 'Bukti foto kegiatan'}
                      className="w-full h-36 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}

                {j.ttdGuruDataUrl && (
                  <div className="p-3 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#4A554A]">
                      <p className="font-semibold text-[#1A221A]">
                        Ditandatangani oleh {j.ttdGuruNama || profile?.nama || 'Guru Pembimbing'}
                      </p>
                      {j.ttdGuruTanggal && (
                        <p className="text-[11px] text-[#6B766B] font-mono">
                          Tanggal TTD: {j.ttdGuruTanggal}
                        </p>
                      )}
                    </div>
                    <img
                      src={j.ttdGuruDataUrl}
                      alt={`Tanda tangan ${j.ttdGuruNama || 'Guru'}`}
                      className="h-12 w-auto rounded border border-[#C8D2C4] bg-white px-2 py-1 object-contain"
                    />
                  </div>
                )}

                {canValidate && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={komentarMap[j.id] ?? j.komentarGuru ?? ''}
                      onChange={(e) => setKomentarMap((p) => ({ ...p, [j.id]: e.target.value }))}
                      placeholder="Catatan guru pembimbing..."
                      className="epkl-input flex-1 min-w-[200px] h-11 px-3 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSignSingle(j.id, j.siswaNama)}
                      className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>{j.ttdGuruDataUrl ? 'Perbarui TTD' : 'Tandatangani'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void validateJurnal(
                          j.id,
                          'approved',
                          komentarMap[j.id] || 'Jurnal kerja disetujui guru pembimbing.',
                          mentorSignatureDataUrl || undefined
                        )
                      }
                      className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{mentorSignatureDataUrl ? 'Setujui & TTD' : 'Setujui'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void validateJurnal(
                          j.id,
                          'rejected',
                          komentarMap[j.id] || 'Mohon lengkapi uraian kegiatan.'
                        )
                      }
                      className="epkl-btn-danger min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Revisi</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Rekap Absensi Harian & Bukti Surat Siswa Bimbingan */}
      {canValidate && (
        <section className="epkl-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[#228B22]" />
                <span>Rekap Absensi Harian Siswa Bimbingan</span>
              </h2>
              <p className="text-xs text-[#4A554A]">
                Status absensi harian (Berangkat terverifikasi GPS, Izin/Sakit beserta surat keterangan, dan Alpa).
              </p>
            </div>
          </div>

          {scopedAbsensis.length === 0 ? (
            <p className="text-xs text-[#6B766B] py-4 text-center">
              Belum ada catatan absensi harian pada filter siswa ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                    <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                    <th className="py-2.5 px-3 font-semibold">Siswa</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Keterangan</th>
                    <th className="py-2.5 px-3 font-semibold">Bukti / GPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE2D8]">
                  {scopedAbsensis.slice(0, 30).map((a) => (
                    <tr key={a.id} className="hover:bg-[#F6F8F4] transition-colors">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#1A221A]">
                        {a.tanggal} · {a.waktuWib || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1A221A]">
                        {a.siswaNama}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-xs font-semibold uppercase ${
                            a.status === 'hadir'
                              ? 'bg-[#EEF7EE] text-[#196B19] border-[#228B22]/30'
                              : a.status === 'izin'
                              ? 'bg-[#EEF4F9] text-[#2B5B84] border-[#4682B4]/35'
                              : a.status === 'sakit'
                              ? 'bg-[#FFFBEB] text-[#7A5900] border-[#FFD700]'
                              : 'bg-[#FDF0F0] text-[#990000] border-[#CC0000]/30'
                          }`}
                        >
                          {a.status === 'hadir' ? 'Berangkat' : a.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#4A554A]">
                        {a.keterangan}
                        {a.tanpaSurat && (
                          <span className="block text-[11px] font-semibold text-[#990000]">
                            Tanpa Surat Keterangan → Alpa
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        {a.status === 'hadir' && a.geoVerified ? (
                          <span className="inline-flex items-center gap-1 text-[#196B19] font-medium">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>GPS {a.geoDistanceM ?? 0} m</span>
                          </span>
                        ) : a.suratKeteranganUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSuratModal({
                                url: a.suratKeteranganUrl!,
                                name: a.suratKeteranganNama || 'Surat Keterangan',
                                siswaNama: a.siswaNama,
                                tanggal: a.tanggal,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[#2B5B84] font-semibold hover:underline cursor-pointer"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>Lihat Surat</span>
                          </button>
                        ) : (
                          <span className="text-[#6B766B]">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {suratModal && (
        <div
          className="fixed inset-0 z-[300] bg-[#1A221A]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSuratModal(null)}
        >
          <div
            className="epkl-card max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#DCE2D8] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1A221A] truncate">
                  Surat Keterangan · {suratModal.siswaNama}
                </p>
                <p className="text-xs text-[#4A554A] font-mono">
                  {suratModal.tanggal} · {suratModal.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSuratModal(null)}
                aria-label="Tutup surat keterangan"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F0F0F0] text-[#1A221A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-[#F6F8F4] flex items-center justify-center max-h-[70dvh] overflow-auto">
              {suratModal.url.startsWith('data:image/') ||
              /\.(jpg|jpeg|png|webp)(\?|$)/i.test(suratModal.url) ? (
                <img
                  src={suratModal.url}
                  alt={suratModal.name}
                  className="max-h-[60dvh] w-auto object-contain rounded"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="text-center space-y-2 py-6">
                  <FileText className="w-10 h-10 text-[#2B5B84] mx-auto" />
                  <p className="text-xs text-[#1A221A] font-semibold">{suratModal.name}</p>
                  {suratModal.url.startsWith('http') && (
                    <a
                      href={suratModal.url}
                      target="_blank"
                      rel="noreferrer"
                      className="epkl-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                    >
                      Buka Dokumen Surat
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function GaleriPage() {
  const {
    profile,
    isDemoMode,
    jurnals,
    staffUsers,
    staffJurnals,
    webSettings,
    saveWebSettings,
  } = useEpkl();

  const [filterJurusan, setFilterJurusan] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightbox, setLightbox] = useState<{
    url: string;
    title: string;
    subtitle: string;
  } | null>(null);

  // Admin quick add photo to web showcase
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [showOnLanding, setShowOnLanding] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState('');

  const isAdmin = profile?.role === 'admin';
  const isStaffOrAdmin =
    isAdmin || hasPermission(profile?.role, 'jurnal:validate');
  const sourceList = isStaffOrAdmin ? staffJurnals : jurnals;
  const scopedList = filterJurnalsByScope(sourceList, staffUsers, profile);
  const hiddenIds = new Set(webSettings.hiddenJurnalPhotoIds || []);
  const customGaleri = webSettings.customGaleriWeb || [];

  const itemsWithPhotos = scopedList.filter((j) => {
    if (!j.fotoUrl && !j.fotoNama) return false;
    if (!isAdmin && hiddenIds.has(j.id)) return false;
    if (filterJurusan !== 'ALL' && (j.jurusan || 'PPLG') !== filterJurusan) return false;
    const q = searchQuery.trim().toLowerCase();
    if (
      q &&
      !j.siswaNama.toLowerCase().includes(q) &&
      !j.elemenJudul.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const handleToggleHideJurnalPhoto = async (id: string) => {
    const nextHidden = hiddenIds.has(id)
      ? Array.from(hiddenIds).filter((item) => item !== id)
      : [...Array.from(hiddenIds), id];
    await saveWebSettings({
      ...webSettings,
      hiddenJurnalPhotoIds: nextHidden,
    });
    setFeedback(
      hiddenIds.has(id)
        ? 'Foto kegiatan kembali ditampilkan di galeri.'
        : 'Foto kegiatan disembunyikan dari tampilan galeri publik/guru.'
    );
  };

  const handleAddCustomPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    const item: WebPhotoItem = {
      id: `web-photo-${Date.now()}`,
      judul: newTitle.trim(),
      keterangan: newCaption.trim(),
      url: newUrl.trim(),
      tampilDiLanding: showOnLanding,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await saveWebSettings({
      ...webSettings,
      customGaleriWeb: [item, ...customGaleri],
    });
    setNewTitle('');
    setNewCaption('');
    setNewUrl('');
    setShowAddForm(false);
    setFeedback(`Foto "${item.judul}" berhasil ditambahkan ke Galeri Web.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2 tracking-[-0.02em]">
            <ImageIcon className="w-5 h-5 text-[#228B22]" />
            <span>Galeri Foto Kegiatan &amp; Etalase Web</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            {isAdmin
              ? 'Kelola foto etalase resmi web sekolah dan moderasi dokumentasi foto kegiatan siswa.'
              : 'Arsip dokumentasi foto ber-watermark tanggal WIB dan koordinat GPS dari jurnal harian.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari siswa / kegiatan..."
            className="epkl-input h-11 px-3 text-xs w-44 sm:w-56"
          />
          <select
            value={filterJurusan}
            onChange={(e) => setFilterJurusan(e.target.value)}
            className="epkl-input h-11 px-3 text-xs font-semibold"
          >
            <option value="ALL">Semua Jurusan</option>
            <option value="PPLG">PPLG</option>
            <option value="TKR">TKR</option>
            <option value="AKL">AKL</option>
          </select>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'Tutup Form' : 'Tambah Foto Web'}</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19]">
          {feedback}
        </div>
      )}

      {isAdmin && showAddForm && (
        <form onSubmit={handleAddCustomPhoto} className="epkl-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#1A221A]">Tambah Foto Etalase Web Sekolah</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Judul foto kegiatan..."
              required
              maxLength={100}
              className="epkl-input h-11 px-3 text-sm"
            />
            <input
              type="text"
              value={newCaption}
              onChange={(e) => setNewCaption(e.target.value)}
              placeholder="Keterangan singkat (opsional)"
              maxLength={200}
              className="epkl-input h-11 px-3 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="URL foto atau unggah file gambar..."
              required
              className="epkl-input flex-1 min-w-[220px] h-11 px-3 text-xs font-mono"
            />
            <label className="epkl-btn-outline min-h-[44px] px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Memproses...' : 'Unggah Foto'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const url = await uploadWebDisplayPhoto('galeri', file, isDemoMode, 1024);
                    setNewUrl(url);
                  } finally {
                    setUploading(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            <button
              type="submit"
              className="epkl-btn-primary min-h-[44px] px-5 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              Simpan Foto
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#4A554A] cursor-pointer">
            <input
              type="checkbox"
              checked={showOnLanding}
              onChange={(e) => setShowOnLanding(e.target.checked)}
              className="w-4 h-4 accent-[#228B22]"
            />
            <span>Tampilkan di halaman depan portal masuk</span>
          </label>
        </form>
      )}

      {/* Custom Web Showcase Gallery */}
      {customGaleri.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[#1A221A]">Etalase Foto Resmi Sekolah &amp; IDUKA</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {customGaleri
              .filter((g) => isAdmin || g.tampilDiLanding !== false)
              .map((item) => (
                <div key={item.id} className="epkl-card p-4 space-y-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        url: item.url,
                        title: item.judul,
                        subtitle: item.keterangan || `Dokumentasi Resmi · ${item.createdAt || ''}`,
                      })
                    }
                    className="w-full h-44 rounded-lg overflow-hidden bg-[#F6F8F4] border border-[#DCE2D8] block cursor-pointer"
                  >
                    <img
                      src={item.url}
                      alt={item.judul}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                  <p className="text-sm font-bold text-[#1A221A] truncate">{item.judul}</p>
                  {item.keterangan && (
                    <p className="text-xs text-[#4A554A] line-clamp-2">{item.keterangan}</p>
                  )}
                  {isAdmin && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE2D8]">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = customGaleri.map((g) =>
                            g.id === item.id ? { ...g, tampilDiLanding: !g.tampilDiLanding } : g
                          );
                          await saveWebSettings({ ...webSettings, customGaleriWeb: updated });
                        }}
                        className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                          item.tampilDiLanding !== false ? 'text-[#196B19]' : 'text-[#8A6500]'
                        }`}
                      >
                        {item.tampilDiLanding !== false ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {item.tampilDiLanding !== false ? 'Tampil di Portal' : 'Disembunyikan'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = customGaleri.filter((g) => g.id !== item.id);
                          await saveWebSettings({ ...webSettings, customGaleriWeb: updated });
                          setFeedback(`Foto "${item.judul}" dihapus.`);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#CC0000] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Journal Student Photos */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#1A221A]">Dokumentasi Foto Jurnal Siswa</h2>
        {itemsWithPhotos.length === 0 ? (
          <div className="epkl-card p-10 text-center space-y-2">
            <ImageIcon className="w-10 h-10 text-[#6B766B] mx-auto" />
            <h3 className="text-base font-bold text-[#1A221A]">
              Belum Ada Dokumentasi Foto
            </h3>
            <p className="text-sm text-[#4A554A]">
              Lampirkan foto saat menulis jurnal harian agar tampil di galeri ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {itemsWithPhotos.map((item) => {
              const isHidden = hiddenIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`epkl-card p-4 space-y-2.5 ${isHidden ? 'opacity-65' : ''}`}
                >
                  {item.fotoUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          url: item.fotoUrl!,
                          title: item.elemenJudul,
                          subtitle: `${item.tanggal} · ${item.siswaNama}`,
                        })
                      }
                      className="w-full h-44 rounded-lg overflow-hidden bg-[#F6F8F4] border border-[#DCE2D8] block cursor-pointer"
                    >
                      <img
                        src={item.fotoUrl}
                        alt={item.fotoNama || item.elemenJudul}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  ) : (
                    <div className="h-44 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] flex flex-col items-center justify-center text-[#4A554A] p-3 text-center">
                      <ImageIcon className="w-7 h-7 mb-1.5 text-[#4682B4]" />
                      <span className="text-xs font-mono truncate max-w-full">{item.fotoNama}</span>
                    </div>
                  )}
                  <p className="text-xs font-mono tabular-nums text-[#4A554A]">
                    {item.tanggal} · {item.siswaNama}
                  </p>
                  <p className="text-sm font-semibold text-[#1A221A] line-clamp-2">
                    {item.elemenJudul}
                  </p>
                  {isAdmin && (
                    <div className="pt-2 border-t border-[#DCE2D8] flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => void handleToggleHideJurnalPhoto(item.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                          isHidden ? 'text-[#8A6500]' : 'text-[#196B19]'
                        }`}
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isHidden ? 'Disembunyikan (Klik Tampilkan)' : 'Tampil di Galeri'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[300] bg-[#1A221A]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="epkl-card max-w-3xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#DCE2D8] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1A221A] truncate">{lightbox.title}</p>
                <p className="text-xs text-[#4A554A] truncate">{lightbox.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Tutup pratinjau foto"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F0F0F0] text-[#1A221A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#F0F0F0] max-h-[75dvh] flex items-center justify-center overflow-hidden">
              <img
                src={lightbox.url}
                alt={lightbox.title}
                className="max-h-[75dvh] w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function KeamananPage() {
  const {
    profile,
    privateInfo,
    firebaseUser,
    isDemoMode,
    webSettings,
    updateUserProfile,
    changePassword,
    resendVerificationEmail,
    redeemInviteCode,
  } = useEpkl();

  const [namaEdit, setNamaEdit] = useState(profile?.nama || '');
  const [jurusanEdit, setJurusanEdit] = useState<JurusanCode>(profile?.jurusan || 'PPLG');
  const [kelasEdit, setKelasEdit] = useState(profile?.kelas || '');
  const [teleponEdit, setTeleponEdit] = useState(privateInfo?.telepon || '');
  const [avatarUrlEdit, setAvatarUrlEdit] = useState(profile?.avatarUrl || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setNamaEdit(profile?.nama || '');
    setJurusanEdit(profile?.jurusan || 'PPLG');
    setKelasEdit(profile?.kelas || '');
    setAvatarUrlEdit(profile?.avatarUrl || '');
  }, [profile?.nama, profile?.jurusan, profile?.kelas, profile?.avatarUrl]);

  useEffect(() => {
    setTeleponEdit(privateInfo?.telepon || '');
  }, [privateInfo?.telepon]);

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  // Invite Code activation
  const [inviteInput, setInviteInput] = useState('');
  const [inviteMsg, setInviteMsg] = useState('');
  const [inviteErr, setInviteErr] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const isEmailProvider = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === 'password')
  );

  const fallbackPhoto =
    webSettings.heroImageUrl || '/src/assets/images/hero_sekolah_pkl_1797487381801.jpg';
  const avatarPreview = avatarUrlEdit.trim() || fallbackPhoto;
  const isSiswa = profile?.role === 'siswa';

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    if (namaEdit.trim().length < 2) {
      setProfileErr('Nama lengkap minimal 2 karakter.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile(
        {
          nama: namaEdit.trim(),
          jurusan: jurusanEdit,
          kelas: kelasEdit.trim(),
          avatarUrl: avatarUrlEdit.trim(),
        },
        { telepon: teleponEdit.trim() }
      );
      setProfileMsg('Profil dan foto akun berhasil diperbarui.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteMsg('');
    setInviteErr('');
    setRedeeming(true);
    try {
      await redeemInviteCode(inviteInput);
      setInviteMsg('Kode undangan berhasil diaktifkan. Peran akun Anda telah diperbarui.');
      setInviteInput('');
    } catch (err) {
      setInviteErr(err instanceof Error ? err.message : 'Gagal mengaktifkan kode undangan.');
    } finally {
      setRedeeming(false);
    }
  };

  const handlePassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    if (newPass.length < 8) {
      setErrorMsg('Sandi baru minimal 8 karakter.');
      return;
    }
    if (newPass !== confirmPass) {
      setErrorMsg('Konfirmasi sandi baru tidak cocok.');
      return;
    }
    setSaving(true);
    try {
      await changePassword(oldPass, newPass);
      setStatusMsg('Kata sandi akun Anda berhasil diperbarui.');
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memperbarui kata sandi. Periksa sandi lama.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2 tracking-[-0.02em]">
          <Lock className="w-5 h-5 text-[#228B22]" />
          <span>Akun &amp; Keamanan</span>
        </h1>
        <p className="text-xs text-[#4A554A]">
          Profil akun, jadwal penempatan PKL, kata sandi, dan aktivasi peran pembimbing.
        </p>
      </div>

      {/* Identity & Read-only PKL Placement Card */}
      <form
        onSubmit={handleSaveIdentity}
        className="epkl-card p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1A221A] flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#228B22]" />
            <span>Profil Akun</span>
          </h2>
          <span className="text-xs font-semibold uppercase text-[#2B5B84]">
            {jurusanEdit} · {ROLE_LABELS[profile?.role || 'siswa']}
          </span>
        </div>

        {/* Foto Profil */}
        <div className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-28 aspect-[4/3] rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F0F0F0] shrink-0">
              <img
                src={avatarPreview}
                alt={`Foto profil ${namaEdit || profile?.nama || 'Pengguna'}`}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="space-y-2 flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#1A221A]">Foto Profil</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="epkl-btn-outline min-h-[40px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap bg-white">
                  <Upload className="w-3.5 h-3.5 text-[#228B22]" />
                  <span>{uploadingAvatar ? 'Memproses...' : 'Unggah Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingAvatar || savingProfile || !profile}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !profile) return;
                      setUploadingAvatar(true);
                      setProfileErr('');
                      try {
                        const url = await uploadProfileAvatar(profile.uid, file, isDemoMode);
                        setAvatarUrlEdit(url);
                      } catch {
                        setProfileErr('Gagal memproses berkas foto profil.');
                      } finally {
                        setUploadingAvatar(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>

                {avatarUrlEdit && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrlEdit('')}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DCE2D8] bg-white text-xs font-semibold text-[#8A6500] hover:bg-[#FFFBEB] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Foto Bawaan</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                value={avatarUrlEdit.startsWith('data:image/') ? '' : avatarUrlEdit}
                onChange={(e) => setAvatarUrlEdit(e.target.value)}
                placeholder={
                  avatarUrlEdit.startsWith('data:image/')
                    ? 'Foto unggahan siap disimpan'
                    : 'Atau tempel URL foto profil (https://...)'
                }
                disabled={savingProfile}
                className="epkl-input w-full h-10 px-3 text-xs font-mono bg-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">
              Nama Lengkap
            </label>
            <input
              type="text"
              value={namaEdit}
              onChange={(e) => setNamaEdit(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              className="epkl-input w-full h-11 px-3.5 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">
              Jurusan
            </label>
            <select
              value={jurusanEdit}
              onChange={(e) => setJurusanEdit(e.target.value as JurusanCode)}
              className="epkl-input w-full h-11 px-3 text-sm"
            >
              <option value="PPLG">PPLG</option>
              <option value="TKR">TKR</option>
              <option value="AKL">AKL</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">
              {isSiswa ? 'Kelas' : 'Jabatan / Keterangan'}
            </label>
            <input
              type="text"
              value={kelasEdit}
              onChange={(e) => setKelasEdit(e.target.value)}
              placeholder={isSiswa ? 'Contoh: XII PPLG 1' : 'Guru Pembimbing'}
              maxLength={40}
              className="epkl-input w-full h-11 px-3.5 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="tel"
              value={teleponEdit}
              onChange={(e) => setTeleponEdit(e.target.value)}
              placeholder="08xxxxxxxxxx"
              maxLength={30}
              className="epkl-input w-full h-11 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">
              Email Terdaftar
            </label>
            <input
              type="text"
              readOnly
              value={privateInfo?.email || firebaseUser?.email || '-'}
              className="w-full h-11 px-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] text-sm text-[#4A554A]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">
              {isSiswa ? 'Guru Pembimbing & Penempatan PKL' : 'Penempatan / Informasi PKL'}
            </label>
            <input
              type="text"
              readOnly
              value={
                isSiswa
                  ? `${profile?.pembimbingGuruNama || 'Belum ada Guru Pembimbing'} · ${profile?.idukaNama || 'Belum dipetakan'}`
                  : `${profile?.idukaNama || 'SMK Al-Fatah Banjarnegara'} · ${profile?.jamMulai || '08:00'}–${profile?.jamSelesai || '16:00'} WIB`
              }
              className="w-full h-11 px-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] text-xs text-[#4A554A]"
            />
          </div>
        </div>

        {profileErr && (
          <p className="text-xs text-[#990000]">{profileErr}</p>
        )}
        {profileMsg && (
          <p className="text-xs text-[#196B19]">{profileMsg}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile || uploadingAvatar}
            className="epkl-btn-primary min-h-[44px] px-4 py-2 disabled:opacity-60 text-xs cursor-pointer"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </div>
      </form>

      {/* Role Activation via Invite Code */}
      <form
        onSubmit={handleRedeem}
        className="epkl-card p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1A221A] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#4682B4]" />
            <span>Aktivasi Kode Undangan (Guru / Pembimbing IDUKA)</span>
          </h2>
          <span className="text-xs font-semibold uppercase text-[#2B5B84]">
            Peran Saat Ini: {profile?.role || 'siswa'}
          </span>
        </div>
        <p className="text-xs text-[#4A554A]">
          Masukkan kode undangan resmi dari Koordinator PKL untuk mengaktifkan akses Guru
          Pembimbing atau Pembimbing IDUKA.
        </p>
        {inviteErr && <p className="text-xs text-[#990000]">{inviteErr}</p>}
        {inviteMsg && <p className="text-xs text-[#196B19]">{inviteMsg}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            placeholder="Contoh: GURU-PPLG-2026"
            required
            className="epkl-input flex-1 min-w-[200px] h-11 px-3.5 text-sm font-mono uppercase"
          />
          <button
            type="submit"
            disabled={redeeming}
            className="epkl-btn-primary min-h-[44px] px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            {redeeming ? 'Mengaktifkan...' : 'Aktifkan Kode'}
          </button>
        </div>
      </form>

      {/* Email Verification */}
      {!isDemoMode && firebaseUser && (
        <div className="epkl-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#1A221A] flex items-center gap-2">
              {firebaseUser.emailVerified ? (
                <MailCheck className="w-4 h-4 text-[#228B22]" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-[#8A6500]" />
              )}
              <span>Status Verifikasi Email ({firebaseUser.email})</span>
            </h2>
            <p className="text-xs text-[#4A554A]">
              {firebaseUser.emailVerified
                ? 'Alamat email Anda telah terverifikasi.'
                : 'Email belum diverifikasi. Klik tombol di kanan untuk mengirim ulang tautan verifikasi.'}
            </p>
          </div>
          {!firebaseUser.emailVerified && (
            <button
              type="button"
              onClick={() => {
                void resendVerificationEmail().then(() =>
                  setStatusMsg('Tautan verifikasi email telah dikirim ke kotak masuk Anda.')
                );
              }}
              className="epkl-btn-primary min-h-[44px] px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              Kirim Email Verifikasi
            </button>
          )}
        </div>
      )}

      {/* Change Password */}
      <form
        onSubmit={handlePassSubmit}
        className="epkl-card p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-[#1A221A]">Ubah Kata Sandi</h2>
        {!isEmailProvider && (
          <p className="text-xs text-[#4A554A]">
            Fitur ubah sandi aktif untuk akun yang mendaftar menggunakan Email &amp; Password.
          </p>
        )}
        {errorMsg && <p className="text-xs text-[#990000]">{errorMsg}</p>}
        {statusMsg && <p className="text-xs text-[#196B19]">{statusMsg}</p>}

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-[#4A554A]">Sandi Lama</label>
          <input
            type="password"
            value={oldPass}
            onChange={(e) => setOldPass(e.target.value)}
            disabled={!isEmailProvider || saving}
            required
            className="epkl-input w-full h-11 px-3.5 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-[#4A554A]">Sandi Baru (minimal 8 karakter)</label>
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            disabled={!isEmailProvider || saving}
            minLength={8}
            required
            className="epkl-input w-full h-11 px-3.5 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-[#4A554A]">Konfirmasi Sandi Baru</label>
          <input
            type="password"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
            disabled={!isEmailProvider || saving}
            minLength={8}
            required
            className="epkl-input w-full h-11 px-3.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={!isEmailProvider || saving}
          className="epkl-btn-primary min-h-[44px] px-5 py-2.5 disabled:opacity-50 text-sm cursor-pointer"
        >
          {saving ? 'Menyimpan...' : 'Perbarui Sandi'}
        </button>
      </form>
    </div>
  );
}

export function PublicInfoView({
  page,
  onBack,
}: {
  page: 'privacy' | 'terms' | 'cookedby';
  onBack: () => void;
}) {
  return (
    <div className="max-w-3xl mx-auto space-y-5 p-4 sm:p-6">
      <button
        type="button"
        onClick={onBack}
        className="epkl-btn-outline min-h-[44px] px-4 py-2 text-sm cursor-pointer"
      >
        Kembali
      </button>

      <div className="epkl-card p-6 space-y-4 text-sm text-[#4A554A] leading-relaxed">
        {page === 'privacy' && (
          <>
            <h1 className="text-xl font-bold text-[#1A221A] tracking-[-0.02em]">
              Kebijakan Privasi SIPPAL
            </h1>
            <p>
              Kami menyimpan informasi personal peserta seperti Nama, Email, Kelas, Jurusan (PPLG,
              TKR, AKL), serta catatan jurnal harian, absensi, lokasi IDUKA, dan nilai PKL untuk
              keperluan administrasi Praktik Kerja Lapangan SMK Al-Fatah Banjarnegara.
            </p>
            <p>
              Data pribadi email dan kontak disimpan secara terisolasi di subkoleksi privat dan hanya
              dapat diakses oleh pemilik akun serta pembimbing berwenang.
            </p>
          </>
        )}
        {page === 'terms' && (
          <>
            <h1 className="text-xl font-bold text-[#1A221A] tracking-[-0.02em]">
              Aturan &amp; Syarat Penggunaan SIPPAL
            </h1>
            <ul className="list-disc pl-5 space-y-2">
              <li>Peserta didik aktif SMK Al-Fatah Banjarnegara atau peserta terdaftar.</li>
              <li>
                Jurnal harian diisi maksimal 1 kali per hari sebelum pukul 18.00 WIB sesuai Elemen
                Capaian Pembelajaran.
              </li>
              <li>Jurnal status Hadir wajib berada di dalam radius geofence lokasi IDUKA.</li>
              <li>Jurnal yang telah divalidasi guru pembimbing terkunci secara permanen.</li>
            </ul>
          </>
        )}
        {page === 'cookedby' && (
          <>
            <h1 className="text-xl font-bold text-[#1A221A] tracking-[-0.02em]">
              Tentang SIPPAL (Sistem Presensi Prakerin Al-Fatah)
            </h1>
            <p>
              <strong className="text-[#1A221A]">SIPPAL</strong> adalah Sistem Presensi Prakerin Al-Fatah
              untuk pemetaan, kehadiran geofence, jurnal harian, portofolio proyek, dan penilaian
              Praktik Kerja Lapangan SMK Al-Fatah Banjarnegara (PPLG, TKR, AKL).
            </p>
          </>
        )}
      </div>
    </div>
  );
}
