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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Kas & Modal Bisnis
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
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
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Transaksi Kas
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-sky-50/90 to-white border border-sky-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-sky-900">Saldo Kas Tersedia</p>
            <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl font-bold font-mono-tabular text-slate-900 mt-1.5">
            {formatRupiah(summary.saldo)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50/90 to-white border border-emerald-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-emerald-900">Total Dana Masuk</p>
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl font-bold font-mono-tabular text-emerald-700 mt-1.5">
            {formatRupiah(summary.masuk)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-rose-50/90 to-white border border-rose-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-rose-900">Total Dana Keluar</p>
            <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <p className="text-xl font-bold font-mono-tabular text-rose-600 mt-1.5">
            {formatRupiah(summary.keluar)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 sm:gap-1.5 p-1 bg-slate-200/80 rounded-lg w-full sm:w-auto">
        {(['semua', 'masuk', 'keluar'] as const).map((t) => {
          const activeClass =
            t === 'masuk'
              ? 'bg-emerald-600 text-white shadow-sm'
              : t === 'keluar'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-indigo-600 text-white shadow-sm';
          return (
            <button
              key={t}
              type="button"
              onClick={() => setFilterTipe(t)}
              className={`px-2 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize text-center truncate ${
                filterTipe === t
                  ? activeClass
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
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
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada catatan mutasi kas.
          </div>
        ) : (
          <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredRows.map((row) => (
              <div
                key={row.id}
                className={`p-4 space-y-2.5 ${
                  row.tipe === 'masuk' ? 'bg-emerald-50/15' : 'bg-rose-50/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {row.tipe === 'masuk' ? (
                      <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                        <ArrowDownLeft className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 break-words">
                        {row.kategori}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 break-words">
                        {row.keterangan}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`text-sm font-mono-tabular font-bold shrink-0 text-right ${
                      row.tipe === 'masuk' ? 'text-emerald-700' : 'text-rose-600'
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
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Kategori & Keterangan</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-right">Saldo Berjalan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      row.tipe === 'masuk'
                        ? 'hover:bg-emerald-50/40'
                        : 'hover:bg-rose-50/40'
                    }`}
                  >
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      <div>{formatTanggalID(row.tanggal)}</div>
                      <div className="text-[11px] font-mono-tabular text-slate-400">{row.id}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {row.tipe === 'masuk' ? (
                          <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <ArrowDownLeft className="w-4 h-4" />
                          </span>
                        ) : (
                          <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                            <ArrowUpRight className="w-4 h-4" />
                          </span>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">{row.kategori}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{row.keterangan}</div>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                        row.tipe === 'masuk' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {row.tipe === 'masuk' ? '+' : '-'} {formatRupiah(row.nominal)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.saldoBerjalan)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(row)}
                        aria-label={`Hapus mutasi ${row.id}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kas-modal-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 id="kas-modal-title" className="text-base font-semibold text-slate-900">
                Catat Transaksi Kas Manual
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal kas"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="kas-tanggal" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tanggal <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="kas-tanggal"
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="kas-kategori" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Kategori Transaksi
                  </label>
                  <select
                    id="kas-kategori"
                    value={kategori}
                    onChange={(e) => handleKategoriChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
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
                <label htmlFor="kas-ket" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Keterangan
                </label>
                <input
                  id="kas-ket"
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Contoh: Setoran modal tambahan pemilik"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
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
