import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, Trash2, Wallet, X } from 'lucide-react';
import type { MutasiKas, MutasiTipe } from '../../types';
import { formatRupiah, formatTanggalID, getTodayISO } from '../../utils/format';
import { ConfirmModal } from '../ui/ConfirmModal';
import { CurrencyInput } from '../ui/CurrencyInput';

interface KasViewProps {
  mutasiKas: MutasiKas[];
  onAddMutasi: (payload: Omit<MutasiKas, 'id'>) => void;
  onDeleteMutasi: (id: string) => void;
}

const KATEGORI_PRESET: Array<{ label: string; tipe: MutasiTipe }> = [
  { label: 'Tambah Modal', tipe: 'masuk' },
  { label: 'Penarikan Profit', tipe: 'keluar' },
  { label: 'Biaya Operasional', tipe: 'keluar' },
  { label: 'Pendapatan Lainnya', tipe: 'masuk' },
  { label: 'Pengeluaran Lainnya', tipe: 'keluar' },
];

export const KasView: React.FC<KasViewProps> = ({
  mutasiKas,
  onAddMutasi,
  onDeleteMutasi,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [filterTipe, setFilterTipe] = useState<'semua' | MutasiTipe>('semua');
  const [confirmDelete, setConfirmDelete] = useState<MutasiKas | null>(null);

  const [tanggal, setTanggal] = useState(getTodayISO());
  const [kategori, setKategori] = useState('Tambah Modal');
  const [tipe, setTipe] = useState<MutasiTipe>('masuk');
  const [nominal, setNominal] = useState(0);
  const [keterangan, setKeterangan] = useState('');
  const [error, setError] = useState('');

  // Compute chronological running balance
  const ledgerRows = useMemo(() => {
    const sortedAsc = [...mutasiKas].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    let running = 0;
    const withBalance = sortedAsc.map((m) => {
      running = m.tipe === 'masuk' ? running + m.nominal : running - m.nominal;
      return { ...m, saldoBerjalan: running };
    });
    return withBalance.reverse();
  }, [mutasiKas]);

  const summary = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const m of mutasiKas) {
      if (m.tipe === 'masuk') masuk += m.nominal;
      else keluar += m.nominal;
    }
    return {
      masuk,
      keluar,
      saldo: masuk - keluar,
    };
  }, [mutasiKas]);

  const filteredRows = useMemo(() => {
    if (filterTipe === 'semua') return ledgerRows;
    return ledgerRows.filter((r) => r.tipe === filterTipe);
  }, [ledgerRows, filterTipe]);

  const handleKategoriChange = (val: string) => {
    setKategori(val);
    const preset = KATEGORI_PRESET.find((p) => p.label === val);
    if (preset) {
      setTipe(preset.tipe);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nominal <= 0) {
      setError('Nominal transaksi harus lebih dari Rp 0.');
      return;
    }
    onAddMutasi({
      tanggal,
      tipe,
      kategori,
      nominal,
      keterangan: keterangan.trim() || kategori,
      referensiId: null,
    });
    setModalOpen(false);
    setNominal(0);
    setKeterangan('');
    setError('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[28px] font-extrabold text-[#1C1C1E] tracking-tight leading-tight">
            Kas & Modal Bisnis
          </h1>
          <p className="text-xs sm:text-sm text-[#636366] mt-1">
            Catatan arus kas otomatis dari pencairan, cicilan masuk, penambahan modal, dan biaya operasional.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTanggal(getTodayISO());
            setError('');
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-[0_4px_14px_rgba(0,98,214,0.3)] hover:opacity-95 whitespace-nowrap shrink-0 ios-btn-press"
        >
          <Plus className="w-4 h-4" />
          Catat Transaksi Kas
        </button>
      </div>

      {/* Vibrant Apple Wallet Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="ios-wallet-sheen rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#0068E1] via-[#0058CC] to-[#0071B8] text-white shadow-[0_10px_24px_rgba(0,104,225,0.26)]">
          <div className="relative z-10 flex items-center justify-between">
            <p className="text-xs font-semibold text-white/90">Saldo Kas Tersedia</p>
            <span className="w-8 h-8 rounded-[10px] bg-white/20 text-white flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="relative z-10 text-xl sm:text-2xl font-bold font-mono-tabular text-white mt-2.5">
            {formatRupiah(summary.saldo)}
          </p>
        </div>
        <div className="ios-wallet-sheen rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#1B7A37] via-[#15803D] to-[#0F766E] text-white shadow-[0_10px_24px_rgba(27,122,55,0.25)]">
          <div className="relative z-10 flex items-center justify-between">
            <p className="text-xs font-semibold text-white/90">Total Dana Masuk</p>
            <span className="w-8 h-8 rounded-[10px] bg-white/20 text-white flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <p className="relative z-10 text-xl sm:text-2xl font-bold font-mono-tabular text-white mt-2.5">
            {formatRupiah(summary.masuk)}
          </p>
        </div>
        <div className="ios-wallet-sheen rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#D70015] via-[#DC2626] to-[#BE123C] text-white shadow-[0_10px_24px_rgba(215,0,21,0.24)]">
          <div className="relative z-10 flex items-center justify-between">
            <p className="text-xs font-semibold text-white/90">Total Dana Keluar</p>
            <span className="w-8 h-8 rounded-[10px] bg-white/20 text-white flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <p className="relative z-10 text-xl sm:text-2xl font-bold font-mono-tabular text-white mt-2.5">
            {formatRupiah(summary.keluar)}
          </p>
        </div>
      </div>

      {/* iOS Segmented Filter Bar */}
      <div className="ios-segmented grid grid-cols-3 sm:inline-flex items-center gap-1 w-full sm:w-auto">
        {(['semua', 'masuk', 'keluar'] as const).map((t) => {
          const activeColor =
            t === 'masuk' ? 'text-[#1B7A37]' : t === 'keluar' ? 'text-[#D70015]' : 'text-[#0062D6]';
          return (
            <button
              key={t}
              type="button"
              onClick={() => setFilterTipe(t)}
              className={`px-3 sm:px-4 py-2 text-xs font-semibold transition-all text-center truncate ${
                filterTipe === t
                  ? `ios-segmented-active ${activeColor}`
                  : 'text-[#48484A] hover:text-[#1C1C1E] rounded-[10px]'
              }`}
            >
              {t === 'semua' ? (
                <>
                  Semua<span className="hidden sm:inline"> Mutasi</span>
                </>
              ) : t === 'masuk' ? (
                'Kas Masuk'
              ) : (
                'Kas Keluar'
              )}
            </button>
          );
        })}
      </div>

      {/* Ledger Table */}
      <div className="ios-card-solid overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#636366]">
            Belum ada catatan mutasi kas.
          </div>
        ) : (
          <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-black/[0.06]">
            {filteredRows.map((row) => (
              <div key={row.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {row.tipe === 'masuk' ? (
                      <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#34C759] to-[#00C7BE] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        <ArrowDownLeft className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#FF3B30] to-[#FF2D55] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#1C1C1E] break-words">
                        {row.kategori}
                      </div>
                      <div className="text-xs text-[#636366] mt-0.5 break-words">
                        {row.keterangan}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`text-sm font-mono-tabular font-bold shrink-0 text-right ${
                      row.tipe === 'masuk' ? 'text-[#1B7A37]' : 'text-[#D70015]'
                    }`}
                  >
                    {row.tipe === 'masuk' ? '+' : '-'} {formatRupiah(row.nominal)}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <div className="min-w-0 truncate">
                    {formatTanggalID(row.tanggal)}{' '}
                    <span className="font-mono-tabular text-[11px] text-slate-400">· {row.id}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular font-semibold text-slate-800">
                      Saldo {formatRupiah(row.saldoBerjalan)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(row)}
                      aria-label={`Hapus mutasi ${row.id}`}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] bg-[#F2F2F7]/55 text-xs font-semibold text-[#636366]">
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-4">Kategori & Keterangan</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-right">Saldo Berjalan</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] text-sm">
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[#007AFF]/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-5 text-[#3A3A3C] whitespace-nowrap">
                      <div>{formatTanggalID(row.tanggal)}</div>
                      <div className="text-[11px] font-mono-tabular text-[#8E8E93]">{row.id}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {row.tipe === 'masuk' ? (
                          <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#34C759] to-[#00C7BE] text-white flex items-center justify-center shrink-0 shadow-xs">
                            <ArrowDownLeft className="w-4 h-4" />
                          </span>
                        ) : (
                          <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#FF3B30] to-[#FF2D55] text-white flex items-center justify-center shrink-0 shadow-xs">
                            <ArrowUpRight className="w-4 h-4" />
                          </span>
                        )}
                        <div>
                          <div className="font-semibold text-[#1C1C1E]">{row.kategori}</div>
                          <div className="text-xs text-[#636366] mt-0.5">{row.keterangan}</div>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono-tabular font-bold whitespace-nowrap ${
                        row.tipe === 'masuk' ? 'text-[#1B7A37]' : 'text-[#D70015]'
                      }`}
                    >
                      {row.tipe === 'masuk' ? '+' : '-'} {formatRupiah(row.nominal)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#1C1C1E] whitespace-nowrap">
                      {formatRupiah(row.saldoBerjalan)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(row)}
                        aria-label={`Hapus mutasi ${row.id}`}
                        className="p-2 rounded-full text-[#8E8E93] hover:text-[#D70015] hover:bg-[#FF3B30]/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Add Cash Transaction Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/35 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kas-modal-title"
        >
          <div className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-[26px] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06]">
              <h3 id="kas-modal-title" className="text-base font-bold text-[#1C1C1E]">
                Catat Transaksi Kas Manual
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal kas"
                className="w-8 h-8 rounded-full bg-black/[0.06] text-[#3A3A3C] hover:bg-black/[0.1] flex items-center justify-center ios-btn-press"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="kas-tanggal" className="block text-xs font-semibold text-[#3A3A3C] mb-1.5">
                    Tanggal <span className="text-[#D70015]">*</span>
                  </label>
                  <input
                    id="kas-tanggal"
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 text-sm ios-input"
                  />
                </div>
                <div>
                  <label htmlFor="kas-kategori" className="block text-xs font-semibold text-[#3A3A3C] mb-1.5">
                    Kategori Transaksi
                  </label>
                  <select
                    id="kas-kategori"
                    value={kategori}
                    onChange={(e) => handleKategoriChange(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm ios-input"
                  >
                    {KATEGORI_PRESET.map((k) => (
                      <option key={k.label} value={k.label}>
                        {k.label} ({k.tipe === 'masuk' ? 'Masuk' : 'Keluar'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <CurrencyInput
                id="kas-nominal"
                label="Nominal Transaksi"
                value={nominal}
                onChange={setNominal}
                required
              />

              <div>
                <label htmlFor="kas-ket" className="block text-xs font-semibold text-[#3A3A3C] mb-1.5">
                  Keterangan
                </label>
                <input
                  id="kas-ket"
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Contoh: Setoran modal tambahan pemilik"
                  className="w-full px-3 py-2.5 text-sm ios-input"
                />
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#D70015] bg-[#FF3B30]/10 rounded-[12px] px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.06]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] ios-btn-press"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0062D6] rounded-full hover:bg-[#0051B3] shadow-xs ios-btn-press"
                >
                  Simpan Mutasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        title="Hapus Catatan Mutasi Kas?"
        description={`Catatan "${confirmDelete?.kategori ?? ''} (${formatRupiah(
          confirmDelete?.nominal ?? 0
        )})" akan dihapus permanen dan saldo kas akan dihitung ulang.`}
        confirmLabel="Hapus Mutasi"
        onConfirm={() => {
          if (confirmDelete) onDeleteMutasi(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
