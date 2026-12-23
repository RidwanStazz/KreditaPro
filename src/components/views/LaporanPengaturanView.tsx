import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Cloud,
  DatabaseBackup,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { AppState, CloudConfig, Pengaturan } from '../../types';
import { hitungLaporanLabaRugi } from '../../utils/finance';
import { addMonthsISO, formatRupiah, getTodayISO } from '../../utils/format';
import {
  buildBackupJson,
  buildLaporanCsv,
  downloadTextFile,
  isValidAppState,
} from '../../utils/storage';
import { ConfirmModal } from '../ui/ConfirmModal';
import { CurrencyInput } from '../ui/CurrencyInput';
import { PWAInstallButton } from '../ui/PWAInstallButton';

interface LaporanPengaturanViewProps {
  state: AppState;
  cloudConfig: CloudConfig;
  onUpdateCloudConfig: (config: CloudConfig) => void;
  onTestCloud: () => Promise<void>;
  onPullCloud: () => Promise<void>;
  onPushCloud: () => Promise<void>;
  onUpdatePengaturan: (next: Pengaturan) => void;
  onImportBackup: (imported: AppState) => void;
  onResetData: () => void;
  onNotifyToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const LaporanPengaturanView: React.FC<LaporanPengaturanViewProps> = ({
  state,
  cloudConfig,
  onUpdateCloudConfig,
  onTestCloud,
  onPullCloud,
  onPushCloud,
  onUpdatePengaturan,
  onImportBackup,
  onResetData,
  onNotifyToast,
}) => {
  const today = getTodayISO();
  const [dariTanggal, setDariTanggal] = useState(addMonthsISO(today, -3));
  const [sampaiTanggal, setSampaiTanggal] = useState(today);

  // Cloud D1 form state
  const [apiBaseUrl, setApiBaseUrl] = useState(cloudConfig.apiBaseUrl);
  const [apiSecretKey, setApiSecretKey] = useState(cloudConfig.apiSecretKey);
  const [showKey, setShowKey] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);

