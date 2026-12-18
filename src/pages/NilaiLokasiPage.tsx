import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Download,
  MapPin,
  Navigation,
  PenTool,
  Plus,
  Search,
  UserCheck,
} from 'lucide-react';
import { InteractiveMap } from '../components/InteractiveMap';
import { SignatureCanvas } from '../components/SignatureCanvas';
import { useEpkl } from '../context/EpklContext';
import { ELEMEN_CP_LIST, hitungJarakMeter, PARTNER_IDUKA_DIRECTORY } from '../data/epklReference';
import { exportNilaiPdf } from '../utils/pdfExport';
import { filterStudentsByScope, hasPermission } from '../utils/rbac';

interface GeocodeSuggestion {
  displayName: string;
  lat: number;
  lon: number;
}

export function NilaiPage() {
  const {
    profile,
    nilais,
    staffNilais,
    staffUsers,
    saveNilai,
    mentorSignatureDataUrl,
    setMentorSignatureDataUrl,
  } = useEpkl();

  const [showSignPad, setShowSignPad] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [targetUid, setTargetUid] = useState('');
  const [filterStudentUid, setFilterStudentUid] = useState('ALL');
  const [elemenJudul, setElemenJudul] = useState(ELEMEN_CP_LIST[0].elemen);
  const [skor, setSkor] = useState('88');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const canInputNilai = hasPermission(profile?.role, 'nilai:input');
  const isInstansi = profile?.role === 'instansi';
  const isGuru = profile?.role === 'guru';

  const studentOptions = useMemo(() => {
    const list = filterStudentsByScope(staffUsers, profile);
    if (list.length === 0 && profile) return [profile];
    return list;
  }, [staffUsers, profile]);

  const displayedNilais = useMemo(() => {
    if (!canInputNilai) return nilais;
    const allowedIds = new Set(studentOptions.map((s) => s.uid));
    return staffNilais.filter((n) => {
      if (allowedIds.size > 0 && !allowedIds.has(n.ownerId)) return false;
      if (filterStudentUid !== 'ALL' && n.ownerId !== filterStudentUid) return false;
      return true;
    });
  }, [canInputNilai, nilais, staffNilais, studentOptions, filterStudentUid]);

  const average = useMemo(() => {
    if (displayedNilais.length === 0) return null;
    const sum = displayedNilais.reduce((acc, n) => acc + n.skor, 0);
    return (sum / displayedNilais.length).toFixed(1);
  }, [displayedNilais]);

  const computePredikat = (val: number): string => {
    if (val >= 90) return 'Sangat Baik (A)';
    if (val >= 80) return 'Baik (B+)';
    if (val >= 75) return 'Cukup (B)';
    return 'Perlu Bimbingan (C)';
  };

  const handleSaveNilai = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    const chosenUid = targetUid || studentOptions[0]?.uid || profile?.uid;
    if (!chosenUid) return;
    const student = studentOptions.find((s) => s.uid === chosenUid) || profile;
    const numSkor = Math.max(0, Math.min(100, Number(skor) || 0));

    setSaving(true);
    try {
      await saveNilai({
        ownerId: chosenUid,
        siswaNama: student?.nama || 'Peserta PKL',
        elemenJudul,
        skor: numSkor,
        predikat: computePredikat(numSkor),
        catatan: catatan.trim() || undefined,
      });
      setCatatan('');
      setShowAddForm(false);
      setMsg('Nilai berhasil disimpan ke transkrip siswa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#228B22]" />
            <span>Nilai &amp; Sertifikat PKL</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            Penilaian resmi dari guru pembimbing dan pembimbing IDUKA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canInputNilai && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#4682B4]" />
              <span>{isInstansi ? 'Input Nilai Industri' : 'Input Nilai Siswa'}</span>
            </button>
          )}
          {isGuru && (
            <button
              type="button"
              onClick={() => setShowSignPad((v) => !v)}
              className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              <PenTool className="w-4 h-4 text-[#4682B4]" />
              <span>{mentorSignatureDataUrl ? 'Tanda Tangan Siap' : 'Tanda Tangan PDF'}</span>
            </button>
          )}
          {isGuru && profile && displayedNilais.length > 0 && (
            <button
              type="button"
              onClick={() => void exportNilaiPdf(profile, displayedNilais, mentorSignatureDataUrl)}
              className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Transkrip PDF + QR</span>
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs text-[#196B19]">
          {msg}
        </div>
      )}

      {isGuru && showSignPad && (
        <div className="epkl-card p-5 max-w-lg">
          <SignatureCanvas
            value={mentorSignatureDataUrl}
            onChange={setMentorSignatureDataUrl}
            label="Tanda Tangan Pembimbing / Kepala Program"
          />
        </div>
      )}

      {showAddForm && canInputNilai && (
        <form
          onSubmit={handleSaveNilai}
          className="epkl-card p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-[#1A221A]">
            Input Penilaian Elemen PKL
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#4A554A]">Peserta PKL</label>
              <select
                value={targetUid || studentOptions[0]?.uid || ''}
                onChange={(e) => setTargetUid(e.target.value)}
                className="epkl-input w-full h-11 px-3 text-sm"
              >
                {studentOptions.map((s) => (
                  <option key={s.uid} value={s.uid}>
                    {s.nama} ({s.jurusan})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#4A554A]">Elemen Capaian Pembelajaran</label>
              <select
                value={elemenJudul}
                onChange={(e) => setElemenJudul(e.target.value)}
                className="epkl-input w-full h-11 px-3 text-sm"
              >
                {ELEMEN_CP_LIST.map((el) => (
                  <option key={el.id} value={el.elemen}>
                    {el.elemen}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#4A554A]">Skor (0 - 100)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={skor}
                onChange={(e) => setSkor(e.target.value)}
                required
                className="epkl-input w-full h-11 px-3 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#4A554A]">Catatan Evaluasi</label>
            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              maxLength={300}
              placeholder="Catatan pencapaian kompetensi siswa..."
              className="epkl-input w-full h-11 px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="epkl-btn-outline min-h-[44px] px-4 py-2 text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="epkl-btn-primary min-h-[44px] px-5 py-2 text-xs cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      )}

      {displayedNilais.length === 0 ? (
        <div className="epkl-card p-10 text-center space-y-2">
          <Award className="w-10 h-10 text-[#6B766B] mx-auto" />
          <h2 className="text-base font-bold text-[#1A221A]">
            Nilai Belum Diterbitkan
          </h2>
          <p className="text-sm text-[#4A554A] max-w-md mx-auto">
            Penilaian PKL diisi oleh pembimbing instansi / IDUKA tempat siswa melaksanakan praktik.
          </p>
        </div>
      ) : (
        <div className="epkl-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DCE2D8]">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <p className="text-xs text-[#4A554A]">
                  {canInputNilai ? 'Filter Siswa' : 'Peserta'}
                </p>
                {canInputNilai ? (
                  <select
                    value={filterStudentUid}
                    onChange={(e) => setFilterStudentUid(e.target.value)}
                    className="epkl-input h-10 px-3 text-xs font-semibold mt-1"
                  >
                    <option value="ALL">Semua Siswa Cakupan</option>
                    {studentOptions.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.nama} ({s.jurusan})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-base font-bold text-[#1A221A]">{profile?.nama}</p>
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#4A554A]">Rata-rata Nilai</p>
              <p className="text-3xl font-extrabold font-mono text-[#228B22] tabular-nums">
                {average}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                  {canInputNilai && <th className="py-2.5 px-3">Siswa</th>}
                  <th className="py-2.5 px-3">Elemen Capaian Pembelajaran</th>
                  <th className="py-2.5 px-3 text-right">Skor</th>
                  <th className="py-2.5 px-3">Predikat</th>
                  <th className="py-2.5 px-3">Catatan Pembimbing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2D8]">
                {displayedNilais.map((n) => (
                  <tr key={n.id} className="hover:bg-[#F6F8F4] transition-colors">
                    {canInputNilai && (
                      <td className="py-3 px-3 font-semibold text-[#1A221A]">
                        {n.siswaNama || '-'}
                      </td>
                    )}
                    <td className="py-3 px-3 font-medium text-[#1A221A]">
                      {n.elemenJudul}
                    </td>
                    <td className="py-3 px-3 text-right font-bold font-mono tabular-nums text-[#1A221A]">{n.skor}</td>
                    <td className="py-3 px-3 text-[#196B19] font-semibold">
                      {n.predikat}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#4A554A]">
                      {n.catatan || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * COMPACT & TIDY LOCATION & GEOFENCE PAGE
 * - Siswa: Read-only assigned IDUKA + Map + Live GPS check (tidak dapat mengajukan tempat baru)
 * - Staff/Admin: Map + Address Search + Coordinate/Radius & Student Assignment
 * ========================================================================== */
export function LocationPage() {
  const { profile, lokasis, staffUsers, staffLokasis, saveLokasi } = useEpkl();

  const canManageGeofence = hasPermission(profile?.role, 'lokasi:manage_geofence');

  const current = useMemo(() => {
    if (canManageGeofence && staffLokasis.length > 0) return staffLokasis[0];
    if (profile?.role === 'instansi' && profile.idukaNama) {
      const key = profile.idukaNama.trim().toLowerCase();
      const matched = staffLokasis.find((l) => l.namaIduka.trim().toLowerCase() === key);
      if (matched) return matched;
    }
    return lokasis[0] || null;
  }, [canManageGeofence, staffLokasis, lokasis, profile?.role, profile?.idukaNama]);

  const students = useMemo(() => staffUsers.filter((u) => u.role === 'siswa'), [staffUsers]);
  const [targetStudentUid, setTargetStudentUid] = useState('');
  const [namaIdukaInput, setNamaIdukaInput] = useState(
    current?.namaIduka || profile?.idukaNama || PARTNER_IDUKA_DIRECTORY[0].nama
  );
  const [alamatInput, setAlamatInput] = useState(
    current?.alamat || PARTNER_IDUKA_DIRECTORY[0].alamat
  );
  const [lat, setLat] = useState(String(current?.latitude ?? -7.3976));
  const [lng, setLng] = useState(String(current?.longitude ?? 109.6967));
  const [radius, setRadius] = useState(String(current?.radiusMeter ?? 150));

  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [geoStatus, setGeoStatus] = useState('');
  const [geoInside, setGeoInside] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchingAddr, setSearchingAddr] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);

  const numericLat = canManageGeofence
    ? Number(lat) || -7.3976
    : current?.latitude ?? -7.3976;
  const numericLng = canManageGeofence
    ? Number(lng) || 109.6967
    : current?.longitude ?? 109.6967;
  const numericRadius = canManageGeofence
    ? Math.max(10, Number(radius) || 150)
    : Math.max(10, current?.radiusMeter ?? 150);

  const activeIdukaName = current?.namaIduka || profile?.idukaNama || 'Lokasi PKL';
  const activeIdukaAlamat = current?.alamat || 'Banjarnegara, Jawa Tengah';
  const activePembimbing = current?.pembimbingLapangan || profile?.pembimbingNama || '-';

  const handleGeocodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 3) return;
    setSearchingAddr(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(searchQuery.trim())}`);
      if (res.ok) {
        const data = (await res.json()) as { results?: GeocodeSuggestion[] };
        setSuggestions(data.results || []);
      }
    } finally {
      setSearchingAddr(false);
    }
  };

  const checkMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser Anda tidak mendukung fitur geolokasi GPS.');
      setGeoInside(false);
      return;
    }
    setGeoStatus('Memeriksa koordinat GPS perangkat...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const uLat = Number(pos.coords.latitude.toFixed(6));
        const uLng = Number(pos.coords.longitude.toFixed(6));
        setUserLat(uLat);
        setUserLng(uLng);
        const dist = hitungJarakMeter(uLat, uLng, numericLat, numericLng);
        const inside = dist <= numericRadius;
        setGeoInside(inside);
        setGeoStatus(
          `Posisi: ${uLat.toFixed(5)}, ${uLng.toFixed(5)} · Jarak ke IDUKA: ${dist} m (${
            inside ? 'Di dalam radius geofence' : 'Di luar radius geofence'
          })`
        );
      },
      () => {
        setGeoInside(false);
        setGeoStatus('Akses lokasi GPS ditolak atau tidak tersedia.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSaveCoords = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageGeofence) return;
    setSaving(true);
    try {
      const chosenStudent = students.find((s) => s.uid === targetStudentUid);
      await saveLokasi(
        {
          targetOwnerId: chosenStudent?.uid || current?.ownerId,
          siswaNama: chosenStudent?.nama || current?.siswaNama,
          namaIduka: namaIdukaInput.trim() || activeIdukaName,
          alamat: alamatInput.trim() || activeIdukaAlamat,
          jurusan: chosenStudent?.jurusan || current?.jurusan || profile?.jurusan || 'PPLG',
          latitude: numericLat,
          longitude: numericLng,
          radiusMeter: numericRadius,
          pembimbingLapangan: current?.pembimbingLapangan,
          approvalStatus: 'approved',
        },
        chosenStudent ? undefined : current?.id
      );
      setGeoStatus('Titik koordinat & radius geofence IDUKA berhasil disimpan.');
      setGeoInside(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#228B22]" />
            <span>Lokasi PKL &amp; Geofence</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            {canManageGeofence
              ? 'Tetapkan titik koordinat IDUKA, radius geofence, dan penempatan lokasi siswa.'
              : 'Pantau titik lokasi IDUKA Anda dan verifikasi posisi GPS sebelum mengirim jurnal Hadir.'}
          </p>
        </div>

        <button
          type="button"
          onClick={checkMyLocation}
          className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
        >
          <Navigation className="w-4 h-4" />
          <span>Cek Posisi GPS Saya</span>
        </button>
      </div>

      {/* Balanced 2-Column Layout without empty gaps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Map + Optional Staff Search */}
        <div className="lg:col-span-7 epkl-card p-4 space-y-3 flex flex-col justify-between">
          {canManageGeofence && (
            <div className="space-y-2">
              <form onSubmit={handleGeocodeSearch} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6B766B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari alamat atau nama jalan IDUKA..."
                    className="epkl-input w-full h-10 pl-9 pr-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searchingAddr}
                  className="epkl-btn-primary min-h-[40px] px-4 text-xs cursor-pointer whitespace-nowrap"
                >
                  {searchingAddr ? 'Cari...' : 'Cari'}
                </button>
              </form>

              {suggestions.length > 0 && (
                <div className="rounded-lg border border-[#DCE2D8] divide-y divide-[#DCE2D8] bg-white max-h-36 overflow-y-auto">
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.lat}-${idx}`}
                      type="button"
                      onClick={() => {
                        setLat(String(Number(item.lat.toFixed(6))));
                        setLng(String(Number(item.lon.toFixed(6))));
                        setAlamatInput(item.displayName);
                        setSuggestions([]);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-[#1A221A] hover:bg-[#F6F8F4] cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{item.displayName}</span>
                      <span className="font-semibold text-[#2B5B84] shrink-0">
                        Pilih
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <InteractiveMap
            idukaLat={numericLat}
            idukaLng={numericLng}
            idukaName={activeIdukaName}
            radiusMeter={numericRadius}
            userLat={userLat}
            userLng={userLng}
            onSelectPoint={
              canManageGeofence
                ? (newLat, newLng) => {
                    setLat(String(newLat));
                    setLng(String(newLng));
                  }
                : undefined
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B766B]">
            <span>Biru: Titik &amp; radius IDUKA ({numericRadius} m) · Hijau: Posisi GPS Anda</span>
            {canManageGeofence && <span>Klik peta untuk menggeser titik</span>}
          </div>
        </div>

        {/* Right: Clean Info / Editor Card */}
        <div className="lg:col-span-5 epkl-card p-5 flex flex-col justify-between space-y-4">
          {!canManageGeofence ? (
            /* READ-ONLY VIEW FOR SISWA & PEMBIMBING IDUKA (+ Pengajuan Tempat PKL Siswa) */
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#2B5B84]">
                    Lokasi Penempatan Resmi
                  </span>
                  <h2 className="text-lg font-bold text-[#1A221A] mt-0.5">
                    {activeIdukaName}
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border shrink-0 ${
                    current?.approvalStatus === 'pending'
                      ? 'bg-[#FFFBEB] border-[#FFD700] text-[#7A5900]'
                      : current?.approvalStatus === 'rejected'
                      ? 'bg-[#FDF0F0] border-[#CC0000]/30 text-[#990000]'
                      : 'bg-[#EEF7EE] border-[#228B22]/30 text-[#196B19]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {current?.approvalStatus === 'pending'
                      ? 'Menunggu ACC'
                      : current?.approvalStatus === 'rejected'
                      ? 'Ditolak'
                      : 'Aktif'}
                  </span>
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] space-y-2 text-xs">
                <p className="text-[#1A221A] leading-relaxed">
                  <strong>Alamat:</strong> {activeIdukaAlamat}
                </p>
                <p className="text-[#4A554A] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#228B22]" />
                  <span>Pembimbing Lapangan: {activePembimbing}</span>
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#DCE2D8] tabular-nums">
                  <div>
                    <span className="text-[#6B766B] block">Koordinat IDUKA</span>
                    <strong className="font-mono text-[#1A221A]">
                      {numericLat.toFixed(4)}, {numericLng.toFixed(4)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#6B766B] block">Radius Geofence</span>
                    <strong className="font-mono text-[#1A221A]">
                      {numericRadius} meter
                    </strong>
                  </div>
                </div>
              </div>

              {geoStatus ? (
                <div
                  className={`p-3.5 rounded-lg border text-xs font-medium tabular-nums ${
                    geoInside
                      ? 'bg-[#EEF7EE] border-[#228B22]/30 text-[#196B19]'
                      : 'bg-[#FDF0F0] border-[#CC0000]/30 text-[#990000]'
                  }`}
                >
                  {geoStatus}
                </div>
              ) : (
                <p className="text-xs text-[#4A554A] leading-relaxed">
                  Klik tombol <strong>Cek Posisi GPS Saya</strong> di atas untuk memastikan Anda
                  berada dalam radius IDUKA sebelum mengirim jurnal <strong>Hadir</strong>. Penempatan
                  tempat PKL ditetapkan langsung oleh Admin / Koordinator PKL sekolah.
                </p>
              )}
            </div>
          ) : (
            /* STAFF / ADMIN EDITOR */
            <form onSubmit={handleSaveCoords} className="space-y-3.5">
              <h2 className="text-sm font-bold text-[#1A221A] flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#4682B4]" />
                <span>Pengaturan Lokasi &amp; Geofence IDUKA</span>
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4A554A]">Pilih Mitra IDUKA (Preset Cepat)</label>
                <select
                  onChange={(e) => {
                    const p = PARTNER_IDUKA_DIRECTORY.find((item) => item.id === e.target.value);
                    if (!p) return;
                    setNamaIdukaInput(p.nama);
                    setAlamatInput(p.alamat);
                    setLat(String(p.latitude));
                    setLng(String(p.longitude));
                  }}
                  defaultValue=""
                  className="epkl-input w-full h-10 px-3 text-xs"
                >
                  <option value="">-- Pilih Mitra Direktori Sekolah --</option>
                  {PARTNER_IDUKA_DIRECTORY.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama} ({p.jurusan})
                    </option>
                  ))}
                </select>
              </div>

              {students.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#4A554A]">Tetapkan ke Siswa (Opsional)</label>
                  <select
                    value={targetStudentUid}
                    onChange={(e) => setTargetStudentUid(e.target.value)}
                    className="epkl-input w-full h-10 px-3 text-xs"
                  >
                    <option value="">-- Lokasi Aktif Saat Ini --</option>
                    {students.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.nama} ({s.jurusan})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4A554A]">Nama IDUKA</label>
                <input
                  type="text"
                  value={namaIdukaInput}
                  onChange={(e) => setNamaIdukaInput(e.target.value)}
                  className="epkl-input w-full h-10 px-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4A554A]">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="epkl-input w-full h-10 px-2.5 text-xs font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4A554A]">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="epkl-input w-full h-10 px-2.5 text-xs font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4A554A]">Radius (m)</label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={radius}
                    onChange={(e) => setRadius(e.target.value)}
                    className="epkl-input w-full h-10 px-2.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="epkl-btn-primary w-full min-h-[44px] text-xs cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Koordinat & Geofence'}
              </button>

              {geoStatus && (
                <p className="text-xs text-[#196B19] p-2.5 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30">
                  {geoStatus}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
