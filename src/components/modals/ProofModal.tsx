import React, { useRef, useState } from 'react';
import {
  Download,
  FileText,
  Image as ImageIcon,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CicilanTerkalkulasi } from '../../types';
import {
  downloadDataUrl,
  isPdfDataUrl,
  processPaymentProofFile,
} from '../../utils/fileUpload';
import { formatRupiah, formatTanggalID } from '../../utils/format';

interface ProofModalProps {
  item: CicilanTerkalkulasi | null;
  onClose: () => void;
  onSaveProof: (
    cicilanId: string,
    buktiBayar: string | null,
    buktiBayarNama: string | null
  ) => void;
  onOpenReceipt?: (item: CicilanTerkalkulasi) => void;
}

export const ProofModal: React.FC<ProofModalProps> = ({
  item,
  onClose,
  onSaveProof,
  onOpenReceipt,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  if (!item) return null;

  const { cicilan, pinjaman, debitur } = item;
  const hasProof = Boolean(cicilan.buktiBayar);
  const isPdf = isPdfDataUrl(cicilan.buktiBayar);
  const fileName =
    cicilan.buktiBayarNama ||
    `bukti-${pinjaman.id}-ke-${cicilan.cicilanKe}.${isPdf ? 'pdf' : 'jpg'}`;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const result = await processPaymentProofFile(file);
      onSaveProof(cicilan.id, result.dataUrl, result.fileName);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memproses file bukti pembayaran.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/35 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-t-[28px] sm:rounded-[26px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06] bg-gradient-to-r from-[#0A84FF]/[0.07] to-transparent">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#0A84FF] to-[#5AC8FA] text-white flex items-center justify-center shrink-0 shadow-xs">
              <ImageIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 id="proof-modal-title" className="text-base font-bold text-[#1C1C1E] truncate">
                Bukti Pembayaran Angsuran
              </h3>
              <p className="text-xs text-[#636366] break-words">
                {debitur?.nama ?? 'Debitur'} · {pinjaman.id} · Cicilan ke-{cicilan.cicilanKe}/
                {pinjaman.jumlahTenor}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal bukti pembayaran"
            className="w-8 h-8 rounded-full bg-black/[0.06] text-[#3A3A3C] hover:bg-black/[0.1] flex items-center justify-center ios-btn-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block">Nominal Terbayar</span>
              <span className="font-mono-tabular font-bold text-emerald-700 text-sm">
                {formatRupiah(cicilan.jumlahDibayar)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Tanggal Bayar</span>
              <span className="font-semibold text-slate-900">
                {cicilan.tanggalBayar ? formatTanggalID(cicilan.tanggalBayar) : '-'}
              </span>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,.pdf,application/pdf"
            onChange={(e) => {
              handleFileChange(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          {hasProof && cicilan.buktiBayar ? (
            <div className="space-y-3">
              {isPdf ? (
                <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{fileName}</p>
                      <p className="text-xs text-slate-500">Dokumen PDF Bukti Transfer</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(cicilan.buktiBayar!, fileName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-100 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh PDF
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <img
                    src={cicilan.buktiBayar}
                    alt={`Bukti pembayaran ${fileName}`}
                    className="w-full max-h-[340px] object-contain rounded-lg bg-white"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5 px-1 truncate">{fileName}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Memproses...' : 'Ganti Bukti'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(cicilan.buktiBayar!, fileName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSaveProof(cicilan.id, null, null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Bukti
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-6 border-2 border-dashed border-sky-300 bg-sky-50/50 hover:bg-sky-50 rounded-xl flex flex-col items-center justify-center text-center gap-2 transition-colors disabled:opacity-50"
            >
              <span className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {uploading ? 'Mengunggah & mengompresi file...' : 'Klik untuk Upload Bukti Pembayaran'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mendukung foto struk/transfer (JPG, PNG, WebP) atau dokumen PDF (maks. 1,5 MB)
                </p>
              </div>
            </button>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          {cicilan.jumlahDibayar > 0 && onOpenReceipt ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReceipt(item);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
            >
              <Printer className="w-3.5 h-3.5" />
              Buka & Cetak Kwitansi
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
