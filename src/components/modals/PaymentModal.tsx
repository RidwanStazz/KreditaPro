import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FastForward,
  FileText,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CicilanTerkalkulasi } from '../../types';
import { isPdfDataUrl, processPaymentProofFile } from '../../utils/fileUpload';
import { formatRupiah, formatTanggalID, getTodayISO } from '../../utils/format';
import { CurrencyInput } from '../ui/CurrencyInput';

export type PaymentActionMode = 'penuh' | 'sebagian' | 'pelunasan' | 'reschedule';

export interface ReceiptPayload {
  idReferensi: string;
  cicilanId?: string;
  namaDebitur: string;
  noWaDebitur: string;
  idPinjaman: string;
  cicilanKe: number;
  jumlahTenor: number;
  tanggalBayar: string;
  pokokDibayar: number;
  bungaDibayar: number;
  dendaDibayar: number;
  nominalDibayar: number;
  status: 'lunas' | 'sebagian';
  keterangan: string;
  isPelunasanPinjaman?: boolean;
  buktiBayar?: string | null;
  buktiBayarNama?: string | null;
}

interface PaymentModalProps {
  isOpen: boolean;
  item: CicilanTerkalkulasi | null;
  allLoanInstallments: CicilanTerkalkulasi[];
  initialMode?: PaymentActionMode;
  onClose: () => void;
  onConfirmBayar: (params: {
    cicilanId: string;
    mode: 'penuh' | 'sebagian' | 'pelunasan';
    nominalBayar: number;
    dendaFinal: number;
    tanggalBayar: string;
    catatan: string;
    buktiBayar: string | null;
    buktiBayarNama: string | null;
  }) => void;
  onConfirmReschedule: (params: {
    cicilanId: string;
    tanggalBaru: string;
    catatan: string;
  }) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  item,
  allLoanInstallments,
  initialMode = 'penuh',
  onClose,
  onConfirmBayar,
  onConfirmReschedule,
}) => {
  const [mode, setMode] = useState<PaymentActionMode>(initialMode);
  const [tanggalBayar, setTanggalBayar] = useState(getTodayISO());
  const [dendaManual, setDendaManual] = useState(0);
  const [nominalBayar, setNominalBayar] = useState(0);
  const [tanggalBaru, setTanggalBaru] = useState('');
  const [catatan, setCatatan] = useState('');
  const [buktiBayar, setBuktiBayar] = useState<string | null>(null);
  const [buktiBayarNama, setBuktiBayarNama] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [error, setError] = useState('');
  const proofInputRef = useRef<HTMLInputElement>(null);

  // Remaining unpaid installments for early payoff calculation
  const unpaidInstallments = allLoanInstallments.filter((c) => c.cicilan.status !== 'lunas');
  const totalSisaPokokSemua = unpaidInstallments.reduce((acc, c) => {
    const rasioTerbayar = c.totalTagihan > 0 ? Math.min(1, c.cicilan.jumlahDibayar / c.totalTagihan) : 0;
    return acc + Math.round(c.cicilan.pokok * (1 - rasioTerbayar));
  }, 0);

  useEffect(() => {
    if (!item || !isOpen) return;
    setMode(initialMode);
    setTanggalBayar(getTodayISO());
    setDendaManual(item.dendaBerjalan);
    setTanggalBaru(item.cicilan.tanggalJatuhTempo);
    setCatatan('');
    setBuktiBayar(item.cicilan.buktiBayar ?? null);
    setBuktiBayarNama(item.cicilan.buktiBayarNama ?? null);
    setUploadingProof(false);
    setError('');

    const totalDenganDenda = Math.max(
      0,
      item.cicilan.pokok + item.cicilan.bunga + item.dendaBerjalan - item.cicilan.jumlahDibayar
    );
    if (initialMode === 'sebagian') {
      setNominalBayar(Math.round(totalDenganDenda / 2));
    } else if (initialMode === 'pelunasan') {
      const totalPelunasan = totalSisaPokokSemua + item.cicilan.bunga + item.dendaBerjalan;
      setNominalBayar(totalPelunasan);
    } else {
      setNominalBayar(totalDenganDenda);
    }
  }, [item, isOpen, initialMode, totalSisaPokokSemua]);

  if (!isOpen || !item) return null;

  const sisaTanpaDenda = Math.max(
    0,
    item.cicilan.pokok + item.cicilan.bunga - item.cicilan.jumlahDibayar
  );
  const totalPenuhSaatIni = sisaTanpaDenda + dendaManual;
  const totalPelunasanDisarankan = totalSisaPokokSemua + item.cicilan.bunga + dendaManual;

  const handleModeSwitch = (nextMode: PaymentActionMode) => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'penuh') {
      setNominalBayar(totalPenuhSaatIni);
    } else if (nextMode === 'sebagian') {
      setNominalBayar(Math.max(10000, Math.round(totalPenuhSaatIni / 2)));
    } else if (nextMode === 'pelunasan') {
      setNominalBayar(totalPelunasanDisarankan);
    }
  };

  const handleDendaChange = (val: number) => {
    setDendaManual(val);
    if (mode === 'penuh') {
      setNominalBayar(sisaTanpaDenda + val);
    } else if (mode === 'pelunasan') {
      setNominalBayar(totalSisaPokokSemua + item.cicilan.bunga + val);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'reschedule') {
      if (!tanggalBaru) {
        setError('Pilih tanggal jatuh tempo baru.');
        return;
      }
      onConfirmReschedule({
        cicilanId: item.cicilan.id,
        tanggalBaru,
        catatan: catatan.trim() || `Diubah dari ${formatTanggalID(item.cicilan.tanggalJatuhTempo)}`,
      });
      return;
    }

    if (nominalBayar <= 0) {
      setError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }

    if (mode === 'sebagian' && nominalBayar >= totalPenuhSaatIni) {
      // Automatically treat as full if amount >= total
      onConfirmBayar({
        cicilanId: item.cicilan.id,
        mode: 'penuh',
        nominalBayar: totalPenuhSaatIni,
        dendaFinal: dendaManual,
        tanggalBayar,
        catatan,
        buktiBayar,
        buktiBayarNama,
      });
      return;
    }

    onConfirmBayar({
      cicilanId: item.cicilan.id,
      mode,
      nominalBayar,
      dendaFinal: dendaManual,
      tanggalBayar,
      catatan,
      buktiBayar,
      buktiBayarNama,
    });
  };

  const handleProofUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploadingProof(true);
    try {
      const processed = await processPaymentProofFile(file);
      setBuktiBayar(processed.dataUrl);
      setBuktiBayarNama(processed.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses file bukti pembayaran.');
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h3 id="payment-modal-title" className="text-base font-semibold text-slate-900">
              Proses Cicilan & Penjadwalan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {item.debitur?.nama ?? 'Debitur'} · {item.pinjaman.id} · Cicilan ke-{item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pembayaran"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Action Mode Switcher */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleModeSwitch('penuh')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'penuh'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Bayar Penuh
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('sebagian')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'sebagian'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              Sebagian
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('pelunasan')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'pelunasan'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FastForward className="w-3.5 h-3.5 shrink-0" />
              Pelunasan
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('reschedule')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'reschedule'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              Reschedule
            </button>
          </div>

          {/* Summary Box */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Jatuh Tempo</span>
              <span className="font-semibold text-slate-900 mt-0.5 block">
                {formatTanggalID(item.cicilan.tanggalJatuhTempo)}
                {item.hariTelat > 0 && (
                  <span className="text-rose-600 ml-1">({item.hariTelat} hari telat)</span>
                )}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Pokok + Bunga</span>
              <span className="font-mono-tabular font-semibold text-slate-900 mt-0.5 block">
                {formatRupiah(item.cicilan.pokok + item.cicilan.bunga)}
              </span>
            </div>
            {item.cicilan.jumlahDibayar > 0 && (
              <>
                <div>
                  <span className="text-slate-500 block">Sudah Dibayar</span>
                  <span className="font-mono-tabular font-medium text-emerald-700 mt-0.5 block">
                    {formatRupiah(item.cicilan.jumlahDibayar)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">Sisa Sebelum Denda</span>
                  <span className="font-mono-tabular font-medium text-slate-900 mt-0.5 block">
                    {formatRupiah(sisaTanpaDenda)}
                  </span>
                </div>
              </>
            )}
          </div>

          {mode === 'reschedule' ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="reschedule-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tanggal Jatuh Tempo Baru <span className="text-rose-600">*</span>
                </label>
                <input
                  id="reschedule-date"
                  type="date"
                  value={tanggalBaru}
                  onChange={(e) => setTanggalBaru(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="reschedule-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Alasan Perubahan Jadwal
                </label>
                <input
                  id="reschedule-note"
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Kesepakatan perpanjangan hingga gajian"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {mode === 'pelunasan' && (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-xs text-indigo-900">
                  Pelunasan dipercepat akan menandai seluruh{' '}
                  <strong>{unpaidInstallments.length} cicilan tersisa</strong> menjadi{' '}
                  <strong>Lunas</strong> sekaligus. Sisa pokok seluruh tenor:{' '}
                  <strong className="font-mono-tabular">{formatRupiah(totalSisaPokokSemua)}</strong>.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pay-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tanggal Bayar <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={tanggalBayar}
                    onChange={(e) => setTanggalBayar(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>
                <CurrencyInput
                  id="pay-denda"
                  label="Denda Dikenakan (Dapat Diedit)"
                  value={dendaManual}
                  onChange={handleDendaChange}
                  hint={item.dendaBerjalan > 0 ? `Otomatis: ${formatRupiah(item.dendaBerjalan)}` : 'Tidak ada denda'}
                />
              </div>

              <CurrencyInput
                id="pay-nominal"
                label={
                  mode === 'sebagian'
                    ? 'Nominal Bayar Sebagian'
                    : mode === 'pelunasan'
                    ? 'Total Nominal Pelunasan Dipercepat'
                    : 'Total Nominal Pembayaran'
                }
                value={nominalBayar}
                onChange={setNominalBayar}
                required
                disabled={mode === 'penuh'}
                hint={
                  mode === 'penuh'
                    ? 'Otomatis sesuai total sisa tagihan + denda'
                    : mode === 'sebagian'
                    ? `Total tagihan penuh saat ini: ${formatRupiah(totalPenuhSaatIni)}`
                    : `Rekomendasi pelunasan (Sisa Pokok + Bunga Berjalan + Denda): ${formatRupiah(totalPelunasanDisarankan)}`
                }
              />

              <div>
                <label htmlFor="pay-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Catatan Pembayaran
                </label>
                <input
                  id="pay-note"
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Transfer BCA / Pembayaran Tunai"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              {/* Upload Bukti Pembayaran */}
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Upload Bukti Pembayaran (Opsional)
                </span>
                <input
                  ref={proofInputRef}
                  id="pay-proof-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,.pdf,application/pdf"
                  onChange={(e) => {
                    handleProofUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                {buktiBayar ? (
                  <div className="p-2.5 rounded-lg border border-sky-200 bg-sky-50/50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isPdfDataUrl(buktiBayar) ? (
                        <span className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </span>
                      ) : (
                        <img
                          src={buktiBayar}
                          alt="Pratinjau bukti pembayaran"
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {buktiBayarNama || 'Bukti pembayaran terlampir'}
                        </p>
                        <p className="text-[11px] text-emerald-700 font-medium">Siap disimpan bersama kwitansi</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => proofInputRef.current?.click()}
                        className="px-2 py-1 text-[11px] font-semibold text-sky-700 bg-white border border-sky-200 rounded-md hover:bg-sky-100"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus bukti pembayaran"
                        onClick={() => {
                          setBuktiBayar(null);
                          setBuktiBayarNama(null);
                        }}
                        className="p-1 text-rose-600 hover:bg-rose-100 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingProof}
                    onClick={() => proofInputRef.current?.click()}
                    className="w-full px-3 py-3 border border-dashed border-sky-300 bg-sky-50/40 hover:bg-sky-50 rounded-lg flex items-center justify-center gap-2 text-xs font-medium text-sky-800 transition-colors disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4 text-sky-600" />
                    {uploadingProof
                      ? 'Mengompresi & membaca file...'
                      : 'Pilih Foto Transfer / Struk (JPG, PNG, WebP) atau PDF'}
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              {mode === 'reschedule' ? 'Simpan Jadwal Baru' : 'Konfirmasi & Terbitkan Struk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
