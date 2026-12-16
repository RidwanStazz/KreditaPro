import React from 'react';
import { CalendarDays, RotateCcw } from 'lucide-react';
import type { SkemaTenor } from '../../types';
import { addDaysISO, addMonthsISO, diffDaysISO, isValidISODate } from '../../utils/format';

export type CustomTenorMode = 'interval' | 'manual';

const PRESET_DURASI_SEKALI_BAYAR = [3, 7, 10, 14, 21] as const;
const PRESET_INTERVAL_CUSTOM = [3, 5, 7, 10, 14, 15] as const;

interface TenorScheduleFieldsProps {
  skemaTenor: SkemaTenor;
  tanggalPinjam: string;
  jumlahTenor: number;
  durasiSekaliBayar: number;
  intervalHari: number;
  customMode: CustomTenorMode;
  pakaiCustomJatuhTempo: boolean;
  ubahPerTenor: boolean;
  tanggalJatuhTempoPertama: string;
  tanggalManual: string[];
  onChangeDurasiSekaliBayar: (hari: number) => void;
  onChangeTanggalSekaliBayar: (tanggal: string) => void;
  onSelectSekaliBayarBulan: () => void;
  onChangeCustomMode: (mode: CustomTenorMode) => void;
  onChangeIntervalHari: (hari: number) => void;
  onSelectIntervalPreset: (hari: number) => void;
  onChangeTanggalPertama: (tanggal: string) => void;
  onResetTanggalPertama: () => void;
  onTogglePakaiCustom: (checked: boolean) => void;
  onToggleUbahPerTenor: (checked: boolean) => void;
  onChangeTanggalManualItem: (index: number, tanggal: string) => void;
  onResetManualDates: () => void;
}

