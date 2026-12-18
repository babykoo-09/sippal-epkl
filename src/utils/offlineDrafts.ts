import type { JurnalKategori } from '../types/epkl';

export interface OfflineJurnalDraft {
  id: string;
  tanggal: string;
  elemenId: string;
  elemenJudul: string;
  deskripsi: string;
  kategori: JurnalKategori;
  isDraft: boolean;
  fotoNama?: string;
  fotoPreviewDataUrl?: string;
  geoLat?: number;
  geoLng?: number;
  geoDistanceM?: number;
  geoVerified?: boolean;
  savedAt: string;
}

const DB_NAME = 'epkl_offline_db';
const STORE_NAME = 'jurnal_drafts';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB.'));
  });
}

export async function saveOfflineDraft(draft: OfflineJurnalDraft): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(draft);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan draf offline.'));
  });
  db.close();
}

export async function getOfflineDrafts(): Promise<OfflineJurnalDraft[]> {
  try {
    const db = await openDb();
    const list = await new Promise<OfflineJurnalDraft[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OfflineJurnalDraft[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list;
  } catch {
    return [];
  }
}

export async function removeOfflineDraft(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
