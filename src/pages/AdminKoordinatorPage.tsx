import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { JurnalChartsPanel } from '../components/JurnalChartsPanel';
import { DEFAULT_WEB_SETTINGS, useEpkl } from '../context/EpklContext';
import { PARTNER_IDUKA_DIRECTORY } from '../data/epklReference';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { JurusanCode, MasterCatalog, PartnerIdukaRef, UserRole, WebPhotoItem } from '../types/epkl';
import { uploadWebDisplayPhoto } from '../utils/imageWatermark';
import { hasPermission } from '../utils/rbac';

type AdminTab = 'ringkasan' | 'master' | 'akun' | 'rekap' | 'foto' | 'web';

interface InstansiPreset {
  nama: string;
  jurusan: JurusanCode;
  alamat: string;
  pembimbing: string;
  hariPkl: string[];
  jamMulai: string;
  jamSelesai: string;
  ketentuanPkl?: string;
  sourceLabel: string;
}

export function AdminKoordinatorPage() {
  const {
    profile,
    isDemoMode,
    staffUsers,
    staffJurnals,
    staffAbsensis,
    staffLokasis,
    inviteCodes,
    webSettings,
    saveWebSettings,
    approveLokasi,
    createInviteCode,
    adminUpdateUser,
  } = useEpkl();

  const [tab, setTab] = useState<AdminTab>('master');

  // Web settings & photo display state
  const [wsSchool, setWsSchool] = useState(webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara');
  const [wsYear, setWsYear] = useState(webSettings.tahunAjaran || '2025/2026');
  const [wsAnnouncement, setWsAnnouncement] = useState(webSettings.pengumuman || '');
  const [wsAllowReg, setWsAllowReg] = useState(webSettings.izinkanRegistrasi !== false);
  const [wsLogoUrl, setWsLogoUrl] = useState(webSettings.logoUrl || DEFAULT_WEB_SETTINGS.logoUrl!);
  const [wsHeroUrl, setWsHeroUrl] = useState(webSettings.heroImageUrl || DEFAULT_WEB_SETTINGS.heroImageUrl!);
  const [wsFeat1Url, setWsFeat1Url] = useState(webSettings.feature1ImageUrl || DEFAULT_WEB_SETTINGS.feature1ImageUrl!);
  const [wsFeat2Url, setWsFeat2Url] = useState(webSettings.feature2ImageUrl || DEFAULT_WEB_SETTINGS.feature2ImageUrl!);
  const [wsFeat3Url, setWsFeat3Url] = useState(webSettings.feature3ImageUrl || DEFAULT_WEB_SETTINGS.feature3ImageUrl!);
  const [wsShowHeroPhoto, setWsShowHeroPhoto] = useState(webSettings.tampilkanFotoHero !== false);
  const [wsShowLandingGallery, setWsShowLandingGallery] = useState(webSettings.tampilkanGaleriLanding !== false);
  const [wsCustomGaleri, setWsCustomGaleri] = useState<WebPhotoItem[]>(webSettings.customGaleriWeb || []);
  const [newPhotoTitle, setNewPhotoTitle] = useState('');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newPhotoShowLanding, setNewPhotoShowLanding] = useState(true);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [savingWeb, setSavingWeb] = useState(false);

  useEffect(() => {
    setWsSchool(webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara');
    setWsYear(webSettings.tahunAjaran || '2025/2026');
    setWsAnnouncement(webSettings.pengumuman || '');
    setWsAllowReg(webSettings.izinkanRegistrasi !== false);
    setWsLogoUrl(webSettings.logoUrl || DEFAULT_WEB_SETTINGS.logoUrl!);
    setWsHeroUrl(webSettings.heroImageUrl || DEFAULT_WEB_SETTINGS.heroImageUrl!);
    setWsFeat1Url(webSettings.feature1ImageUrl || DEFAULT_WEB_SETTINGS.feature1ImageUrl!);
    setWsFeat2Url(webSettings.feature2ImageUrl || DEFAULT_WEB_SETTINGS.feature2ImageUrl!);
    setWsFeat3Url(webSettings.feature3ImageUrl || DEFAULT_WEB_SETTINGS.feature3ImageUrl!);
    setWsShowHeroPhoto(webSettings.tampilkanFotoHero !== false);
    setWsShowLandingGallery(webSettings.tampilkanGaleriLanding !== false);
    setWsCustomGaleri(webSettings.customGaleriWeb || []);
  }, [webSettings]);

  // Master data state
  const [kelasList, setKelasList] = useState<string[]>([
    'XII PPLG 1',
    'XII PPLG 2',
    'XII TKR 1',
    'XII TKR 2',
    'XII AKL 1',
    'XII AKL 2',
  ]);
  const [partnersList, setPartnersList] = useState<PartnerIdukaRef[]>(PARTNER_IDUKA_DIRECTORY);
  const [newKelas, setNewKelas] = useState('');
  const [newPartnerName, setNewPartnerName] = useState('');
  const [newPartnerJurusan, setNewPartnerJurusan] = useState<JurusanCode>('PPLG');
  const [newPartnerCity, setNewPartnerCity] = useState('Banjarnegara');
  const [newPartnerAddr, setNewPartnerAddr] = useState('');
  const [newPartnerMentor, setNewPartnerMentor] = useState('');
  const [newPartnerStart, setNewPartnerStart] = useState('08:00');
  const [newPartnerEnd, setNewPartnerEnd] = useState('16:00');

  // Import Ketentuan Instansi state
  const [importIdukaName, setImportIdukaName] = useState('');
  const [importTargetMode, setImportTargetMode] = useState<'by_iduka' | 'by_jurusan' | 'single'>('by_iduka');
  const [importSingleUid, setImportSingleUid] = useState('');
  const [importJurusan, setImportJurusan] = useState<JurusanCode>('PPLG');

  // Placement approval notes
  const [catatanMap, setCatatanMap] = useState<Record<string, string>>({});

  // Invite code generator
  const [invRole, setInvRole] = useState<'guru' | 'instansi'>('guru');
  const [invJurusan, setInvJurusan] = useState<JurusanCode>('PPLG');
  const [invLabel, setInvLabel] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  // Rekap filters (purely journal & attendance recap, no grading)
  const [filterJurusan, setFilterJurusan] = useState<'ALL' | JurusanCode>('ALL');
  const [filterKelas, setFilterKelas] = useState<string>('ALL');
  const [notice, setNotice] = useState('');

  const isCoordinatorAdmin = hasPermission(profile?.role, 'admin:master_data');

  useEffect(() => {
    if (isDemoMode || !isCoordinatorAdmin) return;
    const unsub = onSnapshot(
      doc(db, 'masterData', 'catalog'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as MasterCatalog;
          if (Array.isArray(data.kelasList) && data.kelasList.length > 0) {
            setKelasList(data.kelasList);
          }
          if (Array.isArray(data.idukaPartners) && data.idukaPartners.length > 0) {
            setPartnersList(data.idukaPartners);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'masterData/catalog')
    );
    return unsub;
  }, [isDemoMode, isCoordinatorAdmin]);

  const persistCatalog = async (nextKelas: string[], nextPartners: PartnerIdukaRef[]) => {
    if (isDemoMode) return;
    try {
      await setDoc(
        doc(db, 'masterData', 'catalog'),
        {
          id: 'catalog',
          kelasList: nextKelas.slice(0, 40),
          idukaPartners: nextPartners.slice(0, 40),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'masterData/catalog');
    }
  };

  const students = useMemo(
    () => staffUsers.filter((u) => u.role === 'siswa'),
    [staffUsers]
  );

  const gurus = useMemo(
    () => staffUsers.filter((u) => u.role === 'guru'),
    [staffUsers]
  );

  const unassignedStudents = useMemo(
    () => students.filter((s) => !s.pembimbingUid),
    [students]
  );

  // Gabungkan ketentuan resmi dari Instansi (staffLokasis) + Direktori Mitra IDUKA
  const instansiPresets = useMemo<InstansiPreset[]>(() => {
    const map = new Map<string, InstansiPreset>();
    partnersList.forEach((p) => {
      map.set(p.nama.toLowerCase(), {
        nama: p.nama,
        jurusan: p.jurusan,
        alamat: p.alamat,
        pembimbing: p.pembimbing,
        hariPkl: p.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
        jamMulai: p.jamMulai || '08:00',
        jamSelesai: p.jamSelesai || '16:00',
        ketentuanPkl: p.ketentuanPkl,
        sourceLabel: 'Direktori Mitra',
      });
    });
    staffLokasis.forEach((l) => {
      const key = l.namaIduka.trim().toLowerCase();
      const prev = map.get(key);
      map.set(key, {
        nama: l.namaIduka,
        jurusan: l.jurusan,
        alamat: l.alamat || prev?.alamat || 'Banjarnegara',
        pembimbing: l.pembimbingLapangan || prev?.pembimbing || 'Pembimbing IDUKA',
        hariPkl: l.hariPkl && l.hariPkl.length > 0 ? l.hariPkl : prev?.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
        jamMulai: l.jamMulai || prev?.jamMulai || '08:00',
        jamSelesai: l.jamSelesai || prev?.jamSelesai || '16:00',
        ketentuanPkl: l.ketentuanPkl || prev?.ketentuanPkl,
        sourceLabel: l.jamMulai ? 'Ketentuan Instansi' : prev?.sourceLabel || 'Lokasi PKL',
      });
    });
    return Array.from(map.values());
  }, [partnersList, staffLokasis]);

  const selectedImportPreset = useMemo(() => {
    return (
      instansiPresets.find((p) => p.nama === importIdukaName) || instansiPresets[0] || null
    );
  }, [instansiPresets, importIdukaName]);

  const applyPresetToStudent = async (uid: string, preset: InstansiPreset) => {
    await adminUpdateUser(uid, {
      idukaNama: preset.nama,
      idukaStatus: 'approved',
      pembimbingNama: preset.pembimbing,
      hariPkl: preset.hariPkl,
      jamMulai: preset.jamMulai,
      jamSelesai: preset.jamSelesai,
    });
  };

  const handleBulkImportKetentuan = async () => {
    if (!selectedImportPreset) return;
    let targets = [];
    if (importTargetMode === 'single') {
      const uid = importSingleUid || students[0]?.uid;
      targets = students.filter((s) => s.uid === uid);
    } else if (importTargetMode === 'by_jurusan') {
      targets = students.filter((s) => s.jurusan === importJurusan);
    } else {
      targets = students.filter(
        (s) => (s.idukaNama || '').toLowerCase() === selectedImportPreset.nama.toLowerCase()
      );
      if (targets.length === 0) {
        targets = students.filter((s) => s.jurusan === selectedImportPreset.jurusan);
      }
    }

    if (targets.length === 0) {
      setNotice('Tidak ada siswa yang sesuai dengan target impor ketentuan instansi.');
      return;
    }

    await Promise.all(targets.map((s) => applyPresetToStudent(s.uid, selectedImportPreset)));
    setNotice(
      `Ketentuan ${selectedImportPreset.nama} (${selectedImportPreset.jamMulai}–${selectedImportPreset.jamSelesai}, ${selectedImportPreset.hariPkl.length} hari) diterapkan ke ${targets.length} siswa.`
    );
  };

  const handleUploadInstansiFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let imported: PartnerIdukaRef[] = [];

      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as unknown;
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        imported = arr
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, idx) => ({
            id: `imp-${Date.now()}-${idx}`,
            nama: String(item.namaIduka || item.nama || '').trim(),
            jurusan: (['PPLG', 'TKR', 'AKL'].includes(String(item.jurusan))
              ? String(item.jurusan)
              : 'PPLG') as JurusanCode,
            kota: String(item.kota || 'Banjarnegara').trim(),
            alamat: String(item.alamat || 'Banjarnegara').trim(),
            latitude: Number(item.latitude) || -7.3976,
            longitude: Number(item.longitude) || 109.6967,
            pembimbing: String(item.pembimbingLapangan || item.pembimbing || 'Pembimbing IDUKA').trim(),
            hariPkl: Array.isArray(item.hariPkl)
              ? item.hariPkl.map(String).slice(0, 7)
              : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
            jamMulai: typeof item.jamMulai === 'string' ? item.jamMulai : '08:00',
            jamSelesai: typeof item.jamSelesai === 'string' ? item.jamSelesai : '16:00',
            ketentuanPkl: typeof item.ketentuanPkl === 'string' ? item.ketentuanPkl : undefined,
          }))
          .filter((item) => item.nama.length > 1);
      } else {
        // CSV: namaIduka,jurusan,alamat,pembimbing,jamMulai,jamSelesai,hariPkl(dipisah ;)
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        lines.slice(1).forEach((line, idx) => {
          const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
          if (!cols[0]) return;
          imported.push({
            id: `imp-${Date.now()}-${idx}`,
            nama: cols[0],
            jurusan: (['PPLG', 'TKR', 'AKL'].includes(cols[1]) ? cols[1] : 'PPLG') as JurusanCode,
            kota: 'Banjarnegara',
            alamat: cols[2] || 'Banjarnegara',
            latitude: -7.3976,
            longitude: 109.6967,
            pembimbing: cols[3] || 'Pembimbing IDUKA',
            jamMulai: /^\d{2}:\d{2}$/.test(cols[4] || '') ? cols[4] : '08:00',
            jamSelesai: /^\d{2}:\d{2}$/.test(cols[5] || '') ? cols[5] : '16:00',
            hariPkl: cols[6]
              ? cols[6].split(/[;|]/).map((d) => d.trim()).filter(Boolean).slice(0, 7)
              : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
          });
        });
      }

      if (imported.length === 0) {
        setNotice('File tidak berisi data ketentuan instansi yang valid.');
        return;
      }

      const merged = [...partnersList];
      imported.forEach((imp) => {
        const idx = merged.findIndex((p) => p.nama.toLowerCase() === imp.nama.toLowerCase());
        if (idx >= 0) merged[idx] = { ...merged[idx], ...imp };
        else merged.push(imp);
      });
      setPartnersList(merged);
      void persistCatalog(kelasList, merged);
      setImportIdukaName(imported[0].nama);
      setNotice(`Berhasil mengimpor ${imported.length} ketentuan instansi (${imported[0].nama}).`);
    } catch {
      setNotice('Gagal membaca file ketentuan instansi. Pastikan format JSON atau CSV valid.');
    } finally {
      e.target.value = '';
    }
  };

  const studentRecapRows = useMemo(() => {
    return students
      .filter((s) => {
        if (filterJurusan !== 'ALL' && s.jurusan !== filterJurusan) return false;
        if (filterKelas !== 'ALL' && s.kelas !== filterKelas) return false;
        return true;
      })
      .map((s) => {
        const jList = staffJurnals.filter((j) => j.ownerId === s.uid);
        const aList = staffAbsensis.filter((a) => a.ownerId === s.uid);
        const dayMap = new Map<string, string>();
        jList.forEach((j) => {
          if (!j.isDraft) dayMap.set(j.tanggal, j.kategori);
        });
        aList.forEach((a) => {
          dayMap.set(a.tanggal, a.status);
        });

        let hadir = 0;
        let sakit = 0;
        let izin = 0;
        let alpa = 0;
        dayMap.forEach((st) => {
          if (st === 'hadir') hadir += 1;
          if (st === 'sakit') sakit += 1;
          if (st === 'izin') izin += 1;
          if (st === 'alpa') alpa += 1;
        });

        const totalDays = dayMap.size;
        const compliance =
          totalDays > 0 ? Math.round(((totalDays - alpa) / totalDays) * 100) : 0;
        return {
          uid: s.uid,
          nama: s.nama,
          kelas: s.kelas || '-',
          jurusan: s.jurusan,
          iduka: s.idukaNama || 'Belum dipetakan',
          jamKerja: `${s.jamMulai || '08:00'} - ${s.jamSelesai || '16:00'}`,
          hadir,
          sakit,
          izin,
          alpa,
          totalJurnal: jList.length,
          compliance,
        };
      });
  }, [students, staffJurnals, staffAbsensis, filterJurusan, filterKelas]);

  const handleExportXlsx = () => {
    const sheetData = studentRecapRows.map((r, i) => ({
      No: i + 1,
      Nama_Siswa: r.nama,
      Kelas: r.kelas,
      Jurusan: r.jurusan,
      Tempat_PKL: r.iduka,
      Jam_Kerja: r.jamKerja,
      Hadir: r.hadir,
      Sakit: r.sakit,
      Izin: r.izin,
      Alpa: r.alpa,
      Total_Jurnal: r.totalJurnal,
      Kepatuhan_Persen: `${r.compliance}%`,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap Jurnal PKL');
    XLSX.writeFile(wb, `rekap-jurnal-epkl-${filterJurusan.toLowerCase()}.xlsx`);
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'Nama',
      'Kelas',
      'Jurusan',
      'Tempat PKL',
      'Jam Kerja',
      'Hadir',
      'Sakit',
      'Izin',
      'Alpa',
      'Total Jurnal',
      'Kepatuhan %',
    ];
    const lines = [
      headers.join(','),
      ...studentRecapRows.map((r, i) =>
        [
          i + 1,
          `"${r.nama.replace(/"/g, '""')}"`,
          `"${r.kelas}"`,
          r.jurusan,
          `"${r.iduka.replace(/"/g, '""')}"`,
          `"${r.jamKerja}"`,
          r.hadir,
          r.sakit,
          r.izin,
          r.alpa,
          r.totalJurnal,
          `${r.compliance}%`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-jurnal-epkl-${filterJurusan.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isCoordinatorAdmin) {
    return (
      <div className="epkl-card p-10 text-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-[#8A6500] mx-auto" />
        <h1 className="text-lg font-bold text-[#1A221A]">
          Akses Terbatas Admin / Pengelola Web
        </h1>
        <p className="text-sm text-[#4A554A] max-w-md mx-auto">
          Halaman ini khusus untuk peran Admin untuk mengatur tempat &amp; jam kerja PKL, impor ketentuan instansi, grafik jurnal, akun, serta pengaturan web.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2 tracking-[-0.02em]">
            <ShieldCheck className="w-5 h-5 text-[#228B22]" />
            <span>Panel Admin &amp; Pengaturan PKL</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            Atur tempat &amp; jam kerja PKL siswa, impor ketentuan instansi, pantau grafik jurnal, kelola akun &amp; web.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F0F0F0] border border-[#DCE2D8]">
          {(
            [
              ['master', 'Tempat & Jam PKL'],
              ['ringkasan', 'Grafik Jurnal'],
              ['rekap', 'Rekap & Ekspor'],
              ['akun', 'Akun & Undangan'],
              ['foto', 'Tampilan Foto'],
              ['web', 'Kelola Web'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                tab === key
                  ? 'bg-white text-[#196B19] shadow-xs'
                  : 'text-[#4A554A] hover:text-[#1A221A] hover:bg-white/60'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19]">
          {notice}
        </div>
      )}

      {/* TAB: GRAFIK JURNAL PER JURUSAN, KELAS, & SISWA */}
      {tab === 'ringkasan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="epkl-card p-5">
              <p className="text-xs text-[#4A554A]">Total Peserta PKL</p>
              <p className="text-3xl font-bold text-[#1A221A] font-mono tabular-nums mt-1">
                {students.length}
              </p>
            </div>
            <div className="epkl-card p-5">
              <p className="text-xs text-[#4A554A]">Total Jurnal Masuk</p>
              <p className="text-3xl font-bold text-[#2B5B84] font-mono tabular-nums mt-1">
                {staffJurnals.length}
              </p>
            </div>
            <div className="epkl-card p-5">
              <p className="text-xs text-[#4A554A]">Mitra Instansi</p>
              <p className="text-3xl font-bold text-[#228B22] font-mono tabular-nums mt-1">
                {instansiPresets.length}
              </p>
            </div>
            <div className="epkl-card p-5">
              <p className="text-xs text-[#4A554A]">Pengajuan IDUKA Pending</p>
              <p className="text-3xl font-bold text-[#8A6500] font-mono tabular-nums mt-1">
                {staffLokasis.filter((l) => (l.approvalStatus || 'pending') === 'pending').length}
              </p>
            </div>
          </div>

          <JurnalChartsPanel students={students} jurnals={staffJurnals} />
        </div>
      )}

      {/* TAB: TEMPAT PKL, JAM KERJA PKL & IMPORT KETENTUAN INSTANSI */}
      {tab === 'master' && (
        <div className="space-y-6">
          {/* Import Langsung Ketentuan dari Instansi */}
          <div className="epkl-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#4682B4]" />
                  <span>Import Ketentuan &amp; Jam Kerja dari Instansi</span>
                </h2>
                <p className="text-xs text-[#4A554A] mt-0.5">
                  Terapkan tempat PKL, hari kerja, dan jam kerja resmi yang ditentukan pihak Instansi langsung ke jadwal siswa atau impor file CSV/JSON.
                </p>
              </div>
              <label className="epkl-btn-outline min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 text-[#4682B4]" />
                <span>Import File Instansi (.csv / .json)</span>
                <input
                  type="file"
                  accept=".csv,.json,application/json,text/csv"
                  onChange={(e) => void handleUploadInstansiFile(e)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={selectedImportPreset?.nama || ''}
                onChange={(e) => setImportIdukaName(e.target.value)}
                className="epkl-input h-11 px-3 text-xs font-semibold"
              >
                {instansiPresets.map((p) => (
                  <option key={p.nama} value={p.nama}>
                    {p.nama} ({p.jamMulai}–{p.jamSelesai})
                  </option>
                ))}
              </select>

              <select
                value={importTargetMode}
                onChange={(e) =>
                  setImportTargetMode(e.target.value as 'by_iduka' | 'by_jurusan' | 'single')
                }
                className="epkl-input h-11 px-3 text-xs"
              >
                <option value="by_iduka">Siswa di Instansi Ini</option>
                <option value="by_jurusan">Semua Siswa Jurusan</option>
                <option value="single">Pilih 1 Siswa Tertentu</option>
              </select>

              {importTargetMode === 'single' ? (
                <select
                  value={importSingleUid || students[0]?.uid || ''}
                  onChange={(e) => setImportSingleUid(e.target.value)}
                  className="epkl-input h-11 px-3 text-xs"
                >
                  {students.map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.nama} ({s.kelas || s.jurusan})
                    </option>
                  ))}
                </select>
              ) : importTargetMode === 'by_jurusan' ? (
                <select
                  value={importJurusan}
                  onChange={(e) => setImportJurusan(e.target.value as JurusanCode)}
                  className="epkl-input h-11 px-3 text-xs"
                >
                  <option value="PPLG">Jurusan PPLG</option>
                  <option value="TKR">Jurusan TKR</option>
                  <option value="AKL">Jurusan AKL</option>
                </select>
              ) : (
                <div className="h-11 px-3 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] flex items-center text-xs text-[#4A554A] truncate">
                  Sumber: {selectedImportPreset?.sourceLabel || 'Instansi'}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleBulkImportKetentuan()}
                className="epkl-btn-primary min-h-[44px] px-4 text-xs cursor-pointer whitespace-nowrap"
              >
                Terapkan Ketentuan Instansi
              </button>
            </div>

            {selectedImportPreset && (
              <div className="p-3.5 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] text-xs space-y-1">
                <p className="font-semibold text-[#1A221A]">
                  Ketentuan {selectedImportPreset.nama} · Pembimbing: {selectedImportPreset.pembimbing}
                </p>
                <p className="text-[#4A554A] tabular-nums">
                  Jam Kerja: <strong className="text-[#1A221A] font-mono">{selectedImportPreset.jamMulai} – {selectedImportPreset.jamSelesai} WIB</strong> · Hari Kerja:{' '}
                  <strong className="text-[#1A221A]">{selectedImportPreset.hariPkl.join(', ')}</strong>
                </p>
                {selectedImportPreset.ketentuanPkl && (
                  <p className="text-[#6B766B]">
                    Catatan Instansi: {selectedImportPreset.ketentuanPkl}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Pemetaan Siswa ke Tempat PKL, Hari PKL & Jam Kerja */}
          <div className="epkl-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1A221A]">
              Penentuan Tempat PKL, Jam Kerja &amp; Pembimbing Siswa
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                    <th className="py-2.5 px-3">Nama Siswa</th>
                    <th className="py-2.5 px-3">Kelas</th>
                    <th className="py-2.5 px-3">Guru Pembimbing</th>
                    <th className="py-2.5 px-3">Tempat PKL (Instansi)</th>
                    <th className="py-2.5 px-3">Hari PKL</th>
                    <th className="py-2.5 px-3">Jam Kerja PKL</th>
                    <th className="py-2.5 px-3">Pembimbing IDUKA</th>
                    <th className="py-2.5 px-3 text-right">Sync Instansi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE2D8]">
                  {students.map((s) => {
                    const currentHari = s.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
                    const hariPreset =
                      currentHari.length === 5
                        ? '5'
                        : currentHari.length === 7
                        ? '7'
                        : '6';
                    const matchedInstansi = instansiPresets.find(
                      (p) => p.nama.toLowerCase() === (s.idukaNama || '').toLowerCase()
                    );

                    return (
                      <tr key={s.uid}>
                        <td className="py-2.5 px-3 font-semibold text-[#1A221A] whitespace-nowrap">
                          {s.nama} ({s.jurusan})
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={s.kelas || kelasList[0]}
                            onChange={(e) =>
                              void adminUpdateUser(s.uid, { kelas: e.target.value })
                            }
                            className="epkl-input h-10 px-2.5 text-xs"
                          >
                            {kelasList.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={s.pembimbingUid || ''}
                            onChange={(e) => {
                              const guru = gurus.find((g) => g.uid === e.target.value);
                              void adminUpdateUser(s.uid, {
                                pembimbingUid: guru?.uid || '',
                                pembimbingGuruNama: guru?.nama || '',
                              });
                              setNotice(
                                guru
                                  ? `${s.nama} ditetapkan ke Guru Pembimbing ${guru.nama}.`
                                  : `Penugasan Guru Pembimbing untuk ${s.nama} dilepas.`
                              );
                            }}
                            aria-label={`Guru Pembimbing ${s.nama}`}
                            className="epkl-input h-10 px-2.5 text-xs min-w-[175px]"
                          >
                            <option value="">-- Pilih Guru Pembimbing --</option>
                            {gurus.map((g) => (
                              <option key={g.uid} value={g.uid}>
                                {g.nama} ({g.jurusan})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={s.idukaNama || ''}
                            onChange={(e) => {
                              const found = instansiPresets.find((p) => p.nama === e.target.value);
                              if (found) {
                                void applyPresetToStudent(s.uid, found);
                              } else {
                                void adminUpdateUser(s.uid, { idukaNama: e.target.value });
                              }
                            }}
                            className="epkl-input h-10 px-2.5 text-xs"
                          >
                            <option value="">-- Pilih Tempat PKL --</option>
                            {instansiPresets.map((p) => (
                              <option key={p.nama} value={p.nama}>
                                {p.nama} ({p.jurusan})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={hariPreset}
                            onChange={(e) => {
                              const val = e.target.value;
                              const nextHari =
                                val === '5'
                                  ? ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']
                                  : val === '7'
                                  ? ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
                                  : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
                              void adminUpdateUser(s.uid, { hariPkl: nextHari });
                            }}
                            className="epkl-input h-10 px-2.5 text-xs"
                          >
                            <option value="5">Senin - Jumat (5 Hari)</option>
                            <option value="6">Senin - Sabtu (6 Hari)</option>
                            <option value="7">Setiap Hari (7 Hari)</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5 font-mono tabular-nums">
                            <input
                              key={`${s.uid}-start-${s.jamMulai}`}
                              type="time"
                              defaultValue={s.jamMulai || '08:00'}
                              onBlur={(e) =>
                                void adminUpdateUser(s.uid, { jamMulai: e.target.value || '08:00' })
                              }
                              aria-label={`Jam mulai ${s.nama}`}
                              className="epkl-input h-10 px-2 text-xs"
                            />
                            <span className="text-[#6B766B]">-</span>
                            <input
                              key={`${s.uid}-end-${s.jamSelesai}`}
                              type="time"
                              defaultValue={s.jamSelesai || '16:00'}
                              onBlur={(e) =>
                                void adminUpdateUser(s.uid, { jamSelesai: e.target.value || '16:00' })
                              }
                              aria-label={`Jam selesai ${s.nama}`}
                              className="epkl-input h-10 px-2 text-xs"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            key={`${s.uid}-mentor-${s.pembimbingNama}`}
                            type="text"
                            defaultValue={s.pembimbingNama || ''}
                            onBlur={(e) =>
                              void adminUpdateUser(s.uid, { pembimbingNama: e.target.value })
                            }
                            placeholder="Nama pembimbing..."
                            className="epkl-input h-10 px-2.5 text-xs w-40"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {matchedInstansi && (
                            <button
                              type="button"
                              onClick={() => {
                                void applyPresetToStudent(s.uid, matchedInstansi);
                                setNotice(
                                  `Jam & hari kerja ${s.nama} disinkronkan dari ketentuan ${matchedInstansi.nama}.`
                                );
                              }}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#4682B4]/40 bg-[#EEF4F9] text-[#2B5B84] hover:bg-[#4682B4]/15 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Import Ketentuan
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pembagian Siswa per Guru Pembimbing (1 Guru · Banyak Siswa, 1 Siswa · 1 Guru) */}
          <div className="epkl-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#228B22]" />
                  <span>Pembagian Siswa per Guru Pembimbing</span>
                </h2>
                <p className="text-xs text-[#4A554A] mt-0.5">
                  Setiap siswa memiliki satu Guru Pembimbing sekolah, dan satu Guru Pembimbing dapat membimbing beberapa siswa.
                </p>
              </div>
              {unassignedStudents.length > 0 && (
                <span className="px-3 py-1 rounded-md bg-[#FFFBEB] border border-[#D4B000]/40 text-xs font-semibold text-[#8A6500]">
                  {unassignedStudents.length} siswa belum memiliki Guru Pembimbing
                </span>
              )}
            </div>

            {gurus.length === 0 ? (
              <p className="text-sm text-[#4A554A]">
                Belum ada pengguna dengan peran Guru Pembimbing. Ubah peran pengguna di tab Manajemen Akun terlebih dahulu.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {gurus.map((g) => {
                  const mentored = students.filter((s) => s.pembimbingUid === g.uid);
                  const availableToAdd = students.filter((s) => s.pembimbingUid !== g.uid);
                  return (
                    <div
                      key={g.uid}
                      className="rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1A221A] truncate">{g.nama}</p>
                          <p className="text-xs text-[#4A554A]">
                            Jurusan {g.jurusan} · {g.kelas || 'Guru Pembimbing'}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-md bg-[#EEF7EE] border border-[#228B22]/30 text-xs font-bold text-[#196B19] shrink-0 font-mono tabular-nums">
                          {mentored.length} siswa
                        </span>
                      </div>

                      {mentored.length === 0 ? (
                        <p className="text-xs text-[#6B766B] italic">
                          Belum ada siswa dalam bimbingan guru ini.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {mentored.map((s) => (
                            <li
                              key={s.uid}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-white border border-[#DCE2D8] text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-[#1A221A]">{s.nama}</span>
                                <span className="text-[#4A554A]">
                                  {' '}· {s.kelas || s.jurusan}
                                  {s.idukaNama ? ` · ${s.idukaNama}` : ''}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  void adminUpdateUser(s.uid, {
                                    pembimbingUid: '',
                                    pembimbingGuruNama: '',
                                  });
                                  setNotice(`${s.nama} dilepas dari bimbingan ${g.nama}.`);
                                }}
                                aria-label={`Lepas ${s.nama} dari ${g.nama}`}
                                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded text-[#CC0000] hover:bg-[#FDF0F0] cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {availableToAdd.length > 0 && (
                        <div className="pt-1">
                          <select
                            value=""
                            onChange={(e) => {
                              const studentUid = e.target.value;
                              if (!studentUid) return;
                              const target = students.find((st) => st.uid === studentUid);
                              if (!target) return;
                              void adminUpdateUser(target.uid, {
                                pembimbingUid: g.uid,
                                pembimbingGuruNama: g.nama,
                              });
                              setNotice(`${target.nama} ditambahkan ke bimbingan ${g.nama}.`);
                            }}
                            aria-label={`Tambah siswa bimbingan untuk ${g.nama}`}
                            className="epkl-input w-full h-10 px-2.5 text-xs bg-white"
                          >
                            <option value="">+ Tambahkan siswa ke bimbingan guru ini...</option>
                            {availableToAdd.map((st) => (
                              <option key={st.uid} value={st.uid}>
                                {st.nama} ({st.kelas || st.jurusan})
                                {st.pembimbingGuruNama
                                  ? ` — pindah dari ${st.pembimbingGuruNama}`
                                  : ' — belum ada pembimbing'}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Persetujuan Pengajuan Penempatan IDUKA Siswa */}
          <div className="epkl-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#8B4513]" />
              <span>Persetujuan Pengajuan Penempatan IDUKA Siswa</span>
            </h2>
            {staffLokasis.length === 0 ? (
              <p className="text-sm text-[#4A554A]">
                Belum ada pengajuan tempat PKL dari siswa.
              </p>
            ) : (
              <div className="space-y-3">
                {staffLokasis.map((lok) => {
                  const st = lok.approvalStatus || 'pending';
                  return (
                    <div
                      key={lok.id}
                      className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#1A221A]">
                            {lok.namaIduka} ({lok.jurusan})
                          </p>
                          <p className="text-xs text-[#4A554A]">
                            Siswa: <strong className="text-[#1A221A]">{lok.siswaNama || lok.ownerId}</strong> · {lok.alamat}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold uppercase px-2.5 py-1 rounded-md border ${
                            st === 'approved'
                              ? 'bg-[#EEF7EE] border-[#228B22]/30 text-[#196B19]'
                              : st === 'rejected'
                              ? 'bg-[#FDF0F0] border-[#CC0000]/30 text-[#990000]'
                              : 'bg-[#FFFBEB] border-[#FFD700] text-[#7A5900]'
                          }`}
                        >
                          {st === 'approved'
                            ? 'Disetujui'
                            : st === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={catatanMap[lok.id] || ''}
                          onChange={(e) =>
                            setCatatanMap((p) => ({ ...p, [lok.id]: e.target.value }))
                          }
                          placeholder="Catatan penempatan admin..."
                          className="epkl-input flex-1 min-w-[200px] h-10 px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void approveLokasi(
                              lok.id,
                              'approved',
                              catatanMap[lok.id] || 'Lokasi IDUKA disetujui Admin.'
                            )
                          }
                          className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Setujui</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void approveLokasi(
                              lok.id,
                              'rejected',
                              catatanMap[lok.id] || 'Lokasi belum sesuai kompetensi jurusan.'
                            )
                          }
                          className="epkl-btn-danger min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Tolak</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Master Data Kelas & Mitra Instansi */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="epkl-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#1A221A]">
                Master Data Kelas (PPLG / TKR / AKL)
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newKelas}
                  onChange={(e) => setNewKelas(e.target.value)}
                  placeholder="Contoh: XII PPLG 3"
                  className="epkl-input flex-1 h-11 px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newKelas.trim()) return;
                    const next = Array.from(new Set([...kelasList, newKelas.trim()]));
                    setKelasList(next);
                    setNewKelas('');
                    void persistCatalog(next, partnersList);
                  }}
                  className="epkl-btn-primary min-h-[44px] px-4 text-xs cursor-pointer whitespace-nowrap"
                >
                  Tambah
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {kelasList.map((k) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F6F8F4] border border-[#DCE2D8] text-xs font-medium text-[#1A221A]"
                  >
                    <span>{k}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = kelasList.filter((item) => item !== k);
                        setKelasList(next);
                        void persistCatalog(next, partnersList);
                      }}
                      className="text-[#CC0000] hover:text-[#990000] font-bold cursor-pointer"
                      aria-label={`Hapus ${k}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="epkl-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#1A221A]">
                Master Direktori &amp; Jam Kerja Instansi
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newPartnerName}
                  onChange={(e) => setNewPartnerName(e.target.value)}
                  placeholder="Nama Instansi / IDUKA baru"
                  className="epkl-input h-10 px-3 text-xs"
                />
                <select
                  value={newPartnerJurusan}
                  onChange={(e) => setNewPartnerJurusan(e.target.value as JurusanCode)}
                  className="epkl-input h-10 px-3 text-xs"
                >
                  <option value="PPLG">PPLG</option>
                  <option value="TKR">TKR</option>
                  <option value="AKL">AKL</option>
                </select>
                <input
                  type="text"
                  value={newPartnerCity}
                  onChange={(e) => setNewPartnerCity(e.target.value)}
                  placeholder="Kota"
                  className="epkl-input h-10 px-3 text-xs"
                />
                <input
                  type="text"
                  value={newPartnerMentor}
                  onChange={(e) => setNewPartnerMentor(e.target.value)}
                  placeholder="Pembimbing lapangan"
                  className="epkl-input h-10 px-3 text-xs"
                />
                <input
                  type="time"
                  value={newPartnerStart}
                  onChange={(e) => setNewPartnerStart(e.target.value)}
                  aria-label="Jam masuk instansi"
                  className="epkl-input h-10 px-3 text-xs font-mono tabular-nums"
                />
                <input
                  type="time"
                  value={newPartnerEnd}
                  onChange={(e) => setNewPartnerEnd(e.target.value)}
                  aria-label="Jam pulang instansi"
                  className="epkl-input h-10 px-3 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPartnerAddr}
                  onChange={(e) => setNewPartnerAddr(e.target.value)}
                  placeholder="Alamat lengkap instansi IDUKA..."
                  className="epkl-input flex-1 h-10 px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPartnerName.trim() || !newPartnerAddr.trim()) return;
                    const item: PartnerIdukaRef = {
                      id: `iduka-${Date.now()}`,
                      nama: newPartnerName.trim(),
                      jurusan: newPartnerJurusan,
                      kota: newPartnerCity.trim() || 'Banjarnegara',
                      alamat: newPartnerAddr.trim(),
                      latitude: -7.3976,
                      longitude: 109.6967,
                      pembimbing: newPartnerMentor.trim() || 'Pembimbing IDUKA',
                      hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
                      jamMulai: newPartnerStart || '08:00',
                      jamSelesai: newPartnerEnd || '16:00',
                    };
                    const next = [...partnersList, item];
                    setPartnersList(next);
                    setNewPartnerName('');
                    setNewPartnerAddr('');
                    setNewPartnerMentor('');
                    void persistCatalog(kelasList, next);
                    setNotice(`Instansi ${item.nama} ditambahkan ke direktori resmi.`);
                  }}
                  className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1 px-4 text-xs cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Instansi</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MANAJEMEN AKUN & PERAN */}
      {tab === 'akun' && (
        <div className="space-y-6">
          <div className="epkl-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#4682B4]" />
              <span>Buat Kode Undangan Aktivasi Peran (Sekali Pakai)</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as 'guru' | 'instansi')}
                className="epkl-input h-11 px-3 text-sm"
              >
                <option value="guru">Guru Pembimbing</option>
                <option value="instansi">Pembimbing IDUKA</option>
              </select>
              <select
                value={invJurusan}
                onChange={(e) => setInvJurusan(e.target.value as JurusanCode)}
                className="epkl-input h-11 px-3 text-sm"
              >
                <option value="PPLG">PPLG</option>
                <option value="TKR">TKR</option>
                <option value="AKL">AKL</option>
              </select>
              <input
                type="text"
                value={invLabel}
                onChange={(e) => setInvLabel(e.target.value)}
                placeholder="Label (mis. Pembimbing TKR)"
                className="epkl-input h-11 px-3 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  const code = await createInviteCode({
                    targetRole: invRole,
                    jurusan: invJurusan,
                    label: invLabel || `${invRole.toUpperCase()} ${invJurusan}`,
                  });
                  setInvLabel('');
                  setNotice(`Kode undangan baru dibuat: ${code}`);
                }}
                className="epkl-btn-primary min-h-[44px] px-4 text-xs cursor-pointer whitespace-nowrap"
              >
                Buat Kode Undangan
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
              {inviteCodes.map((c) => (
                <div
                  key={c.code}
                  className="p-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#1A221A] truncate">
                      {c.code}
                    </p>
                    <p className="text-[11px] text-[#4A554A]">
                      {c.targetRole} · {c.jurusan} · {c.used ? 'Sudah Dipakai' : 'Aktif'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(c.code);
                      setCopiedCode(c.code);
                    }}
                    className="epkl-btn-outline min-h-[44px] px-2.5 text-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedCode === c.code ? 'Disalin' : 'Salin'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="epkl-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#228B22]" />
              <span>Daftar Pengguna &amp; Kontrol Peran</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                    <th className="py-2.5 px-3">Nama</th>
                    <th className="py-2.5 px-3">Jurusan / Kelas</th>
                    <th className="py-2.5 px-3">Peran</th>
                    <th className="py-2.5 px-3">Status Akun</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE2D8]">
                  {staffUsers.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-2.5 px-3 font-semibold text-[#1A221A]">
                        {u.nama}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#4A554A]">
                        {u.jurusan} · {u.kelas || '-'}
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            void adminUpdateUser(u.uid, { role: e.target.value as UserRole })
                          }
                          className="epkl-input h-10 px-2.5 text-xs"
                        >
                          <option value="siswa">Siswa</option>
                          <option value="guru">Guru Pembimbing</option>
                          <option value="instansi">Pembimbing IDUKA</option>
                          <option value="admin">Admin / Koordinator</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={u.statusAkun || 'active'}
                          onChange={(e) =>
                            void adminUpdateUser(u.uid, {
                              statusAkun: e.target.value as 'active' | 'inactive',
                            })
                          }
                          className="epkl-input h-10 px-2.5 text-xs"
                        >
                          <option value="active">Aktif</option>
                          <option value="inactive">Nonaktif</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REKAP KEHADIRAN JURNAL & EKSPOR (TANPA PENILAIAN/TRANSKRIP) */}
      {tab === 'rekap' && (
        <div className="epkl-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterJurusan}
                onChange={(e) => setFilterJurusan(e.target.value as 'ALL' | JurusanCode)}
                className="epkl-input h-11 px-3 text-xs font-semibold"
              >
                <option value="ALL">Semua Jurusan</option>
                <option value="PPLG">PPLG</option>
                <option value="TKR">TKR</option>
                <option value="AKL">AKL</option>
              </select>
              <select
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                className="epkl-input h-11 px-3 text-xs font-semibold"
              >
                <option value="ALL">Semua Kelas</option>
                {kelasList.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Ekspor CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportXlsx}
                className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Ekspor XLSX (Excel)</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                  <th className="py-2.5 px-3">Siswa</th>
                  <th className="py-2.5 px-3">Kelas</th>
                  <th className="py-2.5 px-3">Tempat PKL</th>
                  <th className="py-2.5 px-3">Jam Kerja</th>
                  <th className="py-2.5 px-3 text-right">H</th>
                  <th className="py-2.5 px-3 text-right">S/I</th>
                  <th className="py-2.5 px-3 text-right">A</th>
                  <th className="py-2.5 px-3 text-right">Kepatuhan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2D8] font-mono tabular-nums">
                {studentRecapRows.map((r) => (
                  <tr key={r.uid}>
                    <td className="py-2.5 px-3 font-sans font-semibold text-[#1A221A]">
                      {r.nama} <span className="text-xs text-[#6B766B]">({r.jurusan})</span>
                    </td>
                    <td className="py-2.5 px-3 font-sans text-[#4A554A]">{r.kelas}</td>
                    <td className="py-2.5 px-3 font-sans text-[#4A554A]">{r.iduka}</td>
                    <td className="py-2.5 px-3 text-[#4A554A]">{r.jamKerja}</td>
                    <td className="py-2.5 px-3 text-right text-[#196B19] font-bold">
                      {r.hadir}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#1A221A]">{r.sakit + r.izin}</td>
                    <td className="py-2.5 px-3 text-right text-[#990000] font-bold">
                      {r.alpa}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#2B5B84]">
                      {r.compliance}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: PENGELOLA TAMPILAN FOTO WEB */}
      {tab === 'foto' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingWeb(true);
              setNotice('');
              try {
                await saveWebSettings({
                  ...webSettings,
                  logoUrl: wsLogoUrl,
                  heroImageUrl: wsHeroUrl,
                  feature1ImageUrl: wsFeat1Url,
                  feature2ImageUrl: wsFeat2Url,
                  feature3ImageUrl: wsFeat3Url,
                  tampilkanFotoHero: wsShowHeroPhoto,
                  tampilkanGaleriLanding: wsShowLandingGallery,
                  customGaleriWeb: wsCustomGaleri,
                });
                setNotice('Tampilan foto web berhasil diperbarui dan langsung aktif di portal.');
              } finally {
                setSavingWeb(false);
              }
            }}
            className="epkl-card p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#228B22]" />
                  <span>Kelola Foto Portal &amp; Identitas Visual Web</span>
                </h2>
                <p className="text-xs text-[#4A554A] mt-0.5">
                  Unggah gambar baru, tempel tautan foto, atau atur visibilitas gambar pada halaman
                  portal masuk dan header aplikasi.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingWeb}
                className="epkl-btn-primary min-h-[44px] px-5 py-2 text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {savingWeb ? 'Menyimpan...' : 'Simpan Semua Tampilan Foto'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 p-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={wsShowHeroPhoto}
                  onChange={(e) => setWsShowHeroPhoto(e.target.checked)}
                  className="w-4 h-4 accent-[#228B22]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#1A221A]">Tampilkan Foto Utama (Hero) di Portal</p>
                  <p className="text-[#4A554A]">Menampilkan bingkai gambar utama di dashboard &amp; portal masuk.</p>
                </div>
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={wsShowLandingGallery}
                  onChange={(e) => setWsShowLandingGallery(e.target.checked)}
                  className="w-4 h-4 accent-[#228B22]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#1A221A]">Tampilkan Foto Fitur &amp; Galeri Dokumentasi</p>
                  <p className="text-[#4A554A]">Menampilkan bagian fitur bergambar &amp; etalase foto sekolah.</p>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(
                [
                  {
                    key: 'logo',
                    label: 'Logo Sekolah (Header & Portal)',
                    value: wsLogoUrl,
                    setter: setWsLogoUrl,
                    fallback: DEFAULT_WEB_SETTINGS.logoUrl!,
                    maxDim: 512,
                  },
                  {
                    key: 'hero',
                    label: 'Foto Utama Portal (Hero)',
                    value: wsHeroUrl,
                    setter: setWsHeroUrl,
                    fallback: DEFAULT_WEB_SETTINGS.heroImageUrl!,
                    maxDim: 1024,
                  },
                  {
                    key: 'feat1',
                    label: 'Foto Fitur 01 (Jurnal Harian)',
                    value: wsFeat1Url,
                    setter: setWsFeat1Url,
                    fallback: DEFAULT_WEB_SETTINGS.feature1ImageUrl!,
                    maxDim: 1024,
                  },
                  {
                    key: 'feat2',
                    label: 'Foto Fitur 02 (Geofence IDUKA)',
                    value: wsFeat2Url,
                    setter: setWsFeat2Url,
                    fallback: DEFAULT_WEB_SETTINGS.feature2ImageUrl!,
                    maxDim: 1024,
                  },
                  {
                    key: 'feat3',
                    label: 'Foto Fitur 03 (Penilaian CP & TTD)',
                    value: wsFeat3Url,
                    setter: setWsFeat3Url,
                    fallback: DEFAULT_WEB_SETTINGS.feature3ImageUrl!,
                    maxDim: 1024,
                  },
                ] as const
              ).map((slot) => (
                <div
                  key={slot.key}
                  className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1A221A]">{slot.label}</span>
                    <button
                      type="button"
                      onClick={() => slot.setter(slot.fallback)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#8A6500] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Bawaan</span>
                    </button>
                  </div>

                  <div className="h-40 rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F0F0F0] flex items-center justify-center">
                    <img
                      src={slot.value || slot.fallback}
                      alt={slot.label}
                      className={slot.key === 'logo' ? 'h-24 w-24 object-contain' : 'w-full h-full object-cover'}
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={slot.value}
                      onChange={(e) => slot.setter(e.target.value)}
                      placeholder="Tempel URL gambar atau unggah file..."
                      className="epkl-input flex-1 min-w-[160px] h-10 px-3 text-xs font-mono"
                    />
                    <label className="epkl-btn-outline min-h-[40px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingSlot === slot.key ? 'Mengunggah...' : 'Unggah'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingSlot(slot.key);
                          try {
                            const url = await uploadWebDisplayPhoto(
                              slot.key,
                              file,
                              isDemoMode,
                              slot.maxDim
                            );
                            slot.setter(url);
                            setNotice(`Foto untuk ${slot.label} siap disimpan.`);
                          } catch {
                            setNotice('Gagal memproses file gambar.');
                          } finally {
                            setUploadingSlot(null);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </form>

          {/* Etalase Foto Dokumentasi Sekolah / IDUKA */}
          <div className="epkl-card p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#4682B4]" />
                <span>Etalase Foto Dokumentasi Web (Halaman Depan &amp; Galeri)</span>
              </h2>
              <p className="text-xs text-[#4A554A] mt-0.5">
                Tambahkan foto kegiatan PKL unggulan, kunjungan IDUKA, atau dokumentasi resmi sekolah
                agar tampil di halaman depan dan galeri.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPhotoTitle.trim() || !newPhotoUrl.trim()) return;
                const nextItem: WebPhotoItem = {
                  id: `web-photo-${Date.now()}`,
                  judul: newPhotoTitle.trim(),
                  keterangan: newPhotoCaption.trim(),
                  url: newPhotoUrl.trim(),
                  tampilDiLanding: newPhotoShowLanding,
                  createdAt: new Date().toISOString().slice(0, 10),
                };
                const updatedList = [nextItem, ...wsCustomGaleri];
                setWsCustomGaleri(updatedList);
                await saveWebSettings({
                  ...webSettings,
                  logoUrl: wsLogoUrl,
                  heroImageUrl: wsHeroUrl,
                  feature1ImageUrl: wsFeat1Url,
                  feature2ImageUrl: wsFeat2Url,
                  feature3ImageUrl: wsFeat3Url,
                  tampilkanFotoHero: wsShowHeroPhoto,
                  tampilkanGaleriLanding: wsShowLandingGallery,
                  customGaleriWeb: updatedList,
                });
                setNewPhotoTitle('');
                setNewPhotoCaption('');
                setNewPhotoUrl('');
                setNotice(`Foto "${nextItem.judul}" berhasil ditambahkan ke etalase web.`);
              }}
              className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newPhotoTitle}
                  onChange={(e) => setNewPhotoTitle(e.target.value)}
                  placeholder="Judul foto (mis. Kunjungan Industri PPLG)"
                  required
                  maxLength={100}
                  className="epkl-input h-11 px-3 text-sm"
                />
                <input
                  type="text"
                  value={newPhotoCaption}
                  onChange={(e) => setNewPhotoCaption(e.target.value)}
                  placeholder="Keterangan singkat (opsional)"
                  maxLength={200}
                  className="epkl-input h-11 px-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={newPhotoUrl}
                  onChange={(e) => setNewPhotoUrl(e.target.value)}
                  placeholder="Tempel URL gambar atau klik Unggah File..."
                  required
                  className="epkl-input flex-1 min-w-[220px] h-11 px-3 text-xs font-mono"
                />
                <label className="epkl-btn-outline min-h-[44px] px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingSlot === 'new-gallery' ? 'Memproses...' : 'Unggah File Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingSlot('new-gallery');
                      try {
                        const url = await uploadWebDisplayPhoto('gallery', file, isDemoMode, 1024);
                        setNewPhotoUrl(url);
                      } finally {
                        setUploadingSlot(null);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="epkl-btn-primary min-h-[44px] px-5 py-2 text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah ke Galeri Web</span>
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#4A554A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPhotoShowLanding}
                  onChange={(e) => setNewPhotoShowLanding(e.target.checked)}
                  className="w-4 h-4 accent-[#228B22]"
                />
                <span>Tampilkan juga di halaman depan portal masuk</span>
              </label>
            </form>

            {wsCustomGaleri.length === 0 ? (
              <p className="text-xs text-[#4A554A] py-4 text-center">
                Belum ada foto tambahan di etalase web. Tambahkan melalui formulir di atas.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {wsCustomGaleri.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] p-3.5 space-y-2.5"
                  >
                    <div className="h-40 rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F0F0F0]">
                      <img
                        src={item.url}
                        alt={item.judul}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1A221A] truncate">{item.judul}</p>
                      {item.keterangan && (
                        <p className="text-xs text-[#4A554A] line-clamp-2 mt-0.5">{item.keterangan}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE2D8]">
                      <button
                        type="button"
                        onClick={async () => {
                          const updatedList = wsCustomGaleri.map((g) =>
                            g.id === item.id ? { ...g, tampilDiLanding: !g.tampilDiLanding } : g
                          );
                          setWsCustomGaleri(updatedList);
                          await saveWebSettings({
                            ...webSettings,
                            customGaleriWeb: updatedList,
                          });
                        }}
                        className={`text-xs font-semibold cursor-pointer ${
                          item.tampilDiLanding !== false ? 'text-[#196B19]' : 'text-[#8A6500]'
                        }`}
                      >
                        {item.tampilDiLanding !== false ? 'Tampil di Portal' : 'Disembunyikan'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const updatedList = wsCustomGaleri.filter((g) => g.id !== item.id);
                          setWsCustomGaleri(updatedList);
                          await saveWebSettings({
                            ...webSettings,
                            customGaleriWeb: updatedList,
                          });
                          setNotice(`Foto "${item.judul}" dihapus dari etalase web.`);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#CC0000] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PENGATURAN WEB & SISTEM */}
      {tab === 'web' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingWeb(true);
            setNotice('');
            try {
              await saveWebSettings({
                ...webSettings,
                namaSekolah: wsSchool,
                tahunAjaran: wsYear,
                pengumuman: wsAnnouncement,
                izinkanRegistrasi: wsAllowReg,
              });
              setNotice('Pengaturan web e-PKL berhasil diperbarui.');
            } finally {
              setSavingWeb(false);
            }
          }}
          className="epkl-card p-6 space-y-5 max-w-2xl"
        >
          <div>
            <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#4682B4]" />
              <span>Pengaturan Web &amp; Portal e-PKL</span>
            </h2>
            <p className="text-xs text-[#4A554A] mt-0.5">
              Kelola identitas sekolah, tahun ajaran PKL, pengumuman global, dan akses pendaftaran siswa baru.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A554A]">
                Nama Sekolah / Instansi Web
              </label>
              <input
                type="text"
                value={wsSchool}
                onChange={(e) => setWsSchool(e.target.value)}
                maxLength={120}
                required
                className="epkl-input w-full h-11 px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A554A]">
                Tahun Ajaran Aktif
              </label>
              <input
                type="text"
                value={wsYear}
                onChange={(e) => setWsYear(e.target.value)}
                maxLength={30}
                required
                className="epkl-input w-full h-11 px-3.5 text-sm font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#4A554A]">
              Pengumuman Global Portal (Tampil di seluruh dashboard)
            </label>
            <textarea
              rows={3}
              value={wsAnnouncement}
              onChange={(e) => setWsAnnouncement(e.target.value)}
              maxLength={500}
              placeholder="Contoh: Batas akhir pengumpulan laporan & penilaian PKL Gelombang 1 tanggal 30 Mei."
              className="epkl-input w-full p-3.5 text-sm"
            />
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] cursor-pointer">
            <input
              type="checkbox"
              checked={wsAllowReg}
              onChange={(e) => setWsAllowReg(e.target.checked)}
              className="w-4 h-4 accent-[#228B22]"
            />
            <div className="text-xs">
              <p className="font-semibold text-[#1A221A]">
                Izinkan Registrasi Pengguna Baru di Portal Siswa
              </p>
              <p className="text-[#4A554A]">
                Jika dinonaktifkan, siswa baru hanya dapat masuk melalui akun yang dibuat Admin.
              </p>
            </div>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setTab('foto')}
              className="epkl-btn-outline min-h-[44px] px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>Kelola Tampilan Foto Web</span>
            </button>
            <button
              type="submit"
              disabled={savingWeb}
              className="epkl-btn-primary min-h-[44px] px-5 py-2.5 text-xs cursor-pointer disabled:opacity-60"
            >
              {savingWeb ? 'Menyimpan...' : 'Simpan Pengaturan Web'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
