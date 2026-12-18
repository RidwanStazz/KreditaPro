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
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-black/35 backdrop-blur-md no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
          >
            <div className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-[26px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-black/[0.06] bg-gradient-to-r from-[#007AFF]/[0.08] via-[#5856D6]/[0.06] to-transparent flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <BrandLogo size="sm" alt="Logo KreditaPro" className="ring-black/10" />
                  <div className="min-w-0">
                    <h3
                      id="pwa-install-guide-title"
                      className="text-sm sm:text-base font-bold text-[#1C1C1E] truncate"
                    >
                      Install Aplikasi KreditaPro
                    </h3>
                    <p className="text-[11.5px] text-[#636366] truncate">
                      Buka langsung dari layar utama tanpa Chrome
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseGuide}
                  aria-label="Tutup panduan install"
                  className="w-8 h-8 rounded-full bg-black/[0.06] text-[#3A3A3C] hover:bg-black/[0.1] flex items-center justify-center shrink-0 ios-btn-press"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-3 overflow-y-auto text-xs sm:text-sm text-[#3A3A3C]">
                {inIframe && (
                  <div className="p-3.5 rounded-[16px] bg-[#FF9500]/12 text-[#8F3200] text-xs flex items-start gap-2.5">
                    <ExternalLink className="w-4 h-4 text-[#C93400] shrink-0 mt-0.5" />
                    <span>
                      Aplikasi sedang dibuka di dalam pratinjau. Buka alamat website langsung di
                      browser Chrome atau Safari agar fitur install (WebAPK) aktif.
                    </span>
                  </div>
                )}

                {isIOS ? (
                  <div className="p-4 rounded-[18px] bg-[#007AFF]/[0.08] space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-[#1C1C1E]">
                      <Share className="w-4 h-4 text-[#0062D6] shrink-0" />
                      <span>iPhone / iPad (Safari)</span>
                    </div>
                    <ol className="list-decimal pl-4 space-y-1.5 text-xs text-[#3A3A3C]">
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
                      className={`p-4 rounded-[18px] space-y-2 ${
                        platform === 'android' ? 'bg-[#007AFF]/[0.08]' : 'bg-[#F2F2F7]'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-[#1C1C1E]">
                        <Smartphone className="w-4 h-4 text-[#0062D6] shrink-0" />
                        <span>Android (Google Chrome — WebAPK)</span>
                      </div>
                      <ol className="list-decimal pl-4 space-y-1.5 text-xs text-[#3A3A3C]">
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
                      className={`p-4 rounded-[18px] space-y-2 ${
                        platform === 'desktop' ? 'bg-[#007AFF]/[0.08]' : 'bg-[#F2F2F7]'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-[#1C1C1E]">
                        <Monitor className="w-4 h-4 text-[#0062D6] shrink-0" />
                        <span>Laptop / PC (Chrome / Edge)</span>
                      </div>
                      <ol className="list-decimal pl-4 space-y-1.5 text-xs text-[#3A3A3C]">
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

                    <div className="p-3.5 rounded-[16px] bg-[#F2F2F7] space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1C1E]">
                        <Share className="w-3.5 h-3.5 text-[#636366] shrink-0" />
                        <span>iPhone / iPad (Safari)</span>
                      </div>
                      <p className="text-xs text-[#636366]">
                        Ketuk <strong>Bagikan (Share)</strong> lalu pilih{' '}
                        <strong>Tambah ke Layar Utama</strong>.
                      </p>
                    </div>
                  </>
                )}

                <div className="flex items-start gap-2 text-[11px] text-[#636366] pt-0.5">
                  <Info className="w-3.5 h-3.5 text-[#8E8E93] shrink-0 mt-0.5" />
                  <span>
                    Setelah terpasang, KreditaPro berjalan layar penuh tanpa bilah browser dan
                    tetap bisa dibuka saat offline dengan data lokal.
                  </span>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-[#F2F2F7]/70 border-t border-black/[0.06] flex items-center justify-end gap-2">
                {isInstallable && (
                  <button
                    type="button"
                    onClick={handleAction}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0062D6] rounded-full hover:bg-[#0051B3] shadow-xs ios-btn-press"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Install Sekarang
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseGuide}
                  className="px-4 py-2 text-xs font-semibold text-[#1C1C1E] bg-white rounded-full hover:bg-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ios-btn-press"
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
        <section className="ios-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#007AFF]/[0.07] via-[#5856D6]/[0.05] to-white/95">
          <div className="flex items-start gap-3 min-w-0">
            <BrandLogo size="sm" alt="Logo KreditaPro" className="ring-black/10 mt-0.5" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[#1C1C1E]">
                  Install Aplikasi (WebAPK / PWA)
                </h2>
                {isInstalled && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B7A37]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Terpasang di Perangkat
                  </span>
                )}
              </div>
              <p className="text-xs text-[#636366] mt-0.5">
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full hover:opacity-95 shadow-[0_3px_10px_rgba(0,98,214,0.28)] ios-btn-press"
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
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#0062D6] hover:bg-[#0051B3] text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-[0_2px_8px_rgba(0,98,214,0.26)] ios-btn-press"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{isIOS ? 'Install iOS' : 'Install App'}</span>
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold rounded-[13px] ios-btn-press ${
          isInstallable
            ? 'bg-gradient-to-r from-[#0062D6] to-[#5856D6] text-white shadow-[0_3px_10px_rgba(0,98,214,0.28)]'
            : 'bg-[#007AFF]/11 hover:bg-[#007AFF]/18 text-[#0062D6]'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install Aplikasi</span>
      </button>
      {guideModal}
    </>
  );
};
