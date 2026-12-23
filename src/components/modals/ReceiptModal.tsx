import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Printer,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import type { Pengaturan } from '../../types';
import { buatPesanWaKwitansi, resolveKrediturIdentity } from '../../utils/finance';
import {
  downloadDataUrl,
  isPdfDataUrl,
  processPaymentProofFile,
} from '../../utils/fileUpload';
import {
  buildReceiptPdfTitle,
  buildWaLink,
  formatRupiah,
  formatTanggalID,
  normalizeWaPhone,
} from '../../utils/format';
import {
  downloadBlob,
  generateReceiptPdf,
  loadLogoDataUrl,
  shareOrDownloadPdfToWa,
  supportsNativePdfShare,
  type GeneratedPdf,
} from '../../utils/pdfShare';
import type { ReceiptPayload } from './PaymentModal';
import { BRAND_LOGO_SRC, BrandLogo } from '../ui/BrandLogo';

interface ReceiptModalProps {
  receipt: ReceiptPayload | null;
  pengaturan: Pengaturan;
  onClose: () => void;
  onUpdateProof?: (
    cicilanId: string,
    buktiBayar: string | null,
    buktiBayarNama: string | null
  ) => void;
}

interface ReceiptSheetProps {
  receipt: ReceiptPayload;
  pengaturan: Pengaturan;
  showProofImage: boolean;
  proofFileName: string;
  forPrint?: boolean;
}