export const TenorScheduleFields: React.FC<TenorScheduleFieldsProps> = ({
  skemaTenor,
  tanggalPinjam,
  jumlahTenor,
  durasiSekaliBayar,
  intervalHari,
  customMode,
  pakaiCustomJatuhTempo,
  ubahPerTenor,
  tanggalJatuhTempoPertama,
  tanggalManual,
  onChangeDurasiSekaliBayar,
  onChangeTanggalSekaliBayar,
  onSelectSekaliBayarBulan,
  onChangeCustomMode,
  onChangeIntervalHari,
  onSelectIntervalPreset,
  onChangeTanggalPertama,
  onResetTanggalPertama,
  onTogglePakaiCustom,
  onToggleUbahPerTenor,
  onChangeTanggalManualItem,
  onResetManualDates,
}) => {
  const renderManualDateList = (idPrefix: string) => {
    const count = Math.max(1, jumlahTenor);
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-600">
            Atur tanggal jatuh tempo per tenor ({count} angsuran)
          </span>
          <button
            type="button"
            onClick={onResetManualDates}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-800 shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
          {Array.from({ length: count }).map((_, idx) => {
            const val = tanggalManual[idx] ?? '';
            const prevVal = idx > 0 ? tanggalManual[idx - 1] : tanggalPinjam;
            const minDate = isValidISODate(prevVal) ? prevVal : tanggalPinjam;
            const selisih =
              isValidISODate(tanggalPinjam) && isValidISODate(val)
                ? diffDaysISO(tanggalPinjam, val)
                : null;
            return (
              <div
                key={`${idPrefix}-${idx}`}
                className="flex items-center gap-2 min-w-0"
              >
                <label
                  htmlFor={`${idPrefix}-${idx + 1}`}
                  className="text-xs font-mono-tabular font-semibold text-slate-700 w-10 shrink-0"
                >
                  Ke-{idx + 1}
                </label>
                <input
                  id={`${idPrefix}-${idx + 1}`}
                  type="date"
                  value={val}
                  min={minDate}
                  onChange={(e) => onChangeTanggalManualItem(idx, e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
                <span
                  className={`text-[11px] font-mono-tabular w-14 text-right shrink-0 ${
                    selisih !== null && selisih < 0 ? 'text-rose-600 font-semibold' : 'text-slate-500'
                  }`}
                >
                  {selisih === null ? '-' : selisih >= 0 ? `H+${selisih}` : `H${selisih}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // 1. Sekali Bayar (Jangka Pendek / Jatuh Tempo Custom)
  if (skemaTenor === 'sekali_bayar') {
    const tanggalAktif =
      tanggalJatuhTempoPertama ||
      (isValidISODate(tanggalPinjam)
        ? addDaysISO(tanggalPinjam, Math.max(0, durasiSekaliBayar))
        : '');
    const satuBulanISO = isValidISODate(tanggalPinjam) ? addMonthsISO(tanggalPinjam, 1) : '';
    const isSatuBulan = Boolean(satuBulanISO && tanggalAktif === satuBulanISO);

    return (
      <div className="p-3.5 bg-indigo-50/60 border border-indigo-200/80 rounded-lg space-y-3 min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
          <CalendarDays className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>Jatuh Tempo Sekali Bayar (Jangka Pendek / Custom)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label
              htmlFor="loan-durasi-hari"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Durasi (Hari)
            </label>
            <input
              id="loan-durasi-hari"
              type="number"
              min={1}
              max={3650}
              value={durasiSekaliBayar}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                onChangeDurasiSekaliBayar(Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0);
              }}
              className="w-full min-w-0 px-3 py-1.5 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>
          <div className="min-w-0">
            <label
              htmlFor="loan-jatuh-tempo"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Tanggal Jatuh Tempo <span className="text-rose-600">*</span>
            </label>
            <input
              id="loan-jatuh-tempo"
              type="date"
              value={tanggalAktif}
              min={tanggalPinjam}
              onChange={(e) => onChangeTanggalSekaliBayar(e.target.value)}
              className="w-full min-w-0 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_DURASI_SEKALI_BAYAR.map((hari) => {
            const active = durasiSekaliBayar === hari && !isSatuBulan;
            return (
              <button
                key={hari}
                type="button"
                onClick={() => onChangeDurasiSekaliBayar(hari)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                {hari} Hari
              </button>
            );
          })}
          <button
            type="button"
            onClick={onSelectSekaliBayarBulan}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
              isSatuBulan
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            1 Bulan
          </button>
        </div>
      </div>
    );
  }

  // 2. Custom Tenor (Interval Hari atau Tanggal Manual per Tenor)
  if (skemaTenor === 'custom') {
    const autoPertama = isValidISODate(tanggalPinjam)
      ? addDaysISO(tanggalPinjam, Math.max(1, intervalHari || 1))
      : '';
    const nilaiPertama = tanggalJatuhTempoPertama || autoPertama;
    const isPertamaDiubah = Boolean(tanggalJatuhTempoPertama && tanggalJatuhTempoPertama !== autoPertama);

    return (
      <div className="p-3.5 bg-indigo-50/60 border border-indigo-200/80 rounded-lg space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
            <CalendarDays className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Pengaturan Tenor Custom</span>
          </div>
          <div className="inline-flex p-0.5 bg-white border border-indigo-200 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeCustomMode('interval')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                customMode === 'interval'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Interval Hari
            </button>
            <button
              type="button"
              onClick={() => onChangeCustomMode('manual')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                customMode === 'manual'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tanggal Manual
            </button>
          </div>
        </div>

        {customMode === 'interval' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="loan-interval-hari"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Jarak Antar Tenor (Hari)
                </label>
                <input
                  id="loan-interval-hari"
                  type="number"
                  min={1}
                  max={365}
                  value={intervalHari}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    onChangeIntervalHari(Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0);
                  }}
                  className="w-full min-w-0 px-3 py-1.5 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label
                    htmlFor="loan-jt-pertama"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Jatuh Tempo Ke-1
                  </label>
                  {isPertamaDiubah && (
                    <button
                      type="button"
                      onClick={onResetTanggalPertama}
                      className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-800"
                    >
                      Otomatis
                    </button>
                  )}
                </div>
                <input
                  id="loan-jt-pertama"
                  type="date"
                  value={nilaiPertama}
                  min={tanggalPinjam}
                  onChange={(e) => onChangeTanggalPertama(e.target.value)}
                  className="w-full min-w-0 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_INTERVAL_CUSTOM.map((hari) => (
                <button
                  key={hari}
                  type="button"
                  onClick={() => onSelectIntervalPreset(hari)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                    intervalHari === hari
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-indigo-300 hover:text-indigo-700'
                  }`}
                >
                  Per {hari} Hari
                </button>
              ))}
            </div>
          </>
        ) : (
          renderManualDateList('loan-manual-date')
        )}
      </div>
    );
  }

  // 3. Bulanan / Mingguan / Harian — optional custom first due date & per-tenor override
  return (
    <div className="min-w-0">
      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
        <input
          id="loan-custom-jt-toggle"
          type="checkbox"
          checked={pakaiCustomJatuhTempo}
          onChange={(e) => onTogglePakaiCustom(e.target.checked)}
          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        Atur tanggal jatuh tempo custom
      </label>

      {pakaiCustomJatuhTempo && (
        <div className="mt-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1 mb-1">
                <label
                  htmlFor="loan-jt-pertama-std"
                  className="block text-xs font-medium text-slate-700"
                >
                  Tanggal Jatuh Tempo Ke-1
                </label>
                <button
                  type="button"
                  onClick={onResetTanggalPertama}
                  className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-800"
                >
                  Reset
                </button>
              </div>
              <input
                id="loan-jt-pertama-std"
                type="date"
                value={tanggalJatuhTempoPertama}
                min={tanggalPinjam}
                onChange={(e) => onChangeTanggalPertama(e.target.value)}
                className="w-full min-w-0 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>
            {jumlahTenor > 1 && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer shrink-0 sm:pb-2">
                <input
                  id="loan-ubah-per-tenor"
                  type="checkbox"
                  checked={ubahPerTenor}
                  onChange={(e) => onToggleUbahPerTenor(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Ubah tiap tenor
              </label>
            )}
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Tenor berikutnya otomatis mengikuti interval {skemaTenor} dari tanggal jatuh tempo ke-1.
          </p>

          {ubahPerTenor && jumlahTenor > 1 && (
            <div className="pt-2 border-t border-slate-200">
              {renderManualDateList('loan-std-manual-date')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
