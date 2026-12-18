import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';

export interface ProcessedPhotoResult {
  blob: Blob;
  previewDataUrl: string;
  sizeKb: number;
  fileName: string;
}

const MAX_BYTES = 295 * 1024; // strictly < 300 KB
const MAX_DIMENSION = 1280;

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal memuat berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal mengompresi gambar.'));
      },
      'image/jpeg',
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal mengonversi gambar.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressAndWatermarkPhoto(
  file: File,
  watermarkMeta: {
    studentName: string;
    wibDateTime: string;
    coordsText: string;
  }
): Promise<ProcessedPhotoResult> {
  const img = await loadImageFromFile(file);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas browser tidak tersedia.');

  ctx.drawImage(img, 0, 0, width, height);

  // Draw bottom dark scrim + watermark (date, WIB time, GPS coords)
  const barHeight = Math.max(54, Math.round(height * 0.12));
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, height - barHeight, width, barHeight);

  const fontSize = Math.max(12, Math.round(width * 0.022));
  ctx.font = `600 ${fontSize}px sans-serif`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(
    `e-PKL SMK Al-Fatah · ${watermarkMeta.studentName}`,
    14,
    height - barHeight + fontSize + 8
  );

  ctx.font = `500 ${Math.max(11, Math.round(fontSize * 0.88))}px monospace`;
  ctx.fillStyle = '#93c5fd';
  ctx.fillText(
    `${watermarkMeta.wibDateTime}  |  ${watermarkMeta.coordsText}`,
    14,
    height - 12
  );

  // Iteratively compress until < 300 KB
  let quality = 0.86;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size > MAX_BYTES && quality > 0.35) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, quality);
  }

  // If still > 300 KB, downscale dimensions 75%
  if (blob.size > MAX_BYTES) {
    const smaller = document.createElement('canvas');
    smaller.width = Math.round(width * 0.72);
    smaller.height = Math.round(height * 0.72);
    const sCtx = smaller.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      blob = await canvasToBlob(smaller, 0.7);
    }
  }

  const previewDataUrl = await blobToDataUrl(blob);
  const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '');
  const fileName = `${safeBase || 'jurnal'}_${Date.now()}.jpg`;

  return {
    blob,
    previewDataUrl,
    sizeKb: Math.round((blob.size / 1024) * 10) / 10,
    fileName,
  };
}

export async function uploadWatermarkedPhotoToStorage(
  uid: string,
  processed: ProcessedPhotoResult,
  isDemoMode: boolean
): Promise<string> {
  if (isDemoMode) {
    return processed.previewDataUrl;
  }
  const storagePath = `jurnal_photos/${uid}/${processed.fileName}`;
  const storageRef = ref(storage, storagePath);
  try {
    await uploadBytes(storageRef, processed.blob, { contentType: 'image/jpeg' });
    const downloadUrl = await getDownloadURL(storageRef);
    return downloadUrl;
  } catch {
    // Graceful fallback if Firebase Storage bucket rules are not yet enabled in Console
    return processed.previewDataUrl.slice(0, 580) === processed.previewDataUrl
      ? processed.previewDataUrl
      : '';
  }
}

export async function uploadWebDisplayPhoto(
  slotKey: string,
  file: File,
  isDemoMode: boolean,
  maxDimension = 1024
): Promise<string> {
  const img = await loadImageFromFile(file);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDimension || height > maxDimension) {
    const scale = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas browser tidak tersedia.');
  ctx.drawImage(img, 0, 0, width, height);

  const maxBytes = 140 * 1024;
  let quality = 0.84;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size > maxBytes && quality > 0.35) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, quality);
  }

  if (blob.size > maxBytes) {
    const smaller = document.createElement('canvas');
    smaller.width = Math.round(width * 0.7);
    smaller.height = Math.round(height * 0.7);
    const sCtx = smaller.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
      blob = await canvasToBlob(smaller, 0.68);
    }
  }

  const dataUrl = await blobToDataUrl(blob);
  if (isDemoMode) return dataUrl;

  const safeSlot = slotKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const storageRef = ref(storage, `web_media/${safeSlot}_${Date.now()}.jpg`);
  try {
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(storageRef);
  } catch {
    return dataUrl;
  }
}

export async function uploadProfileAvatar(
  uid: string,
  file: File,
  isDemoMode: boolean
): Promise<string> {
  const img = await loadImageFromFile(file);
  const maxDim = 256;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas browser tidak tersedia.');
  ctx.drawImage(img, 0, 0, width, height);

  const maxBytes = 24 * 1024;
  let quality = 0.82;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size > maxBytes && quality > 0.35) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, quality);
  }

  const dataUrl = await blobToDataUrl(blob);
  if (isDemoMode) return dataUrl;

  const storageRef = ref(storage, `avatars/${uid}/avatar_${Date.now()}.jpg`);
  try {
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(storageRef);
  } catch {
    return dataUrl.slice(0, 39500);
  }
}

export async function uploadSuratKeterangan(
  uid: string,
  file: File,
  isDemoMode: boolean
): Promise<{ url: string; fileName: string }> {
  const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (file.type === 'application/pdf' || safeBase.toLowerCase().endsWith('.pdf')) {
    if (isDemoMode) {
      return {
        url: 'data:text/plain;charset=utf-8,Surat%20Keterangan%20Resmi%20Terlampir',
        fileName: safeBase,
      };
    }
    const storageRef = ref(storage, `surat_keterangan/${uid}/${Date.now()}_${safeBase}`);
    try {
      await uploadBytes(storageRef, file, { contentType: 'application/pdf' });
      const url = await getDownloadURL(storageRef);
      return { url, fileName: safeBase };
    } catch {
      throw new Error(
        'Unggah PDF belum tersedia. Silakan unggah foto atau tangkapan layar surat keterangan (JPG/PNG).'
      );
    }
  }

  const img = await loadImageFromFile(file);
  const maxDim = 760;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas browser tidak tersedia.');
  ctx.drawImage(img, 0, 0, width, height);

  const maxBytes = 28 * 1024;
  let quality = 0.82;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size > maxBytes && quality > 0.35) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, quality);
  }

  const dataUrl = await blobToDataUrl(blob);
  const outName = `${safeBase.replace(/\.[^.]+$/, '') || 'surat'}_${Date.now()}.jpg`;
  if (isDemoMode) {
    return { url: dataUrl, fileName: outName };
  }

  const storageRef = ref(storage, `surat_keterangan/${uid}/${outName}`);
  try {
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    const url = await getDownloadURL(storageRef);
    return { url, fileName: outName };
  } catch {
    return { url: dataUrl.slice(0, 44500), fileName: outName };
  }
}


