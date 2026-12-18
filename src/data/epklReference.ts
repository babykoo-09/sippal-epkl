import type {
  AbsensiEntry,
  ElemenCPItem,
  JurnalEntry,
  JurusanCode,
  LokasiEntry,
  NilaiEntry,
  PartnerIdukaRef,
  ProyekEntry,
  UserProfile,
} from '../types/epkl';

export const SEMUA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;

export const KODE_HARI: Record<string, string> = {
  Senin: 'Sen',
  Selasa: 'Sel',
  Rabu: 'Rab',
  Kamis: 'Kam',
  Jumat: 'Jum',
  Sabtu: 'Sab',
  Minggu: 'Min',
};

export const KONSENTRASI_BY_JURUSAN: Record<JurusanCode, string> = {
  PPLG: 'Pengembangan Perangkat Lunak dan Gim',
  TKR: 'Teknik Kendaraan Ringan',
  AKL: 'Akuntansi dan Keuangan Lembaga',
};

export const ELEMEN_CP_LIST: ElemenCPItem[] = [
  {
    id: 'cp-internalisasi-softskill',
    jurusan: 'UMUM',
    elemen: 'Internalisasi dan Penerapan Soft Skills',
    cp: 'Peserta didik mampu menerapkan etika berkomunikasi secara lisan dan tulisan, integritas (jujur, disiplin, komitmen, tanggung jawab), etos kerja, bekerja secara mandiri dan/atau dalam tim, kepedulian sosial dan lingkungan, serta ketaatan terhadap norma, K3LH, dan POS di dunia kerja.',
    tujuan: 'Menerapkan budaya kerja industri, disiplin waktu, komunikasi efektif, serta K3LH di lingkungan IDUKA.',
  },
  {
    id: 'cp-penerapan-hardskill',
    jurusan: 'UMUM',
    elemen: 'Penerapan Hard Skills',
    cp: 'Peserta didik mampu melaksanakan pekerjaan sesuai Posko Operasional Standar (POS) yang berlaku di dunia kerja sesuai kompetensi keahlian masing-masing.',
    tujuan: 'Menyelesaikan tugas teknis harian sesuai standar operasional prosedur di tempat PKL.',
  },
  {
    id: 'cp-peningkatan-kompetensi',
    jurusan: 'UMUM',
    elemen: 'Peningkatan dan Pengembangan Hard Skills',
    cp: 'Peserta didik mampu menguasai kompetensi teknis baru atau lanjutan yang belum diperoleh di sekolah serta mengembangkan portofolio nyata di dunia kerja.',
    tujuan: 'Mempelajari teknologi, peralatan, atau metode kerja baru yang digunakan industri mitra.',
  },
  {
    id: 'cp-wirausaha-mandiri',
    jurusan: 'UMUM',
    elemen: 'Penyiapan Kemandirian Berwirausaha',
    cp: 'Peserta didik mampu melakukan analisis usaha terkait potensi, peluang pasar, dan manajemen operasional bisnis yang dijalankan oleh dunia kerja.',
    tujuan: 'Memahami alur bisnis, layanan pelanggan, dan analisis peluang usaha di bidang keahlian.',
  },
  {
    id: 'cp-pplg-web-app',
    jurusan: 'PPLG',
    elemen: 'Pengembangan Aplikasi Web & Basis Data (PPLG)',
    cp: 'Merancang antarmuka pengguna, membangun fitur front-end/back-end, mengelola basis data relasional maupun dokumen, dan melakukan pengujian aplikasi.',
    tujuan: 'Mengimplementasikan fitur perangkat lunak, debugging, serta pengelolaan repositori kode.',
  },
  {
    id: 'cp-tkr-servis-mesin',
    jurusan: 'TKR',
    elemen: 'Perawatan & Perbaikan Kendaraan Ringan (TKR)',
    cp: 'Melakukan pemeriksaan berkala, servis sistem kelistrikan, sistem rem, suspensi, dan diagnosis engine menggunakan peralatan bengkel standar industri.',
    tujuan: 'Menjalankan perawatan berkala dan perbaikan komponen mekanik/elektrik kendaraan ringan.',
  },
  {
    id: 'cp-akl-pembukuan',
    jurusan: 'AKL',
    elemen: 'Pengelolaan Transaksi & Laporan Keuangan (AKL)',
    cp: 'Melakukan pencatatan jurnal transaksi, rekonsiliasi kas/bank, pengarsipan dokumen keuangan, serta penyusunan laporan keuangan berbasis spreadsheet atau software akuntansi.',
    tujuan: 'Menyusun pencatatan transaksi harian, rekonsiliasi kas, dan pengarsipan bukti keuangan.',
  },
  {
    id: 'cp-lain-lain',
    jurusan: 'UMUM',
    elemen: 'Lain-lain (Lintas Keahlian / Penugasan Khusus)',
    cp: 'Penugasan operasional pendukung di luar elemen utama yang relevan dengan kebutuhan harian mitra industri.',
    tujuan: 'Mendokumentasikan tugas pendukung lintas divisi atau kegiatan operasional khusus di IDUKA.',
  },
];