const ReceiptSheet: React.FC<ReceiptSheetProps> = ({
  receipt,
  pengaturan,
  showProofImage,
  proofFileName,
  forPrint = false,
}) => {
  const kreditur = resolveKrediturIdentity(pengaturan);
  return (
    <div
      className={
        forPrint
          ? 'receipt-print-card max-w-[540px] mx-auto bg-white border border-slate-200 rounded-xl p-8'
          : 'p-6 bg-white'
      }
    >
      <div className="text-center pb-4 border-b border-dashed border-slate-300">
        <div className="flex justify-center mb-2.5">
          <BrandLogo
            size={forPrint ? 'md' : 'sm'}
            alt={`Logo ${kreditur.namaUsaha}`}
            className="ring-slate-200"
          />
        </div>
        <p className={forPrint ? 'text-lg font-bold text-slate-900' : 'text-base font-bold text-slate-900'}>
          {kreditur.namaUsaha}
        </p>
        <p className="text-xs text-slate-500 mt-0.5">{pengaturan.alamatUsaha}</p>
        <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
          <span className="text-xs font-semibold tracking-wide text-emerald-700">
            BUKTI PEMBAYARAN ANGSURAN RESMI
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
              receipt.status === 'lunas'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                : 'bg-amber-50 text-amber-800 border border-amber-300'
            }`}
          >
            {receipt.status === 'lunas' ? 'LUNAS' : 'SEBAGIAN'}
          </span>
        </div>
      </div>

      <div className="py-4 space-y-2.5 text-sm border-b border-dashed border-slate-300">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 shrink-0">No. Referensi</span>
          <span className="font-mono-tabular font-medium text-slate-900 text-right">
            {receipt.idReferensi}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 shrink-0">Tanggal Bayar</span>
          <span className="font-medium text-slate-900 text-right">
            {formatTanggalID(receipt.tanggalBayar)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 shrink-0">Nama Debitur</span>
          <span className="font-semibold text-slate-900 text-right">{receipt.namaDebitur}</span>
        </div>
        {kreditur.isSeparateSigner && (
          <div className="flex justify-between gap-4">
            <span className="text-slate-500 shrink-0">Diterima Oleh</span>
            <span className="font-semibold text-slate-900 text-right">
              {kreditur.namaPenandatangan}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 shrink-0">ID Pinjaman</span>
          <span className="font-mono-tabular text-slate-900 text-right">{receipt.idPinjaman}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 shrink-0">Angsuran</span>
          <span className="text-slate-900 text-right">
            {receipt.isPelunasanPinjaman
              ? `Pelunasan Penuh (${receipt.jumlahTenor} Tenor)`
              : `Cicilan ke-${receipt.cicilanKe} dari ${receipt.jumlahTenor}`}
          </span>
        </div>
      </div>

      <div className="py-4 space-y-2 text-sm border-b border-dashed border-slate-300">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Alokasi Pokok</span>
          <span className="font-mono-tabular text-slate-900">
            {formatRupiah(receipt.pokokDibayar)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Alokasi Bunga</span>
          <span className="font-mono-tabular text-slate-900">
            {formatRupiah(receipt.bungaDibayar)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Denda Keterlambatan</span>
          <span className="font-mono-tabular text-slate-900">
            {formatRupiah(receipt.dendaDibayar)}
          </span>
        </div>
        <div className="flex justify-between items-center gap-4 mt-2.5 pt-2.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-base font-bold">
          <span className="text-slate-900">Total Diterima</span>
          <span className="font-mono-tabular text-emerald-700">
            {formatRupiah(receipt.nominalDibayar)}
          </span>
        </div>
      </div>

      <div className="pt-4 space-y-1.5 text-xs text-slate-500">
        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-slate-600">
            Status: {receipt.status === 'lunas' ? 'LUNAS' : 'PEMBAYARAN SEBAGIAN'}
          </span>
          <span className="text-right">
            {receipt.keterangan || 'Sah tanpa tanda tangan basah'}
          </span>
        </div>
        {kreditur.isSeparateSigner && (
          <p className="text-[11px] text-slate-600 text-center pt-2">
            Penerima pembayaran: <span className="font-semibold text-slate-800">{kreditur.namaPenandatangan}</span>{' '}
            <span className="text-slate-400">({kreditur.namaUsaha})</span>
          </p>
        )}
        {forPrint && (
          <p className="text-[11px] text-slate-400 text-center pt-2">
            Kwitansi ini diterbitkan secara elektronik dan sah tanpa tanda tangan basah.
          </p>
        )}
      </div>

      {showProofImage && receipt.buktiBayar && (
        <div className="mt-4 pt-3 border-t border-dashed border-slate-300">
          <p className="text-[11px] font-semibold text-slate-600 mb-2">
            Lampiran Bukti Pembayaran ({proofFileName})
          </p>
          <img
            src={receipt.buktiBayar}
            alt="Lampiran bukti pembayaran"
            className={`w-full object-contain rounded-lg border border-slate-200 bg-slate-50 ${
              forPrint ? 'max-h-[80mm]' : 'max-h-48'
            }`}
          />
        </div>
      )}
    </div>
  );
};

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  receipt,
  pengaturan,
  onClose,
  onUpdateProof,
}) => {
  const [copied, setCopied] = useState(false);
  const [includeProofOnPrint, setIncludeProofOnPrint] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [pdfBusy, setPdfBusy] = useState<'download' | 'share' | 'direct_wa' | null>(null);
  const [pdfNotice, setPdfNotice] = useState<{
    tone: 'success' | 'info' | 'error';
    message: string;
    fileName?: string;
    showWaLink?: boolean;
  } | null>(null);
  const canNativeSharePdf = useMemo(() => supportsNativePdfShare(), []);
  const logoDataUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isOpen = Boolean(receipt);
  const receiptPdfTitle = receipt ? buildReceiptPdfTitle(receipt) : '';

  useEffect(() => {
    setPdfNotice(null);
    setPdfBusy(null);
  }, [receipt?.idReferensi, receipt?.cicilanId]);

  useEffect(() => {
    if (!isOpen || !receiptPdfTitle) return;
    let active = true;
    loadLogoDataUrl(BRAND_LOGO_SRC).then((dataUrl) => {
      if (active) logoDataUrlRef.current = dataUrl;
    });

    const previousTitle = document.title;
    document.title = receiptPdfTitle;
    document.body.classList.add('printing-receipt');

    const handleBeforePrint = () => {
      document.title = receiptPdfTitle;
    };
    window.addEventListener('beforeprint', handleBeforePrint);

    return () => {
      active = false;
      window.removeEventListener('beforeprint', handleBeforePrint);
      document.title = previousTitle;
      document.body.classList.remove('printing-receipt');
    };
  }, [isOpen, receiptPdfTitle]);

  if (!receipt) return null;

  const teksWa = buatPesanWaKwitansi(
    {
      namaDebitur: receipt.namaDebitur,
      idPinjaman: receipt.idPinjaman,
      cicilanKe: receipt.cicilanKe,
      jumlahTenor: receipt.jumlahTenor,
      tanggalBayar: receipt.tanggalBayar,
      nominalDibayar: receipt.nominalDibayar,
      dendaDibayar: receipt.dendaDibayar,
      status: receipt.status,
    },
    pengaturan
  );

  const waUrl = buildWaLink(receipt.noWaDebitur, teksWa);
  const hasValidWaPhone = Boolean(normalizeWaPhone(receipt.noWaDebitur));
  const hasProof = Boolean(receipt.buktiBayar);
  const isPdf = isPdfDataUrl(receipt.buktiBayar);
  const proofFileName =
    receipt.buktiBayarNama ||
    `bukti-${receipt.idPinjaman}-ke-${receipt.cicilanKe}.${isPdf ? 'pdf' : 'jpg'}`;
  const showProofImageOnScreen = hasProof && !isPdf && Boolean(receipt.buktiBayar);
  const showProofImageInPrint = showProofImageOnScreen && includeProofOnPrint;

  const createPdf = async (): Promise<GeneratedPdf> => {
    const logoDataUrl = logoDataUrlRef.current ?? (await loadLogoDataUrl(BRAND_LOGO_SRC));
    logoDataUrlRef.current = logoDataUrl;
    return generateReceiptPdf(receipt, pengaturan, {
      includeProofImage: showProofImageInPrint,
      proofFileName,
      logoDataUrl,
    });
  };

  const handlePrint = () => {
    document.title = receiptPdfTitle;
    document.body.classList.add('printing-receipt');
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy('download');
    setPdfNotice(null);
    try {
      const pdf = await createPdf();
      downloadBlob(pdf.blob, pdf.fileName);
      setPdfNotice({
        tone: 'success',
        message: `PDF "${pdf.fileName}" berhasil diunduh.`,
        fileName: pdf.fileName,
        showWaLink: hasValidWaPhone,
      });
    } catch {
      setPdfNotice({
        tone: 'error',
        message: 'Gagal membuat file PDF kwitansi. Silakan coba lagi atau gunakan Cetak / PDF.',
      });
    } finally {
      setPdfBusy(null);
    }
  };

  const handleSendPdfToWa = async (preferDirectWa = false) => {
    if (pdfBusy) return;
    setPdfBusy(preferDirectWa ? 'direct_wa' : 'share');
    setPdfNotice(null);
    try {
      const pdf = await createPdf();
      const result = await shareOrDownloadPdfToWa({
        pdf,
        phone: receipt.noWaDebitur,
        waUrl,
        title: receiptPdfTitle,
        text: teksWa,
        preferDirectWa,
      });
      if (result.status === 'shared') {
        setPdfNotice({
          tone: 'success',
          message: result.captionCopied
            ? `PDF "${result.fileName}" siap dibagikan. Caption template juga disalin ke clipboard jika tidak muncul otomatis di WA.`
            : `PDF "${result.fileName}" siap dikirim ke WhatsApp.`,
          fileName: result.fileName,
          showWaLink: hasValidWaPhone,
        });
      } else if (result.status === 'downloaded_open_wa') {
        setPdfNotice({
          tone: 'info',
          message: `PDF "${result.fileName}" diunduh & chat ${receipt.namaDebitur} dibuka dengan pesan template. Tinggal lampirkan file PDF tersebut.`,
          fileName: result.fileName,
          showWaLink: true,
        });
      } else if (result.status === 'downloaded_no_phone') {
        setPdfNotice({
          tone: 'error',
          message: `PDF "${result.fileName}" diunduh, tetapi nomor WA debitur belum diisi.`,
          fileName: result.fileName,
        });
      }
    } catch {
      setPdfNotice({
        tone: 'error',
        message: 'Gagal menyiapkan PDF untuk WhatsApp. Silakan coba Unduh PDF secara manual.',
      });
    } finally {
      setPdfBusy(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(teksWa);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = teksWa;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file || !receipt.cicilanId || !onUpdateProof) return;
    setUploadError('');
    setUploading(true);
    try {
      const processed = await processPaymentProofFile(file);
      onUpdateProof(receipt.cicilanId, processed.dataUrl, processed.fileName);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/35 backdrop-blur-md no-print"
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-modal-title"
      >
        <div className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-[26px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06] bg-gradient-to-r from-[#34C759]/[0.08] to-transparent">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#34C759] to-[#00C7BE] text-white flex items-center justify-center shadow-xs">
                <Printer className="w-4 h-4" />
              </span>
              <h3 id="receipt-modal-title" className="text-base font-bold text-[#1C1C1E]">
                Kwitansi Digital Pembayaran
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kwitansi"
              className="w-8 h-8 rounded-full bg-black/[0.06] text-[#3A3A3C] hover:bg-black/[0.1] flex items-center justify-center ios-btn-press"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto flex-1">
            <ReceiptSheet
              receipt={receipt}
              pengaturan={pengaturan}
              showProofImage={showProofImageOnScreen}
              proofFileName={proofFileName}
            />

            {/* Proof controls */}
            <div className="px-6 pb-4 space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,.pdf,application/pdf"
                onChange={(e) => {
                  handleUploadFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />

              {hasProof && receipt.buktiBayar ? (
                <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isPdf ? (
                        <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />
                      )}
                      <span className="font-medium text-slate-800 truncate">{proofFileName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadDataUrl(receipt.buktiBayar!, proofFileName)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-sky-700 bg-white border border-sky-200 rounded hover:bg-sky-100"
                      >
                        <Download className="w-3 h-3" />
                        Unduh
                      </button>
                      {receipt.cicilanId && onUpdateProof && (
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 rounded hover:bg-indigo-50"
                        >
                          <Upload className="w-3 h-3" />
                          Ganti
                        </button>
                      )}
                    </div>
                  </div>
                  {!isPdf && (
                    <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeProofOnPrint}
                        onChange={(e) => setIncludeProofOnPrint(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Sertakan gambar bukti pembayaran saat dicetak
                    </label>
                  )}
                </div>
              ) : (
                receipt.cicilanId &&
                onUpdateProof && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full px-3 py-2 rounded-lg border border-dashed border-sky-300 bg-sky-50/40 hover:bg-sky-50 text-xs font-medium text-sky-800 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-sky-600" />
                    {uploading ? 'Mengunggah bukti...' : 'Upload Bukti Pembayaran (Opsional)'}
                  </button>
                )
              )}

              {uploadError && (
                <p className="text-xs font-medium text-[#D70015] bg-[#FF3B30]/10 rounded-[12px] px-3 py-2">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          {pdfNotice && (
            <div
              role="status"
              className={`px-4 py-2.5 border-t border-black/[0.06] text-xs flex flex-wrap items-center justify-between gap-2 ${
                pdfNotice.tone === 'success'
                  ? 'bg-[#34C759]/12 text-[#14532D]'
                  : pdfNotice.tone === 'error'
                  ? 'bg-[#FF3B30]/10 text-[#991B1B]'
                  : 'bg-[#007AFF]/10 text-[#0040DD]'
              }`}
            >
              <span className="font-medium leading-snug">{pdfNotice.message}</span>
              <div className="flex items-center gap-2 shrink-0">
                {pdfNotice.showWaLink && hasValidWaPhone && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1B7A37] text-white text-[11px] font-semibold hover:bg-[#15652C] transition-colors"
                  >
                    <MessageCircle className="w-3 h-3" />
                    Buka Chat WA
                  </a>
                )}
              </div>
            </div>
          )}

          <div className="p-3.5 sm:p-4 bg-[#F2F2F7]/75 border-t border-black/[0.06] space-y-2">
            {canNativeSharePdf ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => handleSendPdfToWa(false)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-[#1B7A37] rounded-full shadow-xs hover:bg-[#15652C] transition-colors disabled:opacity-60 whitespace-nowrap ios-btn-press"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{pdfBusy === 'share' ? 'Proses...' : 'Bagikan PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => handleSendPdfToWa(true)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-[#0062D6] rounded-full shadow-xs hover:bg-[#0051B5] transition-colors disabled:opacity-60 whitespace-nowrap ios-btn-press"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{pdfBusy === 'direct_wa' ? 'Proses...' : 'Chat WA Debitur'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={pdfBusy !== null}
                onClick={() => handleSendPdfToWa(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1B7A37] rounded-full shadow-xs hover:bg-[#15652C] transition-colors disabled:opacity-60 ios-btn-press"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>
                  {pdfBusy === 'direct_wa' ? 'Menyiapkan PDF...' : 'Unduh PDF & Chat WA Debitur'}
                </span>
              </button>
            )}

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={pdfBusy !== null}
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-1 px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#0062D6] bg-[#007AFF]/12 rounded-full hover:bg-[#007AFF]/20 transition-colors disabled:opacity-60 whitespace-nowrap ios-btn-press"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{pdfBusy === 'download' ? 'Proses...' : 'Unduh PDF'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center justify-center gap-1 px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#3A3A3C] bg-white shadow-xs rounded-full hover:bg-white/80 transition-colors whitespace-nowrap ios-btn-press"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center justify-center gap-1 px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#3A3A3C] bg-white shadow-xs rounded-full hover:bg-white/80 transition-colors whitespace-nowrap ios-btn-press"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#1B7A37] shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div className="receipt-print-portal" aria-hidden="true">
            <ReceiptSheet
              receipt={receipt}
              pengaturan={pengaturan}
              showProofImage={showProofImageInPrint}
              proofFileName={proofFileName}
              forPrint
            />
          </div>,
          document.body
        )}
    </>
  );
};
