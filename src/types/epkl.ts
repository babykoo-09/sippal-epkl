export type JurusanCode = 'PPLG' | 'TKR' | 'AKL';
export type UserRole = 'siswa' | 'guru' | 'instansi' | 'admin';
export type JurnalKategori = 'hadir' | 'sakit' | 'izin' | 'alpa';
export type AbsensiStatus = 'hadir' | 'sakit' | 'izin' | 'alpa';
export type JurnalStatus = 'pending' | 'approved' | 'rejected';
export type ProyekStatus = 'draft' | 'submitted' | 'reviewed';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  nama: string;
  kelas?: string;
  jurusan: JurusanCode;
  konsentrasi?: string;
  role: UserRole;
  statusAkun?: 'active' | 'inactive';
  idukaNama?: string;
  idukaStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  pembimbingNama?: string;
  pembimbingUid?: string;
  pembimbingGuruNama?: string;
  hariPkl?: string[];
  jamMulai?: string;
  jamSelesai?: string;
  avatarUrl?: string;
  activatedInviteCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  telepon?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JurnalEntry {
  id: string;
  ownerId: string;
  siswaNama: string;
  jurusan?: JurusanCode;
  tanggal: string;
  elemenId: string;
  elemenJudul: string;
  deskripsi: string;
  kategori: JurnalKategori;
  isDraft: boolean;
  statusValidasi: JurnalStatus;
  komentarGuru?: string;
  fotoNama?: string;
  fotoUrl?: string;
  geoLat?: number;
  geoLng?: number;
  geoDistanceM?: number;
  geoVerified?: boolean;
  autoAlpa?: boolean;
  ttdGuruNama?: string;
  ttdGuruDataUrl?: string;
  ttdGuruTanggal?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AbsensiEntry {
  id: string;
  ownerId: string;
  siswaNama: string;
  jurusan?: JurusanCode;
  tanggal: string;
  waktuWib?: string;
  status: AbsensiStatus;
  keterangan: string;
  suratKeteranganNama?: string;
  suratKeteranganUrl?: string;
  tanpaSurat?: boolean;
  geoLat?: number;
  geoLng?: number;
  geoDistanceM?: number;
  geoVerified?: boolean;
  idukaNama?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProyekEntry {
  id: string;
  ownerId: string;
  judul: string;
  deskripsi: string;
  tautan?: string;
  status: ProyekStatus;
  nilai?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LokasiEntry {
  id: string;
  ownerId: string;
  siswaNama?: string;
  namaIduka: string;
  pimpinan?: string;
  kontak?: string;
  emailIduka?: string;
  alamat: string;
  kota?: string;
  latitude?: number;
  longitude?: number;
  radiusMeter?: number;
  jurusan: JurusanCode;
  pembimbingLapangan?: string;
  hariPkl?: string[];
  jamMulai?: string;
  jamSelesai?: string;
  ketentuanPkl?: string;
  approvalStatus?: ApprovalStatus;
  catatanKaprog?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NilaiEntry {
  id: string;
  ownerId: string;
  siswaNama?: string;
  elemenJudul: string;
  skor: number;
  predikat: string;
  catatan?: string;
  penilaiNama?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InviteCode {
  id: string;
  code: string;
  targetRole: 'guru' | 'instansi';
  jurusan: JurusanCode;
  label?: string;
  used: boolean;
  usedBy?: string;
  createdBy: string;
  createdAt?: unknown;
  usedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  targetUid: string;
  title: string;
  message: string;
  type: 'reminder' | 'validation' | 'approval' | 'system';
  read: boolean;
  createdAt?: unknown;
}

export interface WebPhotoItem {
  id: string;
  judul: string;
  keterangan?: string;
  url: string;
  tampilDiLanding?: boolean;
  createdAt?: string;
}

export interface WebSettings {
  namaSekolah?: string;
  tahunAjaran?: string;
  pengumuman?: string;
  izinkanRegistrasi?: boolean;
  logoUrl?: string;
  heroImageUrl?: string;
  feature1ImageUrl?: string;
  feature2ImageUrl?: string;
  feature3ImageUrl?: string;
  tampilkanFotoHero?: boolean;
  tampilkanGaleriLanding?: boolean;
  hiddenJurnalPhotoIds?: string[];
  customGaleriWeb?: WebPhotoItem[];
}

export interface MasterCatalog {
  id: string;
  kelasList?: string[];
  idukaPartners?: PartnerIdukaRef[];
  webSettings?: WebSettings;
  updatedAt?: unknown;
}

export interface ElemenCPItem {
  id: string;
  jurusan: JurusanCode | 'UMUM';
  elemen: string;
  cp: string;
  tujuan: string;
}

export interface PartnerIdukaRef {
  id: string;
  nama: string;
  jurusan: JurusanCode;
  kota: string;
  alamat: string;
  latitude: number;
  longitude: number;
  pembimbing: string;
  hariPkl?: string[];
  jamMulai?: string;
  jamSelesai?: string;
  ketentuanPkl?: string;
}

export interface ServerClockInfo {
  wibDate: string;
  wibTime: string;
  hourWib: number;
  minuteWib: number;
  dayNameWib: string;
  isAfterCutoff18: boolean;
  isReminder16: boolean;
  signature?: string;
}

export type AppRoute =
  | 'dashboard'
  | 'absensi'
  | 'jurnal'
  | 'jurnal-tambah'
  | 'riwayat'
  | 'location'
  | 'keamanan'
  | 'nilai'
  | 'validasi'
  | 'observasi'
  | 'galeri'
  | 'koordinator'
  | 'privacy'
  | 'terms'
  | 'cookedby';