export const PARTNER_IDUKA_DIRECTORY: PartnerIdukaRef[] = [
  {
    id: 'iduka-1',
    nama: 'PT Inovasi Digital Banjarnegara',
    jurusan: 'PPLG',
    kota: 'Banjarnegara',
    alamat: 'Jl. Dipayuda No. 42, Kutabanjarnegara, Banjarnegara',
    latitude: -7.3976,
    longitude: 109.6967,
    pembimbing: 'Budi Santoso, S.Kom.',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
    jamMulai: '08:00',
    jamSelesai: '16:00',
    ketentuanPkl: 'Wajib hadir 15 menit sebelum jam kerja, berpakaian rapi/seragam jurusan, dan membawa laptop.',
  },
  {
    id: 'iduka-2',
    nama: 'CV Karya Kode Nusantara',
    jurusan: 'PPLG',
    kota: 'Purwokerto',
    alamat: 'Jl. HR Bunyamin No. 18, Purwokerto Utara, Banyumas',
    latitude: -7.4125,
    longitude: 109.2478,
    pembimbing: 'Rina Kusuma, S.T.',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    jamMulai: '08:30',
    jamSelesai: '16:30',
    ketentuanPkl: 'Standup meeting pukul 08:45 WIB, dokumentasi progres harian wajib melalui repositori tim.',
  },
  {
    id: 'iduka-3',
    nama: 'Bengkel Resmi Surya Motor',
    jurusan: 'TKR',
    kota: 'Banjarnegara',
    alamat: 'Jl. Raya Semampir KM 3, Banjarnegara',
    latitude: -7.3921,
    longitude: 109.6712,
    pembimbing: 'Hendra Wijaya',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    jamMulai: '07:30',
    jamSelesai: '15:30',
    ketentuanPkl: 'Wajib memakai wearpack, sepatu safety, dan mengikuti briefing K3LH bengkel pagi hari.',
  },
  {
    id: 'iduka-4',
    nama: 'KSPPS Al-Fatah Mandiri',
    jurusan: 'AKL',
    kota: 'Banjarnegara',
    alamat: 'Jl. Pemuda No. 89, Banjarnegara',
    latitude: -7.3992,
    longitude: 109.6934,
    pembimbing: 'Siti Aminah, S.E.',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
    jamMulai: '08:00',
    jamSelesai: '15:00',
    ketentuanPkl: 'Berpakaian formal/batik sekolah, menjaga kerahasiaan arsip transaksi nasabah.',
  },
];

