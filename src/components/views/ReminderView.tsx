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
    activeTextClass: string;
    badgeActiveClass: string;
    badgeInactiveClass: string;
  }> = [
    {
      id: 'menunggak',
      label: 'Menunggak',
      count: counts.menunggak,
      activeTextClass: 'text-[#D70015]',
      badgeActiveClass: 'bg-[#FF3B30] text-white',
      badgeInactiveClass: counts.menunggak > 0 ? 'bg-[#FF3B30]/14 text-[#D70015]' : 'bg-black/[0.06] text-[#636366]',
    },
    {
      id: 'hari_ini',
      label: 'Hari Ini (H-0)',
      count: counts.hari_ini,
      activeTextClass: 'text-[#C93400]',
      badgeActiveClass: 'bg-[#FF9500] text-white',
      badgeInactiveClass: counts.hari_ini > 0 ? 'bg-[#FF9500]/15 text-[#C93400]' : 'bg-black/[0.06] text-[#636366]',
    },
    {
      id: 'segera',
      label: 'Segera (H-1–3)',
      count: counts.segera,
      activeTextClass: 'text-[#0062D6]',
      badgeActiveClass: 'bg-[#007AFF] text-white',
      badgeInactiveClass: counts.segera > 0 ? 'bg-[#007AFF]/14 text-[#0062D6]' : 'bg-black/[0.06] text-[#636366]',
    },
    {
      id: 'minggu_ini',
      label: 'Minggu Ini (H-4–7)',
      count: counts.minggu_ini,
      activeTextClass: 'text-[#3634A3]',
      badgeActiveClass: 'bg-[#5856D6] text-white',
      badgeInactiveClass: counts.minggu_ini > 0 ? 'bg-[#5856D6]/14 text-[#3634A3]' : 'bg-black/[0.06] text-[#636366]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[28px] font-extrabold text-[#1C1C1E] tracking-tight leading-tight">
            Reminder & Kalender Jatuh Tempo
          </h1>
          <p className="text-xs sm:text-sm text-[#636366] mt-1">
            Prioritaskan penagihan WhatsApp otomatis dan pantau jadwal jatuh tempo bulanan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleEnableBrowserNotification}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0062D6] bg-white/90 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.05),0_0_0_1px_rgba(0,0,0,0.05)] hover:bg-white whitespace-nowrap shrink-0 ios-btn-press"
        >
          <BellRing className="w-4 h-4" />
          {notifPermission === 'granted'
            ? 'Kirim Tes Pengingat Browser'
            : 'Aktifkan Pengingat Browser'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left: iOS Segmented Filter Tabs + Collection List */}
        <section className="xl:col-span-7 ios-card-solid overflow-hidden">
          <div className="p-3 sm:p-4 border-b border-black/[0.06]">
            <div className="ios-segmented grid grid-cols-2 sm:flex sm:items-center gap-1" role="tablist" aria-label="Filter status jatuh tempo">
              {tabs.map((tab) => {
                const active = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`sm:flex-auto inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] sm:text-xs font-semibold transition-all min-w-0 whitespace-nowrap ${
                      active
                        ? `ios-segmented-active ${tab.activeTextClass}`
                        : 'text-[#48484A] hover:text-[#1C1C1E] rounded-[10px]'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span
                      className={`min-w-[20px] h-5 px-1.5 rounded-full font-mono-tabular text-[10.5px] font-bold inline-flex items-center justify-center shrink-0 ${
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

          <div className="divide-y divide-black/[0.06]">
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
                const amountColor =
                  item.kategori === 'menunggak'
                    ? 'text-[#D70015]'
                    : item.kategori === 'hari_ini'
                    ? 'text-[#C93400]'
                    : 'text-[#0062D6]';

                return (
                  <div
                    key={item.cicilan.id}
                    className="p-4 sm:p-5 hover:bg-black/[0.018] transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                            className="text-base font-bold text-[#1C1C1E] hover:text-[#0062D6] text-left"
                          >
                            {item.debitur?.nama ?? 'Debitur'}
                          </button>
                          <span className="text-xs font-mono-tabular text-[#636366]">
                            {item.pinjaman.id} · Cicilan {item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#636366]">
                          <span>Jatuh Tempo: {formatTanggalID(item.cicilan.tanggalJatuhTempo)}</span>
                          <span>·</span>
                          <span>WA: {item.debitur?.noWa ?? '-'}</span>
                          {item.kategori === 'menunggak' && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-[#D70015] font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Telat {item.hariTelat} Hari
                              </span>
                            </>
                          )}
                          {item.kategori === 'hari_ini' && (
                            <>
                              <span>·</span>
                              <span className="text-[#C93400] font-semibold">Jatuh Tempo Hari Ini</span>
                            </>
                          )}
                          {item.kategori === 'segera' && (
                            <>
                              <span>·</span>
                              <span className="text-[#0062D6] font-semibold">{item.selisihHari} Hari Lagi</span>
                            </>
                          )}
                        </div>

                        {item.cicilan.terakhirDiingatkan && (
                          <div className="inline-flex items-center gap-1.5 text-xs text-[#636366] pt-1">
                            <Clock className="w-3.5 h-3.5 text-[#007AFF]" />
                            <span>
                              Terakhir diingatkan: {formatTanggalWaktuID(item.cicilan.terakhirDiingatkan)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-xs text-[#636366]">Total Tagihan</p>
                        <p className={`text-lg font-extrabold font-mono-tabular ${amountColor}`}>
                          {formatRupiah(item.sisaTagihan)}
                        </p>
                        {item.dendaBerjalan > 0 && (
                          <p className="text-xs font-mono-tabular text-[#D70015] font-medium">
                            Termasuk denda {formatRupiah(item.dendaBerjalan)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-black/[0.05] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#636366] font-mono-tabular">
                        Pokok {formatRupiah(item.cicilan.pokok)} + Bunga {formatRupiah(item.cicilan.bunga)}
                      </div>
                      <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onTagihWa(item.cicilan.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-[#1B7A37] bg-[#34C759]/14 rounded-full hover:bg-[#34C759]/22 ios-btn-press"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Tagih WA
                        </a>
                        <button
                          type="button"
                          onClick={() => onCatatBayar(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white bg-[#0062D6] rounded-full hover:bg-[#0051B3] shadow-xs ios-btn-press"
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

        {/* Right: Interactive Apple Monthly Calendar */}
        <section className="xl:col-span-5 ios-card-solid p-4 sm:p-5 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#FF3B30] to-[#FF9500] text-white shadow-sm shadow-[#FF3B30]/25 flex items-center justify-center">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-[#1C1C1E]">
                {formatBulanTahunID(calYear, calMonth0)}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="w-8 h-8 rounded-full bg-[#F2F2F7] text-[#1C1C1E] hover:bg-black/[0.08] flex items-center justify-center ios-btn-press"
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
                className="px-3 py-1.5 text-xs font-semibold text-[#0062D6] bg-[#007AFF]/10 rounded-full hover:bg-[#007AFF]/16 ios-btn-press"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="w-8 h-8 rounded-full bg-[#F2F2F7] text-[#1C1C1E] hover:bg-black/[0.08] flex items-center justify-center ios-btn-press"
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
                  className={`h-11 rounded-full flex flex-col items-center justify-center relative transition-all text-xs font-semibold ios-btn-press ${
                    isSelected
                      ? isToday
                        ? 'bg-[#D70015] text-white shadow-sm'
                        : 'bg-[#0062D6] text-white shadow-sm'
                      : isToday
                      ? 'bg-[#FF3B30]/12 text-[#D70015]'
                      : 'text-[#1C1C1E] hover:bg-black/[0.05]'
                  }`}
                >
                  <span className="font-mono-tabular leading-none">{cell.day}</span>
                  {dayItems.length > 0 && (
                    <span className="flex items-center gap-0.5 mt-1">
                      {hasMenunggak && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white' : 'bg-[#FF3B30]'
                          }`}
                        />
                      )}
                      {hasMendatang && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white/85' : 'bg-[#FF9500]'
                          }`}
                        />
                      )}
                      {hasLunas && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white/85' : 'bg-[#34C759]'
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
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-black/[0.06] text-xs text-[#636366]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FF3B30]" />
              Menunggak
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FF9500]" />
              Mendatang / Hari Ini
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34C759]" />
              Lunas
            </span>
          </div>

          {/* Selected Date List */}
          <div className="pt-3 border-t border-black/[0.06]">
            <h3 className="text-xs font-bold text-[#3A3A3C] mb-2.5">
              Jadwal Tanggal {selectedDateISO ? formatTanggalID(selectedDateISO) : '-'}
            </h3>
            {selectedDateInstallments.length === 0 ? (
              <p className="text-xs text-[#8E8E93] py-3">
                Tidak ada jatuh tempo cicilan pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDateInstallments.map((item) => (
                  <div
                    key={item.cicilan.id}
                    className={`p-3.5 rounded-[16px] flex items-center justify-between gap-2 ${
                      item.kategori === 'lunas'
                        ? 'bg-[#34C759]/10'
                        : item.kategori === 'menunggak'
                        ? 'bg-[#FF3B30]/10'
                        : 'bg-[#FF9500]/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                        className="text-sm font-bold text-[#1C1C1E] hover:text-[#0062D6] truncate block text-left"
                      >
                        {item.debitur?.nama ?? 'Debitur'}
                      </button>
                      <p className="text-xs text-[#636366] break-words">
                        {item.pinjaman.id} · Ke-{item.cicilan.cicilanKe} ·{' '}
                        <span
                          className={
                            item.kategori === 'lunas'
                              ? 'text-[#1B7A37] font-semibold'
                              : item.kategori === 'menunggak'
                              ? 'text-[#D70015] font-semibold'
                              : 'text-[#C93400] font-semibold'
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
                      <p className="text-sm font-mono-tabular font-bold text-[#1C1C1E]">
                        {formatRupiah(
                          item.kategori === 'lunas' ? item.cicilan.jumlahDibayar : item.sisaTagihan
                        )}
                      </p>
                      {item.kategori !== 'lunas' ? (
                        <button
                          type="button"
                          onClick={() => onCatatBayar(item)}
                          className="text-xs font-semibold text-[#0062D6] hover:text-[#0040DD] mt-0.5"
                        >
                          Catat Bayar
                        </button>
                      ) : (
                        onOpenReceipt && (
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(item)}
                            className="text-xs font-semibold text-[#1B7A37] hover:underline mt-0.5"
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
