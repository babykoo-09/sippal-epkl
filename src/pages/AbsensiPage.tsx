import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  MapPin,
  Navigation,
  Upload,
  X,
} from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import { formatTanggalIso, hitungJarakMeter } from '../data/epklReference';
import type { AbsensiStatus } from '../types/epkl';
import { uploadSuratKeterangan } from '../utils/imageWatermark';

export function AbsensiPage() {
  const {
    profile,
    absensis,
    lokasis,
    serverClock,
    refreshServerClock,
    submitAbsensi,
    isDemoMode,
    firebaseUser,
  } = useEpkl();

  const todayIso = serverClock?.wibDate || formatTanggalIso();

  const [tanggal, setTanggal] = useState(todayIso);
  const [status, setStatus] = useState<AbsensiStatus>('hadir');
  const [keterangan, setKeterangan] = useState('');

  // Geofence GPS state (wajib untuk Berangkat / hadir)
  const [geoLat, setGeoLat] = useState<number | undefined>(undefined);
  const [geoLng, setGeoLng] = useState<number | undefined>(undefined);
  const [geoDistanceM, setGeoDistanceM] = useState<number | undefined>(undefined);
  const [geoVerified, setGeoVerified] = useState(false);
  const [geoChecking, setGeoChecking] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  // Surat Keterangan proof (wajib untuk Izin / Sakit)
  const [suratNama, setSuratNama] = useState('');
  const [suratUrl, setSuratUrl] = useState('');
  const [uploadingSurat, setUploadingSurat] = useState(false);
  const [previewSurat, setPreviewSurat] = useState<{
    url: string;
    name: string;
    tanggal: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [warningMsg, setWarningMsg] = useState('');

  const activeLokasi = lokasis[0] || null;
  const targetLat = activeLokasi?.latitude ?? -7.3976;
  const targetLng = activeLokasi?.longitude ?? 109.6967;
  const targetRadius = activeLokasi?.radiusMeter ?? 150;
  const activeIdukaName =
    activeLokasi?.namaIduka || profile?.idukaNama || 'Lokasi PKL (Default Banjarnegara)';

  useEffect(() => {
    void refreshServerClock();
  }, [refreshServerClock]);

  useEffect(() => {
    if (serverClock?.wibDate) {
      setTanggal((prev) => prev || serverClock.wibDate);
    }
  }, [serverClock?.wibDate]);

  const sortedAbsensis = useMemo(() => {
    return [...absensis].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [absensis]);

  const todayRecord = useMemo(
    () => absensis.find((a) => a.tanggal === tanggal) || null,
    [absensis, tanggal]
  );

  const summary = useMemo(() => {
    return absensis.reduce(
      (acc, a) => {
        if (a.status === 'hadir') acc.hadir += 1;
        if (a.status === 'izin') acc.izin += 1;
        if (a.status === 'sakit') acc.sakit += 1;
        if (a.status === 'alpa') acc.alpa += 1;
        return acc;
      },
      { hadir: 0, izin: 0, sakit: 0, alpa: 0 }
    );
  }, [absensis]);

  const checkGeofenceCoordinate = (): Promise<{
    ok: boolean;
    lat?: number;
    lng?: number;
    dist?: number;
  }> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGeoVerified(false);
        setGeoMessage('Perangkat/browser tidak mendukung GPS. Kehadiran Berangkat tidak dapat dicatat.');
        resolve({ ok: false });
        return;
      }
      setGeoChecking(true);
      setGeoMessage('Memeriksa titik koordinat GPS perangkat...');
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
          setGeoChecking(false);
          setGeoMessage(
            inside
              ? `Koordinat sesuai lokasi PKL (${dist} m dari batas ${targetRadius} m). Siap absen Berangkat.`
              : `Anda berada di luar jangkauan titik koordinat tempat PKL (${dist} m > batas ${targetRadius} m). Kehadiran Berangkat otomatis tidak dapat dicatat.`
          );
          resolve({ ok: inside, lat, lng, dist });
        },
        () => {
          setGeoVerified(false);
          setGeoChecking(false);
          setGeoMessage(
            'Akses GPS ditolak atau koordinat tidak ditemukan. Aktifkan lokasi GPS di dalam jangkauan tempat PKL untuk absen Berangkat.'
          );
          resolve({ ok: false });
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const handleUploadSurat = async (file: File) => {
    setErrorMsg('');
    setUploadingSurat(true);
    try {
      const uid = firebaseUser?.uid || profile?.uid || 'demo-siswa';
      const uploaded = await uploadSuratKeterangan(uid, file, isDemoMode);
      setSuratNama(uploaded.fileName);
      setSuratUrl(uploaded.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah surat keterangan.');
    } finally {
      setUploadingSurat(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setWarningMsg('');

    let finalLat = geoLat;
    let finalLng = geoLng;
    let finalDist = geoDistanceM;
    let finalGeoVerified = geoVerified;

    if (status === 'hadir') {
      const geoRes = await checkGeofenceCoordinate();
      if (!geoRes.ok || typeof geoRes.lat !== 'number' || typeof geoRes.lng !== 'number') {
        setErrorMsg(
          'Absensi Berangkat ditolak: posisi Anda di luar jangkauan titik koordinat tempat PKL atau GPS tidak aktif.'
        );
        return;
      }
      finalLat = geoRes.lat;
      finalLng = geoRes.lng;
      finalDist = geoRes.dist ?? 0;
      finalGeoVerified = true;
    }

    if ((status === 'izin' || status === 'sakit' || status === 'alpa') && keterangan.trim().length < 3) {
      setErrorMsg('Tuliskan keterangan singkat terlebih dahulu (minimal 3 karakter).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitAbsensi({
        tanggal,
        status,
        keterangan: keterangan.trim(),
        suratKeteranganNama: suratNama || undefined,
        suratKeteranganUrl: suratUrl || undefined,
        geoLat: finalGeoVerified ? finalLat : undefined,
        geoLng: finalGeoVerified ? finalLng : undefined,
        geoDistanceM: finalGeoVerified ? finalDist : undefined,
        geoVerified: finalGeoVerified || undefined,
      });

      if (res.reason === 'tanpa_surat') {
        setWarningMsg(
          `Pengajuan ${status.toUpperCase()} untuk tanggal ${tanggal} dikirim tanpa lampiran surat keterangan, sehingga otomatis tercatat sebagai ALPA.`
        );
      } else if (res.finalStatus === 'hadir') {
        setSuccessMsg(
          `Absensi Berangkat tanggal ${tanggal} berhasil dicatat (jarak ${finalDist ?? 0} m dari titik PKL).`
        );
      } else if (res.finalStatus === 'alpa') {
        setWarningMsg(`Absensi tanggal ${tanggal} tercatat sebagai ALPA.`);
      } else {
        setSuccessMsg(
          `Absensi ${res.finalStatus.toUpperCase()} tanggal ${tanggal} beserta surat keterangan berhasil dicatat.`
        );
      }

      setKeterangan('');
      setSuratNama('');
      setSuratUrl('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan absensi harian.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusOptions: Array<{
    value: AbsensiStatus;
    label: string;
    hint: string;
    activeClass: string;
  }> = [
    {
      value: 'hadir',
      label: 'Berangkat',
      hint: 'Wajib di dalam radius GPS tempat PKL',
      activeClass: 'bg-[#EEF7EE] border-[#228B22] text-[#196B19]',
    },
    {
      value: 'izin',
      label: 'Izin',
      hint: 'Bebas GPS · Wajib lampirkan surat',
      activeClass: 'bg-[#EEF4F9] border-[#4682B4] text-[#2B5B84]',
    },
    {
      value: 'sakit',
      label: 'Sakit',
      hint: 'Bebas GPS · Wajib lampirkan surat',
      activeClass: 'bg-[#FFFBEB] border-[#FFD700] text-[#7A5900]',
    },
    {
      value: 'alpa',
      label: 'Alpa',
      hint: 'Tidak hadir tanpa keterangan sah',
      activeClass: 'bg-[#FDF0F0] border-[#CC0000] text-[#990000]',
    },
  ];

  const isInsideRadius =
    typeof geoDistanceM === 'number' && geoDistanceM <= targetRadius && geoVerified;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1A221A] flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[#228B22]" />
            <span>Absensi Harian PKL</span>
          </h1>
          <p className="text-xs text-[#4A554A]">
            Catat kehadiran harian (terpisah dari pengisian jurnal kegiatan). Status Berangkat wajib
            di dalam radius lokasi PKL; Izin/Sakit bebas koordinat namun wajib melampirkan surat keterangan.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#DCE2D8] text-xs">
          <Clock className="w-4 h-4 text-[#4682B4]" />
          <span className="font-mono tabular-nums font-semibold text-[#1A221A]">
            {serverClock ? `${serverClock.wibDate} · ${serverClock.wibTime} WIB` : todayIso}
          </span>
        </div>
      </div>

      {/* Ringkasan Angka Absensi Harian */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="epkl-card p-4 bg-[#EEF7EE] border-[#228B22]/30">
          <p className="text-xs text-[#196B19] font-medium">Berangkat / Hadir</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#196B19] mt-1">
            {summary.hadir}
          </p>
        </div>
        <div className="epkl-card p-4 bg-[#EEF4F9] border-[#4682B4]/35">
          <p className="text-xs text-[#1D3E5B] font-medium">Izin</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#2B5B84] mt-1">
            {summary.izin}
          </p>
        </div>
        <div className="epkl-card p-4 bg-[#FFFBEB] border-[#FFD700]">
          <p className="text-xs text-[#7A5900] font-medium">Sakit</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#8A6500] mt-1">
            {summary.sakit}
          </p>
        </div>
        <div className="epkl-card p-4 bg-[#FDF0F0] border-[#CC0000]/30">
          <p className="text-xs text-[#990000] font-medium">Alpa</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#CC0000] mt-1">
            {summary.alpa}
          </p>
        </div>
      </section>

      {/* Form Isi Absensi Harian */}
      <form onSubmit={handleSubmit} className="epkl-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE2D8] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1A221A]">Isi Presensi Tanggal</h2>
            <p className="text-xs text-[#4A554A]">
              Lokasi PKL: <strong className="text-[#1A221A]">{activeIdukaName}</strong>
            </p>
          </div>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            required
            className="epkl-input h-11 px-3 text-sm font-mono tabular-nums"
          />
        </div>

        {todayRecord && (
          <div className="p-3.5 rounded-lg bg-[#F6F8F4] border border-[#DCE2D8] text-xs text-[#4A554A] flex flex-wrap items-center justify-between gap-2">
            <span>
              Status tersimpan untuk <strong className="font-mono text-[#1A221A]">{tanggal}</strong>:{' '}
              <strong className="uppercase text-[#196B19]">
                {todayRecord.status === 'hadir' ? 'Berangkat (Hadir)' : todayRecord.status}
              </strong>{' '}
              ({todayRecord.waktuWib || '-'} WIB) — {todayRecord.keterangan}
            </span>
            {todayRecord.tanpaSurat && (
              <span className="font-semibold text-[#990000]">Otomatis Alpa (Tanpa Surat)</span>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-[#FDF0F0] border border-[#CC0000]/30 text-xs sm:text-sm text-[#990000] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#CC0000]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {warningMsg && (
          <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-xs sm:text-sm text-[#7A5900] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#8A6500]" />
            <span>{warningMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-lg bg-[#EEF7EE] border border-[#228B22]/30 text-xs sm:text-sm text-[#196B19] flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#228B22]" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Pilihan Status Kehadiran */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-[#1A221A]">
            Pilih Status Kehadiran Hari Ini
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {statusOptions.map((opt) => {
              const selected = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStatus(opt.value);
                    setErrorMsg('');
                    setWarningMsg('');
                    setSuccessMsg('');
                  }}
                  className={`min-h-[68px] p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    selected
                      ? opt.activeClass
                      : 'bg-white border-[#DCE2D8] text-[#4A554A] hover:border-[#4682B4]'
                  }`}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p className="text-[11px] mt-0.5 opacity-90">{opt.hint}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Panel Geofence Khusus Status Berangkat */}
        {status === 'hadir' && (
          <div className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#1A221A] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#4682B4]" />
                  <span>Verifikasi Titik Koordinat Tempat PKL</span>
                </p>
                <p className="text-xs text-[#4A554A] font-mono tabular-nums">
                  Titik Target: {targetLat.toFixed(5)}, {targetLng.toFixed(5)} · Radius Maks.{' '}
                  {targetRadius} meter
                </p>
              </div>
              <button
                type="button"
                disabled={geoChecking}
                onClick={() => void checkGeofenceCoordinate()}
                className="epkl-btn-primary min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                <span>{geoChecking ? 'Mengecek GPS...' : 'Cek Koordinat GPS PKL'}</span>
              </button>
            </div>

            {geoMessage ? (
              <div
                className={`p-3 rounded-lg border text-xs font-semibold ${
                  isInsideRadius
                    ? 'bg-[#EEF7EE] border-[#228B22]/30 text-[#196B19]'
                    : 'bg-[#FDF0F0] border-[#CC0000]/30 text-[#990000]'
                }`}
              >
                {geoMessage}
              </div>
            ) : (
              <p className="text-xs text-[#4A554A]">
                Tekan tombol <strong>Cek Koordinat GPS PKL</strong> atau langsung kirim absensi.
                Apabila posisi Anda di luar radius {targetRadius} m, kehadiran Berangkat otomatis
                tidak dapat tercatat.
              </p>
            )}
          </div>
        )}

        {/* Panel Surat Keterangan Khusus Izin / Sakit */}
        {(status === 'izin' || status === 'sakit') && (
          <div className="p-4 rounded-lg border border-[#4682B4]/35 bg-[#EEF4F9] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#1D3E5B] flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#2B5B84]" />
                  <span>Lampiran Surat Keterangan ({status === 'sakit' ? 'Sakit' : 'Izin'})</span>
                </p>
                <p className="text-xs text-[#2B5B84]">
                  Izin atau Sakit <strong>tidak perlu sesuai titik koordinat tempat PKL</strong>,
                  namun wajib menyertakan surat keterangan sebagai bukti.
                </p>
              </div>
            </div>

            {!suratUrl && (
              <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FFD700] text-xs text-[#7A5900] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#8A6500]" />
                <span>
                  Perhatian: Jika Anda mengirim {status.toUpperCase()} tanpa melampirkan surat
                  keterangan, sistem otomatis mencatat kehadiran Anda sebagai <strong>ALPA</strong>.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <label className="epkl-btn-outline min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer bg-white whitespace-nowrap">
                <Upload className="w-4 h-4 text-[#2B5B84]" />
                <span>
                  {uploadingSurat
                    ? 'Mengunggah Surat...'
                    : suratUrl
                    ? 'Ganti Surat Keterangan'
                    : 'Unggah Surat Keterangan (Foto/PDF)'}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  disabled={uploadingSurat}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadSurat(file);
                    e.target.value = '';
                  }}
                />
              </label>

              {suratNama && (
                <span className="text-xs font-mono font-semibold text-[#196B19] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>{suratNama}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSuratNama('');
                      setSuratUrl('');
                    }}
                    className="p-1 text-[#990000] hover:underline cursor-pointer"
                    aria-label="Hapus lampiran surat"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>

            {suratUrl && suratUrl.startsWith('data:image/') && (
              <div className="max-w-xs rounded-lg overflow-hidden border border-[#DCE2D8] bg-white">
                <img
                  src={suratUrl}
                  alt={suratNama || 'Pratinjau surat keterangan'}
                  className="w-full h-40 object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>
        )}

        {/* Keterangan */}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#1A221A]">
            Keterangan Kehadiran{' '}
            {status === 'hadir' ? '(Opsional untuk Berangkat)' : '(Wajib diisi)'}
          </label>
          <textarea
            rows={3}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            maxLength={500}
            placeholder={
              status === 'hadir'
                ? 'Contoh: Tiba di lokasi PKL tepat waktu, siap melaksanakan tugas.'
                : status === 'sakit'
                ? 'Contoh: Demam dan flu, beristirahat sesuai surat keterangan dokter.'
                : status === 'izin'
                ? 'Contoh: Keperluan keluarga mendesak sesuai surat izin orang tua/sekolah.'
                : 'Alasan ketidakhadiran / keterangan tambahan...'
            }
            className="epkl-input w-full p-3 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="submit"
            disabled={
              submitting ||
              uploadingSurat ||
              (status === 'hadir' && geoChecking) ||
              (status === 'hadir' && Boolean(geoMessage) && !isInsideRadius)
            }
            className="epkl-btn-primary min-h-[44px] px-5 py-2.5 text-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {submitting
              ? 'Menyimpan Absensi...'
              : status === 'hadir'
              ? 'Catat Kehadiran Berangkat'
              : status === 'alpa'
              ? 'Catat Alpa'
              : (status === 'izin' || status === 'sakit') && !suratUrl
              ? `Kirim ${status.toUpperCase()} (Tanpa Surat → Alpa)`
              : `Kirim Absensi ${status.toUpperCase()}`}
          </button>
        </div>
      </form>

      {/* Tabel Riwayat Absensi Harian */}
      <section className="epkl-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A221A]">Riwayat Absensi Harian Anda</h2>
          <p className="text-xs text-[#4A554A]">
            Catatan status kehadiran harian beserta bukti koordinat GPS atau surat keterangan.
          </p>
        </div>

        {sortedAbsensis.length === 0 ? (
          <p className="text-sm text-[#4A554A] py-4 text-center">
            Belum ada catatan absensi harian yang diisi.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#DCE2D8] text-xs text-[#6B766B]">
                  <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-3 font-semibold">Waktu WIB</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold">Keterangan</th>
                  <th className="py-2.5 px-3 font-semibold">Bukti / GPS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2D8]">
                {sortedAbsensis.map((item) => {
                  const statusLabel =
                    item.status === 'hadir'
                      ? 'Berangkat'
                      : item.status === 'izin'
                      ? 'Izin'
                      : item.status === 'sakit'
                      ? 'Sakit'
                      : 'Alpa';
                  const badgeClass =
                    item.status === 'hadir'
                      ? 'bg-[#EEF7EE] text-[#196B19] border-[#228B22]/30'
                      : item.status === 'izin'
                      ? 'bg-[#EEF4F9] text-[#2B5B84] border-[#4682B4]/35'
                      : item.status === 'sakit'
                      ? 'bg-[#FFFBEB] text-[#7A5900] border-[#FFD700]'
                      : 'bg-[#FDF0F0] text-[#990000] border-[#CC0000]/30';
                  return (
                    <tr key={item.id} className="hover:bg-[#F6F8F4] transition-colors">
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#1A221A]">
                        {item.tanggal}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#4A554A]">
                        {item.waktuWib || '-'} WIB
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold ${badgeClass}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#4A554A]">
                        <p>{item.keterangan}</p>
                        {item.tanpaSurat && (
                          <span className="text-[11px] font-semibold text-[#990000]">
                            Tanpa Surat Keterangan → Alpa
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        {item.status === 'hadir' && item.geoVerified ? (
                          <span className="inline-flex items-center gap-1 text-[#196B19] font-medium">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>GPS {item.geoDistanceM ?? 0} m</span>
                          </span>
                        ) : item.suratKeteranganUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSurat({
                                url: item.suratKeteranganUrl!,
                                name: item.suratKeteranganNama || 'Surat Keterangan',
                                tanggal: item.tanggal,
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Pratinjau Surat Keterangan */}
      {previewSurat && (
        <div
          className="fixed inset-0 z-[300] bg-[#1A221A]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPreviewSurat(null)}
        >
          <div
            className="epkl-card max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#DCE2D8] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1A221A] truncate">{previewSurat.name}</p>
                <p className="text-xs text-[#4A554A] font-mono">Tanggal {previewSurat.tanggal}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSurat(null)}
                aria-label="Tutup surat keterangan"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F0F0F0] text-[#1A221A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-[#F6F8F4] flex items-center justify-center max-h-[70dvh] overflow-auto">
              {previewSurat.url.startsWith('data:image/') ||
              /\.(jpg|jpeg|png|webp)(\?|$)/i.test(previewSurat.url) ? (
                <img
                  src={previewSurat.url}
                  alt={previewSurat.name}
                  className="max-h-[60dvh] w-auto object-contain rounded"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="text-center space-y-2 py-6">
                  <FileText className="w-10 h-10 text-[#2B5B84] mx-auto" />
                  <p className="text-xs text-[#1A221A] font-semibold">{previewSurat.name}</p>
                  {previewSurat.url.startsWith('http') && (
                    <a
                      href={previewSurat.url}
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