export function formatTanggalIso(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function deteksiKategoriJurnal(deskripsi: string, pilihan: 'hadir' | 'sakit' | 'izin'): 'hadir' | 'sakit' | 'izin' {
  if (pilihan === 'sakit' || pilihan === 'izin') return pilihan;
  const lower = deskripsi.toLowerCase();
  if (/\bsakit\b/.test(lower) && deskripsi.trim().length < 125) return 'sakit';
  if (/\bizin\b/.test(lower) && deskripsi.trim().length < 125) return 'izin';
  return 'hadir';
}

export function hitungJarakMeter(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export const DEMO_PROFILE: UserProfile = {
  uid: 'demo-siswa-01',
  nama: 'Ahmad Fauzi Pratama',
  kelas: 'XII PPLG 1',
  jurusan: 'PPLG',
  konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
  role: 'siswa',
  idukaNama: 'PT Inovasi Digital Banjarnegara',
  pembimbingNama: 'Budi Santoso, S.Kom.',
  pembimbingUid: 'demo-guru-01',
  pembimbingGuruNama: 'Drs. Wahyu Hidayat',
  hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  jamMulai: '08:00',
  jamSelesai: '16:00',
};

export const DEMO_JURNALS: JurnalEntry[] = [
  {
    id: 'demo-j-1',
    ownerId: 'demo-siswa-01',
    siswaNama: 'Ahmad Fauzi Pratama',
    tanggal: formatTanggalIso(new Date(Date.now() - 86400000 * 2)),
    elemenId: 'cp-pplg-web-app',
    elemenJudul: 'Pengembangan Aplikasi Web & Basis Data (PPLG)',
    deskripsi:
      'Membuat halaman formulir pendaftaran peserta pelatihan menggunakan validasi input sisi klien, menyusun struktur tabel basis data relasional, serta melakukan pengujian alur simpan dan perbarui data bersama pembimbing lapangan.',
    kategori: 'hadir',
    isDraft: false,
    statusValidasi: 'approved',
    komentarGuru: 'Dokumentasi rapi dan sesuai dengan elemen CP pengembangan web.',
    fotoNama: 'kegiatan-coding-hari1.jpg',
  },
  {
    id: 'demo-j-2',
    ownerId: 'demo-siswa-01',
    siswaNama: 'Ahmad Fauzi Pratama',
    tanggal: formatTanggalIso(new Date(Date.now() - 86400000)),
    elemenId: 'cp-internalisasi-softskill',
    elemenJudul: 'Internalisasi dan Penerapan Soft Skills',
    deskripsi:
      'Mengikuti rapat koordinasi pagi bersama tim produk untuk membahas pembagian tugas mingguan, mencatat kebutuhan revisi antarmuka dari klien, dan mendokumentasikan progres pengerjaan di papan tugas tim.',
    kategori: 'hadir',
    isDraft: false,
    statusValidasi: 'pending',
    fotoNama: 'briefing-tim-pagi.jpg',
  },
];

export const DEMO_ABSENSIS: AbsensiEntry[] = [
  {
    id: 'demo-a-1',
    ownerId: 'demo-siswa-01',
    siswaNama: 'Ahmad Fauzi Pratama',
    jurusan: 'PPLG',
    tanggal: formatTanggalIso(new Date(Date.now() - 86400000 * 2)),
    waktuWib: '07:52',
    status: 'hadir',
    keterangan: 'Berangkat PKL tepat waktu di PT Inovasi Digital Banjarnegara.',
    geoLat: -7.3976,
    geoLng: 109.6967,
    geoDistanceM: 18,
    geoVerified: true,
    idukaNama: 'PT Inovasi Digital Banjarnegara',
  },
  {
    id: 'demo-a-2',
    ownerId: 'demo-siswa-01',
    siswaNama: 'Ahmad Fauzi Pratama',
    jurusan: 'PPLG',
    tanggal: formatTanggalIso(new Date(Date.now() - 86400000)),
    waktuWib: '07:56',
    status: 'hadir',
    keterangan: 'Masuk kerja sesuai jadwal pagi di area kantor IDUKA.',
    geoLat: -7.3976,
    geoLng: 109.6967,
    geoDistanceM: 24,
    geoVerified: true,
    idukaNama: 'PT Inovasi Digital Banjarnegara',
  },
];

export const DEMO_PROYEKS: ProyekEntry[] = [
  {
    id: 'demo-p-1',
    ownerId: 'demo-siswa-01',
    judul: 'Sistem Inventaris Gudang Berbasis Web',
    deskripsi: 'Aplikasi pencatatan barang masuk dan keluar lengkap dengan laporan stok bulanan untuk mitra IDUKA.',
    tautan: 'https://github.com/smk-alfatah/inventaris-pkl',
    status: 'submitted',
  },
];

export const DEMO_LOKASIS: LokasiEntry[] = [
  {
    id: 'demo-l-1',
    ownerId: 'demo-siswa-01',
    namaIduka: 'PT Inovasi Digital Banjarnegara',
    pimpinan: 'Ir. Bagus Prakoso',
    kontak: '0812-3456-7890',
    emailIduka: 'halo@inovasidigital.id',
    alamat: 'Jl. Dipayuda No. 42, Kutabanjarnegara, Banjarnegara',
    kota: 'Banjarnegara',
    latitude: -7.3976,
    longitude: 109.6967,
    radiusMeter: 150,
    jurusan: 'PPLG',
    pembimbingLapangan: 'Budi Santoso, S.Kom.',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
    jamMulai: '08:00',
    jamSelesai: '16:00',
    ketentuanPkl: 'Wajib hadir 15 menit sebelum jam kerja, berpakaian rapi/seragam jurusan, dan membawa laptop.',
  },
];

export const DEMO_NILAIS: NilaiEntry[] = [
  {
    id: 'demo-n-1',
    ownerId: 'demo-siswa-01',
    elemenJudul: 'Internalisasi dan Penerapan Soft Skills',
    skor: 92,
    predikat: 'Sangat Baik (A)',
    catatan: 'Disiplin kehadiran dan komunikasi kerja tim sangat baik.',
    penilaiNama: 'Budi Santoso, S.Kom.',
  },
  {
    id: 'demo-n-2',
    ownerId: 'demo-siswa-01',
    elemenJudul: 'Penerapan Hard Skills',
    skor: 88,
    predikat: 'Sangat Baik (A)',
    catatan: 'Mampu menyelesaikan tugas sesuai standar POS perusahaan.',
    penilaiNama: 'Budi Santoso, S.Kom.',
  },
  {
    id: 'demo-n-3',
    ownerId: 'demo-siswa-01',
    elemenJudul: 'Peningkatan dan Pengembangan Hard Skills',
    skor: 86,
    predikat: 'Baik (B+)',
    catatan: 'Cepat beradaptasi dengan alur kerja dan teknologi baru.',
    penilaiNama: 'Budi Santoso, S.Kom.',
  },
];
