import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { JurnalEntry, NilaiEntry, UserProfile } from '../types/epkl';

async function buildVerificationQrDataUrl(text: string): Promise<string> {
  try {
    return await QRCode.toDataURL(text, { width: 160, margin: 1 });
  } catch {
    return '';
  }
}

async function appendSignatureAndQr(
  doc: jsPDF,
  y: number,
  profile: UserProfile,
  docType: string,
  signatureDataUrl?: string
): Promise<void> {
  const pageHeight = 297;
  let sigY = y + 6;
  if (sigY > pageHeight - 52) {
    doc.addPage();
    sigY = 24;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(14, sigY, 196, sigY);
  sigY += 8;

  const verifyCode = `EPKL|${docType}|${profile.uid}|${profile.jurusan}|${new Date().toISOString().slice(0, 10)}`;
  const qrDataUrl = await buildVerificationQrDataUrl(verifyCode);

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', 14, sigY, 26, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Verifikasi Digital e-PKL', 14, sigY + 30);
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Banjarnegara, ${new Date().toLocaleDateString('id-ID')}`, 130, sigY + 2);
  doc.text('Pembimbing PKL / Instansi', 130, sigY + 7);

  if (signatureDataUrl && signatureDataUrl.startsWith('data:image/')) {
    try {
      doc.addImage(signatureDataUrl, 'PNG', 130, sigY + 9, 44, 16);
    } catch {
      // skip invalid image
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.text(profile.pembimbingNama || 'Pembimbing Lapangan', 130, sigY + 29);
}

export async function exportJurnalPdf(
  profile: UserProfile,
  jurnals: JurnalEntry[],
  signatureDataUrl?: string
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('JURNAL KEGIATAN PRAKTIK KERJA LAPANGAN (e-PKL)', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('SMK AL-FATAH BANJARNEGARA', 14, 24);
  doc.line(14, 27, 196, 27);

  doc.text(`Nama Peserta    : ${profile.nama}`, 14, 34);
  doc.text(`Kelas / Jurusan : ${profile.kelas || '-'} / ${profile.jurusan}`, 14, 40);
  doc.text(`Tempat PKL      : ${profile.idukaNama || 'Belum dipetakan'}`, 14, 46);
  doc.text(`Pembimbing      : ${profile.pembimbingNama || '-'}`, 14, 52);

  let y = 62;
  if (jurnals.length === 0) {
    doc.text('Belum ada catatan jurnal pada periode ini.', 14, y);
    y += 10;
  } else {
    jurnals.forEach((item, index) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const statusText =
        item.statusValidasi === 'approved'
          ? 'Tervalidasi'
          : item.statusValidasi === 'rejected'
          ? 'Perlu Revisi'
          : item.isDraft
          ? 'Draf'
          : 'Menunggu Validasi';
      const geoNote = item.geoVerified ? ' [GPS Terverifikasi]' : '';
      doc.text(
        `${index + 1}. ${item.tanggal} | ${item.kategori.toUpperCase()} | ${statusText}${geoNote}`,
        14,
        y
      );
      y += 5;

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      const elemenLines = doc.splitTextToSize(`Elemen: ${item.elemenJudul}`, 182);
      doc.text(elemenLines, 14, y);
      y += elemenLines.length * 4.5;

      doc.setFont('helvetica', 'normal');
      const descLines = doc.splitTextToSize(item.deskripsi, 182);
      doc.text(descLines, 14, y);
      y += descLines.length * 4.5 + 4;
    });
  }

  await appendSignatureAndQr(doc, y, profile, 'JURNAL', signatureDataUrl);
  doc.save(`jurnal-epkl-${profile.nama.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

export async function exportAbsensiPdf(
  profile: UserProfile,
  monthLabel: string,
  rows: Array<{ iso: string; dayName: string; kode: string; ket: string }>,
  signatureDataUrl?: string
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('REKAP KEHADIRAN HARIAN PESERTA PKL (e-PKL)', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`SMK AL-FATAH BANJARNEGARA · Periode ${monthLabel}`, 14, 24);
  doc.line(14, 27, 196, 27);

  doc.text(`Nama Peserta    : ${profile.nama}`, 14, 34);
  doc.text(`Kelas / Jurusan : ${profile.kelas || '-'} / ${profile.jurusan}`, 14, 40);
  doc.text(`Tempat PKL      : ${profile.idukaNama || '-'}`, 14, 46);

  let y = 56;
  doc.setFont('helvetica', 'bold');
  doc.text('Tanggal', 14, y);
  doc.text('Hari', 48, y);
  doc.text('Kode', 80, y);
  doc.text('Keterangan', 102, y);
  doc.line(14, y + 2, 196, y + 2);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  rows.forEach((r) => {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    doc.text(r.iso, 14, y);
    doc.text(r.dayName, 48, y);
    doc.text(r.kode === '✓' ? 'H' : r.kode, 82, y);
    doc.text(r.ket, 102, y);
    y += 5.5;
  });

  await appendSignatureAndQr(doc, y, profile, 'ABSENSI', signatureDataUrl);
  doc.save(`absensi-epkl-${monthLabel}-${profile.nama.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

export async function exportNilaiPdf(
  profile: UserProfile,
  nilais: NilaiEntry[],
  signatureDataUrl?: string
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('TRANSKRIP NILAI & SERTIFIKAT PKL (e-PKL)', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('SMK AL-FATAH BANJARNEGARA', 14, 24);
  doc.line(14, 27, 196, 27);

  doc.text(`Nama Peserta    : ${profile.nama}`, 14, 34);
  doc.text(`Kelas / Jurusan : ${profile.kelas || '-'} / ${profile.jurusan}`, 14, 40);
  doc.text(`Mitra IDUKA     : ${profile.idukaNama || '-'}`, 14, 46);

  let y = 58;
  doc.setFont('helvetica', 'bold');
  doc.text('Elemen Capaian Pembelajaran', 14, y);
  doc.text('Skor', 148, y);
  doc.text('Predikat', 168, y);
  doc.line(14, y + 2, 196, y + 2);
  y += 8;

  doc.setFont('helvetica', 'normal');
  if (nilais.length === 0) {
    doc.text('Nilai belum diterbitkan oleh pembimbing.', 14, y);
    y += 10;
  } else {
    let total = 0;
    nilais.forEach((n) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      total += n.skor;
      const lines = doc.splitTextToSize(n.elemenJudul, 128);
      doc.text(lines, 14, y);
      doc.text(String(n.skor), 148, y);
      doc.text(n.predikat, 168, y);
      y += Math.max(lines.length * 5, 7) + 2;
    });

    const avg = (total / nilais.length).toFixed(1);
    doc.line(14, y, 196, y);
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.text(`Rata-rata Nilai Akhir: ${avg}`, 14, y);
    y += 8;
  }

  await appendSignatureAndQr(doc, y, profile, 'NILAI', signatureDataUrl);
  doc.save(`nilai-epkl-${profile.nama.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}
