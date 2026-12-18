import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  DEMO_ABSENSIS,
  DEMO_JURNALS,
  DEMO_LOKASIS,
  DEMO_NILAIS,
  DEMO_PROFILE,
  DEMO_PROYEKS,
  formatTanggalIso,
  KONSENTRASI_BY_JURUSAN,
} from '../data/epklReference';
import type {
  AbsensiEntry,
  AbsensiStatus,
  ApprovalStatus,
  InviteCode,
  JurnalEntry,
  JurusanCode,
  LokasiEntry,
  MasterCatalog,
  NilaiEntry,
  NotificationItem,
  ProyekEntry,
  ServerClockInfo,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  WebSettings,
} from '../types/epkl';
import {
  getOfflineDrafts,
  removeOfflineDraft,
  saveOfflineDraft,
  type OfflineJurnalDraft,
} from '../utils/offlineDrafts';

export interface RegisterPayload {
  nama: string;
  email: string;
  password: string;
  kelas: string;
  jurusan: JurusanCode;
  telepon?: string;
}

export const DEFAULT_WEB_SETTINGS: WebSettings = {
  namaSekolah: 'SMK Al-Fatah Banjarnegara',
  tahunAjaran: '2025/2026',
  pengumuman: '',
  izinkanRegistrasi: true,
  logoUrl: '/logo-smk-alfatah.png',
  heroImageUrl: '/src/assets/images/hero_sekolah_pkl_1797487381801.jpg',
  feature1ImageUrl: '/src/assets/images/feature_sekolah_jurnal_1797487383479.jpg',
  feature2ImageUrl: '/src/assets/images/feature_sekolah_bengkel_1797487380769.jpg',
  feature3ImageUrl: '/src/assets/images/feature_sekolah_evaluasi_1797487383469.jpg',
  tampilkanFotoHero: true,
  tampilkanGaleriLanding: true,
  hiddenJurnalPhotoIds: [],
  customGaleriWeb: [],
};

const WEB_SETTINGS_STORAGE_KEY = 'epkl-web-settings-v1';

const LEGACY_IMAGE_REPLACEMENTS: Record<string, string> = {
  '/src/assets/images/hero_botanical_pkl_1797485021285.jpg':
    DEFAULT_WEB_SETTINGS.heroImageUrl!,
  '/src/assets/images/feature_jurnal_flora_1797485025916.jpg':
    DEFAULT_WEB_SETTINGS.feature1ImageUrl!,
  '/src/assets/images/feature_geofence_river_1797485022891.jpg':
    DEFAULT_WEB_SETTINGS.feature2ImageUrl!,
  '/src/assets/images/feature_craft_sustainability_1797485026043.jpg':
    DEFAULT_WEB_SETTINGS.feature3ImageUrl!,
  '/src/assets/images/hero_plex_system_1797486484600.jpg':
    DEFAULT_WEB_SETTINGS.heroImageUrl!,
  '/src/assets/images/feature_plex_jurnal_1797486485074.jpg':
    DEFAULT_WEB_SETTINGS.feature1ImageUrl!,
  '/src/assets/images/feature_plex_geofence_1797486484740.jpg':
    DEFAULT_WEB_SETTINGS.feature2ImageUrl!,
  '/src/assets/images/feature_plex_evaluasi_1797486483999.jpg':
    DEFAULT_WEB_SETTINGS.feature3ImageUrl!,
};

function migrateLegacyImage(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  return LEGACY_IMAGE_REPLACEMENTS[url] || url;
}

