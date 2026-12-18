import type { AbsensiEntry, AppRoute, JurnalEntry, UserProfile, UserRole } from '../types/epkl';

export const ROLE_LABELS: Record<UserRole, string> = {
  siswa: 'Siswa PKL',
  guru: 'Guru Pembimbing',
  instansi: 'Pembimbing IDUKA',
  admin: 'Admin / Koordinator PKL',
};

export const ROLE_CODE_ALIAS: Record<UserRole, string> = {
  siswa: 'siswa',
  guru: 'guru_pembimbing',
  instansi: 'pembimbing_iduka',
  admin: 'admin_koordinator',
};

export type Permission =
  | 'jurnal:create'
  | 'jurnal:edit_own'
  | 'jurnal:validate'
  | 'jurnal:validate_bulk'
  | 'jurnal:observe'
  | 'lokasi:view_assigned'
  | 'lokasi:manage_geofence'
  | 'lokasi:approve'
  | 'nilai:view_own'
  | 'nilai:input'
  | 'proyek:manage_own'
  | 'siswa:filter_bimbingan'
  | 'admin:master_data'
  | 'admin:plotting'
  | 'admin:invite_codes'
  | 'admin:export_rekap';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  siswa: [
    'jurnal:create',
    'jurnal:edit_own',
    'lokasi:view_assigned',
    'nilai:view_own',
    'proyek:manage_own',
  ],
  guru: [
    'jurnal:validate',
    'jurnal:validate_bulk',
    'lokasi:view_assigned',
    'lokasi:manage_geofence',
    'siswa:filter_bimbingan',
  ],
  instansi: [
    'jurnal:observe',
    'lokasi:view_assigned',
    'nilai:input',
    'siswa:filter_bimbingan',
  ],
  admin: [
    'lokasi:view_assigned',
    'lokasi:manage_geofence',
    'lokasi:approve',
    'siswa:filter_bimbingan',
    'admin:master_data',
    'admin:plotting',
    'admin:invite_codes',
    'admin:export_rekap',
  ],
};

export function hasPermission(
  role: UserRole | null | undefined,
  permission: Permission
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function isStaffRole(role: UserRole | null | undefined): boolean {
  return role === 'guru' || role === 'instansi' || role === 'admin';
}

export function getRoleFromPath(pathname: string): UserRole | null {
  const seg = pathname.replace(/^\/+/, '').split('/')[0]?.toLowerCase();
  if (seg === 'siswa') return 'siswa';
  if (seg === 'guru') return 'guru';
  if (seg === 'instansi') return 'instansi';
  if (seg === 'admin') return 'admin';
  return null;
}

export function getPortalPath(role: UserRole): string {
  return `/${role}`;
}

export function canAccessRoute(
  role: UserRole | null | undefined,
  route: AppRoute
): boolean {
  if (!role) return false;
  if (route === 'privacy' || route === 'terms' || route === 'cookedby') return true;

  switch (route) {
    case 'dashboard':
    case 'location':
    case 'keamanan':
      return true;
    case 'absensi':
    case 'jurnal':
    case 'jurnal-tambah':
    case 'riwayat':
      return role === 'siswa';
    case 'validasi':
      return role === 'guru';
    case 'observasi':
      return role === 'instansi';
    case 'galeri':
      return role === 'guru' || role === 'admin';
    case 'nilai':
      return false;
    case 'koordinator':
      return role === 'admin';
    default:
      return false;
  }
}

export function canModifyJurnal(
  jurnal: JurnalEntry,
  actor: UserProfile | null | undefined
): boolean {
  if (!actor) return false;
  if (actor.role === 'siswa') {
    return jurnal.ownerId === actor.uid && jurnal.statusValidasi !== 'approved';
  }
  return false;
}

/**
 * Memfilter daftar siswa berdasarkan cakupan pembimbingan peran:
 * - Pembimbing IDUKA (instansi): STRICT hanya siswa yang ditempatkan di idukaNama miliknya.
 * - Guru Pembimbing (guru): STRICT hanya siswa yang memiliki pembimbingUid == actor.uid (1 siswa 1 guru pembimbing).
 * - Admin: semua siswa PKL.
 */
export function filterStudentsByScope(
  students: UserProfile[],
  actor: UserProfile | null | undefined
): UserProfile[] {
  const onlyStudents = students.filter((u) => u.role === 'siswa');
  if (!actor) return [];
  if (actor.role === 'instansi') {
    const instansiName = (actor.idukaNama || '').trim().toLowerCase();
    if (!instansiName) return [];
    return onlyStudents.filter(
      (s) => (s.idukaNama || '').trim().toLowerCase() === instansiName
    );
  }
  if (actor.role === 'guru') {
    const guruName = (actor.nama || '').trim().toLowerCase();
    return onlyStudents.filter((s) => {
      if (s.pembimbingUid) {
        return s.pembimbingUid === actor.uid;
      }
      if (s.pembimbingGuruNama && guruName) {
        return s.pembimbingGuruNama.trim().toLowerCase() === guruName;
      }
      return false;
    });
  }
  return onlyStudents;
}

/**
 * Memfilter daftar jurnal agar Guru Pembimbing & Instansi hanya melihat jurnal siswa bimbingannya.
 */
export function filterJurnalsByScope(
  jurnals: JurnalEntry[],
  students: UserProfile[],
  actor: UserProfile | null | undefined
): JurnalEntry[] {
  if (!actor) return [];
  if (actor.role === 'siswa') {
    return jurnals.filter((j) => j.ownerId === actor.uid);
  }
  if (actor.role === 'instansi' || actor.role === 'guru') {
    const scopedStudentIds = new Set(
      filterStudentsByScope(students, actor).map((s) => s.uid)
    );
    return jurnals.filter((j) => scopedStudentIds.has(j.ownerId));
  }
  return jurnals;
}

/**
 * Memfilter daftar absensi agar Guru Pembimbing & Instansi hanya melihat absensi siswa bimbingannya.
 */
export function filterAbsensisByScope(
  absensis: AbsensiEntry[],
  students: UserProfile[],
  actor: UserProfile | null | undefined
): AbsensiEntry[] {
  if (!actor) return [];
  if (actor.role === 'siswa') {
    return absensis.filter((a) => a.ownerId === actor.uid);
  }
  if (actor.role === 'instansi' || actor.role === 'guru') {
    const scopedStudentIds = new Set(
      filterStudentsByScope(students, actor).map((s) => s.uid)
    );
    return absensis.filter((a) => scopedStudentIds.has(a.ownerId));
  }
  return absensis;
}
