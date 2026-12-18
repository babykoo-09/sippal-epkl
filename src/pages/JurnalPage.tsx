import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  CloudOff,
  FileText,
  Lock,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import {
  deteksiKategoriJurnal,
  ELEMEN_CP_LIST,
  formatTanggalIso,
  hitungJarakMeter,
} from '../data/epklReference';
import type { AppRoute, JurnalEntry, JurnalKategori } from '../types/epkl';
import { compressAndWatermarkPhoto, uploadWatermarkedPhotoToStorage } from '../utils/imageWatermark';

interface JurnalPageProps {
  mode: 'list' | 'tambah';
  onNavigate: (route: AppRoute) => void;
}

export function JurnalPage({ mode, onNavigate }: JurnalPageProps) {
  const {
    profile,
    jurnals,
    lokasis,
    saveJurnal,
    deleteJurnal,
    isOnline,
    isDemoMode,
    firebaseUser,
    serverClock,
    refreshServerClock,
    offlineDrafts,
    saveOfflineJurnal,
    syncOfflineDrafts,
  } = useEpkl();

  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'draft' | 'pending' | 'approved' | 'rejected'
  >('all');
  const [filterBulan, setFilterBulan] = useState('all');

  // Form state for add / edit
  const [editingItem, setEditingItem] = useState<JurnalEntry | null>(null);
  const [tanggal, setTanggal] = useState(formatTanggalIso());
  const [elemenId, setElemenId] = useState(ELEMEN_CP_LIST[0].id);
  const [kategori, setKategori] = useState<JurnalKategori>('hadir');
  const [deskripsi, setDeskripsi] = useState('');

  // Photo state (compressed + watermarked)
  const [fotoNama, setFotoNama] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [fotoPreview, setFotoPreview] = useState('');
  const [fotoSizeKb, setFotoSizeKb] = useState<number | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  // Geofence GPS state
  const [geoLat, setGeoLat] = useState<number | undefined>(undefined);
  const [geoLng, setGeoLng] = useState<number | undefined>(undefined);
  const [geoDistanceM, setGeoDistanceM] = useState<number | undefined>(undefined);
  const [geoVerified, setGeoVerified] = useState<boolean>(false);
  const [geoChecking, setGeoChecking] = useState(false);
  const [geoStatusText, setGeoStatusText] = useState('');

  const [saving, setSaving] = useState(false);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const activeLokasi = lokasis[0] || null;
  const targetLat = activeLokasi?.latitude ?? -7.3976;
  const targetLng = activeLokasi?.longitude ?? 109.6967;
  const targetRadius = activeLokasi?.radiusMeter ?? 150;

  const availableElemens = useMemo(() => {
    const jur = profile?.jurusan || 'PPLG';
    return ELEMEN_CP_LIST.filter((e) => e.jurusan === 'UMUM' || e.jurusan === jur);
  }, [profile?.jurusan]);

  useEffect(() => {
    if (mode === 'tambah') {
      void refreshServerClock();
    }
  }, [mode, refreshServerClock]);

  const monthsList = useMemo(() => {
    const set = new Set<string>();
    jurnals.forEach((j) => {
      if (j.tanggal.length >= 7) set.add(j.tanggal.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [jurnals]);

  const filteredJurnals = useMemo(() => {
    return jurnals.filter((j) => {
      if (filterBulan !== 'all' && !j.tanggal.startsWith(filterBulan)) return false;
      if (filterStatus === 'draft' && !j.isDraft) return false;
      if (filterStatus === 'pending' && (j.isDraft || j.statusValidasi !== 'pending')) return false;
      if (filterStatus === 'approved' && j.statusValidasi !== 'approved') return false;
      if (filterStatus === 'rejected' && j.statusValidasi !== 'rejected') return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        return (
          j.deskripsi.toLowerCase().includes(q) ||
          j.elemenJudul.toLowerCase().includes(q) ||
          j.tanggal.includes(q)
        );
      }
      return true;
    });
  }, [jurnals, filterBulan, filterStatus, searchText]);

  const todayIso = serverClock?.wibDate || formatTanggalIso();
  const todayJurnal = useMemo(
    () => jurnals.find((j) => j.tanggal === todayIso),
    [jurnals, todayIso]
  );

  const checkDeviceGeofence = (): Promise<{
    ok: boolean;
    lat?: number;
    lng?: number;
    dist?: number;
  }> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGeoStatusText('Browser/perangkat tidak mendukung GPS.');
        setGeoVerified(false);
        resolve({ ok: false });
        return;
      }
      setGeoChecking(true);
      setGeoStatusText('Mengambil koordinat GPS perangkat...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const dist = hitungJarakMeter(lat, lng, targetLat, targetLng);
          const inside = dist <= targetRadius;
          setGeoLat(lat);
          setGeoLng(lng);
          setGeoDistanceM(dist);
          setGeoVerified(inside);
          setGeoStatusText(
            inside
              ? `Terverifikasi dalam radius IDUKA (${dist} m dari maks. ${targetRadius} m).`
              : `Di luar radius IDUKA (${dist} m > batas ${targetRadius} m).`
          );
          setGeoChecking(false);
          resolve({ ok: inside, lat, lng, dist });
        },
        () => {
          setGeoVerified(false);
          setGeoChecking(false);
          setGeoStatusText(
            'Izin lokasi GPS ditolak atau nonaktif. Aktifkan GPS untuk mengirim jurnal Hadir.'
          );
          resolve({ ok: false });
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const handlePhotoSelect = async (file: File) => {
    setFormMsg('');
    setProcessingPhoto(true);
    try {
      const wibLabel = serverClock
        ? `${serverClock.wibDate} ${serverClock.wibTime} WIB`
        : `${formatTanggalIso()} ${new Date().toTimeString().slice(0, 5)} WIB`;
      const coordsText =
        typeof geoLat === 'number' && typeof geoLng === 'number'
          ? `GPS ${geoLat.toFixed(5)}, ${geoLng.toFixed(5)}`
          : 'Banjarnegara · e-PKL';

      const processed = await compressAndWatermarkPhoto(file, {
        studentName: profile?.nama || 'Peserta PKL',
        wibDateTime: wibLabel,
        coordsText,
      });

      setFotoNama(processed.fileName);
      setFotoPreview(processed.previewDataUrl);
      setFotoSizeKb(processed.sizeKb);

      const uid = firebaseUser?.uid || profile?.uid || 'demo-siswa';
      const uploadedUrl = await uploadWatermarkedPhotoToStorage(uid, processed, isDemoMode);
      setFotoUrl(uploadedUrl || processed.previewDataUrl);
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const startEdit = (item: JurnalEntry) => {
    setEditingItem(item);
    setTanggal(item.tanggal);
    setElemenId(item.elemenId);
    setKategori(item.kategori);
    setDeskripsi(item.deskripsi);
    setFotoNama(item.fotoNama || '');
    setFotoUrl(item.fotoUrl || '');
    setFotoPreview(item.fotoUrl || '');
    setGeoLat(item.geoLat);
    setGeoLng(item.geoLng);
    setGeoDistanceM(item.geoDistanceM);
    setGeoVerified(Boolean(item.geoVerified));
    setFormMsg('');
    setSuccessMsg('');
    onNavigate('jurnal-tambah');
  };

  const resetForm = () => {
    setEditingItem(null);
    setTanggal(todayIso);
    setElemenId(availableElemens[0]?.id || ELEMEN_CP_LIST[0].id);
    setKategori('hadir');
    setDeskripsi('');
    setFotoNama('');
    setFotoUrl('');
    setFotoPreview('');
    setFotoSizeKb(null);
    setGeoLat(undefined);
    setGeoLng(undefined);
    setGeoDistanceM(undefined);
    setGeoVerified(false);
    setGeoStatusText('');
    setFormMsg('');
  };

  const handleSaveOffline = async () => {
    setFormMsg('');
    setSuccessMsg('');
    const selectedElemen =
      ELEMEN_CP_LIST.find((e) => e.id === elemenId) || ELEMEN_CP_LIST[0];
    await saveOfflineJurnal({
      id: editingItem?.id || `offline-${Date.now()}`,
      tanggal,
      elemenId: selectedElemen.id,
      elemenJudul: selectedElemen.elemen,
      deskripsi: deskripsi.trim(),
      kategori,
      isDraft: true,
      fotoNama: fotoNama || undefined,
      fotoPreviewDataUrl: fotoPreview || undefined,
      geoLat,
      geoLng,
      geoDistanceM,
      geoVerified,
    });
    setSuccessMsg(
      'Draf tersimpan aman di penyimpanan offline perangkat (IndexedDB) dan siap disinkronkan saat koneksi stabil.'
    );
  };

  const handleSubmitJurnal = async (isDraft: boolean) => {
    setFormMsg('');
    setSuccessMsg('');
    const trimmed = deskripsi.trim();
    const detectedKategori = deteksiKategoriJurnal(
      trimmed,
      kategori === 'sakit' || kategori === 'izin' ? kategori : 'hadir'
    );

    if (trimmed.length < 5) {
      setFormMsg('Uraian kegiatan minimal 5 karakter.');
      return;
    }
    if (!isDraft && detectedKategori === 'hadir' && trimmed.length < 125) {
      setFormMsg(
        `Untuk status Hadir, deskripsi kegiatan minimal 125 karakter agar lengkap (saat ini ${trimmed.length} karakter). Atau simpan sebagai Draf.`
      );
      return;
    }

    const dupSameDate = jurnals.find((j) => j.tanggal === tanggal && j.id !== editingItem?.id);
    if (dupSameDate) {
      setFormMsg(
        `Jurnal untuk tanggal ${tanggal} sudah ada (aturan 1 jurnal per hari). Silakan ubah jurnal tersebut dari daftar Jurnal.`
      );
      return;
    }

    // Mandatory server-time 18.00 WIB cutoff check for today's non-draft submission
    if (!isDraft && tanggal === todayIso && serverClock?.isAfterCutoff18) {
      setFormMsg(
        `Batas waktu pengiriman jurnal hari ini (18.00 WIB) telah terlewati (Waktu server: ${serverClock.wibTime} WIB).`
      );
      return;
    }

    // P0 Mandatory Geofence Enforcement for "Hadir" when submitting
    let finalGeoLat = geoLat;
    let finalGeoLng = geoLng;
    let finalGeoDist = geoDistanceM;
    let finalGeoVerified = geoVerified;

    if (!isDraft && detectedKategori === 'hadir') {
      if (!finalGeoVerified || typeof finalGeoLat !== 'number') {
        const result = await checkDeviceGeofence();
        if (!result.ok) {
          setFormMsg(
            'Pengiriman jurnal Hadir diblokir: lokasi GPS wajib aktif dan berada di dalam radius geofence IDUKA. Gunakan kategori Sakit/Izin jika tidak berada di lokasi PKL.'
          );
          return;
        }
        finalGeoLat = result.lat;
        finalGeoLng = result.lng;
        finalGeoDist = result.dist;
        finalGeoVerified = true;
      } else if (typeof finalGeoDist === 'number' && finalGeoDist > targetRadius) {
        setFormMsg(
          `Pengiriman jurnal Hadir diblokir: jarak Anda (${finalGeoDist} m) melebihi radius IDUKA (${targetRadius} m).`
        );
        return;
      }
    }

    const selectedElemen =
      ELEMEN_CP_LIST.find((e) => e.id === elemenId) || ELEMEN_CP_LIST[0];

    setSaving(true);
    try {
      await saveJurnal(
        {
          tanggal,
          elemenId: selectedElemen.id,
          elemenJudul: selectedElemen.elemen,
          deskripsi: trimmed,
          kategori: detectedKategori,
          isDraft,
          fotoNama: fotoNama.trim() || undefined,
          fotoUrl: fotoUrl || undefined,
          geoLat: finalGeoLat,
          geoLng: finalGeoLng,
          geoDistanceM: finalGeoDist,
          geoVerified: detectedKategori === 'hadir' ? finalGeoVerified : undefined,
        },
        editingItem?.id
      );
      resetForm();
      onNavigate('jurnal');
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : 'Gagal menyimpan jurnal.');
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'tambah') {
    const isLockedToday =
      !editingItem && todayJurnal && todayJurnal.statusValidasi === 'approved';
    const isAfterCutoffToday = Boolean(tanggal === todayIso && serverClock?.isAfterCutoff18);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#1A221A]">
              {editingItem ? 'Edit Jurnal PKL' : 'Tambah Jurnal Harian PKL'}
            </h1>
            <p className="text-xs text-[#4A554A]">
              Satu jurnal per hari · Wajib verifikasi geofence GPS untuk status Hadir.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onNavigate('jurnal');
            }}
            className="epkl-btn-outline min-h-[44px] px-4 py-2 text-sm cursor-pointer whitespace-nowrap"
          >
            Kembali
          </button>
        </div>

        {/* Server WIB Clock & Cutoff Banner */}
        <div className="epkl-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#4A554A]">
            <Clock className="w-4 h-4 text-[#4682B4] shrink-0" />
            <span>
              Waktu Server WIB:{' '}
              <strong className="font-mono tabular-nums text-[#1A221A]">
                {serverClock ? `${serverClock.wibDate} ${serverClock.wibTime} WIB` : 'Memuat...'}
              </strong>
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 font-semibold px-2.5 py-1 rounded-lg border ${
              isAfterCutoffToday
                ? 'bg-[#FDF0F0] border-[#CC0000]/30 text-[#990000]'
                : 'bg-[#EEF7EE] border-[#228B22]/30 text-[#196B19]'
            }`}
          >
            {isAfterCutoffToday
              ? 'Cutoff 18.00 WIB Terlewati'
              : 'Batas Kirim Hari Ini: 18.00 WIB'}
          </span>
        </div>

        {isLockedToday ? (
          <div className="epkl-card p-8 text-center space-y-3">
            <Lock className="w-10 h-10 text-[#228B22] mx-auto" />
            <h2 className="text-lg font-bold text-[#1A221A]">
              Jurnal Hari Ini Sudah Divalidasi
            </h2>
            <p className="text-sm text-[#4A554A] max-w-md mx-auto">
              Anda sudah mengisi jurnal untuk tanggal {todayIso} dan jurnal tersebut sudah
              divalidasi guru sehingga terkunci.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('jurnal')}
              className="epkl-btn-primary min-h-[44px] px-5 py-2 text-sm cursor-pointer"
            >
              Lihat Daftar Jurnal
            </button>
          </div>
        ) : (
          <div className="epkl-card p-5 sm:p-6 space-y-5">
            {!isOnline && (
              <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-[#7A5900] text-xs flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>
                  Perangkat sedang offline. Gunakan tombol <strong>Simpan Offline</strong> untuk
                  menyimpan draf di IndexedDB.
                </span>
              </div>
            )}

            {formMsg && (
              <div className="p-3.5 rounded-lg bg-[#FDF0F0] border border-[#CC0000]/30 text-[#990000] text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#CC0000]" />
                <span>{formMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-[#196B19] text-sm flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#228B22]" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#1A221A]">
                  Tanggal Kegiatan
                </label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="epkl-input w-full h-11 px-3.5 text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#1A221A]">
                  Status Kehadiran
                </label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value as JurnalKategori)}
                  className="epkl-input w-full h-11 px-3.5 text-sm"
                >
                  <option value="hadir">Hadir (Wajib Geofence GPS IDUKA)</option>
                  <option value="sakit">Sakit (Bebas Radius Geofence)</option>
                  <option value="izin">Izin (Bebas Radius Geofence)</option>
                </select>
              </div>
            </div>

            {/* Geofence Check Bar */}
            {kategori === 'hadir' ? (
              <div className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#1A221A] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#4682B4]" />
                      <span>
                        Verifikasi Geofence IDUKA ({activeLokasi?.namaIduka || profile?.idukaNama || 'Default Banjarnegara'})
                      </span>
                    </p>
                    <p className="text-xs text-[#4A554A] tabular-nums font-mono">
                      Target: {targetLat.toFixed(4)}, {targetLng.toFixed(4)} · Maks. {targetRadius} m
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={geoChecking}
                    onClick={() => void checkDeviceGeofence()}
                    className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>{geoChecking ? 'Memeriksa GPS...' : 'Verifikasi Lokasi GPS'}</span>
                  </button>
                </div>
                {geoStatusText && (
                  <p
                    className={`text-xs font-medium ${
                      geoVerified
                        ? 'text-[#196B19]'
                        : 'text-[#990000]'
                    }`}
                  >
                    {geoStatusText}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#EEF4F9] border border-[#4682B4]/35 text-xs text-[#2B5B84]">
                Kategori <strong>{kategori.toUpperCase()}</strong> dikecualikan dari wajib radius
                geofence IDUKA.
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1A221A]">
                Elemen Capaian Pembelajaran (CP)
              </label>
              <select
                value={elemenId}
                onChange={(e) => setElemenId(e.target.value)}
                className="epkl-input w-full h-11 px-3.5 text-sm"
              >
                {availableElemens.map((el) => (
                  <option key={el.id} value={el.id}>
                    {el.elemen}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-[#1A221A]">
                  Uraian Kegiatan Harian
                </label>
                <span className="text-xs tabular-nums font-mono text-[#6B766B]">
                  {deskripsi.trim().length} {kategori === 'hadir' ? '/ min. 125 karakter' : 'karakter'}
                </span>
              </div>
              <textarea
                rows={5}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                maxLength={3000}
                placeholder="Ceritakan pekerjaan atau praktik yang Anda lakukan hari ini sesuai elemen CP yang dipilih..."
                className="epkl-input w-full p-3.5 text-sm leading-relaxed"
              />
            </div>

            {/* Watermarked Compressed Photo Upload */}
            <div className="space-y-2.5">
              <label className="block text-sm font-medium text-[#1A221A]">
                Foto Dokumentasi / Swafoto (Otomatis Kompres &lt; 300 KB + Watermark WIB/GPS)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer">
                  <Camera className="w-4 h-4 text-[#4682B4]" />
                  <span>{processingPhoto ? 'Mengompresi & Watermark...' : 'Pilih / Ambil Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={processingPhoto}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handlePhotoSelect(file);
                    }}
                    className="hidden"
                  />
                </label>
                {fotoNama && (
                  <span className="text-xs text-[#196B19] font-medium tabular-nums font-mono">
                    {fotoNama} {fotoSizeKb !== null ? `(${fotoSizeKb} KB)` : ''}
                  </span>
                )}
              </div>

              {fotoPreview && (
                <div className="max-w-sm rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F6F8F4]">
                  <img
                    src={fotoPreview}
                    alt="Pratinjau foto berwatermark"
                    className="w-full h-48 object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveOffline()}
                className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 text-xs cursor-pointer whitespace-nowrap"
              >
                <CloudOff className="w-4 h-4" />
                <span>Simpan Offline</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSubmitJurnal(true)}
                className="epkl-btn-outline min-h-[44px] px-4 py-2.5 text-xs cursor-pointer whitespace-nowrap"
              >
                Simpan Draf
              </button>
              <button
                type="button"
                disabled={saving || processingPhoto}
                onClick={() => void handleSubmitJurnal(false)}
                className="epkl-btn-primary min-h-[44px] px-5 py-2.5 disabled:opacity-50 text-xs cursor-pointer whitespace-nowrap"
              >
                {saving ? 'Menyimpan...' : editingItem ? 'Perbarui Jurnal' : 'Kirim Jurnal'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#228B22]" />
            <span>Jurnal Harian PKL</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            Catatan aktivitas harian yang terhubung ke absensi, geofence GPS, dan validasi pembimbing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              resetForm();
              onNavigate('jurnal-tambah');
            }}
            className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jurnal</span>
          </button>
        </div>
      </div>

      {/* Offline Draft Queue */}
      {offlineDrafts.length > 0 && (
        <div className="rounded-lg border border-[#FFD700] bg-[#FFFBEB] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#7A5900]">
            <strong>{offlineDrafts.length} draf jurnal offline</strong> tersimpan di perangkat Anda
            dan menunggu sinkronisasi ke cloud.
          </div>
          <button
            type="button"
            disabled={!isOnline || syncingOffline}
            onClick={async () => {
              setSyncingOffline(true);
              await syncOfflineDrafts();
              setSyncingOffline(false);
            }}
            className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{syncingOffline ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="epkl-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#6B766B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari uraian kegiatan, elemen, atau tanggal..."
            className="epkl-input w-full h-11 pl-9 pr-3 text-sm"
          />
        </div>

        <select
          value={filterBulan}
          onChange={(e) => setFilterBulan(e.target.value)}
          className="epkl-input h-11 px-3 text-sm tabular-nums"
        >
          <option value="all">Semua Bulan</option>
          {monthsList.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F0F0F0] border border-[#DCE2D8]">
          {(['all', 'pending', 'approved', 'draft'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterStatus === st
                  ? 'bg-white text-[#196B19] shadow-xs'
                  : 'text-[#4A554A] hover:text-[#1A221A]'
              }`}
            >
              {st === 'all'
                ? 'Semua'
                : st === 'pending'
                ? 'Menunggu'
                : st === 'approved'
                ? 'Valid'
                : 'Draf'}
            </button>
          ))}
        </div>
      </div>

      {/* Journal List */}
      {filteredJurnals.length === 0 ? (
        <div className="epkl-card p-10 text-center space-y-3">
          <FileText className="w-10 h-10 text-[#6B766B] mx-auto" />
          <h2 className="text-base font-bold text-[#1A221A]">Belum Ada Jurnal</h2>
          <p className="text-sm text-[#4A554A] max-w-md mx-auto">
            Mulai catat kegiatan PKL harian Anda untuk mengisi rekap kehadiran dan laporan akhir.
          </p>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onNavigate('jurnal-tambah');
            }}
            className="epkl-btn-primary min-h-[44px] px-5 py-2 text-sm cursor-pointer"
          >
            Tulis Jurnal Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredJurnals.map((item) => {
            const isApproved = item.statusValidasi === 'approved';
            const statusLabel = item.isDraft
              ? 'Draf'
              : item.statusValidasi === 'approved'
              ? 'Tervalidasi Guru'
              : item.statusValidasi === 'rejected'
              ? 'Perlu Revisi'
              : 'Menunggu Validasi';

            const statusColor = item.isDraft
              ? 'text-[#6B766B]'
              : item.statusValidasi === 'approved'
              ? 'text-[#196B19]'
              : item.statusValidasi === 'rejected'
              ? 'text-[#990000]'
              : 'text-[#8A6500]';

            return (
              <article
                key={item.id}
                className="epkl-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A554A]">
                      <span className="font-mono tabular-nums font-semibold text-[#1A221A]">
                        {item.tanggal}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`uppercase font-semibold ${
                          item.kategori === 'alpa' ? 'text-[#990000]' : ''
                        }`}
                      >
                        {item.kategori}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold inline-flex items-center gap-1 ${statusColor}`}>
                        {isApproved && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {statusLabel}
                      </span>
                      {item.geoVerified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#196B19] font-medium">
                            <MapPin className="w-3 h-3" />
                            <span>GPS Valid ({item.geoDistanceM ?? 0} m)</span>
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#1A221A]">
                      {item.elemenJudul}
                    </h3>
                  </div>

                  {!isApproved && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="epkl-btn-outline min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                        aria-label="Edit jurnal"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteJurnal(item.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#CC0000]/30 bg-[#FDF0F0] text-[#CC0000] hover:bg-[#CC0000] hover:text-white transition-colors cursor-pointer"
                        aria-label="Hapus jurnal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm text-[#4A554A] leading-relaxed whitespace-pre-wrap">
                  {item.deskripsi}
                </p>

                {item.fotoUrl ? (
                  <div className="max-w-xs rounded-lg overflow-hidden border border-[#DCE2D8]">
                    <img
                      src={item.fotoUrl}
                      alt={item.fotoNama || 'Dokumentasi kegiatan PKL'}
                      className="w-full h-40 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ) : (
                  item.fotoNama && (
                    <p className="text-xs text-[#6B766B]">
                      Dokumentasi foto: {item.fotoNama}
                    </p>
                  )
                )}

                {item.komentarGuru && (
                  <div className="pt-2 border-t border-[#DCE2D8] text-xs text-[#4A554A]">
                    <span className="font-semibold text-[#2B5B84]">
                      Catatan Guru Pembimbing:{' '}
                    </span>
                    {item.komentarGuru}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