function readCachedWebSettings(): WebSettings {
  try {
    const raw = localStorage.getItem(WEB_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_WEB_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WebSettings>;
    return {
      ...DEFAULT_WEB_SETTINGS,
      ...parsed,
      heroImageUrl: migrateLegacyImage(parsed.heroImageUrl, DEFAULT_WEB_SETTINGS.heroImageUrl!),
      feature1ImageUrl: migrateLegacyImage(
        parsed.feature1ImageUrl,
        DEFAULT_WEB_SETTINGS.feature1ImageUrl!
      ),
      feature2ImageUrl: migrateLegacyImage(
        parsed.feature2ImageUrl,
        DEFAULT_WEB_SETTINGS.feature2ImageUrl!
      ),
      feature3ImageUrl: migrateLegacyImage(
        parsed.feature3ImageUrl,
        DEFAULT_WEB_SETTINGS.feature3ImageUrl!
      ),
    };
  } catch {
    return DEFAULT_WEB_SETTINGS;
  }
}

interface EpklContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  isDemoMode: boolean;
  isOnline: boolean;
  serverClock: ServerClockInfo | null;
  refreshServerClock: () => Promise<ServerClockInfo | null>;
  webSettings: WebSettings;
  saveWebSettings: (settings: WebSettings) => Promise<void>;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  jurnals: JurnalEntry[];
  absensis: AbsensiEntry[];
  staffJurnals: JurnalEntry[];
  staffAbsensis: AbsensiEntry[];
  staffUsers: UserProfile[];
  staffLokasis: LokasiEntry[];
  staffNilais: NilaiEntry[];
  inviteCodes: InviteCode[];
  notifications: NotificationItem[];
  offlineDrafts: OfflineJurnalDraft[];
  proyeks: ProyekEntry[];
  lokasis: LokasiEntry[];
  nilais: NilaiEntry[];
  mentorSignatureDataUrl: string;
  setMentorSignatureDataUrl: (val: string) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  enterDemoMode: (role?: UserRole) => void;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  updateUserProfile: (patch: Partial<UserProfile>, privatePatch?: { telepon?: string }) => Promise<void>;
  saveJurnal: (
    data: Omit<JurnalEntry, 'id' | 'ownerId' | 'siswaNama' | 'statusValidasi' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  submitAbsensi: (data: {
    tanggal: string;
    status: AbsensiStatus;
    keterangan: string;
    suratKeteranganNama?: string;
    suratKeteranganUrl?: string;
    geoLat?: number;
    geoLng?: number;
    geoDistanceM?: number;
    geoVerified?: boolean;
  }) => Promise<{ finalStatus: AbsensiStatus; reason?: 'tanpa_surat' }>;
  saveOfflineJurnal: (draft: Omit<OfflineJurnalDraft, 'savedAt'>) => Promise<void>;
  syncOfflineDrafts: () => Promise<number>;
  deleteJurnal: (id: string) => Promise<void>;
  validateJurnal: (
    id: string,
    status: 'approved' | 'rejected',
    komentar: string,
    signatureDataUrl?: string
  ) => Promise<void>;
  bulkValidateJurnals: (
    ids: string[],
    status: 'approved' | 'rejected',
    komentar: string,
    signatureDataUrl?: string
  ) => Promise<void>;
  signJurnal: (id: string, signatureDataUrl: string) => Promise<void>;
  bulkSignJurnals: (ids: string[], signatureDataUrl: string) => Promise<void>;
  saveObservasiJurnal: (id: string, catatan: string) => Promise<void>;
  runAutoAlpaSweep: () => Promise<number>;
  saveProyek: (
    data: Omit<ProyekEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteProyek: (id: string) => Promise<void>;
  saveLokasi: (
    data: Omit<LokasiEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { targetOwnerId?: string },
    existingId?: string
  ) => Promise<void>;
  approveLokasi: (id: string, status: ApprovalStatus, catatan: string) => Promise<void>;
  saveInstansiKetentuan: (data: {
    namaIduka: string;
    alamat: string;
    pembimbingLapangan?: string;
    hariPkl: string[];
    jamMulai: string;
    jamSelesai: string;
    ketentuanPkl?: string;
  }) => Promise<void>;
  deleteLokasi: (id: string) => Promise<void>;
  saveNilai: (data: {
    ownerId: string;
    siswaNama: string;
    elemenJudul: string;
    skor: number;
    predikat: string;
    catatan?: string;
  }) => Promise<void>;
  createInviteCode: (payload: { targetRole: 'guru' | 'instansi'; jurusan: JurusanCode; label: string }) => Promise<string>;
  redeemInviteCode: (code: string) => Promise<void>;
  adminUpdateUser: (uid: string, patch: Partial<UserProfile>) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const EpklContext = createContext<EpklContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

const DEMO_USERS_LIST: UserProfile[] = [
  DEMO_PROFILE,
  {
    uid: 'demo-siswa-04',
    nama: 'Nadia Putri Lestari',
    kelas: 'XII PPLG 2',
    jurusan: 'PPLG',
    konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
    role: 'siswa',
    statusAkun: 'active',
    idukaNama: 'PT Inovasi Digital Banjarnegara',
    idukaStatus: 'approved',
    pembimbingNama: 'Budi Santoso, S.Kom.',
    pembimbingUid: 'demo-guru-01',
    pembimbingGuruNama: 'Drs. Wahyu Hidayat',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    jamMulai: '08:00',
    jamSelesai: '16:00',
  },
  {
    uid: 'demo-siswa-02',
    nama: 'Siti Rahmawati',
    kelas: 'XII TKR 1',
    jurusan: 'TKR',
    konsentrasi: KONSENTRASI_BY_JURUSAN.TKR,
    role: 'siswa',
    statusAkun: 'active',
    idukaNama: 'Bengkel Resmi Surya Motor',
    idukaStatus: 'approved',
    pembimbingNama: 'Hendra Wijaya',
    pembimbingUid: 'demo-guru-02',
    pembimbingGuruNama: 'Ir. Hendra Kusuma',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    jamMulai: '08:00',
    jamSelesai: '16:00',
  },
  {
    uid: 'demo-siswa-03',
    nama: 'Bagas Maulana',
    kelas: 'XII AKL 2',
    jurusan: 'AKL',
    konsentrasi: KONSENTRASI_BY_JURUSAN.AKL,
    role: 'siswa',
    statusAkun: 'active',
    idukaNama: 'KSPPS Al-Fatah Mandiri',
    idukaStatus: 'pending',
    pembimbingNama: 'Siti Aminah, S.E.',
    pembimbingUid: 'demo-guru-02',
    pembimbingGuruNama: 'Ir. Hendra Kusuma',
    hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
    jamMulai: '08:00',
    jamSelesai: '15:30',
  },
  {
    uid: 'demo-guru-01',
    nama: 'Drs. Wahyu Hidayat',
    kelas: 'Guru Pembimbing PPLG',
    jurusan: 'PPLG',
    konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
    role: 'guru',
    statusAkun: 'active',
  },
  {
    uid: 'demo-guru-02',
    nama: 'Ir. Hendra Kusuma',
    kelas: 'Guru Pembimbing TKR & AKL',
    jurusan: 'TKR',
    konsentrasi: KONSENTRASI_BY_JURUSAN.TKR,
    role: 'guru',
    statusAkun: 'active',
  },
  {
    uid: 'demo-instansi-01',
    nama: 'Budi Santoso, S.Kom.',
    kelas: 'Pembimbing IDUKA',
    jurusan: 'PPLG',
    konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
    role: 'instansi',
    statusAkun: 'active',
    idukaNama: 'PT Inovasi Digital Banjarnegara',
  },
];

export function EpklProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const isRegisteringRef = useRef(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [serverClock, setServerClock] = useState<ServerClockInfo | null>(null);
  const [webSettings, setWebSettings] = useState<WebSettings>(() => readCachedWebSettings());

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [jurnals, setJurnals] = useState<JurnalEntry[]>([]);
  const [absensis, setAbsensis] = useState<AbsensiEntry[]>([]);
  const [proyeks, setProyeks] = useState<ProyekEntry[]>([]);
  const [lokasis, setLokasis] = useState<LokasiEntry[]>([]);
  const [nilais, setNilais] = useState<NilaiEntry[]>([]);

  // Staff / Admin collections
  const [staffJurnals, setStaffJurnals] = useState<JurnalEntry[]>([]);
  const [staffAbsensis, setStaffAbsensis] = useState<AbsensiEntry[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);
  const [staffLokasis, setStaffLokasis] = useState<LokasiEntry[]>([]);
  const [staffNilais, setStaffNilais] = useState<NilaiEntry[]>([]);
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineJurnalDraft[]>([]);
  const [mentorSignatureDataUrl, setMentorSignatureDataUrlState] = useState(() => {
    try {
      return localStorage.getItem('epkl-mentor-ttd') || '';
    } catch {
      return '';
    }
  });

  const setMentorSignatureDataUrl = useCallback((val: string) => {
    setMentorSignatureDataUrlState(val);
    try {
      if (val) localStorage.setItem('epkl-mentor-ttd', val);
      else localStorage.removeItem('epkl-mentor-ttd');
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('epkl-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshServerClock = useCallback(async (): Promise<ServerClockInfo | null> => {
    try {
      const res = await fetch('/api/server-time');
      if (!res.ok) return null;
      const data = (await res.json()) as ServerClockInfo;
      setServerClock(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshServerClock();
    const id = setInterval(() => {
      void refreshServerClock();
    }, 60_000);
    return () => clearInterval(id);
  }, [refreshServerClock]);

  useEffect(() => {
    const loadDrafts = async () => {
      const list = await getOfflineDrafts();
      setOfflineDrafts(list);
    };
    void loadDrafts();

    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsDemoMode(false);
        if (isRegisteringRef.current) {
          setAuthReady(true);
          return;
        }
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists() && !isRegisteringRef.current) {
            const defaultProfile: UserProfile = {
              uid: user.uid,
              nama: (user.displayName || user.email?.split('@')[0] || 'Peserta PKL').slice(0, 100),
              kelas: 'XII PPLG 1',
              jurusan: 'PPLG',
              konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
              role: 'siswa',
              statusAkun: 'active',
              idukaStatus: 'none',
              hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
              jamMulai: '08:00',
              jamSelesai: '16:00',
            };
            const batch = writeBatch(db);
            batch.set(userRef, {
              ...defaultProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
              uid: user.uid,
              email: (user.email || 'peserta@epkl.local').slice(0, 160),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
            setProfile(defaultProfile);
          } else {
            setProfile(snap.data() as UserProfile);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      } else {
        setProfile((prev) => (isDemoMode ? prev : null));
        setPrivateInfo(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [isDemoMode]);

  const isAdminUser = Boolean(
    profile?.role === 'admin' ||
      (firebaseUser?.emailVerified && firebaseUser?.email === 'kynasihalya@gmail.com')
  );
  const isStaffOrAdmin = Boolean(
    isAdminUser || profile?.role === 'guru' || profile?.role === 'instansi'
  );

  // Attach user-scoped Firestore listeners
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as UserProfile);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'info'),
      (snap) => {
        if (snap.exists()) setPrivateInfo(snap.data() as UserPrivateInfo);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/info`)
    );

    const qJurnal = query(
      collection(db, 'jurnals'),
      where('ownerId', '==', uid),
      orderBy('tanggal', 'desc'),
      limit(50)
    );
    const unsubJurnal = onSnapshot(
      qJurnal,
      (snap) => {
        setJurnals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JurnalEntry, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'jurnals')
    );

    const qAbsensi = query(
      collection(db, 'absensis'),
      where('ownerId', '==', uid),
      orderBy('tanggal', 'desc'),
      limit(60)
    );
    const unsubAbsensi = onSnapshot(
      qAbsensi,
      (snap) => {
        setAbsensis(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AbsensiEntry, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'absensis')
    );

    const qProyek = query(collection(db, 'proyeks'), where('ownerId', '==', uid), limit(50));
    const unsubProyek = onSnapshot(
      qProyek,
      (snap) => {
        setProyeks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProyekEntry, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'proyeks')
    );

    const qLokasi = query(collection(db, 'lokasis'), where('ownerId', '==', uid), limit(25));
    const unsubLokasi = onSnapshot(
      qLokasi,
      (snap) => {
        setLokasis(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LokasiEntry, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lokasis')
    );

    const qNilai = query(collection(db, 'nilais'), where('ownerId', '==', uid), limit(25));
    const unsubNilai = onSnapshot(
      qNilai,
      (snap) => {
        setNilais(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NilaiEntry, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'nilais')
    );

    const qNotif = query(
      collection(db, 'notifications'),
      where('targetUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubNotif = onSnapshot(
      qNotif,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const unsubCatalog = onSnapshot(
      doc(db, 'masterData', 'catalog'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as MasterCatalog;
          if (data.webSettings) {
            setWebSettings({
              ...DEFAULT_WEB_SETTINGS,
              ...data.webSettings,
            });
          }
        }
      },
      () => {
        // catalog might not exist yet on first run
      }
    );

    return () => {
      unsubProfile();
      unsubPrivate();
      unsubJurnal();
      unsubAbsensi();
      unsubProyek();
      unsubLokasi();
      unsubNilai();
      unsubNotif();
      unsubCatalog();
    };
  }, [authReady, firebaseUser?.uid]);

  // Attach Staff / Admin Firestore listeners when role allows
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !isStaffOrAdmin) return;

    const unsubStaffUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        setStaffUsers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubStaffJurnals = onSnapshot(
      query(collection(db, 'jurnals'), orderBy('tanggal', 'desc'), limit(100)),
      (snap) => {
        setStaffJurnals(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JurnalEntry, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'jurnals')
    );

    const unsubStaffAbsensis = onSnapshot(
      query(collection(db, 'absensis'), orderBy('tanggal', 'desc'), limit(120)),
      (snap) => {
        setStaffAbsensis(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AbsensiEntry, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'absensis')
    );

    const unsubStaffLokasis = onSnapshot(
      query(collection(db, 'lokasis'), limit(100)),
      (snap) => {
        setStaffLokasis(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LokasiEntry, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lokasis')
    );

    const unsubStaffNilais = onSnapshot(
      query(collection(db, 'nilais'), limit(100)),
      (snap) => {
        setStaffNilais(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NilaiEntry, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'nilais')
    );

    let unsubInvites = () => {};
    if (isAdminUser) {
      unsubInvites = onSnapshot(
        query(collection(db, 'inviteCodes'), limit(50)),
        (snap) => {
          setInviteCodes(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InviteCode, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'inviteCodes')
      );
    }

    return () => {
      unsubStaffUsers();
      unsubStaffJurnals();
      unsubStaffAbsensis();
      unsubStaffLokasis();
      unsubStaffNilais();
      unsubInvites();
    };
  }, [authReady, firebaseUser?.uid, isStaffOrAdmin, isAdminUser]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(async (payload: RegisterPayload) => {
    const cleanNama = payload.nama.trim().slice(0, 100);
    const cleanEmail = payload.email.trim().slice(0, 160);
    const cleanKelas = payload.kelas.trim().slice(0, 40);
    const cleanTelepon = (payload.telepon || '').trim().slice(0, 30);

    isRegisteringRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, payload.password);
      await updateProfile(cred.user, { displayName: cleanNama });
      sendEmailVerification(cred.user).catch(() => {});

      const newProfile: UserProfile = {
        uid: cred.user.uid,
        nama: cleanNama,
        kelas: cleanKelas || `XII ${payload.jurusan} 1`,
        jurusan: payload.jurusan,
        konsentrasi: KONSENTRASI_BY_JURUSAN[payload.jurusan],
        role: 'siswa',
        statusAkun: 'active',
        idukaStatus: 'none',
        hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
        jamMulai: '08:00',
        jamSelesai: '16:00',
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', cred.user.uid), {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const privPayload: Record<string, unknown> = {
          uid: cred.user.uid,
          email: cleanEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanTelepon) privPayload.telepon = cleanTelepon;
        batch.set(doc(db, 'users', cred.user.uid, 'private', 'info'), privPayload);
        await batch.commit();
        setProfile(newProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${cred.user.uid}`);
      }
    } finally {
      isRegisteringRef.current = false;
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const enterDemoMode = useCallback((role: UserRole = 'siswa') => {
    setIsDemoMode(true);

    const roleProfiles: Record<UserRole, { profile: UserProfile; email: string }> = {
      siswa: {
        profile: DEMO_PROFILE,
        email: 'ahmad.fauzi@smkalfatah.sch.id',
      },
      guru: {
        profile: {
          uid: 'demo-guru-01',
          nama: 'Drs. Wahyu Hidayat',
          kelas: 'Guru Pembimbing PPLG',
          jurusan: 'PPLG',
          konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
          role: 'guru',
          statusAkun: 'active',
        },
        email: 'wahyu.hidayat@smkalfatah.sch.id',
      },
      instansi: {
        profile: {
          uid: 'demo-instansi-01',
          nama: 'Budi Santoso, S.Kom.',
          kelas: 'Pembimbing Lapangan',
          jurusan: 'PPLG',
          konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
          role: 'instansi',
          statusAkun: 'active',
          idukaNama: 'PT Inovasi Digital Banjarnegara',
        },
        email: 'budi.santoso@inovasidigital.id',
      },
      admin: {
        profile: {
          uid: 'demo-admin-01',
          nama: 'Koordinator PKL SMK Al-Fatah',
          kelas: 'Admin & Pengelola Web',
          jurusan: 'PPLG',
          konsentrasi: KONSENTRASI_BY_JURUSAN.PPLG,
          role: 'admin',
          statusAkun: 'active',
        },
        email: 'koordinator.pkl@smkalfatah.sch.id',
      },
    };

    const chosen = roleProfiles[role];
    setProfile(chosen.profile);
    setPrivateInfo({ uid: chosen.profile.uid, email: chosen.email });
    setJurnals(DEMO_JURNALS);
    setAbsensis(DEMO_ABSENSIS);
    setProyeks(DEMO_PROYEKS);
    setLokasis(DEMO_LOKASIS.map((l) => ({ ...l, approvalStatus: 'approved', siswaNama: DEMO_PROFILE.nama })));
    setNilais(DEMO_NILAIS.map((n) => ({ ...n, siswaNama: DEMO_PROFILE.nama })));

    setStaffUsers(DEMO_USERS_LIST);
    setStaffAbsensis([
      ...DEMO_ABSENSIS,
      {
        id: 'demo-a-4',
        ownerId: 'demo-siswa-04',
        siswaNama: 'Nadia Putri Lestari',
        jurusan: 'PPLG',
        tanggal: formatTanggalIso(),
        waktuWib: '07:54',
        status: 'hadir',
        keterangan: 'Berangkat PKL dan berada di area kantor IDUKA.',
        geoLat: -7.3976,
        geoLng: 109.6967,
        geoDistanceM: 28,
        geoVerified: true,
        idukaNama: 'PT Inovasi Digital Banjarnegara',
      },
      {
        id: 'demo-a-3',
        ownerId: 'demo-siswa-02',
        siswaNama: 'Siti Rahmawati',
        jurusan: 'TKR',
        tanggal: formatTanggalIso(),
        waktuWib: '07:45',
        status: 'hadir',
        keterangan: 'Berangkat praktik bengkel sesuai jadwal pagi.',
        geoLat: -7.3921,
        geoLng: 109.6712,
        geoDistanceM: 42,
        geoVerified: true,
        idukaNama: 'Bengkel Resmi Surya Motor',
      },
    ]);
    setStaffJurnals([
      ...DEMO_JURNALS.map((j) => ({ ...j, jurusan: 'PPLG' as JurusanCode })),
      {
        id: 'demo-j-4',
        ownerId: 'demo-siswa-04',
        siswaNama: 'Nadia Putri Lestari',
        jurusan: 'PPLG',
        tanggal: new Date().toISOString().slice(0, 10),
        elemenId: 'cp-pplg-web-app',
        elemenJudul: 'Pengembangan Aplikasi Web & Basis Data (PPLG)',
        deskripsi:
          'Menerapkan desain komponen halaman produk serta menghubungkan endpoint daftar transaksi dengan basis data lokal bersama pembimbing industri.',
        kategori: 'hadir',
        isDraft: false,
        statusValidasi: 'pending',
        geoVerified: true,
        geoDistanceM: 28,
      },
      {
        id: 'demo-j-3',
        ownerId: 'demo-siswa-02',
        siswaNama: 'Siti Rahmawati',
        jurusan: 'TKR',
        tanggal: new Date().toISOString().slice(0, 10),
        elemenId: 'cp-tkr-servis-mesin',
        elemenJudul: 'Perawatan & Perbaikan Kendaraan Ringan (TKR)',
        deskripsi:
          'Melakukan servis berkala 20.000 km pada unit kendaraan pelanggan, memeriksa sistem pengereman depan-belakang, serta penggantian oli mesin sesuai prosedur bengkel.',
        kategori: 'hadir',
        isDraft: false,
        statusValidasi: 'pending',
        geoVerified: true,
        geoDistanceM: 42,
      },
    ]);
    setStaffLokasis([
      { ...DEMO_LOKASIS[0], siswaNama: 'Ahmad Fauzi Pratama', approvalStatus: 'approved' },
      {
        id: 'demo-l-3',
        ownerId: 'demo-siswa-02',
        siswaNama: 'Siti Rahmawati',
        namaIduka: 'Bengkel Resmi Surya Motor',
        alamat: 'Jl. Raya Semampir KM 3, Banjarnegara',
        kota: 'Banjarnegara',
        latitude: -7.3921,
        longitude: 109.6712,
        radiusMeter: 150,
        jurusan: 'TKR',
        pembimbingLapangan: 'Hendra Wijaya',
        hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
        jamMulai: '07:30',
        jamSelesai: '15:30',
        ketentuanPkl: 'Wajib memakai wearpack, sepatu safety, dan mengikuti briefing K3LH pagi hari.',
        approvalStatus: 'approved',
      },
      {
        id: 'demo-l-2',
        ownerId: 'demo-siswa-03',
        siswaNama: 'Bagas Maulana',
        namaIduka: 'KSPPS Al-Fatah Mandiri',
        alamat: 'Jl. Pemuda No. 89, Banjarnegara',
        kota: 'Banjarnegara',
        latitude: -7.3992,
        longitude: 109.6934,
        radiusMeter: 150,
        jurusan: 'AKL',
        pembimbingLapangan: 'Siti Aminah, S.E.',
        hariPkl: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
        jamMulai: '08:00',
        jamSelesai: '15:00',
        ketentuanPkl: 'Berpakaian formal/batik sekolah dan menjaga kerahasiaan arsip transaksi.',
        approvalStatus: 'pending',
      },
    ]);
    setStaffNilais([
      ...DEMO_NILAIS.map((n) => ({ ...n, siswaNama: DEMO_PROFILE.nama })),
      {
        id: 'demo-n-4',
        ownerId: 'demo-siswa-04',
        siswaNama: 'Nadia Putri Lestari',
        elemenJudul: 'Pengembangan Aplikasi Web & Basis Data (PPLG)',
        skor: 91,
        predikat: 'Sangat Baik (A)',
        catatan: 'Inisiatif kuat dalam menyelesaikan modul antarmuka di industri.',
        penilaiNama: 'Budi Santoso, S.Kom.',
      },
    ]);
    setInviteCodes([
      {
        id: 'GURU-PPLG-2026',
        code: 'GURU-PPLG-2026',
        targetRole: 'guru',
        jurusan: 'PPLG',
        label: 'Guru Pembimbing PPLG',
        used: false,
        createdBy: 'demo-admin',
      },
      {
        id: 'IDUKA-TKR-2026',
        code: 'IDUKA-TKR-2026',
        targetRole: 'instansi',
        jurusan: 'TKR',
        label: 'Pembimbing Surya Motor',
        used: false,
        createdBy: 'demo-admin',
      },
    ]);
    setNotifications([
      {
        id: 'notif-demo-1',
        targetUid: chosen.profile.uid,
        title:
          role === 'siswa'
            ? 'Pengingat Jurnal Harian PKL'
            : role === 'guru'
            ? 'Laporan Pengawasan Bimbingan'
            : role === 'instansi'
            ? 'Evaluasi Penilaian Siswa PKL'
            : 'Pembaruan Sistem e-PKL',
        message:
          role === 'siswa'
            ? 'Jangan lupa isi jurnal kegiatan PKL sebelum batas waktu pukul 18.00 WIB.'
            : role === 'guru'
            ? 'Terdapat jurnal harian siswa bimbingan yang menunggu pengawasan dan validasi.'
            : role === 'instansi'
            ? 'Berikan penilaian kinerja PKL untuk peserta magang di instansi Anda.'
            : 'Kelola pengaturan web, pemetaan IDUKA, dan kode undangan melalui Panel Admin.',
        type: 'reminder',
        read: false,
      },
    ]);
  }, []);

  const saveWebSettings = useCallback(
    async (settings: WebSettings) => {
      const cleanUrl = (val: unknown, fallback: string): string => {
        if (typeof val !== 'string') return fallback;
        const trimmed = val.trim();
        if (!trimmed) return fallback;
        if (
          trimmed.startsWith('http://') ||
          trimmed.startsWith('https://') ||
          trimmed.startsWith('/') ||
          trimmed.startsWith('data:image/')
        ) {
          return trimmed.slice(0, 220_000);
        }
        return fallback;
      };

      const sanitized: WebSettings = {
        namaSekolah: (settings.namaSekolah || 'SMK Al-Fatah Banjarnegara').trim().slice(0, 120),
        tahunAjaran: (settings.tahunAjaran || '2025/2026').trim().slice(0, 30),
        pengumuman: (settings.pengumuman || '').trim().slice(0, 500),
        izinkanRegistrasi: settings.izinkanRegistrasi !== false,
        logoUrl: cleanUrl(settings.logoUrl, DEFAULT_WEB_SETTINGS.logoUrl!),
        heroImageUrl: cleanUrl(settings.heroImageUrl, DEFAULT_WEB_SETTINGS.heroImageUrl!),
        feature1ImageUrl: cleanUrl(settings.feature1ImageUrl, DEFAULT_WEB_SETTINGS.feature1ImageUrl!),
        feature2ImageUrl: cleanUrl(settings.feature2ImageUrl, DEFAULT_WEB_SETTINGS.feature2ImageUrl!),
        feature3ImageUrl: cleanUrl(settings.feature3ImageUrl, DEFAULT_WEB_SETTINGS.feature3ImageUrl!),
        tampilkanFotoHero: settings.tampilkanFotoHero !== false,
        tampilkanGaleriLanding: settings.tampilkanGaleriLanding !== false,
        hiddenJurnalPhotoIds: Array.isArray(settings.hiddenJurnalPhotoIds)
          ? settings.hiddenJurnalPhotoIds.filter((x) => typeof x === 'string').slice(0, 200)
          : [],
        customGaleriWeb: Array.isArray(settings.customGaleriWeb)
          ? settings.customGaleriWeb
              .filter((item) => item && typeof item.url === 'string' && item.url.trim())
              .slice(0, 24)
              .map((item) => ({
                id: String(item.id || `photo-${Date.now()}`).slice(0, 60),
                judul: String(item.judul || 'Dokumentasi PKL').trim().slice(0, 100),
                keterangan: item.keterangan ? String(item.keterangan).trim().slice(0, 200) : '',
                url: cleanUrl(item.url, DEFAULT_WEB_SETTINGS.heroImageUrl!),
                tampilDiLanding: item.tampilDiLanding !== false,
                createdAt: item.createdAt || new Date().toISOString().slice(0, 10),
              }))
          : [],
      };
      setWebSettings(sanitized);
      try {
        localStorage.setItem(WEB_SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
      } catch {
        // ignore storage quota errors
      }
      if (isDemoMode) return;
      try {
        await setDoc(
          doc(db, 'masterData', 'catalog'),
          {
            id: 'catalog',
            webSettings: sanitized,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'masterData/catalog');
      }
    },
    [isDemoMode]
  );

  const logout = useCallback(async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setProfile(null);
      setPrivateInfo(null);
      setJurnals([]);
      setAbsensis([]);
      setProyeks([]);
      setLokasis([]);
      setNilais([]);
      setStaffJurnals([]);
      setStaffAbsensis([]);
      setStaffUsers([]);
      setStaffLokasis([]);
      setStaffNilais([]);
      setInviteCodes([]);
      setNotifications([]);
      return;
    }
    await signOut(auth);
  }, [isDemoMode]);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const changePassword = useCallback(async (oldPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Akun tidak memiliki kredensial email & password.');
    }
    const cred = EmailAuthProvider.credential(user.email, oldPassword);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, newPassword);
  }, []);

  const updateUserProfile = useCallback(
    async (patch: Partial<UserProfile>, privatePatch?: { telepon?: string }) => {
      // Setiap pengguna dapat mengubah profil dasar (nama, kelas/jabatan, jurusan, konsentrasi, foto profil) dan telepon privat
      const safePatch: Partial<UserProfile> = {};
      if (typeof patch.nama === 'string' && patch.nama.trim().length >= 2) {
        safePatch.nama = patch.nama.trim().slice(0, 100);
      }
      if (typeof patch.kelas === 'string') safePatch.kelas = patch.kelas.trim().slice(0, 40);
      if (patch.jurusan) {
        safePatch.jurusan = patch.jurusan;
        safePatch.konsentrasi = patch.konsentrasi?.trim().slice(0, 120) || KONSENTRASI_BY_JURUSAN[patch.jurusan];
      } else if (typeof patch.konsentrasi === 'string') {
        safePatch.konsentrasi = patch.konsentrasi.trim().slice(0, 120);
      }
      if (typeof patch.avatarUrl === 'string') {
        const cleanAvatar = patch.avatarUrl.trim();
        if (
          cleanAvatar === '' ||
          cleanAvatar.startsWith('http://') ||
          cleanAvatar.startsWith('https://') ||
          cleanAvatar.startsWith('/') ||
          cleanAvatar.startsWith('data:image/')
        ) {
          safePatch.avatarUrl = cleanAvatar.slice(0, 40000);
        }
      }

      const cleanTelepon =
        typeof privatePatch?.telepon === 'string' ? privatePatch.telepon.trim().slice(0, 30) : undefined;

      if (isDemoMode) {
        setProfile((prev) => (prev ? { ...prev, ...safePatch } : prev));
        if (profile?.uid) {
          setStaffUsers((prev) =>
            prev.map((u) => (u.uid === profile.uid ? { ...u, ...safePatch } : u))
          );
        }
        if (cleanTelepon !== undefined) {
          setPrivateInfo((prev) =>
            prev ? { ...prev, telepon: cleanTelepon } : prev
          );
        }
        return;
      }

      const currentUser = auth.currentUser;
      const uid = currentUser?.uid;
      if (!uid) return;

      if (safePatch.nama && currentUser) {
        updateProfile(currentUser, { displayName: safePatch.nama }).catch(() => {});
      }

      try {
        if (Object.keys(safePatch).length > 0) {
          await updateDoc(doc(db, 'users', uid), {
            ...safePatch,
            updatedAt: serverTimestamp(),
          });
        }
        if (cleanTelepon !== undefined) {
          const privRef = doc(db, 'users', uid, 'private', 'info');
          if (privateInfo) {
            await updateDoc(privRef, {
              telepon: cleanTelepon,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(privRef, {
              uid,
              email: (currentUser.email || 'peserta@sippal.local').slice(0, 160),
              telepon: cleanTelepon,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [isDemoMode, privateInfo, profile?.uid]
  );

  const saveJurnal = useCallback(
    async (
      data: Omit<JurnalEntry, 'id' | 'ownerId' | 'siswaNama' | 'statusValidasi' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      // Server-side 18:00 WIB cutoff check when online & submitting (not draft)
      if (isOnline && !data.isDraft) {
        try {
          const res = await fetch('/api/jurnal/verify-cutoff', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tanggal: data.tanggal, isDraft: data.isDraft }),
          });
          if (res.ok) {
            const verdict = (await res.json()) as { allowed: boolean; reason?: string };
            if (!verdict.allowed) {
              throw new Error(verdict.reason || 'Batas waktu pengisian jurnal pukul 18.00 WIB terlewati.');
            }
          }
        } catch (err) {
          if (err instanceof Error && err.message.includes('18.00 WIB')) {
            throw err;
          }
        }
      }

      if (isDemoMode) {
        if (existingId) {
          setJurnals((prev) => prev.map((j) => (j.id === existingId ? { ...j, ...data } : j)));
          setStaffJurnals((prev) => prev.map((j) => (j.id === existingId ? { ...j, ...data } : j)));
        } else {
          const item: JurnalEntry = {
            id: makeId('demo-j'),
            ownerId: profile?.uid || DEMO_PROFILE.uid,
            siswaNama: profile?.nama || DEMO_PROFILE.nama,
            jurusan: profile?.jurusan || 'PPLG',
            statusValidasi: 'pending',
            ...data,
          };
          setJurnals((prev) => [item, ...prev]);
          setStaffJurnals((prev) => [item, ...prev]);
        }
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const docId = existingId || makeId('jurnal');

      try {
        if (existingId) {
          const updatePayload: Record<string, unknown> = {
            tanggal: data.tanggal,
            elemenId: data.elemenId,
            elemenJudul: data.elemenJudul.slice(0, 160),
            deskripsi: data.deskripsi.trim().slice(0, 3000),
            kategori: data.kategori,
            isDraft: data.isDraft,
            updatedAt: serverTimestamp(),
          };
          if (data.fotoNama) updatePayload.fotoNama = data.fotoNama.slice(0, 200);
          if (data.fotoUrl) updatePayload.fotoUrl = data.fotoUrl.slice(0, 600);
          if (typeof data.geoLat === 'number') updatePayload.geoLat = data.geoLat;
          if (typeof data.geoLng === 'number') updatePayload.geoLng = data.geoLng;
          if (typeof data.geoDistanceM === 'number') updatePayload.geoDistanceM = data.geoDistanceM;
          if (typeof data.geoVerified === 'boolean') updatePayload.geoVerified = data.geoVerified;

          await updateDoc(doc(db, 'jurnals', docId), updatePayload);
        } else {
          const createPayload: Record<string, unknown> = {
            ownerId: uid,
            siswaNama: (profile?.nama || 'Peserta PKL').slice(0, 100),
            jurusan: profile?.jurusan || 'PPLG',
            tanggal: data.tanggal,
            elemenId: data.elemenId,
            elemenJudul: data.elemenJudul.slice(0, 160),
            deskripsi: data.deskripsi.trim().slice(0, 3000),
            kategori: data.kategori,
            isDraft: data.isDraft,
            statusValidasi: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (data.fotoNama) createPayload.fotoNama = data.fotoNama.slice(0, 200);
          if (data.fotoUrl) createPayload.fotoUrl = data.fotoUrl.slice(0, 600);
          if (typeof data.geoLat === 'number') createPayload.geoLat = data.geoLat;
          if (typeof data.geoLng === 'number') createPayload.geoLng = data.geoLng;
          if (typeof data.geoDistanceM === 'number') createPayload.geoDistanceM = data.geoDistanceM;
          if (typeof data.geoVerified === 'boolean') createPayload.geoVerified = data.geoVerified;
          if (typeof data.autoAlpa === 'boolean') createPayload.autoAlpa = data.autoAlpa;

          await setDoc(doc(db, 'jurnals', docId), createPayload);
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `jurnals/${docId}`
        );
      }
    },
    [isDemoMode, isOnline, profile?.nama, profile?.jurusan, profile?.uid]
  );

  const submitAbsensi = useCallback(
    async (data: {
      tanggal: string;
      status: AbsensiStatus;
      keterangan: string;
      suratKeteranganNama?: string;
      suratKeteranganUrl?: string;
      geoLat?: number;
      geoLng?: number;
      geoDistanceM?: number;
      geoVerified?: boolean;
    }): Promise<{ finalStatus: AbsensiStatus; reason?: 'tanpa_surat' }> => {
      const hasSurat = Boolean(data.suratKeteranganUrl && data.suratKeteranganUrl.trim().length >= 10);
      let finalStatus: AbsensiStatus = data.status;
      let reason: 'tanpa_surat' | undefined;
      let tanpaSurat = false;

      // Wajib koordinat lokasi PKL untuk status Berangkat (hadir)
      if (finalStatus === 'hadir') {
        if (!data.geoVerified || typeof data.geoLat !== 'number' || typeof data.geoLng !== 'number') {
          throw new Error(
            'Kehadiran Berangkat wajib berada dalam jangkauan titik koordinat tempat PKL.'
          );
        }
      }

      // Wajib menyertakan surat keterangan untuk Izin/Sakit; jika tidak ada maka otomatis dianggap Alpa
      if ((finalStatus === 'izin' || finalStatus === 'sakit') && !hasSurat) {
        finalStatus = 'alpa';
        tanpaSurat = true;
        reason = 'tanpa_surat';
      }

      const cleanKet =
        data.keterangan.trim().slice(0, 500) ||
        (tanpaSurat
          ? `Pengajuan ${data.status} tanpa lampiran surat keterangan (otomatis Alpa).`
          : finalStatus === 'hadir'
          ? 'Berangkat PKL di lokasi IDUKA.'
          : finalStatus === 'alpa'
          ? 'Tidak hadir / Alpa.'
          : `Pengajuan ${finalStatus} dengan surat keterangan.`);

      const waktuWib = (serverClock?.wibTime || new Date().toTimeString().slice(0, 5)).slice(0, 5);
      const idukaNama = (lokasis[0]?.namaIduka || profile?.idukaNama || '').slice(0, 120);

      if (isDemoMode) {
        const uid = profile?.uid || DEMO_PROFILE.uid;
        const docId = `absensi_${uid}_${data.tanggal}`;
        const entry: AbsensiEntry = {
          id: docId,
          ownerId: uid,
          siswaNama: profile?.nama || DEMO_PROFILE.nama,
          jurusan: profile?.jurusan || 'PPLG',
          tanggal: data.tanggal,
          waktuWib,
          status: finalStatus,
          keterangan: cleanKet,
          ...(hasSurat && finalStatus !== 'alpa'
            ? {
                suratKeteranganNama: data.suratKeteranganNama?.slice(0, 200),
                suratKeteranganUrl: data.suratKeteranganUrl?.slice(0, 45000),
              }
            : {}),
          ...(tanpaSurat ? { tanpaSurat: true } : {}),
          ...(finalStatus === 'hadir'
            ? {
                geoLat: data.geoLat,
                geoLng: data.geoLng,
                geoDistanceM: data.geoDistanceM ?? 0,
                geoVerified: true,
              }
            : {}),
          ...(idukaNama ? { idukaNama } : {}),
        };
        setAbsensis((prev) => {
          const filtered = prev.filter((a) => a.tanggal !== data.tanggal);
          return [entry, ...filtered];
        });
        setStaffAbsensis((prev) => {
          const filtered = prev.filter((a) => !(a.ownerId === uid && a.tanggal === data.tanggal));
          return [entry, ...filtered];
        });
        return { finalStatus, reason };
      }

      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Silakan masuk terlebih dahulu.');
      const docId = `absensi_${uid}_${data.tanggal}`;
      const existing = absensis.find((a) => a.tanggal === data.tanggal);

      const payload: Record<string, unknown> = {
        ownerId: uid,
        siswaNama: (profile?.nama || 'Peserta PKL').slice(0, 100),
        jurusan: profile?.jurusan || 'PPLG',
        tanggal: data.tanggal,
        waktuWib,
        status: finalStatus,
        keterangan: cleanKet,
        updatedAt: serverTimestamp(),
      };
      if (idukaNama) payload.idukaNama = idukaNama;
      if (tanpaSurat) {
        payload.tanpaSurat = true;
      } else if (existing) {
        payload.tanpaSurat = false;
      }
      if (hasSurat && (finalStatus === 'izin' || finalStatus === 'sakit')) {
        payload.suratKeteranganNama = (data.suratKeteranganNama || 'surat-keterangan.jpg').slice(0, 200);
        payload.suratKeteranganUrl = data.suratKeteranganUrl!.slice(0, 45000);
      }
      if (finalStatus === 'hadir') {
        payload.geoLat = data.geoLat;
        payload.geoLng = data.geoLng;
        payload.geoDistanceM = data.geoDistanceM ?? 0;
        payload.geoVerified = true;
      }

      try {
        if (existing) {
          await updateDoc(doc(db, 'absensis', docId), payload);
        } else {
          await setDoc(doc(db, 'absensis', docId), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          `absensis/${docId}`
        );
      }

      return { finalStatus, reason };
    },
    [absensis, isDemoMode, lokasis, profile?.idukaNama, profile?.jurusan, profile?.nama, profile?.uid, serverClock?.wibTime]
  );

  const saveOfflineJurnal = useCallback(async (draft: Omit<OfflineJurnalDraft, 'savedAt'>) => {
    await saveOfflineDraft({ ...draft, savedAt: new Date().toISOString() });
    const list = await getOfflineDrafts();
    setOfflineDrafts(list);
  }, []);

  const syncOfflineDrafts = useCallback(async (): Promise<number> => {
    if (!isOnline) return 0;
    const drafts = await getOfflineDrafts();
    let synced = 0;
    for (const d of drafts) {
      try {
        await saveJurnal({
          tanggal: d.tanggal,
          elemenId: d.elemenId,
          elemenJudul: d.elemenJudul,
          deskripsi: d.deskripsi,
          kategori: d.kategori,
          isDraft: true,
          fotoNama: d.fotoNama,
          fotoUrl: d.fotoPreviewDataUrl?.slice(0, 580) === d.fotoPreviewDataUrl ? d.fotoPreviewDataUrl : undefined,
          geoLat: d.geoLat,
          geoLng: d.geoLng,
          geoDistanceM: d.geoDistanceM,
          geoVerified: d.geoVerified,
        });
        await removeOfflineDraft(d.id);
        synced += 1;
      } catch {
        // leave unsynced draft for next retry
      }
    }
    setOfflineDrafts(await getOfflineDrafts());
    return synced;
  }, [isOnline, saveJurnal]);

  // Auto-sync offline drafts when back online
  useEffect(() => {
    if (isOnline && offlineDrafts.length > 0 && (firebaseUser || isDemoMode)) {
      void syncOfflineDrafts();
    }
  }, [isOnline, offlineDrafts.length, firebaseUser, isDemoMode, syncOfflineDrafts]);

  const deleteJurnal = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setJurnals((prev) => prev.filter((j) => j.id !== id));
        setStaffJurnals((prev) => prev.filter((j) => j.id !== id));
        return;
      }
      try {
        await deleteDoc(doc(db, 'jurnals', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `jurnals/${id}`);
      }
    },
    [isDemoMode]
  );

  const validateJurnal = useCallback(
    async (
      id: string,
      status: 'approved' | 'rejected',
      komentar: string,
      signatureDataUrl?: string
    ) => {
      const signedDate = serverClock?.wibDate || formatTanggalIso();
      const validSig =
        profile?.role === 'guru' &&
        status === 'approved' &&
        signatureDataUrl &&
        signatureDataUrl.startsWith('data:image/') &&
        signatureDataUrl.length <= 16000
          ? signatureDataUrl
          : undefined;
      const sigPatch = validSig
        ? {
            ttdGuruNama: (profile?.nama || 'Guru Pembimbing').slice(0, 100),
            ttdGuruDataUrl: validSig,
            ttdGuruTanggal: signedDate,
          }
        : {};

      if (isDemoMode) {
        const apply = (j: JurnalEntry) =>
          j.id === id ? { ...j, statusValidasi: status, komentarGuru: komentar, ...sigPatch } : j;
        setJurnals((prev) => prev.map(apply));
        setStaffJurnals((prev) => prev.map(apply));
        return;
      }
      const target = staffJurnals.find((j) => j.id === id);
      try {
        await updateDoc(doc(db, 'jurnals', id), {
          statusValidasi: status,
          komentarGuru: komentar.trim().slice(0, 500),
          ...sigPatch,
          updatedAt: serverTimestamp(),
        });
        if (target?.ownerId) {
          await setDoc(doc(db, 'notifications', makeId('notif')), {
            targetUid: target.ownerId,
            title: status === 'approved' ? 'Jurnal Disetujui' : 'Jurnal Perlu Revisi',
            message: `Jurnal tanggal ${target.tanggal}: ${komentar.trim() || (status === 'approved' ? 'Sudah divalidasi.' : 'Mohon perbaiki.')}`.slice(0, 400),
            type: 'validation',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `jurnals/${id}`);
      }
    },
    [isDemoMode, profile?.nama, profile?.role, serverClock?.wibDate, staffJurnals]
  );

  const bulkValidateJurnals = useCallback(
    async (
      ids: string[],
      status: 'approved' | 'rejected',
      komentar: string,
      signatureDataUrl?: string
    ) => {
      if (ids.length === 0) return;
      const signedDate = serverClock?.wibDate || formatTanggalIso();
      const validSig =
        profile?.role === 'guru' &&
        status === 'approved' &&
        signatureDataUrl &&
        signatureDataUrl.startsWith('data:image/') &&
        signatureDataUrl.length <= 16000
          ? signatureDataUrl
          : undefined;
      const sigPatch = validSig
        ? {
            ttdGuruNama: (profile?.nama || 'Guru Pembimbing').slice(0, 100),
            ttdGuruDataUrl: validSig,
            ttdGuruTanggal: signedDate,
          }
        : {};

      if (isDemoMode) {
        const idSet = new Set(ids);
        const apply = (j: JurnalEntry) =>
          idSet.has(j.id) ? { ...j, statusValidasi: status, komentarGuru: komentar, ...sigPatch } : j;
        setJurnals((prev) => prev.map(apply));
        setStaffJurnals((prev) => prev.map(apply));
        return;
      }
      try {
        const batch = writeBatch(db);
        ids.slice(0, 40).forEach((id) => {
          batch.update(doc(db, 'jurnals', id), {
            statusValidasi: status,
            komentarGuru: komentar.trim().slice(0, 500),
            ...sigPatch,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'jurnals');
      }
    },
    [isDemoMode, profile?.nama, profile?.role, serverClock?.wibDate]
  );

  const signJurnal = useCallback(
    async (id: string, signatureDataUrl: string) => {
      if (profile?.role !== 'guru') {
        throw new Error('Hanya Guru Pembimbing yang dapat menandatangani jurnal.');
      }
      if (!signatureDataUrl || !signatureDataUrl.startsWith('data:image/') || signatureDataUrl.length > 16000) {
        throw new Error('Silakan goreskan tanda tangan guru terlebih dahulu.');
      }
      const signedDate = serverClock?.wibDate || formatTanggalIso();
      const guruNama = (profile?.nama || 'Guru Pembimbing').slice(0, 100);
      if (isDemoMode) {
        const apply = (j: JurnalEntry) =>
          j.id === id
            ? {
                ...j,
                ttdGuruNama: guruNama,
                ttdGuruDataUrl: signatureDataUrl,
                ttdGuruTanggal: signedDate,
              }
            : j;
        setJurnals((prev) => prev.map(apply));
        setStaffJurnals((prev) => prev.map(apply));
        return;
      }
      try {
        await updateDoc(doc(db, 'jurnals', id), {
          ttdGuruNama: guruNama,
          ttdGuruDataUrl: signatureDataUrl,
          ttdGuruTanggal: signedDate,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `jurnals/${id}`);
      }
    },
    [isDemoMode, profile?.nama, profile?.role, serverClock?.wibDate]
  );

  const bulkSignJurnals = useCallback(
    async (ids: string[], signatureDataUrl: string) => {
      if (ids.length === 0) return;
      if (profile?.role !== 'guru') {
        throw new Error('Hanya Guru Pembimbing yang dapat menandatangani jurnal.');
      }
      if (!signatureDataUrl || !signatureDataUrl.startsWith('data:image/') || signatureDataUrl.length > 16000) {
        throw new Error('Silakan goreskan tanda tangan guru terlebih dahulu.');
      }
      const signedDate = serverClock?.wibDate || formatTanggalIso();
      const guruNama = (profile?.nama || 'Guru Pembimbing').slice(0, 100);
      if (isDemoMode) {
        const idSet = new Set(ids);
        const apply = (j: JurnalEntry) =>
          idSet.has(j.id)
            ? {
                ...j,
                ttdGuruNama: guruNama,
                ttdGuruDataUrl: signatureDataUrl,
                ttdGuruTanggal: signedDate,
              }
            : j;
        setJurnals((prev) => prev.map(apply));
        setStaffJurnals((prev) => prev.map(apply));
        return;
      }
      try {
        const batch = writeBatch(db);
        ids.slice(0, 40).forEach((id) => {
          batch.update(doc(db, 'jurnals', id), {
            ttdGuruNama: guruNama,
            ttdGuruDataUrl: signatureDataUrl,
            ttdGuruTanggal: signedDate,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'jurnals');
      }
    },
    [isDemoMode, profile?.nama, profile?.role, serverClock?.wibDate]
  );

  const saveObservasiJurnal = useCallback(
    async (id: string, catatan: string) => {
      const cleanNote = catatan.trim().slice(0, 500);
      if (!cleanNote) return;
      if (isDemoMode) {
        const apply = (j: JurnalEntry) => (j.id === id ? { ...j, komentarGuru: cleanNote } : j);
        setJurnals((prev) => prev.map(apply));
        setStaffJurnals((prev) => prev.map(apply));
        return;
      }
      try {
        await updateDoc(doc(db, 'jurnals', id), {
          komentarGuru: cleanNote,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `jurnals/${id}`);
      }
    },
    [isDemoMode]
  );

  const runAutoAlpaSweep = useCallback(async (): Promise<number> => {
    if (!profile) return 0;
    try {
      const existingAllDates = Array.from(
        new Set([...jurnals.map((j) => j.tanggal), ...absensis.map((a) => a.tanggal)])
      );
      const res = await fetch('/api/cron/evaluate-alpa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hariPkl: profile.hariPkl || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
          existingDates: existingAllDates,
        }),
      });
      if (!res.ok) return 0;
      const data = (await res.json()) as { missingAlpaDates?: string[] };
      const missing = data.missingAlpaDates || [];
      let count = 0;
      for (const tgl of missing.slice(0, 3)) {
        await saveJurnal({
          tanggal: tgl,
          elemenId: 'cp-lain-lain',
          elemenJudul: 'Lain-lain (Lintas Keahlian / Penugasan Khusus)',
          deskripsi: 'Catatan otomatis sistem (Cron 18.00 WIB): Peserta tidak mengisi jurnal pada hari PKL aktif.',
          kategori: 'alpa',
          isDraft: false,
          autoAlpa: true,
        });
        count += 1;
      }
      return count;
    } catch {
      return 0;
    }
  }, [absensis, jurnals, profile, saveJurnal]);

  const saveProyek = useCallback(
    async (
      data: Omit<ProyekEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (isDemoMode) {
        if (existingId) {
          setProyeks((prev) => prev.map((p) => (p.id === existingId ? { ...p, ...data } : p)));
        } else {
          setProyeks((prev) => [{ id: makeId('demo-p'), ownerId: DEMO_PROFILE.uid, ...data }, ...prev]);
        }
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const docId = existingId || makeId('proyek');

      try {
        if (existingId) {
          const updatePayload: Record<string, unknown> = {
            judul: data.judul.trim().slice(0, 150),
            deskripsi: data.deskripsi.trim().slice(0, 2000),
            status: data.status === 'reviewed' ? 'submitted' : data.status,
            updatedAt: serverTimestamp(),
          };
          if (data.tautan) updatePayload.tautan = data.tautan.trim().slice(0, 300);
          await updateDoc(doc(db, 'proyeks', docId), updatePayload);
        } else {
          const createPayload: Record<string, unknown> = {
            ownerId: uid,
            judul: data.judul.trim().slice(0, 150),
            deskripsi: data.deskripsi.trim().slice(0, 2000),
            status: data.status === 'reviewed' ? 'submitted' : data.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (data.tautan) createPayload.tautan = data.tautan.trim().slice(0, 300);
          await setDoc(doc(db, 'proyeks', docId), createPayload);
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `proyeks/${docId}`
        );
      }
    },
    [isDemoMode]
  );

  const deleteProyek = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setProyeks((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      try {
        await deleteDoc(doc(db, 'proyeks', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `proyeks/${id}`);
      }
    },
    [isDemoMode]
  );

  const saveLokasi = useCallback(
    async (
      data: Omit<LokasiEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { targetOwnerId?: string },
      existingId?: string
    ) => {
      if (profile?.role === 'siswa') {
        throw new Error('Siswa tidak memiliki hak akses untuk mengubah tempat PKL atau titik geofence.');
      }
      const targetUid = data.targetOwnerId || auth.currentUser?.uid || profile?.uid || DEMO_PROFILE.uid;

      if (isDemoMode) {
        const enriched = {
          ...data,
          siswaNama: data.siswaNama || profile?.nama || DEMO_PROFILE.nama,
          approvalStatus: (data.approvalStatus || 'approved') as ApprovalStatus,
        };
        if (existingId) {
          setLokasis((prev) => prev.map((l) => (l.id === existingId ? { ...l, ...enriched } : l)));
          setStaffLokasis((prev) => prev.map((l) => (l.id === existingId ? { ...l, ...enriched } : l)));
        } else {
          const item = { id: makeId('demo-l'), ownerId: targetUid, ...enriched };
          setLokasis((prev) => [item, ...prev]);
          setStaffLokasis((prev) => [item, ...prev]);
        }
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const docId = existingId || makeId('lokasi');

      const basePayload: Record<string, unknown> = {
        siswaNama: (data.siswaNama || profile?.nama || 'Peserta PKL').slice(0, 100),
        namaIduka: data.namaIduka.trim().slice(0, 120),
        alamat: data.alamat.trim().slice(0, 300),
        jurusan: data.jurusan,
        approvalStatus: data.approvalStatus || 'approved',
        updatedAt: serverTimestamp(),
      };
      if (data.pimpinan) basePayload.pimpinan = data.pimpinan.trim().slice(0, 100);
      if (data.kontak) basePayload.kontak = data.kontak.trim().slice(0, 40);
      if (data.emailIduka) basePayload.emailIduka = data.emailIduka.trim().slice(0, 160);
      if (data.kota) basePayload.kota = data.kota.trim().slice(0, 80);
      if (typeof data.latitude === 'number' && !Number.isNaN(data.latitude)) basePayload.latitude = data.latitude;
      if (typeof data.longitude === 'number' && !Number.isNaN(data.longitude)) basePayload.longitude = data.longitude;
      if (typeof data.radiusMeter === 'number' && !Number.isNaN(data.radiusMeter)) basePayload.radiusMeter = data.radiusMeter;
      if (data.pembimbingLapangan) basePayload.pembimbingLapangan = data.pembimbingLapangan.trim().slice(0, 100);
      if (Array.isArray(data.hariPkl)) basePayload.hariPkl = data.hariPkl.slice(0, 7);
      if (typeof data.jamMulai === 'string' && data.jamMulai) basePayload.jamMulai = data.jamMulai;
      if (typeof data.jamSelesai === 'string' && data.jamSelesai) basePayload.jamSelesai = data.jamSelesai;
      if (data.ketentuanPkl) basePayload.ketentuanPkl = data.ketentuanPkl.trim().slice(0, 400);

      try {
        if (existingId) {
          await updateDoc(doc(db, 'lokasis', docId), basePayload);
        } else {
          await setDoc(doc(db, 'lokasis', docId), {
            ...basePayload,
            ownerId: targetUid,
            createdAt: serverTimestamp(),
          });
        }
        await updateDoc(doc(db, 'users', targetUid), {
          idukaNama: data.namaIduka.trim().slice(0, 120),
          idukaStatus: 'approved',
          ...(data.pembimbingLapangan ? { pembimbingNama: data.pembimbingLapangan.trim().slice(0, 100) } : {}),
          ...(Array.isArray(data.hariPkl) ? { hariPkl: data.hariPkl.slice(0, 7) } : {}),
          ...(data.jamMulai ? { jamMulai: data.jamMulai } : {}),
          ...(data.jamSelesai ? { jamSelesai: data.jamSelesai } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `lokasis/${docId}`
        );
      }
    },
    [isDemoMode, profile?.nama, profile?.role, profile?.uid]
  );

  const approveLokasi = useCallback(
    async (id: string, status: ApprovalStatus, catatan: string) => {
      if (isDemoMode) {
        const target = staffLokasis.find((l) => l.id === id);
        const apply = (l: LokasiEntry) =>
          l.id === id ? { ...l, approvalStatus: status, catatanKaprog: catatan } : l;
        setLokasis((prev) => prev.map(apply));
        setStaffLokasis((prev) => prev.map(apply));
        if (target?.ownerId && status === 'approved') {
          setStaffUsers((prev) =>
            prev.map((u) =>
              u.uid === target.ownerId
                ? {
                    ...u,
                    idukaNama: target.namaIduka,
                    idukaStatus: 'approved',
                    ...(target.pembimbingLapangan ? { pembimbingNama: target.pembimbingLapangan } : {}),
                  }
                : u
            )
          );
        }
        return;
      }
      const target = staffLokasis.find((l) => l.id === id);
      try {
        await updateDoc(doc(db, 'lokasis', id), {
          approvalStatus: status,
          catatanKaprog: catatan.trim().slice(0, 300),
          updatedAt: serverTimestamp(),
        });
        if (target?.ownerId) {
          if (status === 'approved') {
            await updateDoc(doc(db, 'users', target.ownerId), {
              idukaNama: target.namaIduka.slice(0, 120),
              idukaStatus: 'approved',
              ...(target.pembimbingLapangan
                ? { pembimbingNama: target.pembimbingLapangan.slice(0, 100) }
                : {}),
              updatedAt: serverTimestamp(),
            });
          }
          await setDoc(doc(db, 'notifications', makeId('notif')), {
            targetUid: target.ownerId,
            title: status === 'approved' ? 'Pengajuan IDUKA Disetujui' : 'Pengajuan IDUKA Ditolak',
            message: `${target.namaIduka}: ${catatan.trim() || status}`.slice(0, 400),
            type: 'approval',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `lokasis/${id}`);
      }
    },
    [isDemoMode, staffLokasis]
  );

  const saveInstansiKetentuan = useCallback(
    async (data: {
      namaIduka: string;
      alamat: string;
      pembimbingLapangan?: string;
      hariPkl: string[];
      jamMulai: string;
      jamSelesai: string;
      ketentuanPkl?: string;
    }) => {
      const cleanName = data.namaIduka.trim().slice(0, 120);
      const cleanAddr = data.alamat.trim().slice(0, 300) || 'Banjarnegara';
      const cleanMentor = (data.pembimbingLapangan || profile?.nama || 'Pembimbing IDUKA').trim().slice(0, 100);
      const cleanHari = data.hariPkl.slice(0, 7);
      const cleanNote = (data.ketentuanPkl || '').trim().slice(0, 400);

      const matched = staffLokasis.find(
        (l) => l.namaIduka.trim().toLowerCase() === cleanName.toLowerCase()
      );

      if (isDemoMode) {
        if (matched) {
          setStaffLokasis((prev) =>
            prev.map((l) =>
              l.id === matched.id
                ? {
                    ...l,
                    namaIduka: cleanName,
                    alamat: cleanAddr,
                    pembimbingLapangan: cleanMentor,
                    hariPkl: cleanHari,
                    jamMulai: data.jamMulai,
                    jamSelesai: data.jamSelesai,
                    ketentuanPkl: cleanNote,
                  }
                : l
            )
          );
        } else {
          setStaffLokasis((prev) => [
            {
              id: makeId('demo-l'),
              ownerId: profile?.uid || 'demo-instansi-01',
              namaIduka: cleanName,
              alamat: cleanAddr,
              jurusan: profile?.jurusan || 'PPLG',
              pembimbingLapangan: cleanMentor,
              hariPkl: cleanHari,
              jamMulai: data.jamMulai,
              jamSelesai: data.jamSelesai,
              ketentuanPkl: cleanNote,
              approvalStatus: 'approved',
            },
            ...prev,
          ]);
        }
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const docId = matched?.id || makeId('instansi-rule');
      const payload: Record<string, unknown> = {
        namaIduka: cleanName,
        alamat: cleanAddr,
        jurusan: matched?.jurusan || profile?.jurusan || 'PPLG',
        pembimbingLapangan: cleanMentor,
        hariPkl: cleanHari,
        jamMulai: data.jamMulai,
        jamSelesai: data.jamSelesai,
        approvalStatus: matched?.approvalStatus || 'approved',
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) payload.ketentuanPkl = cleanNote;

      try {
        if (matched) {
          await updateDoc(doc(db, 'lokasis', docId), payload);
        } else {
          await setDoc(doc(db, 'lokasis', docId), {
            ...payload,
            ownerId: uid,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, matched ? OperationType.UPDATE : OperationType.CREATE, `lokasis/${docId}`);
      }
    },
    [isDemoMode, profile?.jurusan, profile?.nama, profile?.uid, staffLokasis]
  );

  const deleteLokasi = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setLokasis((prev) => prev.filter((l) => l.id !== id));
        setStaffLokasis((prev) => prev.filter((l) => l.id !== id));
        return;
      }
      try {
        await deleteDoc(doc(db, 'lokasis', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `lokasis/${id}`);
      }
    },
    [isDemoMode]
  );

  const saveNilai = useCallback(
    async (data: {
      ownerId: string;
      siswaNama: string;
      elemenJudul: string;
      skor: number;
      predikat: string;
      catatan?: string;
    }) => {
      if (isDemoMode) {
        const item: NilaiEntry = {
          id: makeId('demo-n'),
          ownerId: data.ownerId,
          siswaNama: data.siswaNama,
          elemenJudul: data.elemenJudul,
          skor: data.skor,
          predikat: data.predikat,
          catatan: data.catatan,
          penilaiNama: profile?.nama || 'Pembimbing',
        };
        setStaffNilais((prev) => [item, ...prev]);
        if (data.ownerId === profile?.uid) setNilais((prev) => [item, ...prev]);
        return;
      }

      const docId = makeId('nilai');
      try {
        await setDoc(doc(db, 'nilais', docId), {
          ownerId: data.ownerId,
          siswaNama: data.siswaNama.slice(0, 100),
          elemenJudul: data.elemenJudul.slice(0, 160),
          skor: Math.max(0, Math.min(100, Number(data.skor))),
          predikat: data.predikat.slice(0, 30),
          ...(data.catatan ? { catatan: data.catatan.trim().slice(0, 500) } : {}),
          penilaiNama: (profile?.nama || 'Pembimbing PKL').slice(0, 100),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `nilais/${docId}`);
      }
    },
    [isDemoMode, profile?.nama, profile?.uid]
  );

  const createInviteCode = useCallback(
    async (payload: { targetRole: 'guru' | 'instansi'; jurusan: JurusanCode; label: string }) => {
      const prefix = payload.targetRole === 'guru' ? 'GURU' : 'IDUKA';
      const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
      const code = `${prefix}-${payload.jurusan}-${rand}`;

      if (isDemoMode) {
        setInviteCodes((prev) => [
          {
            id: code,
            code,
            targetRole: payload.targetRole,
            jurusan: payload.jurusan,
            label: payload.label,
            used: false,
            createdBy: profile?.uid || 'demo-admin',
          },
          ...prev,
        ]);
        return code;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Belum masuk akun.');

      try {
        await setDoc(doc(db, 'inviteCodes', code), {
          code,
          targetRole: payload.targetRole,
          jurusan: payload.jurusan,
          label: payload.label.trim().slice(0, 100),
          used: false,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
        return code;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `inviteCodes/${code}`);
      }
    },
    [isDemoMode, profile?.uid]
  );

  const redeemInviteCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!/^[a-zA-Z0-9_-]{6,64}$/.test(code)) {
        throw new Error('Format kode undangan tidak valid.');
      }

      if (isDemoMode) {
        const found = inviteCodes.find((c) => c.code === code && !c.used);
        if (!found) throw new Error('Kode undangan tidak ditemukan atau sudah digunakan.');
        setInviteCodes((prev) => prev.map((c) => (c.code === code ? { ...c, used: true } : c)));
        setProfile((prev) => (prev ? { ...prev, role: found.targetRole } : prev));
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Silakan masuk terlebih dahulu.');

      try {
        const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
        if (!codeSnap.exists()) {
          throw new Error('Kode undangan tidak ditemukan.');
        }
        const invite = codeSnap.data() as InviteCode;
        if (invite.used) {
          throw new Error('Kode undangan ini sudah pernah digunakan.');
        }

        const batch = writeBatch(db);
        batch.update(doc(db, 'inviteCodes', code), {
          used: true,
          usedBy: uid,
          usedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid), {
          role: invite.targetRole,
          activatedInviteCode: code,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        if (error instanceof Error && error.message.includes('Kode undangan')) {
          throw error;
        }
        handleFirestoreError(error, OperationType.UPDATE, `inviteCodes/${code}`);
      }
    },
    [inviteCodes, isDemoMode]
  );

  const adminUpdateUser = useCallback(
    async (uid: string, patch: Partial<UserProfile>) => {
      if (isDemoMode) {
        setStaffUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...patch } : u)));
        if (profile?.uid === uid) setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
        return;
      }
      try {
        const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.role) payload.role = patch.role;
        if (patch.statusAkun) payload.statusAkun = patch.statusAkun;
        if (typeof patch.kelas === 'string') payload.kelas = patch.kelas.slice(0, 40);
        if (patch.jurusan) payload.jurusan = patch.jurusan;
        if (typeof patch.idukaNama === 'string') payload.idukaNama = patch.idukaNama.slice(0, 120);
        if (patch.idukaStatus) payload.idukaStatus = patch.idukaStatus;
        if (typeof patch.pembimbingNama === 'string') payload.pembimbingNama = patch.pembimbingNama.slice(0, 100);
        if (typeof patch.pembimbingUid === 'string') payload.pembimbingUid = patch.pembimbingUid.slice(0, 128);
        if (typeof patch.pembimbingGuruNama === 'string') payload.pembimbingGuruNama = patch.pembimbingGuruNama.slice(0, 100);
        if (Array.isArray(patch.hariPkl)) payload.hariPkl = patch.hariPkl.slice(0, 7);
        if (typeof patch.jamMulai === 'string') payload.jamMulai = patch.jamMulai;
        if (typeof patch.jamSelesai === 'string') payload.jamSelesai = patch.jamSelesai;
        await updateDoc(doc(db, 'users', uid), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [isDemoMode, profile?.uid]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        return;
      }
      try {
        await updateDoc(doc(db, 'notifications', id), { read: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
      }
    },
    [isDemoMode]
  );

  return (
    <EpklContext.Provider
      value={{
        authReady,
        firebaseUser,
        isDemoMode,
        isOnline,
        serverClock,
        refreshServerClock,
        webSettings,
        saveWebSettings,
        profile,
        privateInfo,
        jurnals,
        absensis,
        staffJurnals,
        staffAbsensis,
        staffUsers,
        staffLokasis,
        staffNilais,
        inviteCodes,
        notifications,
        offlineDrafts,
        proyeks,
        lokasis,
        nilais,
        mentorSignatureDataUrl,
        setMentorSignatureDataUrl,
        theme,
        toggleTheme,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        enterDemoMode,
        logout,
        resendVerificationEmail,
        changePassword,
        updateUserProfile,
        saveJurnal,
        submitAbsensi,
        saveOfflineJurnal,
        syncOfflineDrafts,
        deleteJurnal,
        validateJurnal,
        bulkValidateJurnals,
        signJurnal,
        bulkSignJurnals,
        saveObservasiJurnal,
        runAutoAlpaSweep,
        saveProyek,
        deleteProyek,
        saveLokasi,
        approveLokasi,
        saveInstansiKetentuan,
        deleteLokasi,
        saveNilai,
        createInviteCode,
        redeemInviteCode,
        adminUpdateUser,
        markNotificationRead,
      }}
    >
      {children}
    </EpklContext.Provider>
  );
}

export function useEpkl(): EpklContextValue {
  const ctx = useContext(EpklContext);
  if (!ctx) throw new Error('useEpkl must be used inside EpklProvider');
  return ctx;
}
