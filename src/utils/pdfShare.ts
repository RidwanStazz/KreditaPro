import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Pengaturan } from '../types';
import type { ReceiptPayload } from '../components/modals/PaymentModal';
import { resolveKrediturIdentity, type ContractPayload } from './finance';
import {
  buildContractPdfTitle,
  buildReceiptPdfTitle,
  diffDaysISO,
  formatDendaLabel,
  formatMetodeBungaLabel,
  formatRupiah,
  formatSkemaTenorLabel,
  formatTanggalID,
  isValidISODate,
  normalizeWaPhone,
} from './format';

export type PdfWaAction = 'share_file' | 'download_and_wa' | 'download_only';

export type PdfWaResult =
  | { status: 'shared'; fileName: string; captionCopied: boolean }
  | { status: 'cancelled'; fileName: string }
  | { status: 'downloaded_open_wa'; fileName: string }
  | { status: 'downloaded_no_phone'; fileName: string };

export interface GeneratedPdf {
  blob: Blob;
  fileName: string;
  file: File;
}

export function ensurePdfExtension(title: string): string {
  const cleaned = title
    .replace(/[/\\:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || 'Dokumen';
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}

export function resolvePdfWaAction(params: {
  canShareFile: boolean;
  hasValidPhone: boolean;
  preferDirectWa?: boolean;
}): PdfWaAction {
  if (!params.preferDirectWa && params.canShareFile) {
    return 'share_file';
  }
  return params.hasValidPhone ? 'download_and_wa' : 'download_only';
}

export function canSharePdfFile(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function supportsNativePdfShare(): boolean {
  if (typeof navigator === 'undefined' || typeof File === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File(['%PDF-'], 'probe.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function copyTextBestEffort(text: string): Promise<boolean> {
  if (!text || typeof navigator === 'undefined') return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Clipboard API may be blocked without focus or permission
  }
  return false;
}

export function buildPdfFile(blob: Blob, fileName: string): File {
  return new File([blob], fileName, {
    type: 'application/pdf',
    lastModified: Date.now(),
  });
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function openExternalLinkSafe(url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadAndOpenWaDirect(params: {
  pdf: GeneratedPdf;
  phone: string;
  waUrl: string;
}): PdfWaResult {
  const hasValidPhone = Boolean(normalizeWaPhone(params.phone));
  downloadBlob(params.pdf.blob, params.pdf.fileName);

  if (hasValidPhone) {
    openExternalLinkSafe(params.waUrl);
    return { status: 'downloaded_open_wa', fileName: params.pdf.fileName };
  }

  return { status: 'downloaded_no_phone', fileName: params.pdf.fileName };
}

export async function shareOrDownloadPdfToWa(params: {
  pdf: GeneratedPdf;
  phone: string;
  waUrl: string;
  title: string;
  text: string;
  preferDirectWa?: boolean;
}): Promise<PdfWaResult> {
  const hasValidPhone = Boolean(normalizeWaPhone(params.phone));
  const action = resolvePdfWaAction({
    canShareFile: canSharePdfFile(params.pdf.file),
    hasValidPhone,
    preferDirectWa: params.preferDirectWa,
  });

  if (action === 'share_file') {
    // Start clipboard backup without awaiting first so iOS/Android keeps user activation for navigator.share
    const copyPromise = copyTextBestEffort(params.text);
    try {
      await navigator.share({
        files: [params.pdf.file],
        title: params.title,
        text: params.text,
      });
      const captionCopied = await copyPromise;
      return { status: 'shared', fileName: params.pdf.fileName, captionCopied };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled', fileName: params.pdf.fileName };
      }
      if (err instanceof Error && err.name === 'AbortError') {
        return { status: 'cancelled', fileName: params.pdf.fileName };
      }
      // Fall through to download + WA link fallback on share failure
    }
  }

  return downloadAndOpenWaDirect({
    pdf: params.pdf,
    phone: params.phone,
    waUrl: params.waUrl,
  });
}

let cachedLogoPromise: Promise<string | null> | null = null;

function renderRoundedLogoFromImg(img: HTMLImageElement, size = 240): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const r = Math.round(size * 0.22);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(size - r, 0);
    ctx.quadraticCurveTo(size, 0, size, r);
    ctx.lineTo(size, size - r);
    ctx.quadraticCurveTo(size, size, size - r, size);
    ctx.lineTo(r, size);
    ctx.quadraticCurveTo(0, size, 0, size - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = '#312e81';
    ctx.fillRect(0, 0, size, size);

    // Match BrandLogo's subtle zoom crop
    const scale = 1.25;
    const drawW = size * scale;
    const drawH = size * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function loadLogoDataUrl(src: string): Promise<string | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve(renderRoundedLogoFromImg(img));
    };
    img.onerror = () => {
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => resolve(renderRoundedLogoFromImg(fallback));
      fallback.onerror = () => resolve(null);
      fallback.src = '/pwa-192x192.png';
    };
    img.src = src;
  });

  return cachedLogoPromise;
}

interface PreparedImage {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
  width: number;
  height: number;
}

function prepareProofImageForPdf(dataUrl: string): Promise<PreparedImage | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || img.width || 1;
      const natH = img.naturalHeight || img.height || 1;
      try {
        const isPng = dataUrl.startsWith('data:image/png');
        const isJpeg = dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg');
        if (isJpeg || isPng) {
          resolve({
            dataUrl,
            format: isPng ? 'PNG' : 'JPEG',
            width: natW,
            height: natH,
          });
          return;
        }
        // Convert WebP / GIF via canvas so jsPDF always accepts it
        const canvas = document.createElement('canvas');
        canvas.width = natW;
        canvas.height = natH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, natW, natH);
        ctx.drawImage(img, 0, 0, natW, natH);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.85),
          format: 'JPEG',
          width: natW,
          height: natH,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function drawDashedLine(doc: jsPDF, x1: number, x2: number, y: number): void {
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.35);
  doc.setLineDashPattern([1.6, 1.4], 0);
  doc.line(x1, y, x2, y);
  doc.setLineDashPattern([], 0);
}

