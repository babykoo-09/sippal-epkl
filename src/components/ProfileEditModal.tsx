import React, { useEffect, useState } from 'react';
import { Pencil, RotateCcw, Upload, X } from 'lucide-react';
import { useEpkl } from '../context/EpklContext';
import type { JurusanCode } from '../types/epkl';
import { uploadProfileAvatar } from '../utils/imageWatermark';
import { ROLE_LABELS } from '../utils/rbac';

interface ProfileEditModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (msg: string) => void;
}

export function ProfileEditModal({ open, onClose, onSaved }: ProfileEditModalProps) {
  const { profile, privateInfo, isDemoMode, webSettings, updateUserProfile } = useEpkl();

  const [nama, setNama] = useState('');
  const [jurusan, setJurusan] = useState<JurusanCode>('PPLG');
  const [kelas, setKelas] = useState('');
  const [telepon, setTelepon] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open || !profile) return;
    setNama(profile.nama || '');
    setJurusan(profile.jurusan || 'PPLG');
    setKelas(profile.kelas || '');
    setTelepon(privateInfo?.telepon || '');
    setAvatarUrl(profile.avatarUrl || '');
    setErrorMsg('');
  }, [open, profile, privateInfo?.telepon]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !profile) return null;

  const fallbackPhoto =
    webSettings.heroImageUrl || '/src/assets/images/hero_sekolah_pkl_1797487381801.jpg';
  const previewSrc = avatarUrl.trim() || fallbackPhoto;
  const isSiswa = profile.role === 'siswa';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (nama.trim().length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile(
        {
          nama: nama.trim(),
          jurusan,
          kelas: kelas.trim(),
          avatarUrl: avatarUrl.trim(),
        },
        { telepon: telepon.trim() }
      );
      onSaved?.('Profil Anda berhasil diperbarui.');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-title"
      className="fixed inset-0 z-[300] bg-[#1A221A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="epkl-card max-w-lg w-full p-6 space-y-5 max-h-[92dvh] overflow-y-auto epkl-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE2D8] pb-3.5">
          <div>
            <h2
              id="edit-profile-title"
              className="text-lg font-bold text-[#1A221A] flex items-center gap-2 tracking-[-0.02em]"
            >
              <Pencil className="w-4 h-4 text-[#228B22]" />
              <span>Ubah Profil Pengguna</span>
            </h2>
            <p className="text-xs text-[#4A554A] mt-0.5">
              Peran: <strong className="text-[#196B19]">{ROLE_LABELS[profile.role]}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog ubah profil"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#4A554A] hover:bg-[#F0F0F0] hover:text-[#1A221A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#FDF0F0] border border-[#CC0000]/30 text-xs text-[#990000]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Foto Profil */}
          <div className="p-4 rounded-lg border border-[#DCE2D8] bg-[#F6F8F4] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-28 aspect-[4/3] rounded-lg overflow-hidden border border-[#DCE2D8] bg-[#F0F0F0] shrink-0">
                <img
                  src={previewSrc}
                  alt={`Foto profil ${nama || profile.nama}`}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#1A221A]">Foto Profil</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="epkl-btn-outline min-h-[40px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap bg-white">
                    <Upload className="w-3.5 h-3.5 text-[#228B22]" />
                    <span>{uploading ? 'Memproses...' : 'Unggah Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploading || saving}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploading(true);
                        setErrorMsg('');
                        try {
                          const url = await uploadProfileAvatar(profile.uid, file, isDemoMode);
                          setAvatarUrl(url);
                        } catch {
                          setErrorMsg('Gagal memproses berkas foto profil.');
                        } finally {
                          setUploading(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl('')}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DCE2D8] bg-white text-xs font-semibold text-[#8A6500] hover:bg-[#FFFBEB] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Foto Bawaan</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="modal-avatar-url" className="text-[11px] font-medium text-[#4A554A]">
                Atau tempel URL foto profil (opsional)
              </label>
              <input
                id="modal-avatar-url"
                type="text"
                value={avatarUrl.startsWith('data:image/') ? '' : avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder={
                  avatarUrl.startsWith('data:image/')
                    ? 'Foto unggahan siap disimpan'
                    : 'https://...'
                }
                disabled={saving}
                className="epkl-input w-full h-10 px-3 text-xs font-mono bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="modal-nama" className="block text-xs font-semibold text-[#1A221A]">
              Nama Lengkap
            </label>
            <input
              id="modal-nama"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              disabled={saving}
              className="epkl-input w-full h-11 px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="modal-jurusan" className="block text-xs font-semibold text-[#1A221A]">
                Jurusan
              </label>
              <select
                id="modal-jurusan"
                value={jurusan}
                onChange={(e) => setJurusan(e.target.value as JurusanCode)}
                disabled={saving}
                className="epkl-input w-full h-11 px-3 text-sm"
              >
                <option value="PPLG">PPLG</option>
                <option value="TKR">TKR</option>
                <option value="AKL">AKL</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="modal-kelas" className="block text-xs font-semibold text-[#1A221A]">
                {isSiswa ? 'Kelas' : 'Jabatan / Keterangan'}
              </label>
              <input
                id="modal-kelas"
                type="text"
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder={isSiswa ? 'XII PPLG 1' : 'Guru Pembimbing'}
                maxLength={40}
                disabled={saving}
                className="epkl-input w-full h-11 px-3.5 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="modal-telepon" className="block text-xs font-semibold text-[#1A221A]">
              Nomor Telepon / WhatsApp (Opsional)
            </label>
            <input
              id="modal-telepon"
              type="tel"
              value={telepon}
              onChange={(e) => setTelepon(e.target.value)}
              placeholder="08xxxxxxxxxx"
              maxLength={30}
              disabled={saving}
              className="epkl-input w-full h-11 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#DCE2D8]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="epkl-btn-outline min-h-[44px] px-4 py-2 text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="epkl-btn-primary min-h-[44px] px-5 py-2 text-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
