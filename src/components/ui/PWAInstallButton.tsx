import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'drawer' | 'card';
  onAfterAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onAfterAction,
}) => {
  const { isInstallable, isInstalled, isIOS, platform, inIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setShowGuide(false);
        onAfterAction?.();
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCloseGuide = () => {
    setShowGuide(false);
    if (variant === 'drawer') {
      onAfterAction?.();
    }
  };

  const guideModal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-[2px] no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
          >
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-indigo-50/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandLogo size="sm" alt="Logo KreditaPro" className="ring-slate-200" />
                  <div className="min-w-0">
                    <h3
                      id="pwa-install-guide-title"
                      className="text-sm sm:text-base font-semibold text-slate-900 truncate"
                    >
                      Install Aplikasi KreditaPro
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      Buka langsung dari layar utama tanpa Chrome
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseGuide}
                  aria-label="Tutup panduan install"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto text-xs sm:text-sm text-slate-700">
                {inIframe && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                    <ExternalLink className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Aplikasi sedang dibuka di dalam pratinjau. Buka alamat website langsung di
                      browser Chrome atau Safari agar fitur install (WebAPK) aktif.
                    </span>
                  </div>
                )}

                {isIOS ? (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-indigo-200 space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <Share className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>iPhone / iPad (Safari)</span>
                    </div>
                    <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-700">
                      <li>
                        Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.
                      </li>
                      <li>
                        Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama</strong> (Add to
                        Home Screen).
                      </li>
                      <li>
                        Ketuk <strong>Tambah</strong> di pojok kanan atas.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <>
                    <div
                      className={`p-3.5 rounded-lg border space-y-2 ${
                        platform === 'android'
                          ? 'bg-indigo-50/50 border-indigo-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        <Smartphone className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Android (Google Chrome — WebAPK)</span>
                      </div>
                      <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-700">
                        <li>
                          Ketuk ikon menu <strong>⋮</strong> (titik tiga) di pojok kanan atas
                          Chrome.
                        </li>
                        <li>
                          Pilih <strong>Install aplikasi</strong> atau{' '}
                          <strong>Tambahkan ke layar utama</strong>.
                        </li>
                        <li>
                          Konfirmasi dengan mengetuk <strong>Install</strong> hingga ikon
                          KreditaPro muncul di menu HP.
                        </li>
                      </ol>
                    </div>

                    <div
                      className={`p-3.5 rounded-lg border space-y-2 ${
                        platform === 'desktop'
                          ? 'bg-indigo-50/50 border-indigo-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        <Monitor className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Laptop / PC (Chrome / Edge)</span>
                      </div>
                      <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-700">
                        <li>
                          Klik ikon <strong>Install</strong> (layar dengan panah bawah) di sisi
                          kanan bilah alamat browser.
                        </li>
                        <li>
                          Atau buka menu browser → <strong>Transmisikan, simpan, dan bagikan</strong>{' '}
                          → <strong>Install KreditaPro</strong>.
                        </li>
                      </ol>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                        <Share className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>iPhone / iPad (Safari)</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Ketuk <strong>Bagikan (Share)</strong> lalu pilih{' '}
                        <strong>Tambah ke Layar Utama</strong>.
                      </p>
                    </div>
                  </>
                )}

                <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-0.5">
                  <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    Setelah terpasang, KreditaPro berjalan layar penuh tanpa bilah browser dan
                    tetap bisa dibuka saat offline dengan data lokal.
                  </span>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                {isInstallable && (
                  <button
                    type="button"
                    onClick={handleAction}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Install Sekarang
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseGuide}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  if (variant === 'card') {
    return (
      <>
        <section className="bg-gradient-to-r from-indigo-50/70 to-white border border-indigo-200/80 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <BrandLogo size="sm" alt="Logo KreditaPro" className="ring-indigo-200 mt-0.5" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Install Aplikasi (WebAPK / PWA)
                </h2>
                {isInstalled && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" />
                    Terpasang di Perangkat
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {isInstalled
                  ? 'KreditaPro sedang berjalan sebagai aplikasi terpasang di perangkat Anda dan siap digunakan secara offline.'
                  : 'Pasang KreditaPro langsung ke layar utama HP atau desktop agar bisa dibuka satu klik tanpa membuka Chrome terus-menerus.'}
              </p>
            </div>
          </div>

          {!isInstalled && (
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={handleAction}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                {isInstallable ? 'Install Aplikasi Sekarang' : 'Install / Cara Pasang'}
              </button>
            </div>
          )}
        </section>
        {guideModal}
      </>
    );
  }

  // Hide compact/nav install triggers when already installed in standalone mode
  if (isInstalled) {
    return null;
  }

  if (variant === 'header') {
    if (!isInstallable && !isIOS) {
      return null;
    }
    return (
      <>
        <button
          type="button"
          onClick={handleAction}
          aria-label={isIOS ? 'Install aplikasi di iPhone atau iPad' : 'Install aplikasi KreditaPro'}
          title={isIOS ? 'Install di iOS' : 'Install Aplikasi'}
          className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors shadow-xs"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{isIOS ? 'Install iOS' : 'Install App'}</span>
        </button>
        {guideModal}
      </>
    );
  }

  // Sidebar / Mobile Drawer dark button
  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
          isInstallable
            ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950 shadow-xs'
            : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-400/30'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install Aplikasi</span>
      </button>
      {guideModal}
    </>
  );
};