function drawKeyValueRow(
  doc: jsPDF,
  label: string,
  value: string,
  xLeft: number,
  xRight: number,
  y: number,
  opts?: { boldValue?: boolean; valueColor?: [number, number, number]; mono?: boolean; fontSize?: number }
): number {
  const fontSize = opts?.fontSize ?? 9.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(label, xLeft, y);

  doc.setFont(opts?.mono ? 'courier' : 'helvetica', opts?.boldValue ? 'bold' : 'normal');
  if (opts?.valueColor) {
    doc.setTextColor(opts.valueColor[0], opts.valueColor[1], opts.valueColor[2]);
  } else {
    doc.setTextColor(15, 23, 42); // slate-900
  }
  const maxValW = (xRight - xLeft) * 0.62;
  const wrapped = doc.splitTextToSize(value || '-', maxValW) as string[];
  doc.text(wrapped, xRight, y, { align: 'right' });
  const lines = Math.max(1, wrapped.length);
  return y + lines * (fontSize * 0.48) + 2.3;
}

export async function generateReceiptPdf(
  receipt: ReceiptPayload,
  pengaturan: Pengaturan,
  options: {
    includeProofImage: boolean;
    proofFileName: string;
    logoDataUrl?: string | null;
  }
): Promise<GeneratedPdf> {
  const fileName = ensurePdfExtension(buildReceiptPdfTitle(receipt));
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const cardW = 148;
  const cardX = (pageW - cardW) / 2;
  const cardTop = 18;
  const padX = 12;
  const innerLeft = cardX + padX;
  const innerRight = cardX + cardW - padX;
  const innerW = innerRight - innerLeft;

  const preparedProof =
    options.includeProofImage &&
    receipt.buktiBayar &&
    !receipt.buktiBayar.startsWith('data:application/pdf')
      ? await prepareProofImageForPdf(receipt.buktiBayar)
      : null;

  // Estimate proof image height cleanly so the receipt stays on 1 A4 page
  let proofBoxH = 0;
  let proofDrawW = 0;
  let proofDrawH = 0;
  if (preparedProof) {
    const maxW = innerW - 4;
    const maxH = 74;
    const ratio = preparedProof.width / preparedProof.height;
    proofDrawW = maxW;
    proofDrawH = proofDrawW / ratio;
    if (proofDrawH > maxH) {
      proofDrawH = maxH;
      proofDrawW = proofDrawH * ratio;
    }
    proofBoxH = 12 + proofDrawH + 4;
  }

  // First compute content height by tracking y inside a dry buffer pass? Better: compute dynamic bottom & draw card border afterward via rect at z-order (or draw white bg + content, then stroke border on top).
  let y = cardTop + 12;

  // Top accent bar inside card (inset to match outer rounded corners cleanly)
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.roundedRect(innerLeft, cardTop + 5.5, innerW, 1.8, 0.9, 0.9, 'F');

  // Logo
  if (options.logoDataUrl) {
    const logoSize = 15;
    doc.addImage(options.logoDataUrl, 'PNG', pageW / 2 - logoSize / 2, y, logoSize, logoSize);
    y += logoSize + 5;
  } else {
    y += 1;
  }

  // Business name & address
  const kreditur = resolveKrediturIdentity(pengaturan);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(kreditur.namaUsaha, pageW / 2, y, { align: 'center' });
  y += 5;

  if (pengaturan.alamatUsaha) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const addrLines = doc.splitTextToSize(pengaturan.alamatUsaha, innerW - 10) as string[];
    doc.text(addrLines, pageW / 2, y, { align: 'center' });
    y += addrLines.length * 3.8 + 2.5;
  } else {
    y += 2;
  }

  // Title + status pill
  const statusText = receipt.status === 'lunas' ? 'LUNAS' : 'SEBAGIAN';
  const titleText = 'BUKTI PEMBAYARAN ANGSURAN RESMI';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const titleW = doc.getTextWidth(titleText);
  doc.setFontSize(7.5);
  const pillW = doc.getTextWidth(statusText) + 6;
  const groupW = titleW + 3 + pillW;
  const groupStart = pageW / 2 - groupW / 2;

  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87); // emerald-700
  doc.text(titleText, groupStart, y + 0.6);

  if (receipt.status === 'lunas') {
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(110, 231, 183); // emerald-300
    doc.setTextColor(4, 120, 87);
  } else {
    doc.setFillColor(255, 251, 235); // amber-50
    doc.setDrawColor(252, 211, 77); // amber-300
    doc.setTextColor(146, 64, 14); // amber-800
  }
  doc.setLineWidth(0.3);
  doc.roundedRect(groupStart + titleW + 3, y - 3.3, pillW, 5.2, 1.2, 1.2, 'FD');
  doc.setFontSize(7.5);
  doc.text(statusText, groupStart + titleW + 3 + pillW / 2, y + 0.3, { align: 'center' });

  y += 7;
  drawDashedLine(doc, innerLeft, innerRight, y);
  y += 7;

  // Reference & Debtor details
  y = drawKeyValueRow(doc, 'No. Referensi', receipt.idReferensi, innerLeft, innerRight, y, {
    mono: true,
    boldValue: true,
  });
  y = drawKeyValueRow(
    doc,
    'Tanggal Bayar',
    formatTanggalID(receipt.tanggalBayar),
    innerLeft,
    innerRight,
    y
  );
  y = drawKeyValueRow(doc, 'Nama Debitur', receipt.namaDebitur, innerLeft, innerRight, y, {
    boldValue: true,
  });
  if (kreditur.isSeparateSigner) {
    y = drawKeyValueRow(doc, 'Diterima Oleh', kreditur.namaPenandatangan, innerLeft, innerRight, y, {
      boldValue: true,
    });
  }
  if (receipt.noWaDebitur) {
    y = drawKeyValueRow(doc, 'No. WhatsApp', receipt.noWaDebitur, innerLeft, innerRight, y, {
      mono: true,
    });
  }
  y = drawKeyValueRow(doc, 'ID Pinjaman', receipt.idPinjaman, innerLeft, innerRight, y, {
    mono: true,
  });
  const angsuranLabel = receipt.isPelunasanPinjaman
    ? `Pelunasan Penuh (${receipt.jumlahTenor} Tenor)`
    : `Cicilan ke-${receipt.cicilanKe} dari ${receipt.jumlahTenor}`;
  y = drawKeyValueRow(doc, 'Angsuran', angsuranLabel, innerLeft, innerRight, y);

  y += 2;
  drawDashedLine(doc, innerLeft, innerRight, y);
  y += 7;

  // Allocation breakdown
  y = drawKeyValueRow(
    doc,
    'Alokasi Pokok',
    formatRupiah(receipt.pokokDibayar),
    innerLeft,
    innerRight,
    y
  );
  y = drawKeyValueRow(
    doc,
    'Alokasi Bunga',
    formatRupiah(receipt.bungaDibayar),
    innerLeft,
    innerRight,
    y
  );
  y = drawKeyValueRow(
    doc,
    'Denda Keterlambatan',
    formatRupiah(receipt.dendaDibayar),
    innerLeft,
    innerRight,
    y
  );

  // Total Diterima highlight box
  y += 1.5;
  doc.setFillColor(236, 253, 245); // emerald-50
  doc.setDrawColor(167, 243, 208); // emerald-200
  doc.setLineWidth(0.35);
  doc.roundedRect(innerLeft, y - 1, innerW, 12, 2.2, 2.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Total Diterima', innerLeft + 4, y + 6.4);

  doc.setFontSize(12);
  doc.setTextColor(4, 120, 87);
  doc.text(formatRupiah(receipt.nominalDibayar), innerRight - 4, y + 6.6, { align: 'right' });

  y += 15;
  drawDashedLine(doc, innerLeft, innerRight, y);
  y += 6.5;

  // Footer status & note
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Status: ${receipt.status === 'lunas' ? 'LUNAS' : 'PEMBAYARAN SEBAGIAN'}`,
    innerLeft,
    y
  );

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  const noteLines = doc.splitTextToSize(
    receipt.keterangan || 'Sah tanpa tanda tangan basah',
    innerW * 0.56
  ) as string[];
  doc.text(noteLines, innerRight, y, { align: 'right' });
  y += Math.max(1, noteLines.length) * 3.8 + 3;

  // Optional payment proof attachment
  if (preparedProof) {
    drawDashedLine(doc, innerLeft, innerRight, y);
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const caption = doc.splitTextToSize(
      `Lampiran Bukti Pembayaran (${options.proofFileName})`,
      innerW
    ) as string[];
    doc.text(caption, innerLeft, y);
    y += caption.length * 3.6 + 1.5;

    const imgX = pageW / 2 - proofDrawW / 2;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(innerLeft, y, innerW, proofDrawH + 4, 2, 2, 'FD');
    doc.addImage(preparedProof.dataUrl, preparedProof.format, imgX, y + 2, proofDrawW, proofDrawH);
    y += proofBoxH - 4;
  }

  if (kreditur.isSeparateSigner) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Penerima pembayaran: ${kreditur.namaPenandatangan} (${kreditur.namaUsaha})`,
      pageW / 2,
      y + 3.5,
      { align: 'center' }
    );
    y += 4.5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Kwitansi ini diterbitkan secara elektronik dan sah tanpa tanda tangan basah.',
    pageW / 2,
    y + 4,
    { align: 'center' }
  );
  const cardBottom = y + 11;

  // Outer crisp border around the receipt card
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.roundedRect(cardX, cardTop, cardW, cardBottom - cardTop, 3.5, 3.5, 'S');

  doc.setProperties({
    title: buildReceiptPdfTitle(receipt),
    subject: `Kwitansi Pembayaran ${receipt.idPinjaman}`,
    author: kreditur.namaPenandatangan,
    creator: kreditur.namaUsaha,
  });

  const blob = doc.output('blob');
  return {
    blob,
    fileName,
    file: buildPdfFile(blob, fileName),
  };
}

