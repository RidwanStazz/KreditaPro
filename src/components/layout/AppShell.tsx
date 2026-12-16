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
  iconColor: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard, iconColor: 'text-sky-400' },
  { id: 'reminder', label: 'Reminder & Kalender', shortLabel: 'Reminder', icon: CalendarClock, iconColor: 'text-amber-400' },
  { id: 'debitur', label: 'Data Debitur (CRM)', shortLabel: 'Debitur', icon: Users, iconColor: 'text-violet-400' },
  { id: 'pinjaman', label: 'Pinjaman & Kalkulator', shortLabel: 'Pinjaman', icon: Calculator, iconColor: 'text-indigo-400' },
  { id: 'kas', label: 'Kas & Modal Bisnis', shortLabel: 'Kas', icon: Wallet, iconColor: 'text-emerald-400' },
  { id: 'laporan', label: 'Laporan & Pengaturan', shortLabel: 'Pengaturan', icon: Settings, iconColor: 'text-cyan-400' },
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium whitespace-nowrap shrink-0"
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium whitespace-nowrap shrink-0"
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium whitespace-nowrap shrink-0"
          title="Gagal sinkronisasi ke Cloudflare D1"
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Gagal Sync</span>
        </div>
      );
    }
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium whitespace-nowrap shrink-0"
        title="Penyimpanan lokal browser aktif"
      >
        <CloudOff className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Mode Lokal</span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-slate-200 z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" alt={`Logo ${pengaturan.namaUsaha}`} />
            <span className="text-base font-bold tracking-tight text-white truncate">
              {pengaturan.namaUsaha}
            </span>
          </div>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : item.iconColor}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'reminder' && criticalCicilan.length > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular font-bold shrink-0 ${
                      active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {criticalCicilan.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {(!isPwaInstalled || pengaturan.pinAktif) && (
          <div className="p-3 border-t border-slate-800 space-y-2">
            <PWAInstallButton variant="sidebar" />
            {pengaturan.pinAktif && (
              <button
                type="button"
                onClick={onLockApp}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                Kunci Aplikasi
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[80vw] bg-slate-900 text-slate-200 h-full border-r border-slate-800 flex flex-col z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <BrandLogo size="xs" alt={`Logo ${pengaturan.namaUsaha}`} />
                <span className="font-bold text-white truncate">{pengaturan.namaUsaha}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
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
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`w-4 h-4 ${active ? 'text-white' : item.iconColor}`} />
                      {item.label}
                    </span>
                    {item.id === 'reminder' && criticalCicilan.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-xs font-mono-tabular font-semibold">
                        {criticalCicilan.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            {(!isPwaInstalled || pengaturan.pinAktif) && (
              <div className="p-3 border-t border-slate-800 space-y-2">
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
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    Kunci Aplikasi
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          <div className="flex items-center gap-2 sm:gap-2.5 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-1.5 sm:-ml-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo
              size="xs"
              alt={`Logo ${pengaturan.namaUsaha}`}
              className="lg:hidden ring-slate-200"
            />

            {/* Global Search */}
            <div ref={searchContainerRef} className="sm:relative flex-1 min-w-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="w-full pl-9 pr-3 py-1.5 sm:py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors"
                />
              </div>

              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-3 right-3 sm:left-0 sm:right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-40 max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {!hasSearchResults ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Tidak ada debitur atau pinjaman untuk "{searchQuery}".
                    </div>
                  ) : (
                    <>
                      {searchResults.debitur.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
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
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-lg hover:bg-slate-50 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">{d.nama}</div>
                                <div className="text-xs text-slate-500 truncate">
                                  {d.noWa} · {d.pekerjaan}
                                </div>
                              </div>
                              <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                                {d.id}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.pinjaman.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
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
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-lg hover:bg-slate-50 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  <span className="font-mono-tabular">{pinjaman.id}</span> ·{' '}
                                  {debitur?.nama ?? 'Debitur'}
                                </div>
                                <div className="text-xs text-slate-500 truncate">
                                  Pokok {formatRupiah(pinjaman.pokok)} · {formatTanggalID(pinjaman.tanggalPinjam)}
                                </div>
                              </div>
                              <span className="text-xs font-medium text-indigo-600 shrink-0 capitalize">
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
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {criticalCicilan.length > 0 && (
                  <span
                    data-testid="notif-badge"
                    className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center"
                  >
                    {criticalCicilan.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Tagihan Kritis ({criticalCicilan.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Menunggak, Hari Ini, dan H-1 s/d H-3
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectTab('reminder');
                      }}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {criticalCicilan.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                        Tidak ada tagihan kritis saat ini.
                      </div>
                    ) : (
                      criticalCicilan.map((item) => {
                        const waLink = buildWaLink(
                          item.debitur?.noWa ?? '',
                          buatPesanWaTagihan(item, pengaturan)
                        );
                        return (
                          <div key={item.cicilan.id} className="p-3.5 hover:bg-slate-50/60">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {item.debitur?.nama ?? 'Debitur'}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {item.pinjaman.id} · Ke-{item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor} ·{' '}
                                  <span
                                    className={
                                      item.kategori === 'menunggak'
                                        ? 'text-rose-600 font-semibold'
                                        : item.kategori === 'hari_ini'
                                        ? 'text-amber-700 font-semibold'
                                        : 'text-slate-700'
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
                                <p className="text-sm font-bold font-mono-tabular text-slate-900">
                                  {formatRupiah(item.sisaTagihan)}
                                </p>
                                {item.dendaBerjalan > 0 && (
                                  <p className="text-[11px] font-mono-tabular text-rose-600">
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
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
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
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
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
          <div className="px-4 lg:px-6 pt-4">
            <div
              role="status"
              className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-sm ${
                toastMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : toastMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-800'
              }`}
            >
              <span>{toastMessage.text}</span>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Tutup pemberitahuan"
                className="p-1 rounded hover:bg-black/5"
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

      {/* Mobile Bottom Nav (compact <= 56px) */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 z-30 grid grid-cols-5"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              {item.id === 'reminder' && criticalCicilan.length > 0 && (
                <span className="absolute top-1.5 right-3 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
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
