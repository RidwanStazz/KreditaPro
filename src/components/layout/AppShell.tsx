import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Bell,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Cloud,
  CloudOff,
  CreditCard,
  LayoutDashboard,
  Lock,
  Menu,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CicilanTerkalkulasi,
  Debitur,
  NavTab,
  Pengaturan,
  Pinjaman,
  SyncStatus,
} from '../../types';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { buatPesanWaTagihan } from '../../utils/finance';
import { buildWaLink, formatRupiah, formatTanggalID } from '../../utils/format';
import { BrandLogo } from '../ui/BrandLogo';
import { OfflineIndicator } from '../ui/OfflineIndicator';
import { PWAInstallButton } from '../ui/PWAInstallButton';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pengaturan: Pengaturan;
  syncStatus: SyncStatus;
  debiturList: Debitur[];
  pinjamanList: Pinjaman[];
  criticalCicilan: CicilanTerkalkulasi[];
  onOpenDebiturDetail: (debiturId: string) => void;
  onOpenPinjamanDetail: (pinjamanId: string) => void;
  onTagihWa: (cicilanId: string) => void;
  onCatatBayar: (item: CicilanTerkalkulasi) => void;
  onLockApp: () => void;
  toastMessage: { type: 'success' | 'error' | 'info'; text: string } | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  squircle: string;
  activeText: string;
  activeBg: string;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Beranda',
    icon: LayoutDashboard,
    squircle: 'bg-gradient-to-br from-[#0A84FF] to-[#5AC8FA] shadow-[#007AFF]/25',
    activeText: 'text-[#0062D6]',
    activeBg: 'bg-[#007AFF]/10',
  },
  {
    id: 'reminder',
    label: 'Reminder & Kalender',
    shortLabel: 'Reminder',
    icon: CalendarClock,
    squircle: 'bg-gradient-to-br from-[#FF9500] to-[#FF3B30] shadow-[#FF3B30]/25',
    activeText: 'text-[#C93400]',
    activeBg: 'bg-[#FF9500]/12',
  },
  {
    id: 'debitur',
    label: 'Data Debitur (CRM)',
    shortLabel: 'Debitur',
    icon: Users,
    squircle: 'bg-gradient-to-br from-[#AF52DE] to-[#5856D6] shadow-[#AF52DE]/25',
    activeText: 'text-[#7A32A8]',
    activeBg: 'bg-[#AF52DE]/11',
  },
  {
    id: 'pinjaman',
    label: 'Pinjaman & Kalkulator',
    shortLabel: 'Pinjaman',
    icon: Calculator,
    squircle: 'bg-gradient-to-br from-[#5856D6] to-[#007AFF] shadow-[#5856D6]/25',
    activeText: 'text-[#3634A3]',
    activeBg: 'bg-[#5856D6]/11',
  },
  {
    id: 'kas',
    label: 'Kas & Modal Bisnis',
    shortLabel: 'Kas',
    icon: Wallet,
    squircle: 'bg-gradient-to-br from-[#34C759] to-[#00C7BE] shadow-[#34C759]/25',
    activeText: 'text-[#1B7A37]',
    activeBg: 'bg-[#34C759]/12',
  },
  {
    id: 'laporan',
    label: 'Laporan & Pengaturan',
    shortLabel: 'Pengaturan',
    icon: Settings,
    squircle: 'bg-gradient-to-br from-[#30B0C7] to-[#007AFF] shadow-[#30B0C7]/25',
    activeText: 'text-[#0071A4]',
    activeBg: 'bg-[#30B0C7]/12',
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  pengaturan,
  syncStatus,
  debiturList,
  pinjamanList,
  criticalCicilan,
  onOpenDebiturDetail,
  onOpenPinjamanDetail,
  onTagihWa,
  onCatatBayar,
  onLockApp,
  toastMessage,
  onDismissToast,
  children,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { isInstalled: isPwaInstalled } = usePWAInstall();

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { debitur: [], pinjaman: [] };

    const debiturMap = new Map(debiturList.map((d) => [d.id, d]));

    const matchedDebitur = debiturList
      .filter(
        (d) =>
          d.nama.toLowerCase().includes(q) ||
          d.nik.toLowerCase().includes(q) ||
          d.noWa.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const matchedPinjaman = pinjamanList
      .filter((p) => {
        const deb = debiturMap.get(p.debiturId);
        return (
          p.id.toLowerCase().includes(q) ||
          (deb && deb.nama.toLowerCase().includes(q))
        );
      })
      .slice(0, 5)
      .map((p) => ({
        pinjaman: p,
        debitur: debiturMap.get(p.debiturId),
      }));

    return { debitur: matchedDebitur, pinjaman: matchedPinjaman };
  }, [searchQuery, debiturList, pinjamanList]);

  const hasSearchResults =
    searchResults.debitur.length > 0 || searchResults.pinjaman.length > 0;

  const renderSyncIndicator = () => {
    if (syncStatus === 'synced') {
      return (
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#34C759]/14 text-[#1B7A37] text-xs font-semibold whitespace-nowrap shrink-0"
          title="Data tersinkron dengan Cloudflare D1"
        >
          <Cloud className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tersinkron</span>
        </div>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#007AFF]/12 text-[#0062D6] text-xs font-semibold whitespace-nowrap shrink-0"
          title="Sedang menyinkronkan data ke cloud"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span className="hidden sm:inline">Menyimpan...</span>
        </div>
      );
    }
    if (syncStatus === 'error') {
      return (
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#FF3B30]/12 text-[#D70015] text-xs font-semibold whitespace-nowrap shrink-0"
          title="Gagal sinkronisasi ke Cloudflare D1"
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Gagal Sync</span>
        </div>
      );
    }
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/[0.06] text-[#48484A] text-xs font-semibold whitespace-nowrap shrink-0"
        title="Penyimpanan lokal browser aktif"
      >
        <CloudOff className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Mode Lokal</span>
      </div>
    );
  };

  return (
    <div className="min-h-screen ios-canvas text-[#1C1C1E] flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop iPadOS Frosted Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 ios-glass-sidebar border-r border-black/[0.07] z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-black/[0.06]">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" alt={`Logo ${pengaturan.namaUsaha}`} className="ring-black/10 shadow-sm" />
            <div className="min-w-0">
              <span className="block text-[15px] font-bold tracking-tight text-[#1C1C1E] truncate">
                {pengaturan.namaUsaha}
              </span>
            </div>
          </div>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[14px] text-[13.5px] ios-btn-press text-left ${
                  active
                    ? 'bg-white text-[#1C1C1E] font-semibold shadow-[0_2px_10px_rgba(15,23,42,0.06),0_0_0_1px_rgba(15,23,42,0.04)]'
                    : 'text-[#3A3A3C] font-medium hover:bg-black/[0.045] hover:text-[#1C1C1E]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-[8px] flex items-center justify-center text-white shrink-0 shadow-sm ${item.squircle} ${
                      active ? 'scale-[1.03]' : 'opacity-90'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 stroke-[2.25]" />
                  </span>
                  <span className={`truncate ${active ? item.activeText : ''}`}>{item.label}</span>
                </span>
                {item.id === 'reminder' && criticalCicilan.length > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF3B30] text-white text-[11px] font-mono-tabular font-bold flex items-center justify-center shrink-0 shadow-xs">
                    {criticalCicilan.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {(!isPwaInstalled || pengaturan.pinAktif) && (
          <div className="p-3 border-t border-black/[0.06] space-y-2">
            <PWAInstallButton variant="sidebar" />
            {pengaturan.pinAktif && (
              <button
                type="button"
                onClick={onLockApp}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#1C1C1E] bg-black/[0.05] hover:bg-black/[0.09] rounded-[12px] ios-btn-press"
              >
                <Lock className="w-3.5 h-3.5 text-[#C93400]" />
                Kunci Aplikasi
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Mobile Frosted Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="relative w-72 max-w-[82vw] ios-glass-popover h-full flex flex-col z-10 rounded-r-[28px] overflow-hidden"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-black/[0.06]">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo size="xs" alt={`Logo ${pengaturan.namaUsaha}`} className="ring-black/10" />
                <span className="font-bold text-[#1C1C1E] tracking-tight truncate">
                  {pengaturan.namaUsaha}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="w-8 h-8 rounded-full bg-black/[0.06] text-[#3A3A3C] hover:bg-black/[0.1] flex items-center justify-center ios-btn-press"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav aria-label="Menu Navigasi Mobile" className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-[14px] text-sm ios-btn-press ${
                      active
                        ? `${item.activeBg} ${item.activeText} font-semibold`
                        : 'text-[#3A3A3C] font-medium hover:bg-black/[0.045]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-[8px] flex items-center justify-center text-white shrink-0 shadow-sm ${item.squircle}`}
                      >
                        <Icon className="w-3.5 h-3.5 stroke-[2.25]" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'reminder' && criticalCicilan.length > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF3B30] text-white text-xs font-mono-tabular font-bold flex items-center justify-center">
                        {criticalCicilan.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            {(!isPwaInstalled || pengaturan.pinAktif) && (
              <div className="p-3 border-t border-black/[0.06] space-y-2">
                <PWAInstallButton
                  variant="drawer"
                  onAfterAction={() => setMobileDrawerOpen(false)}
                />
                {pengaturan.pinAktif && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      onLockApp();
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#1C1C1E] bg-black/[0.05] hover:bg-black/[0.09] rounded-[12px] ios-btn-press"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#C93400]" />
                    Kunci Aplikasi
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-[72px] lg:pb-0">
        {/* Top Frosted Header (56px mobile, 64px desktop) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 ios-glass-header border-b border-black/[0.06] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          <div className="flex items-center gap-2 sm:gap-2.5 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden w-9 h-9 -ml-1 rounded-full text-[#1C1C1E] hover:bg-black/[0.06] flex items-center justify-center shrink-0 ios-btn-press"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo
              size="xs"
              alt={`Logo ${pengaturan.namaUsaha}`}
              className="lg:hidden ring-black/10"
            />

            {/* Global Search (iOS pill search field) */}
            <div ref={searchContainerRef} className="sm:relative flex-1 min-w-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Cari nama debitur atau ID pinjaman"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Cari debitur / ID..."
                  className="w-full pl-9 pr-3 py-1.5 sm:py-2 text-xs sm:text-sm bg-[#767680]/[0.11] border border-transparent rounded-full text-[#1C1C1E] placeholder:text-[#8E8E93] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#007AFF]/15 focus:border-[#007AFF] transition-all"
                />
              </div>

              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-3 right-3 sm:left-0 sm:right-0 top-full mt-2 ios-glass-popover rounded-[20px] z-40 max-h-80 overflow-y-auto divide-y divide-black/[0.06]">
                  {!hasSearchResults ? (
                    <div className="p-4 text-xs text-[#636366] text-center">
                      Tidak ada debitur atau pinjaman untuk "{searchQuery}".
                    </div>
                  ) : (
                    <>
                      {searchResults.debitur.length > 0 && (
                        <div className="p-2">
                          <div className="px-2.5 py-1 text-[11px] font-semibold text-[#8E8E93]">
                            Debitur
                          </div>
                          {searchResults.debitur.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery('');
                                onOpenDebiturDetail(d.id);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-[12px] hover:bg-black/[0.045] transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#1C1C1E] truncate">{d.nama}</div>
                                <div className="text-xs text-[#636366] truncate">
                                  {d.noWa} · {d.pekerjaan}
                                </div>
                              </div>
                              <span className="text-xs font-mono-tabular text-[#8E8E93] shrink-0">
                                {d.id}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.pinjaman.length > 0 && (
                        <div className="p-2">
                          <div className="px-2.5 py-1 text-[11px] font-semibold text-[#8E8E93]">
                            Pinjaman
                          </div>
                          {searchResults.pinjaman.map(({ pinjaman, debitur }) => (
                            <button
                              key={pinjaman.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery('');
                                onOpenPinjamanDetail(pinjaman.id);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-[12px] hover:bg-black/[0.045] transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#1C1C1E] truncate">
                                  <span className="font-mono-tabular">{pinjaman.id}</span> ·{' '}
                                  {debitur?.nama ?? 'Debitur'}
                                </div>
                                <div className="text-xs text-[#636366] truncate">
                                  Pokok {formatRupiah(pinjaman.pokok)} · {formatTanggalID(pinjaman.tanggalPinjam)}
                                </div>
                              </div>
                              <span className="text-xs font-semibold text-[#0062D6] shrink-0 capitalize">
                                {pinjaman.status}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            {renderSyncIndicator()}

            {/* Notification Bell */}
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={`Notifikasi tagihan kritis (${criticalCicilan.length})`}
                aria-expanded={notifOpen}
                className="relative w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#1C1C1E] shadow-[0_1px_4px_rgba(0,0,0,0.06),0_0_0_1px_rgba(0,0,0,0.05)] flex items-center justify-center ios-btn-press"
              >
                <Bell className="w-[18px] h-[18px]" />
                {criticalCicilan.length > 0 && (
                  <span
                    data-testid="notif-badge"
                    className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF3B30] text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-[#F2F2F7]"
                  >
                    {criticalCicilan.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 ios-glass-popover rounded-[22px] z-40 overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-black/[0.06] flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1C1E]">
                        Tagihan Kritis ({criticalCicilan.length})
                      </h3>
                      <p className="text-xs text-[#636366]">
                        Menunggak, Hari Ini, dan H-1 s/d H-3
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectTab('reminder');
                      }}
                      className="text-xs font-semibold text-[#0062D6] hover:text-[#0040DD]"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-black/[0.06]">
                    {criticalCicilan.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#636366]">
                        <CheckCircle2 className="w-8 h-8 text-[#34C759] mx-auto mb-2" />
                        Tidak ada tagihan kritis saat ini.
                      </div>
                    ) : (
                      criticalCicilan.map((item) => {
                        const waLink = buildWaLink(
                          item.debitur?.noWa ?? '',
                          buatPesanWaTagihan(item, pengaturan)
                        );
                        return (
                          <div key={item.cicilan.id} className="p-3.5 hover:bg-black/[0.025] transition-colors">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#1C1C1E] truncate">
                                  {item.debitur?.nama ?? 'Debitur'}
                                </p>
                                <p className="text-xs text-[#636366] mt-0.5">
                                  {item.pinjaman.id} · Ke-{item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor} ·{' '}
                                  <span
                                    className={
                                      item.kategori === 'menunggak'
                                        ? 'text-[#D70015] font-semibold'
                                        : item.kategori === 'hari_ini'
                                        ? 'text-[#C93400] font-semibold'
                                        : 'text-[#3A3A3C]'
                                    }
                                  >
                                    {item.kategori === 'menunggak'
                                      ? `Telat ${item.hariTelat} hari`
                                      : item.kategori === 'hari_ini'
                                      ? 'Jatuh Tempo Hari Ini'
                                      : `H-${item.selisihHari} (${formatTanggalID(item.cicilan.tanggalJatuhTempo)})`}
                                  </span>
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-bold font-mono-tabular text-[#1C1C1E]">
                                  {formatRupiah(item.sisaTagihan)}
                                </p>
                                {item.dendaBerjalan > 0 && (
                                  <p className="text-[11px] font-mono-tabular text-[#D70015] font-medium">
                                    +Denda {formatRupiah(item.dendaBerjalan)}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="mt-2.5 flex items-center gap-2">
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => onTagihWa(item.cicilan.id)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-[#1B7A37] bg-[#34C759]/14 rounded-[12px] hover:bg-[#34C759]/22 ios-btn-press"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Tagih WA
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  onCatatBayar(item);
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-white bg-[#0062D6] rounded-[12px] hover:bg-[#0051B3] shadow-xs ios-btn-press"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                Catat Bayar
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Global Toast Banner */}
        {toastMessage && (
          <div className="px-3 sm:px-4 lg:px-6 pt-3">
            <div
              role="status"
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[16px] text-sm font-medium shadow-sm ${
                toastMessage.type === 'success'
                  ? 'bg-[#34C759]/15 text-[#145A28] ring-1 ring-[#34C759]/25'
                  : toastMessage.type === 'error'
                  ? 'bg-[#FF3B30]/14 text-[#9F0010] ring-1 ring-[#FF3B30]/25'
                  : 'bg-[#007AFF]/14 text-[#004099] ring-1 ring-[#007AFF]/25'
              }`}
            >
              <span>{toastMessage.text}</span>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Tutup pemberitahuan"
                className="p-1 rounded-full hover:bg-black/8"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 p-3 sm:p-4 lg:p-6 max-w-[1440px] w-full min-w-0 mx-auto overflow-x-clip">
          {children}
        </main>
      </div>

      {/* Mobile Frosted iOS Tab Bar (60px -> total sticky 56+60=116px <= 15% of 844px) */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 inset-x-0 min-h-[60px] pb-[env(safe-area-inset-bottom)] ios-glass-tabbar border-t border-black/[0.08] z-30 grid grid-cols-5"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10.5px] ios-btn-press ${
                active ? `${item.activeText} font-semibold` : 'text-[#636366] font-medium'
              }`}
            >
              <span
                className={`w-10 h-7 rounded-full flex items-center justify-center transition-colors ${
                  active ? item.activeBg : ''
                }`}
              >
                <Icon className={`w-[18px] h-[18px] ${active ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
              </span>
              <span className="truncate max-w-full px-1 leading-tight">{item.shortLabel}</span>
              {item.id === 'reminder' && criticalCicilan.length > 0 && (
                <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FF3B30] text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                  {criticalCicilan.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
};