export async function generateContractPdf(
  contract: ContractPayload,
  pengaturan: Pengaturan,
  options?: {
    logoDataUrl?: string | null;
  }
): Promise<GeneratedPdf> {
  const pdfTitle = buildContractPdfTitle({
    namaDebitur: contract.debitur.nama,
    idPinjaman: contract.idPinjaman,
    isDraft: contract.isDraft,
  });
  const fileName = ensurePdfExtension(pdfTitle);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  let y = 14;

  const firstDue = contract.jadwal[0]?.tanggalJatuhTempo;
  const lastDue = contract.jadwal[contract.jadwal.length - 1]?.tanggalJatuhTempo;
  const totalHari =
    lastDue && isValidISODate(contract.tanggalPinjam) && isValidISODate(lastDue)
      ? diffDaysISO(contract.tanggalPinjam, lastDue)
      : null;
  const skemaLabel = formatSkemaTenorLabel(
    {
      skemaTenor: contract.skemaTenor,
      jumlahTenor: contract.jumlahTenor,
      tanggalPinjam: contract.tanggalPinjam,
      intervalHari: contract.intervalHari,
    },
    lastDue
  );
  const bungaLabel = formatMetodeBungaLabel(
    contract.metodeBunga,
    contract.nilaiBunga,
    contract.skemaTenor === 'sekali_bayar'
  );
  const dendaLabel = formatDendaLabel(
    contract.dendaTipe,
    contract.dendaNilai,
    contract.gracePeriod
  );
  const adminTipeLabel =
    contract.biayaAdminTipe === 'tambah_tagihan' ? 'Tambahkan ke Tagihan' : 'Potong Dana Cair';

  // Letterhead / Kop Surat
  const logoSize = 13;
  const textStartX = options?.logoDataUrl ? marginX + logoSize + 3.5 : marginX;
  if (options?.logoDataUrl) {
    doc.addImage(options.logoDataUrl, 'PNG', marginX, y, logoSize, logoSize);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pengaturan.namaUsaha || 'KreditaPro', textStartX, y + 5.2);

  if (pengaturan.alamatUsaha) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const addr = doc.splitTextToSize(pengaturan.alamatUsaha, contentW * 0.5) as string[];
    doc.text(addr, textStartX, y + 9.5);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(49, 46, 129); // indigo-900
  doc.text('SURAT PERJANJIAN PINJAMAN', pageW - marginX, y + 5.2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const nomorLabel = contract.isDraft
    ? `DRAF PRATINJAU  ·  ${formatTanggalID(contract.tanggalPinjam)}`
    : `No. KTR/${contract.idPinjaman}  ·  ${formatTanggalID(contract.tanggalPinjam)}`;
  doc.text(nomorLabel, pageW - marginX, y + 9.8, { align: 'right' });

  y += 16;
  doc.setDrawColor(49, 46, 129);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageW - marginX, y);
  y += 6;

  // Intro paragraph
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const introText = `Pada hari ini, tanggal ${formatTanggalID(contract.tanggalPinjam)}, telah dibuat dan disepakati perjanjian pinjam-meminjam dana antara kedua belah pihak berikut:`;
  const introLines = doc.splitTextToSize(introText, contentW) as string[];
  doc.text(introLines, marginX, y);
  y += introLines.length * 4 + 3.5;

  // Two-column party cards
  const colGap = 4;
  const colW = (contentW - colGap) / 2;

  const drawPartyRows = (
    rows: Array<[string, string, boolean?]>,
    xStart: number,
    width: number,
    yStart: number,
    dryRun: boolean
  ): number => {
    let curY = yStart;
    const labelW = 24;
    const valW = width - labelW - 5;
    for (const [label, val, bold] of rows) {
      const wrapped = doc.splitTextToSize(val || '-', valW) as string[];
      if (!dryRun) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(label, xStart + 3, curY);

        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setTextColor(15, 23, 42);
        doc.text(wrapped, xStart + width - 3, curY, { align: 'right' });
      }
      curY += Math.max(1, wrapped.length) * 3.5 + 1.3;
    }
    return curY;
  };

  const kreditur = resolveKrediturIdentity(pengaturan);
  const p1Rows: Array<[string, string, boolean?]> = [
    ['Nama Lengkap', kreditur.namaPenandatangan, true],
  ];
  if (kreditur.nikPenandatangan) {
    p1Rows.push(['NIK / KTP', kreditur.nikPenandatangan]);
  }
  if (kreditur.isSeparateSigner) {
    p1Rows.push(['Unit / Usaha', kreditur.namaUsaha]);
  }
  p1Rows.push(['Alamat', pengaturan.alamatUsaha || '-']);
  p1Rows.push(['Rek. Resmi', pengaturan.rekeningPembayaran || '-']);
  const p2Rows: Array<[string, string, boolean?]> = [
    ['Nama Lengkap', contract.debitur.nama || '-', true],
    ['NIK / KTP', contract.debitur.nik || '-'],
    ['No. WhatsApp', contract.debitur.noWa || '-'],
    ['Alamat', contract.debitur.alamat || '-'],
  ];
  if (contract.debitur.kontakDarurat) {
    p2Rows.push(['Kontak Darurat', contract.debitur.kontakDarurat]);
  }

  const p1Height = drawPartyRows(p1Rows, marginX, colW, 0, true) + 9.5;
  const p2Height = drawPartyRows(p2Rows, marginX + colW + colGap, colW, 0, true) + 9.5;
  const partyBoxH = Math.max(p1Height, p2Height);

  // Draw Pihak Pertama box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, colW, partyBoxH, 2.2, 2.2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(67, 56, 202); // indigo-700
  doc.text('PIHAK PERTAMA (PEMBERI PINJAMAN)', marginX + 3, y + 4.8);
  drawPartyRows(p1Rows, marginX, colW, y + 9.2, false);

  // Draw Pihak Kedua box
  const p2X = marginX + colW + colGap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(p2X, y, colW, partyBoxH, 2.2, 2.2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(67, 56, 202);
  doc.text('PIHAK KEDUA (PENERIMA PINJAMAN)', p2X + 3, y + 4.8);
  drawPartyRows(p2Rows, p2X, colW, y + 9.2, false);

  y += partyBoxH + 6;

  // Pasal 1 header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('PASAL 1 — RINCIAN PINJAMAN & BIAYA', marginX, y);
  y += 1.8;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageW - marginX, y);
  y += 3.5;

  // 4 Metric cards
  const mGap = 2.5;
  const mW = (contentW - mGap * 3) / 4;
  const mH = 14.5;
  const metricCards: Array<{
    label: string;
    value: string;
    bg: [number, number, number];
    border: [number, number, number];
    labelColor: [number, number, number];
    valColor: [number, number, number];
  }> = [
    {
      label: 'Pokok Pinjaman',
      value: formatRupiah(contract.pokok),
      bg: [255, 255, 255],
      border: [226, 232, 240],
      labelColor: [100, 116, 139],
      valColor: [15, 23, 42],
    },
    {
      label: 'Dana Cair Bersih',
      value: formatRupiah(contract.danaCairBersih),
      bg: [238, 242, 255],
      border: [199, 210, 254],
      labelColor: [49, 46, 129],
      valColor: [67, 56, 202],
    },
    {
      label: 'Total Bunga / Jasa',
      value: formatRupiah(contract.totalBunga),
      bg: [236, 253, 245],
      border: [167, 243, 208],
      labelColor: [6, 78, 59],
      valColor: [4, 120, 87],
    },
    {
      label: 'Total Pengembalian',
      value: formatRupiah(contract.totalTagihan),
      bg: [245, 243, 255],
      border: [221, 214, 254],
      labelColor: [76, 29, 149],
      valColor: [91, 33, 182],
    },
  ];

  metricCards.forEach((mc, i) => {
    const mx = marginX + i * (mW + mGap);
    doc.setFillColor(mc.bg[0], mc.bg[1], mc.bg[2]);
    doc.setDrawColor(mc.border[0], mc.border[1], mc.border[2]);
    doc.setLineWidth(0.3);
    doc.roundedRect(mx, y, mW, mH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(mc.labelColor[0], mc.labelColor[1], mc.labelColor[2]);
    doc.text(mc.label, mx + 2.8, y + 4.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(mc.valColor[0], mc.valColor[1], mc.valColor[2]);
    doc.text(mc.value, mx + 2.8, y + 10.6);
  });

  y += mH + 5;

  // Detail 2-column grid
  const periodeStr =
    firstDue && lastDue
      ? contract.jadwal.length === 1
        ? `${formatTanggalID(lastDue)}${totalHari !== null ? ` (${totalHari} hr)` : ''}`
        : `${formatTanggalID(firstDue)} – ${formatTanggalID(lastDue)}${
            totalHari !== null ? ` (${totalHari} hr)` : ''
          }`
      : '-';

  const detailRow = (
    lx: number,
    lw: number,
    label: string,
    val: string,
    ry: number
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text(label, lx, ry);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(val, lx + lw, ry, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.25);
    doc.line(lx, ry + 1.5, lx + lw, ry + 1.5);
  };

  const dGap = 8;
  const dW = (contentW - dGap) / 2;
  detailRow(marginX, dW, 'Skema & Tenor', skemaLabel, y);
  detailRow(marginX + dW + dGap, dW, 'Metode & Bunga', bungaLabel, y);
  y += 5.5;
  detailRow(
    marginX,
    dW,
    'Biaya Admin',
    contract.biayaAdmin > 0 ? `${formatRupiah(contract.biayaAdmin)} (${adminTipeLabel})` : 'Rp 0',
    y
  );
  detailRow(marginX + dW + dGap, dW, 'Periode Pinjaman', periodeStr, y);
  y += 5.5;
  detailRow(marginX, contentW, 'Denda Keterlambatan', dendaLabel, y);
  y += 5.5;

  // Optional Agunan box
  if (contract.agunan) {
    const agText = `Agunan / Jaminan: ${contract.agunan.jenis} — ${contract.agunan.deskripsi} (Taksiran ${formatRupiah(contract.agunan.nilai)}).`;
    const agLines = doc.splitTextToSize(agText, contentW - 8) as string[];
    const agH = agLines.length * 3.8 + 4.5;
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(252, 211, 77);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y - 1, contentW, agH, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(120, 53, 15);
    doc.text(agLines, marginX + 4, y + 3.4);
    y += agH + 3.5;
  } else {
    y += 1.5;
  }

  // Pasal 2 header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`PASAL 2 — JADWAL PEMBAYARAN (${contract.jadwal.length} ANGSURAN)`, marginX, y);
  y += 1.8;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageW - marginX, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [['KE', 'JATUH TEMPO', 'POKOK', 'BUNGA', 'TOTAL BAYAR', 'SISA POKOK']],
    body: contract.jadwal.map((row) => [
      String(row.cicilanKe),
      formatTanggalID(row.tanggalJatuhTempo),
      formatRupiah(row.pokok),
      formatRupiah(row.bunga),
      formatRupiah(row.total),
      formatRupiah(row.sisaPokok),
    ]),
    foot: [
      [
        'Total',
        '',
        formatRupiah(contract.totalPokokDitagih),
        formatRupiah(contract.totalBunga),
        formatRupiah(contract.totalTagihan),
        'Rp 0',
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: contract.jadwal.length > 18 ? 7.4 : 8.1,
      cellPadding: contract.jadwal.length > 18 ? 1.5 : 2.1,
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [71, 85, 105],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    footStyles: {
      fillColor: [238, 242, 255],
      textColor: [30, 27, 75],
      fontStyle: 'bold',
      fontSize: 8.1,
    },
    columnStyles: {
      0: { cellWidth: 12, fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { cellWidth: 34 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold', textColor: [67, 56, 202] },
      5: { halign: 'right', textColor: [100, 116, 139] },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 2) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'foot' && data.column.index >= 2) {
        data.cell.styles.halign = 'right';
      }
    },
    showFoot: 'lastPage',
  });

  const lastTable = doc as unknown as { lastAutoTable?: { finalY: number } };
  y = (lastTable.lastAutoTable?.finalY ?? y + 20) + 6;

  // Pasal 3 provisions
  const clauses: string[] = [
    `1. Pihak Kedua wajib melakukan pembayaran sesuai jadwal pada Pasal 2 melalui rekening resmi ${
      pengaturan.rekeningPembayaran || '-'
    } atau tunai dengan meminta kwitansi resmi, serta mengirimkan bukti transfer kepada Pihak Pertama.`,
    `2. Apabila terjadi keterlambatan melewati masa tenggang (${contract.gracePeriod} hari), dikenakan denda sebesar ${
      contract.dendaTipe === 'nominal'
        ? formatRupiah(contract.dendaNilai)
        : `${contract.dendaNilai}%`
    } per hari keterlambatan di luar kewajiban pokok dan bunga.`,
    '3. Pelunasan dipercepat dapat dilakukan sebelum tanggal jatuh tempo terakhir sesuai perhitungan sisa kewajiban dan kesepakatan kedua belah pihak.',
  ];
  if (contract.agunan) {
    clauses.push(
      `4. Agunan berupa ${contract.agunan.jenis} (${contract.agunan.deskripsi}) disimpan oleh Pihak Pertama selama masa pinjaman dan akan dikembalikan penuh setelah seluruh kewajiban dinyatakan lunas.`
    );
    clauses.push(
      '5. Perjanjian ini dibuat dengan sadar dan tanpa paksaan dari pihak mana pun serta mulai berlaku sejak dana pinjaman diterima oleh Pihak Kedua.'
    );
  } else {
    clauses.push(
      '4. Perjanjian ini dibuat dengan sadar dan tanpa paksaan dari pihak mana pun serta mulai berlaku sejak dana pinjaman diterima oleh Pihak Kedua.'
    );
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  const clauseBlocks = clauses.map((c) => doc.splitTextToSize(c, contentW) as string[]);
  const clausesHeight =
    clauseBlocks.reduce((sum, lines) => sum + lines.length * 3.7 + 1.4, 0) + 8;
  const sigHeight = kreditur.isSeparateSigner ? 41 : 36;

  if (y + clausesHeight + sigHeight > pageH - 12) {
    doc.addPage();
    y = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('PASAL 3 — KETENTUAN & TATA CARA PEMBAYARAN', marginX, y);
  y += 1.8;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageW - marginX, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  for (const lines of clauseBlocks) {
    doc.text(lines, marginX, y);
    y += lines.length * 3.7 + 1.4;
  }

  // Signatures block
  y += 6;
  const leftCenter = marginX + contentW * 0.25;
  const rightCenter = marginX + contentW * 0.75;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Pihak Pertama', leftCenter, y, { align: 'center' });
  doc.text('Pihak Kedua', rightCenter, y, { align: 'center' });

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(kreditur.jabatanPenandatangan, leftCenter, y, { align: 'center' });
  doc.text('Penerima Pinjaman', rightCenter, y, { align: 'center' });

  y += 17;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(leftCenter - 28, y, leftCenter + 28, y);
  doc.line(rightCenter - 28, y, rightCenter + 28, y);

  y += 4.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(kreditur.namaPenandatangan, leftCenter, y, { align: 'center' });
  doc.text(contract.debitur.nama || 'Debitur', rightCenter, y, { align: 'center' });

  if (kreditur.isSeparateSigner) {
    y += 3.6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(`Unit Usaha: ${kreditur.namaUsaha}`, leftCenter, y, { align: 'center' });
  }

  y += 7;
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageW - marginX, y);
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Dokumen ini dicetak secara elektronik melalui ${kreditur.namaUsaha}.`,
    pageW / 2,
    y,
    { align: 'center' }
  );

  doc.setProperties({
    title: pdfTitle,
    subject: `Kontrak Perjanjian Pinjaman ${contract.idPinjaman}`,
    author: kreditur.namaPenandatangan,
    creator: kreditur.namaUsaha,
  });

  const blob = doc.output('blob');
  return {
    blob,
    fileName,
    file: buildPdfFile(blob, fileName),
  };
}
