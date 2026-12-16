import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  MessageCircle,
} from 'lucide-react';
import type { CicilanTerkalkulasi, Pengaturan } from '../../types';
import { buatPesanWaTagihan } from '../../utils/finance';
import {
  buildWaLink,
  formatBulanTahunID,
  formatRupiah,
  formatTanggalID,
  formatTanggalWaktuID,
  getTodayISO,
} from '../../utils/format';

interface ReminderViewProps {
  allCicilan: CicilanTerkalkulasi[];
  pengaturan: Pengaturan;
  onTagihWa: (cicilanId: string) => void;
  onCatatBayar: (item: CicilanTerkalkulasi) => void;
  onOpenReceipt?: (item: CicilanTerkalkulasi) => void;
  onOpenPinjamanDetail: (pinjamanId: string) => void;
  onNotifyToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

type ReminderTab = 'menunggak' | 'hari_ini' | 'segera' | 'minggu_ini';

const HARI_MINGGU = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const ReminderView: React.FC<ReminderViewProps> = ({
  allCicilan,
  pengaturan,
  onTagihWa,
  onCatatBayar,
  onOpenReceipt,
  onOpenPinjamanDetail,
  onNotifyToast,
}) => {
  const [activeFilter, setActiveFilter] = useState<ReminderTab>('menunggak');

  const todayISO = getTodayISO();
  const [todayYear, todayMonth] = todayISO.split('-').map(Number);

  const [calYear, setCalYear] = useState(todayYear);
  const [calMonth0, setCalMonth0] = useState(todayMonth - 1);
  const [selectedDateISO, setSelectedDateISO] = useState<string | null>(todayISO);
  const [notifPermission, setNotifPermission] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const counts = useMemo(() => {
    return {
      menunggak: allCicilan.filter((c) => c.kategori === 'menunggak').length,
      hari_ini: allCicilan.filter((c) => c.kategori === 'hari_ini').length,
      segera: allCicilan.filter((c) => c.kategori === 'segera').length,
      minggu_ini: allCicilan.filter((c) => c.kategori === 'minggu_ini').length,
    };
  }, [allCicilan]);

  const filteredList = useMemo(() => {
    return allCicilan.filter((c) => c.kategori === activeFilter);
  }, [allCicilan, activeFilter]);

  // Group installments by due date for calendar dots
  const cicilanByDate = useMemo(() => {
    const map = new Map<string, CicilanTerkalkulasi[]>();
    for (const item of allCicilan) {
      const key = item.cicilan.tanggalJatuhTempo.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [allCicilan]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(calYear, calMonth0, 1).getDay();
    const totalDays = new Date(calYear, calMonth0 + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const mStr = String(calMonth0 + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ day: d, iso: `${calYear}-${mStr}-${dStr}` });
    }
    return cells;
  }, [calYear, calMonth0]);

  const selectedDateInstallments = useMemo(() => {
    if (!selectedDateISO) return [];
    return cicilanByDate.get(selectedDateISO) ?? [];
  }, [cicilanByDate, selectedDateISO]);

  const handlePrevMonth = () => {
    if (calMonth0 === 0) {
      setCalYear((y) => y - 1);
      setCalMonth0(11);
    } else {
      setCalMonth0((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth0 === 11) {
      setCalYear((y) => y + 1);
      setCalMonth0(0);
    } else {
      setCalMonth0((m) => m + 1);
    }
  };

  const handleEnableBrowserNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      onNotifyToast('error', 'Browser ini tidak mendukung Web Notification API.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);

      if (permission === 'granted') {
        const kritis = counts.menunggak + counts.hari_ini;
        const body =
          kritis > 0
            ? `Ada ${counts.menunggak} tagihan menunggak dan ${counts.hari_ini} jatuh tempo hari ini.`
            : 'Tidak ada tagihan menunggak atau jatuh tempo hari ini.';
        new Notification(`${pengaturan.namaUsaha} — Pengingat Jatuh Tempo`, { body });
        onNotifyToast('success', 'Pengingat browser aktif dan notifikasi uji telah dikirim.');
      } else {
        onNotifyToast('info', 'Izin notifikasi browser belum diaktifkan.');
      }
    } catch {
      onNotifyToast('error', 'Gagal meminta izin notifikasi browser.');
    }
  };

  const tabs: Array<{
    id: ReminderTab;
    label: string;
    count: number;
    activeClass: string;
    inactiveClass: string;
    badgeActiveClass: string;
    badgeInactiveClass: string;
  }> = [
    {
      id: 'menunggak',
      label: 'Menunggak',
      count: counts.menunggak,
      activeClass: 'bg-rose-600 text-white shadow-sm border border-rose-600',
      inactiveClass: 'bg-white text-slate-600 border border-slate-200 hover:bg-rose-50/70 hover:text-rose-700',
      badgeActiveClass: 'bg-rose-800/40 text-white',
      badgeInactiveClass: counts.menunggak > 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500',
    },
    {
      id: 'hari_ini',
      label: 'Hari Ini (H-0)',
      count: counts.hari_ini,
      activeClass: 'bg-amber-500 text-white shadow-sm border border-amber-500',
      inactiveClass: 'bg-white text-slate-600 border border-slate-200 hover:bg-amber-50/70 hover:text-amber-800',
      badgeActiveClass: 'bg-amber-700/35 text-white',
      badgeInactiveClass: counts.hari_ini > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500',
    },
    {
      id: 'segera',
      label: 'Segera (H-1–3)',
      count: counts.segera,
      activeClass: 'bg-sky-600 text-white shadow-sm border border-sky-600',
      inactiveClass: 'bg-white text-slate-600 border border-slate-200 hover:bg-sky-50/70 hover:text-sky-700',
      badgeActiveClass: 'bg-sky-800/35 text-white',
      badgeInactiveClass: counts.segera > 0 ? 'bg-sky-100 text-sky-700' : 'bg-slate-100 text-slate-500',
    },
    {
      id: 'minggu_ini',
      label: 'Minggu Ini (H-4–7)',
      count: counts.minggu_ini,
      activeClass: 'bg-indigo-600 text-white shadow-sm border border-indigo-600',
      inactiveClass: 'bg-white text-slate-600 border border-slate-200 hover:bg-indigo-50/70 hover:text-indigo-700',
      badgeActiveClass: 'bg-indigo-800/35 text-white',
      badgeInactiveClass: counts.minggu_ini > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Reminder & Kalender Jatuh Tempo
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Prioritaskan penagihan WhatsApp otomatis dan pantau jadwal jatuh tempo bulanan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleEnableBrowserNotification}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0"
        >
          <BellRing className="w-4 h-4" />
          {notifPermission === 'granted'
            ? 'Kirim Tes Pengingat Browser'
            : 'Aktifkan Pengingat Browser'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Smart Filter Tabs + Collection List */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="p-2.5 border-b border-slate-200 bg-slate-50/80">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="tablist" aria-label="Filter status jatuh tempo">
              {tabs.map((tab) => {
                const active = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors min-w-0 ${
                      active ? tab.activeClass : tab.inactiveClass
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono-tabular text-[11px] font-bold ${
                        active ? tab.badgeActiveClass : tab.badgeInactiveClass
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredList.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Tidak ada tagihan pada kategori ini.
              </div>
            ) : (
              filteredList.map((item) => {
                const waUrl = buildWaLink(
                  item.debitur?.noWa ?? '',
                  buatPesanWaTagihan(item, pengaturan)
                );
                const rowBg =
                  item.kategori === 'menunggak'
                    ? 'bg-rose-50/35 hover:bg-rose-50/65'
                    : item.kategori === 'hari_ini'
                    ? 'bg-amber-50/35 hover:bg-amber-50/65'
                    : item.kategori === 'segera'
                    ? 'bg-sky-50/30 hover:bg-sky-50/60'
                    : 'bg-indigo-50/25 hover:bg-indigo-50/50';

                const amountColor =
                  item.kategori === 'menunggak'
                    ? 'text-rose-700'
                    : item.kategori === 'hari_ini'
                    ? 'text-amber-700'
                    : 'text-indigo-700';

                return (
                  <div
                    key={item.cicilan.id}
                    className={`p-4 sm:p-5 transition-colors ${rowBg}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                            className="text-base font-semibold text-slate-900 hover:text-indigo-600 text-left"
                          >
                            {item.debitur?.nama ?? 'Debitur'}
                          </button>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-mono-tabular text-slate-600">
                            {item.pinjaman.id}
                          </span>
                          <span className="text-xs font-medium text-slate-600">
                            Cicilan {item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
                          <span>Jatuh Tempo: {formatTanggalID(item.cicilan.tanggalJatuhTempo)}</span>
                          <span>·</span>
                          <span>WA: {item.debitur?.noWa ?? '-'}</span>
                          {item.kategori === 'menunggak' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 font-semibold">
                              <AlertTriangle className="w-3 h-3" />
                              Telat {item.hariTelat} Hari
                            </span>
                          )}
                          {item.kategori === 'hari_ini' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 font-semibold">
                              Jatuh Tempo Hari Ini
                            </span>
                          )}
                          {item.kategori === 'segera' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 border border-sky-200 font-semibold">
                              {item.selisihHari} Hari Lagi
                            </span>
                          )}
                        </div>

                        {item.cicilan.terakhirDiingatkan && (
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                            <Clock className="w-3.5 h-3.5 text-indigo-500" />
                            <span>
                              Terakhir diingatkan: {formatTanggalWaktuID(item.cicilan.terakhirDiingatkan)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-xs text-slate-500">Total Tagihan</p>
                        <p className={`text-lg font-bold font-mono-tabular ${amountColor}`}>
                          {formatRupiah(item.sisaTagihan)}
                        </p>
                        {item.dendaBerjalan > 0 && (
                          <p className="text-xs font-mono-tabular text-rose-600 font-medium">
                            Termasuk denda {formatRupiah(item.dendaBerjalan)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-slate-500 font-mono-tabular">
                        Pokok {formatRupiah(item.cicilan.pokok)} + Bunga {formatRupiah(item.cicilan.bunga)}
                      </div>
                      <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onTagihWa(item.cicilan.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Tagih WA
                        </a>
                        <button
                          type="button"
                          onClick={() => onCatatBayar(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Catat Bayar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Interactive Monthly Calendar */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                {formatBulanTahunID(calYear, calMonth0)}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalYear(todayYear);
                  setCalMonth0(todayMonth - 1);
                  setSelectedDateISO(todayISO);
                }}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {HARI_MINGGU.map((h) => (
              <div key={h} className="py-1 text-[11px] font-semibold text-slate-400">
                {h}
              </div>
            ))}
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-11" />;
              }

              const dayItems = cicilanByDate.get(cell.iso) ?? [];
              const hasMenunggak = dayItems.some((d) => d.kategori === 'menunggak');
              const hasMendatang = dayItems.some(
                (d) => d.kategori !== 'menunggak' && d.kategori !== 'lunas'
              );
              const hasLunas = dayItems.some((d) => d.kategori === 'lunas');
              const isSelected = selectedDateISO === cell.iso;
              const isToday = todayISO === cell.iso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDateISO(cell.iso)}
                  aria-label={`Tanggal ${formatTanggalID(cell.iso)} (${dayItems.length} cicilan)`}
                  className={`h-11 rounded-lg flex flex-col items-center justify-center relative transition-colors text-xs font-medium ${
                    isSelected
                      ? 'bg-indigo-600 text-white'
                      : isToday
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-mono-tabular">{cell.day}</span>
                  {dayItems.length > 0 && (
                    <span className="flex items-center gap-0.5 mt-0.5">
                      {hasMenunggak && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-rose-300' : 'bg-rose-600'
                          }`}
                        />
                      )}
                      {hasMendatang && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-amber-300' : 'bg-amber-500'
                          }`}
                        />
                      )}
                      {hasLunas && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-emerald-300' : 'bg-emerald-600'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              Menunggak
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Mendatang / Hari Ini
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              Lunas
            </span>
          </div>

          {/* Selected Date List */}
          <div className="pt-3 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
              Jadwal Tanggal {selectedDateISO ? formatTanggalID(selectedDateISO) : '-'}
            </h3>
            {selectedDateInstallments.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                Tidak ada jatuh tempo cicilan pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDateInstallments.map((item) => (
                  <div
                    key={item.cicilan.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                      item.kategori === 'lunas'
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : item.kategori === 'menunggak'
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-amber-50/70 border-amber-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-indigo-600 truncate block text-left"
                      >
                        {item.debitur?.nama ?? 'Debitur'}
                      </button>
                      <p className="text-xs text-slate-500 break-words">
                        {item.pinjaman.id} · Ke-{item.cicilan.cicilanKe} ·{' '}
                        <span
                          className={
                            item.kategori === 'lunas'
                              ? 'text-emerald-600 font-medium'
                              : item.kategori === 'menunggak'
                              ? 'text-rose-600 font-medium'
                              : 'text-amber-700 font-medium'
                          }
                        >
                          {item.kategori === 'lunas'
                            ? 'Lunas'
                            : item.kategori === 'menunggak'
                            ? `Telat ${item.hariTelat} hari`
                            : 'Belum Lunas'}
                        </span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono-tabular font-semibold text-slate-900">
                        {formatRupiah(
                          item.kategori === 'lunas' ? item.cicilan.jumlahDibayar : item.sisaTagihan
                        )}
                      </p>
                      {item.kategori !== 'lunas' ? (
                        <button
                          type="button"
                          onClick={() => onCatatBayar(item)}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-700 mt-0.5"
                        >
                          Catat Bayar
                        </button>
                      ) : (
                        onOpenReceipt && (
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(item)}
                            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 mt-0.5"
                          >
                            Cetak Kwitansi
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