  // Pengaturan form state
  const [formPengaturan, setFormPengaturan] = useState<Pengaturan>(state.pengaturan);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setFormPengaturan(state.pengaturan);
  }, [state.pengaturan]);

  React.useEffect(() => {
    setApiBaseUrl(cloudConfig.apiBaseUrl);
    setApiSecretKey(cloudConfig.apiSecretKey);
  }, [cloudConfig]);

  const labaRugi = useMemo(() => {
    return hitungLaporanLabaRugi(state, dariTanggal, sampaiTanggal);
  }, [state, dariTanggal, sampaiTanggal]);

  const handleSaveCloudConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCloudConfig({
      apiBaseUrl: apiBaseUrl.trim(),
      apiSecretKey: apiSecretKey.trim(),
    });
    onNotifyToast('success', 'Konfigurasi koneksi Cloudflare D1 disimpan.');
  };

  const runCloudAction = async (action: () => Promise<void>) => {
    onUpdateCloudConfig({
      apiBaseUrl: apiBaseUrl.trim(),
      apiSecretKey: apiSecretKey.trim(),
    });
    setCloudLoading(true);
    try {
      await action();
    } finally {
      setCloudLoading(false);
    }
  };

  const handleSavePengaturan = (e: React.FormEvent) => {
    e.preventDefault();
    if (formPengaturan.pinAktif && (formPengaturan.pinKode.length < 4 || formPengaturan.pinKode.length > 6)) {
      onNotifyToast('error', 'Kode PIN harus terdiri dari 4 hingga 6 digit angka.');
      return;
    }
    onUpdatePengaturan(formPengaturan);
    onNotifyToast('success', 'Pengaturan usaha & template WhatsApp berhasil disimpan.');
  };

  const handleExportCsv = () => {
    const csv = buildLaporanCsv(state);
    downloadTextFile(`laporan-piutang-${today}.csv`, csv, 'text/csv;charset=utf-8;');
    onNotifyToast('success', 'Laporan CSV berhasil diunduh.');
  };

  const handleExportBackup = () => {
    const json = buildBackupJson(state);
    downloadTextFile(`backup-kreditapro-${today}.json`, json, 'application/json');
    onNotifyToast('success', 'File backup JSON berhasil diunduh.');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!isValidAppState(parsed)) {
          onNotifyToast('error', 'Struktur file JSON tidak sesuai kontrak data.');
          return;
        }
        onImportBackup(parsed);
        onNotifyToast('success', 'Backup JSON berhasil dipulihkan.');
      } catch {
        onNotifyToast('error', 'File JSON tidak valid atau rusak.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] sm:text-[28px] font-extrabold text-[#1C1C1E] tracking-tight leading-tight">
          Laporan & Pengaturan Sistem
        </h1>
        <p className="text-xs sm:text-sm text-[#636366] mt-1">
          Analisis laba rugi, ekspor data, konfigurasi Cloudflare D1 Sync, keamanan PIN, dan template pesan WA.
        </p>
      </div>

      {/* 1. Laporan Laba Rugi */}
      <section className="ios-card-solid p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-black/[0.06]">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#34C759] to-[#00C7BE] text-white shadow-sm shadow-[#34C759]/25 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#1C1C1E]">
                Laporan Laba Rugi (Profit & Loss)
              </h2>
              <p className="text-xs text-[#636366] mt-0.5">
                Perhitungan pendapatan bunga, denda, admin, dan beban operasional berdasarkan rentang tanggal.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
              <label htmlFor="lap-dari" className="text-xs font-medium text-[#636366] shrink-0">
                Dari
              </label>
              <input
                id="lap-dari"
                type="date"
                value={dariTanggal}
                onChange={(e) => setDariTanggal(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 text-xs ios-input"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
              <label htmlFor="lap-sampai" className="text-xs font-medium text-[#636366] shrink-0">
                s/d
              </label>
              <input
                id="lap-sampai"
                type="date"
                value={sampaiTanggal}
                onChange={(e) => setSampaiTanggal(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 text-xs ios-input"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1B7A37] bg-[#34C759]/14 rounded-full hover:bg-[#34C759]/22 ios-btn-press"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              Export Laporan CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <div className="space-y-2.5 text-xs sm:text-sm min-w-0">
            <div className="flex justify-between gap-3 py-2 border-b border-slate-100">
              <span className="text-slate-600">Pendapatan Bunga Masuk</span>
              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0 text-right">
                {formatRupiah(labaRugi.pendapatanBunga)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-slate-100">
              <span className="text-slate-600">Pendapatan Biaya Admin</span>
              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0 text-right">
                {formatRupiah(labaRugi.pendapatanAdmin)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-slate-100">
              <span className="text-slate-600">Pendapatan Denda Keterlambatan</span>
              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0 text-right">
                {formatRupiah(labaRugi.pendapatanDenda)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-slate-200 font-semibold">
              <span className="text-slate-900">Total Pendapatan Kotor</span>
              <span className="font-mono-tabular text-indigo-700 shrink-0 text-right">
                {formatRupiah(labaRugi.totalPendapatan)}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs sm:text-sm min-w-0">
            <div className="flex justify-between gap-3 py-2 border-b border-slate-100">
              <span className="text-slate-600">Biaya Operasional</span>
              <span className="font-mono-tabular font-semibold text-rose-600 shrink-0 text-right">
                - {formatRupiah(labaRugi.biayaOperasional)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-slate-100">
              <span className="text-slate-600">Total Pencairan Pinjaman (Periode)</span>
              <span className="font-mono-tabular text-slate-700 shrink-0 text-right">
                {formatRupiah(labaRugi.totalPencairan)}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-2 border-b border-slate-100">
              <span className="text-slate-600">Total Angsuran Masuk (Periode)</span>
              <span className="font-mono-tabular text-slate-700 shrink-0 text-right">
                {formatRupiah(labaRugi.totalPembayaranMasuk)}
              </span>
            </div>
            <div
              className={`ios-wallet-sheen flex justify-between gap-3 py-3.5 px-4 rounded-[16px] font-bold text-white shadow-sm ${
                labaRugi.labaBersih >= 0
                  ? 'bg-gradient-to-r from-[#1B7A37] to-[#0F766E]'
                  : 'bg-gradient-to-r from-[#D70015] to-[#BE123C]'
              }`}
            >
              <span className="relative z-10">Laba Bersih Operasional</span>
              <span className="relative z-10 font-mono-tabular shrink-0 text-right">
                {formatRupiah(labaRugi.labaBersih)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Koneksi Database Cloudflare D1 */}
      <section className="ios-card-solid p-4 sm:p-6 space-y-4">
        <div className="flex items-start gap-3 pb-3 border-b border-black/[0.06]">
          <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#0A84FF] to-[#5AC8FA] text-white shadow-sm shadow-[#007AFF]/25 flex items-center justify-center shrink-0">
            <Cloud className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#1C1C1E]">
              Koneksi Database Cloudflare D1
            </h2>
            <p className="text-xs text-[#636366] mt-0.5 break-words">
              Biarkan API Base URL kosong untuk memakai endpoint relative <code className="font-mono-tabular text-[#0062D6] bg-[#007AFF]/10 px-1.5 py-0.5 rounded-md">/api/sync</code> di Cloudflare Pages, atau isi URL Workers manual. Auto-sync aktif otomatis jika Secret Key diisi.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveCloudConfig} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="d1-base-url" className="block text-xs font-medium text-slate-700 mb-1.5">
                API Base URL (Opsional)
              </label>
              <input
                id="d1-base-url"
                type="text"
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                placeholder="Kosongkan untuk /api/sync atau https://worker.domain.workers.dev"
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular ios-input"
              />
            </div>

            <div>
              <label htmlFor="d1-secret-key" className="block text-xs font-semibold text-[#3A3A3C] mb-1.5">
                API Secret Key (Bearer Token)
              </label>
              <div className="relative flex items-center">
                <input
                  id="d1-secret-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiSecretKey}
                  onChange={(e) => setApiSecretKey(e.target.value)}
                  placeholder="Masukkan Bearer Token untuk mengaktifkan Auto-Sync"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono-tabular ios-input"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Sembunyikan Secret Key' : 'Tampilkan Secret Key'}
                  className="absolute right-2.5 p-1 text-[#8E8E93] hover:text-[#1C1C1E]"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0062D6] rounded-full hover:bg-[#0051B3] shadow-xs ios-btn-press"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Konfigurasi D1
            </button>
            <button
              type="button"
              disabled={cloudLoading}
              onClick={() => runCloudAction(onTestCloud)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] disabled:opacity-50 ios-btn-press"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
              Tes Koneksi
            </button>
            <button
              type="button"
              disabled={cloudLoading}
              onClick={() => runCloudAction(onPullCloud)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] disabled:opacity-50 ios-btn-press"
            >
              <Download className="w-3.5 h-3.5" />
              Tarik Data Cloud (Pull)
            </button>
            <button
              type="button"
              disabled={cloudLoading}
              onClick={() => runCloudAction(onPushCloud)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] disabled:opacity-50 ios-btn-press"
            >
              <Upload className="w-3.5 h-3.5" />
              Kirim ke Cloud (Push)
            </button>
          </div>
        </form>
      </section>

      {/* 3. Profil Usaha, Template WA & Kunci PIN */}
      <form
        onSubmit={handleSavePengaturan}
        className="ios-card-solid p-4 sm:p-6 space-y-5"
      >
        <div className="flex items-start gap-3 pb-3 border-b border-black/[0.06]">
          <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#5856D6] to-[#AF52DE] text-white shadow-sm shadow-[#5856D6]/25 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#1C1C1E]">
              Profil Usaha, Template WhatsApp & Keamanan PIN
            </h2>
            <p className="text-xs text-[#636366] mt-0.5 break-words">
              Placeholder tersedia: <code className="font-mono-tabular text-[#5856D6]">{'{nama}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{id_pinjaman}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{cicilan_ke}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{jatuh_tempo}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{pokok}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{bunga}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{hari_telat}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{denda}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{total}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{rekening}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{nama_usaha}'}</code>,{' '}
              <code className="font-mono-tabular text-[#5856D6]">{'{nama_penandatangan}'}</code>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-nama-usaha" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Usaha / Brand (Kop Dokumen)
            </label>
            <input
              id="set-nama-usaha"
              type="text"
              value={formPengaturan.namaUsaha}
              onChange={(e) =>
                setFormPengaturan({ ...formPengaturan, namaUsaha: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-sm ios-input"
            />
          </div>
          <div>
            <label htmlFor="set-rekening" className="block text-xs font-medium text-slate-700 mb-1">
              Rekening Pembayaran Utama
            </label>
            <input
              id="set-rekening"
              type="text"
              value={formPengaturan.rekeningPembayaran}
              onChange={(e) =>
                setFormPengaturan({ ...formPengaturan, rekeningPembayaran: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-sm ios-input"
            />
          </div>
        </div>

        <div className="rounded-[18px] bg-[#5856D6]/[0.06] border border-[#5856D6]/15 p-3.5 sm:p-4 space-y-3">
          <div>
            <p className="text-xs font-bold text-[#1C1C1E]">
              Identitas Kreditur / Penandatangan Dokumen (Pribadi)
            </p>
            <p className="text-[11px] text-[#636366] mt-0.5 leading-relaxed">
              Isi nama pribadi Anda jika usaha belum berbadan hukum. Nama & NIK ini akan tercantum sebagai{' '}
              <strong>Pihak Pertama (Pemberi Pinjaman)</strong> serta penandatangan di semua Kontrak dan Kwitansi.
              Jika dikosongkan, dokumen akan menggunakan Nama Usaha di atas.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="set-nama-penandatangan" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Penandatangan
              </label>
              <input
                id="set-nama-penandatangan"
                type="text"
                placeholder="Contoh: Budi Pratama"
                value={formPengaturan.namaPenandatangan ?? ''}
                onChange={(e) =>
                  setFormPengaturan({ ...formPengaturan, namaPenandatangan: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm ios-input"
              />
            </div>
            <div>
              <label htmlFor="set-nik-penandatangan" className="block text-xs font-medium text-slate-700 mb-1">
                NIK / KTP Kreditur (Opsional)
              </label>
              <input
                id="set-nik-penandatangan"
                type="text"
                inputMode="numeric"
                placeholder="16 digit NIK sesuai KTP"
                value={formPengaturan.nikPenandatangan ?? ''}
                onChange={(e) =>
                  setFormPengaturan({ ...formPengaturan, nikPenandatangan: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular ios-input"
              />
            </div>
            <div>
              <label htmlFor="set-jabatan-penandatangan" className="block text-xs font-medium text-slate-700 mb-1">
                Peran / Keterangan (Opsional)
              </label>
              <input
                id="set-jabatan-penandatangan"
                type="text"
                placeholder="Pemberi Pinjaman"
                value={formPengaturan.jabatanPenandatangan ?? ''}
                onChange={(e) =>
                  setFormPengaturan({ ...formPengaturan, jabatanPenandatangan: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm ios-input"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="set-alamat" className="block text-xs font-medium text-slate-700 mb-1">
            Alamat Usaha / Kreditur (Tampil di Kontrak & Kwitansi)
          </label>
          <input
            id="set-alamat"
            type="text"
            value={formPengaturan.alamatUsaha}
            onChange={(e) =>
              setFormPengaturan({ ...formPengaturan, alamatUsaha: e.target.value })
            }
            className="w-full px-3.5 py-2.5 text-sm ios-input"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CurrencyInput
            id="set-denda-default"
            label="Denda Default per Hari (Rp)"
            value={formPengaturan.dendaDefault}
            onChange={(v) => setFormPengaturan({ ...formPengaturan, dendaDefault: v })}
          />
          <div>
            <label htmlFor="set-grace-default" className="block text-xs font-medium text-slate-700 mb-1.5">
              Grace Period Default (Hari)
            </label>
            <input
              id="set-grace-default"
              type="number"
              min={0}
              max={30}
              value={formPengaturan.gracePeriodDefault}
              onChange={(e) =>
                setFormPengaturan({
                  ...formPengaturan,
                  gracePeriodDefault: Math.max(0, Number(e.target.value)),
                })
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular ios-input"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="tpl-h3" className="block text-xs font-medium text-slate-700 mb-1">
              Template WA Pengingat Ramah (H-1 s/d H-3)
            </label>
            <textarea
              id="tpl-h3"
              rows={2}
              value={formPengaturan.templateWaH3}
              onChange={(e) =>
                setFormPengaturan({ ...formPengaturan, templateWaH3: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-xs ios-input"
            />
          </div>
          <div>
            <label htmlFor="tpl-h0" className="block text-xs font-medium text-slate-700 mb-1">
              Template WA Jatuh Tempo Hari Ini (H-0)
            </label>
            <textarea
              id="tpl-h0"
              rows={2}
              value={formPengaturan.templateWaH0}
              onChange={(e) =>
                setFormPengaturan({ ...formPengaturan, templateWaH0: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-xs ios-input"
            />
          </div>
          <div>
            <label htmlFor="tpl-telat" className="block text-xs font-medium text-slate-700 mb-1">
              Template WA Menunggak (Tegas + Rincian Denda)
            </label>
            <textarea
              id="tpl-telat"
              rows={2}
              value={formPengaturan.templateWaTelat}
              onChange={(e) =>
                setFormPengaturan({ ...formPengaturan, templateWaTelat: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-xs ios-input"
            />
          </div>
        </div>

        {/* Kunci PIN */}
        <div className="p-4 bg-[#AF52DE]/[0.08] rounded-[18px] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#AF52DE] to-[#5856D6] text-white flex items-center justify-center shadow-xs">
                <Lock className="w-4 h-4" />
              </span>
              <span className="text-sm font-bold text-[#1C1C1E]">Kunci PIN Aplikasi</span>
            </div>
            <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#1C1C1E] cursor-pointer">
              <input
                type="checkbox"
                checked={formPengaturan.pinAktif}
                onChange={(e) =>
                  setFormPengaturan({ ...formPengaturan, pinAktif: e.target.checked })
                }
                className="w-4 h-4 rounded accent-[#34C759]"
              />
              Aktifkan Kunci PIN
            </label>
          </div>
          {formPengaturan.pinAktif && (
            <div className="max-w-xs">
              <label htmlFor="set-pin-kode" className="block text-xs font-semibold text-[#3A3A3C] mb-1">
                Kode PIN (4-6 Digit Angka)
              </label>
              <input
                id="set-pin-kode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={formPengaturan.pinKode}
                onChange={(e) =>
                  setFormPengaturan({
                    ...formPengaturan,
                    pinKode: e.target.value.replace(/\D/g, ''),
                  })
                }
                className="w-full px-3.5 py-2 text-sm font-mono-tabular bg-white rounded-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] focus:outline-none focus:ring-4 focus:ring-[#007AFF]/15"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-[0_4px_14px_rgba(0,98,214,0.28)] hover:opacity-95 ios-btn-press"
          >
            <Save className="w-4 h-4" />
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Install Aplikasi (PWA / WebAPK) */}
      <PWAInstallButton variant="card" />

      {/* 4. Backup, Restore & Reset */}
      <section className="ios-card-solid p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#FF9500] to-[#FF3B30] text-white shadow-sm shadow-[#FF9500]/25 flex items-center justify-center shrink-0">
            <DatabaseBackup className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#1C1C1E]">
              Backup, Restore & Reset Data Lokal
            </h2>
            <p className="text-xs text-[#636366] mt-0.5">
              Ekspor seluruh data dalam format JSON kompatibel D1 atau pulihkan dari cadangan sebelumnya.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] ios-btn-press"
          >
            <Download className="w-3.5 h-3.5" />
            Export Backup JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] ios-btn-press"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Backup JSON
          </button>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#D70015] bg-[#FF3B30]/12 rounded-full hover:bg-[#FF3B30]/20 ios-btn-press"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data
          </button>
        </div>
      </section>

      <ConfirmModal
        isOpen={confirmReset}
        title="Reset Seluruh Data ke Awal?"
        description="Tindakan ini akan menghapus seluruh perubahan lokal dan mengembalikan 5 data simulasi awal. Pastikan Anda sudah melakukan Export Backup JSON jika diperlukan."
        confirmLabel="Ya, Reset Data"
        onConfirm={() => {
          onResetData();
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
