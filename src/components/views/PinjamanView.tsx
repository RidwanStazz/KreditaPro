import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Calculator,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Eye,
  FastForward,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Percent,
  Plus,
  Printer,
  Shield,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import type {
  Agunan,
  BiayaAdminTipe,
  CicilanTerkalkulasi,
  Debitur,
  DendaTipe,
  MetodeBunga,
  Pengaturan,
  Pinjaman,
  SkemaTenor,
} from '../../types';
import {
  buatPesanWaTagihan,
  generateJadwalCicilan,
  resizeTanggalManualList,
  stepDateBySkema,
  validateJadwalJatuhTempo,
  type ContractPayload,
} from '../../utils/finance';
import {
  addDaysISO,
  addMonthsISO,
  buildWaLink,
  diffDaysISO,
  formatRupiah,
  formatSkemaTenorLabel,
  formatTanggalID,
  getTodayISO,
  isValidISODate,
} from '../../utils/format';
import type { PaymentActionMode } from '../modals/PaymentModal';
import { ProofModal } from '../modals/ProofModal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { CurrencyInput } from '../ui/CurrencyInput';
import { TenorScheduleFields, type CustomTenorMode } from './TenorScheduleFields';

interface PinjamanViewProps {
  pinjamanList: Pinjaman[];
  debiturList: Debitur[];
  allCicilan: CicilanTerkalkulasi[];
  pengaturan: Pengaturan;
  selectedPinjamanId: string | null;
  showCreateForm: boolean;
  preselectedDebiturId: string | null;
  onSelectPinjaman: (id: string | null) => void;
  onToggleCreateForm: (open: boolean) => void;
  onCreatePinjaman: (payload: {
    debiturId: string;
    tanggalPinjam: string;
    pokok: number;
    skemaTenor: SkemaTenor;
    jumlahTenor: number;
    intervalHari?: number;
    tanggalJatuhTempoPertama?: string;
    tanggalJatuhTempoCustom?: string[];
    metodeBunga: MetodeBunga;
    nilaiBunga: number;
    biayaAdmin: number;
    biayaAdminTipe: BiayaAdminTipe;
    dendaTipe: DendaTipe;
    dendaNilai: number;
    gracePeriod: number;
    agunan: Agunan | null;
  }) => void;
  onDeletePinjaman: (pinjamanId: string) => void;
  onUpdateAgunanStatus: (pinjamanId: string, status: Agunan['status']) => void;
  onOpenPaymentModal: (item: CicilanTerkalkulasi, mode: PaymentActionMode) => void;
  onOpenReceipt: (item: CicilanTerkalkulasi) => void;
  onOpenLoanReceipt: (pinjamanId: string) => void;
  onOpenLoanContract: (pinjamanId: string) => void;
  onPreviewDraftContract: (contract: ContractPayload, onConfirmSave: () => void) => void;
  onUpdateCicilanBukti: (
    cicilanId: string,
    buktiBayar: string | null,
    buktiBayarNama: string | null
  ) => void;
  onTagihWa: (cicilanId: string) => void;
}

export const PinjamanView: React.FC<PinjamanViewProps> = ({
  pinjamanList,
  debiturList,
  allCicilan,
  pengaturan,
  selectedPinjamanId,
  showCreateForm,
  preselectedDebiturId,
  onSelectPinjaman,
  onToggleCreateForm,
  onCreatePinjaman,
  onDeletePinjaman,
  onUpdateAgunanStatus,
  onOpenPaymentModal,
  onOpenReceipt,
  onOpenLoanReceipt,
  onOpenLoanContract,
  onPreviewDraftContract,
  onUpdateCicilanBukti,
  onTagihWa,
}) => {
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'lunas' | 'macet'>('semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [proofModalCicilanId, setProofModalCicilanId] = useState<string | null>(null);

  // Calculator & New Loan Form State
  const [debiturId, setDebiturId] = useState(preselectedDebiturId || debiturList[0]?.id || '');
  const [tanggalPinjam, setTanggalPinjam] = useState(getTodayISO());
  const [pokok, setPokok] = useState(5000000);
  const [skemaTenor, setSkemaTenor] = useState<SkemaTenor>('bulanan');
  const [jumlahTenor, setJumlahTenor] = useState(3);
  const [durasiSekaliBayar, setDurasiSekaliBayar] = useState(14);
  const [intervalHari, setIntervalHari] = useState(10);
  const [customMode, setCustomMode] = useState<CustomTenorMode>('interval');
  const [pakaiCustomJatuhTempo, setPakaiCustomJatuhTempo] = useState(false);
  const [ubahPerTenor, setUbahPerTenor] = useState(false);
  const [tanggalJatuhTempoPertama, setTanggalJatuhTempoPertama] = useState('');
  const [tanggalManual, setTanggalManual] = useState<string[]>([]);
  const [metodeBunga, setMetodeBunga] = useState<MetodeBunga>('flat_persen');
  const [nilaiBunga, setNilaiBunga] = useState(3);
  const [biayaAdmin, setBiayaAdmin] = useState(100000);
  const [biayaAdminTipe, setBiayaAdminTipe] = useState<BiayaAdminTipe>('potong_cair');
  const [dendaTipe, setDendaTipe] = useState<DendaTipe>('nominal');
  const [dendaNilai, setDendaNilai] = useState(pengaturan.dendaDefault || 25000);
  const [gracePeriod, setGracePeriod] = useState(pengaturan.gracePeriodDefault ?? 1);
  const [pakaiAgunan, setPakaiAgunan] = useState(false);
  const [agunanJenis, setAgunanJenis] = useState('BPKB Motor');
  const [agunanDeskripsi, setAgunanDeskripsi] = useState('');
  const [agunanNilai, setAgunanNilai] = useState(0);
  const [formError, setFormError] = useState('');

  // Sync preselectedDebiturId when opening form
  React.useEffect(() => {
    if (preselectedDebiturId) {
      setDebiturId(preselectedDebiturId);
    } else if (!debiturId && debiturList.length > 0) {
      setDebiturId(debiturList[0].id);
    }
  }, [preselectedDebiturId, debiturList, debiturId]);

  const debiturMap = useMemo(() => new Map(debiturList.map((d) => [d.id, d])), [debiturList]);

  const dueDateByLoanMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allCicilan) {
      const current = map.get(item.pinjaman.id);
      if (!current || item.cicilan.tanggalJatuhTempo > current) {
        map.set(item.pinjaman.id, item.cicilan.tanggalJatuhTempo);
      }
    }
    return map;
  }, [allCicilan]);

  const isManualScheduleActive =
    (skemaTenor === 'custom' && customMode === 'manual') ||
    (skemaTenor !== 'custom' &&
      skemaTenor !== 'sekali_bayar' &&
      pakaiCustomJatuhTempo &&
      ubahPerTenor &&
      jumlahTenor > 1);

  const effectiveAnchorDate = useMemo(() => {
    if (skemaTenor === 'sekali_bayar') {
      if (tanggalJatuhTempoPertama) return tanggalJatuhTempoPertama;
      return isValidISODate(tanggalPinjam)
        ? addDaysISO(tanggalPinjam, Math.max(0, durasiSekaliBayar))
        : '';
    }
    if (skemaTenor === 'custom' && customMode === 'interval') {
      return tanggalJatuhTempoPertama || undefined;
    }
    if (skemaTenor !== 'custom' && pakaiCustomJatuhTempo) {
      return tanggalJatuhTempoPertama || undefined;
    }
    return undefined;
  }, [
    skemaTenor,
    tanggalJatuhTempoPertama,
    tanggalPinjam,
    durasiSekaliBayar,
    customMode,
    pakaiCustomJatuhTempo,
  ]);

  // Real-time amortization calculation
  const simulasi = useMemo(() => {
    return generateJadwalCicilan({
      pokok,
      tanggalPinjam,
      skemaTenor,
      jumlahTenor,
      intervalHari: skemaTenor === 'custom' ? Math.max(1, intervalHari || 1) : undefined,
      tanggalJatuhTempoPertama: effectiveAnchorDate || undefined,
      tanggalJatuhTempoCustom: isManualScheduleActive ? tanggalManual : undefined,
      metodeBunga,
      nilaiBunga,
      biayaAdmin,
      biayaAdminTipe,
    });
  }, [
    pokok,
    tanggalPinjam,
    skemaTenor,
    jumlahTenor,
    intervalHari,
    effectiveAnchorDate,
    isManualScheduleActive,
    tanggalManual,
    metodeBunga,
    nilaiBunga,
    biayaAdmin,
    biayaAdminTipe,
  ]);

  const totalDurasiSimulasiHari = useMemo(() => {
    const last = simulasi.jadwal[simulasi.jadwal.length - 1];
    if (!last || !isValidISODate(tanggalPinjam) || !isValidISODate(last.tanggalJatuhTempo)) {
      return null;
    }
    return diffDaysISO(tanggalPinjam, last.tanggalJatuhTempo);
  }, [simulasi.jadwal, tanggalPinjam]);

  const buildDefaultScheduleDates = (
    skema: SkemaTenor,
    tenorCount: number,
    anchor?: string,
    stepDays = intervalHari
  ) => {
    return generateJadwalCicilan({
      pokok: 1,
      tanggalPinjam,
      skemaTenor: skema,
      jumlahTenor: tenorCount,
      intervalHari: skema === 'custom' ? Math.max(1, stepDays || 1) : undefined,
      tanggalJatuhTempoPertama: anchor,
      metodeBunga: 'nominal_rp',
      nilaiBunga: 0,
      biayaAdmin: 0,
      biayaAdminTipe: 'potong_cair',
    }).jadwal.map((r) => r.tanggalJatuhTempo);
  };

  const handleTanggalPinjamChange = (nextDate: string) => {
    setTanggalPinjam(nextDate);
    if (skemaTenor === 'sekali_bayar' && isValidISODate(nextDate)) {
      setTanggalJatuhTempoPertama(addDaysISO(nextDate, Math.max(0, durasiSekaliBayar)));
    }
  };

  const handleSkemaChange = (nextSkema: SkemaTenor) => {
    setSkemaTenor(nextSkema);
    setFormError('');
    setUbahPerTenor(false);
    setTanggalManual([]);
    if (nextSkema === 'sekali_bayar') {
      setPakaiCustomJatuhTempo(false);
      setTanggalJatuhTempoPertama(
        isValidISODate(tanggalPinjam)
          ? addDaysISO(tanggalPinjam, Math.max(1, durasiSekaliBayar || 14))
          : ''
      );
    } else if (nextSkema === 'custom') {
      setPakaiCustomJatuhTempo(false);
      setCustomMode('interval');
      setTanggalJatuhTempoPertama('');
    } else {
      setPakaiCustomJatuhTempo(false);
      setTanggalJatuhTempoPertama('');
    }
  };

  const handleJumlahTenorChange = (nextTenor: number) => {
    const safeTenor = Math.max(1, Math.min(120, Math.round(nextTenor || 1)));
    setJumlahTenor(safeTenor);
    if (isManualScheduleActive) {
      setTanggalManual((prev) =>
        resizeTanggalManualList(
          prev,
          safeTenor,
          tanggalPinjam,
          skemaTenor,
          Math.max(1, intervalHari || 10)
        )
      );
    }
    if (safeTenor <= 1 && ubahPerTenor) {
      setUbahPerTenor(false);
      setTanggalManual([]);
    }
  };

  const filteredLoans = useMemo(() => {
    return pinjamanList.filter((p) => (statusFilter === 'semua' ? true : p.status === statusFilter));
  }, [pinjamanList, statusFilter]);

  const selectedDetail = useMemo(() => {
    if (!selectedPinjamanId) return null;
    const pinjaman = pinjamanList.find((p) => p.id === selectedPinjamanId);
    if (!pinjaman) return null;
    const debitur = debiturMap.get(pinjaman.debiturId);
    const cicilan = allCicilan
      .filter((c) => c.pinjaman.id === pinjaman.id)
      .sort((a, b) => a.cicilan.cicilanKe - b.cicilan.cicilanKe);
    return { pinjaman, debitur, cicilan };
  }, [selectedPinjamanId, pinjamanList, debiturMap, allCicilan]);

  const validateAndBuildLoanPayload = () => {
    setFormError('');
    if (!debiturId) {
      setFormError('Pilih debitur terlebih dahulu.');
      return null;
    }
    if (pokok <= 0) {
      setFormError('Pokok pinjaman harus lebih dari Rp 0.');
      return null;
    }
    if (skemaTenor !== 'sekali_bayar' && jumlahTenor < 1) {
      setFormError('Jumlah tenor minimal 1.');
      return null;
    }
    if (skemaTenor === 'custom' && customMode === 'interval' && (!intervalHari || intervalHari < 1)) {
      setFormError('Jarak antar tenor minimal 1 hari.');
      return null;
    }
    if (skemaTenor === 'sekali_bayar' && !isValidISODate(effectiveAnchorDate)) {
      setFormError('Pilih tanggal jatuh tempo yang valid.');
      return null;
    }
    if (
      skemaTenor !== 'custom' &&
      skemaTenor !== 'sekali_bayar' &&
      pakaiCustomJatuhTempo &&
      !ubahPerTenor &&
      !isValidISODate(tanggalJatuhTempoPertama)
    ) {
      setFormError('Pilih tanggal jatuh tempo ke-1 yang valid.');
      return null;
    }

    const datesToValidate = isManualScheduleActive
      ? Array.from({ length: Math.max(1, jumlahTenor) }, (_, idx) => tanggalManual[idx] ?? '')
      : simulasi.jadwal.map((r) => r.tanggalJatuhTempo);
    const scheduleError = validateJadwalJatuhTempo(tanggalPinjam, datesToValidate);
    if (scheduleError) {
      setFormError(scheduleError);
      return null;
    }

    return {
      debiturId,
      tanggalPinjam,
      pokok,
      skemaTenor,
      jumlahTenor: skemaTenor === 'sekali_bayar' ? 1 : jumlahTenor,
      intervalHari:
        skemaTenor === 'custom' && customMode === 'interval'
          ? Math.max(1, Math.round(intervalHari))
          : undefined,
      tanggalJatuhTempoPertama: !isManualScheduleActive ? effectiveAnchorDate || undefined : undefined,
      tanggalJatuhTempoCustom: isManualScheduleActive ? datesToValidate : undefined,
      metodeBunga,
      nilaiBunga,
      biayaAdmin,
      biayaAdminTipe,
      dendaTipe,
      dendaNilai,
      gracePeriod,
      agunan: pakaiAgunan
        ? {
            jenis: agunanJenis,
            deskripsi: agunanDeskripsi.trim() || '-',
            nilai: agunanNilai,
            status: 'ditahan' as const,
          }
        : null,
    };
  };

  const handleSaveLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = validateAndBuildLoanPayload();
    if (!payload) return;
    onCreatePinjaman(payload);
  };

  const handlePreviewContract = () => {
    const payload = validateAndBuildLoanPayload();
    if (!payload) return;
    const debitur = debiturMap.get(payload.debiturId);
    const draftContract: ContractPayload = {
      idPinjaman: 'DRAF',
      isDraft: true,
      tanggalPinjam: payload.tanggalPinjam,
      debitur: {
        nama: debitur?.nama ?? 'Debitur',
        noWa: debitur?.noWa ?? '',
        nik: debitur?.nik ?? '',
        alamat: debitur?.alamat ?? '',
        pekerjaan: debitur?.pekerjaan ?? '',
        kontakDarurat: debitur?.kontakDarurat ?? '',
      },
      pokok: payload.pokok,
      biayaAdmin: payload.biayaAdmin,
      biayaAdminTipe: payload.biayaAdminTipe,
      danaCairBersih: simulasi.danaCairBersih,
      totalPokokDitagih: simulasi.totalPokok,
      totalBunga: simulasi.totalBunga,
      totalTagihan: simulasi.totalTagihan,
      skemaTenor: payload.skemaTenor,
      jumlahTenor: payload.jumlahTenor,
      intervalHari: payload.intervalHari,
      metodeBunga: payload.metodeBunga,
      nilaiBunga: payload.nilaiBunga,
      dendaTipe: payload.dendaTipe,
      dendaNilai: payload.dendaNilai,
      gracePeriod: payload.gracePeriod,
      agunan: payload.agunan,
      jadwal: simulasi.jadwal,
    };
    onPreviewDraftContract(draftContract, () => onCreatePinjaman(payload));
  };

  // DETAIL PINJAMAN VIEW
  if (selectedDetail) {
    const { pinjaman, debitur, cicilan } = selectedDetail;
    const totalDibayar = cicilan.reduce((acc, c) => acc + c.cicilan.jumlahDibayar, 0);
    const totalSisaTagihan = cicilan.reduce((acc, c) => acc + c.sisaTagihan, 0);
    const firstUnpaid = cicilan.find((c) => c.cicilan.status !== 'lunas');

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectPinjaman(null)}
              className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
              aria-label="Kembali ke daftar pinjaman"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">
                  <span className="font-mono-tabular">{pinjaman.id}</span> · {debitur?.nama ?? 'Debitur'}
                </h1>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase shrink-0 ${
                    pinjaman.status === 'lunas'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : pinjaman.status === 'macet'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                  }`}
                >
                  {pinjaman.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 break-words">
                Cair {formatTanggalID(pinjaman.tanggalPinjam)} ·{' '}
                {formatSkemaTenorLabel(
                  pinjaman,
                  cicilan[cicilan.length - 1]?.cicilan.tanggalJatuhTempo
                )}
                {cicilan.length === 1
                  ? ` · Jatuh tempo ${formatTanggalID(cicilan[0].cicilan.tanggalJatuhTempo)}`
                  : cicilan.length > 1
                  ? ` · ${formatTanggalID(cicilan[0].cicilan.tanggalJatuhTempo)} – ${formatTanggalID(
                      cicilan[cicilan.length - 1].cicilan.tanggalJatuhTempo
                    )}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenLoanContract(pinjaman.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Kontrak Pinjaman
            </button>
            {pinjaman.status === 'lunas' && (
              <button
                type="button"
                onClick={() => onOpenLoanReceipt(pinjaman.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Kwitansi Lunas
              </button>
            )}
            {firstUnpaid && (
              <button
                type="button"
                onClick={() => onOpenPaymentModal(firstUnpaid, 'pelunasan')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
              >
                <FastForward className="w-3.5 h-3.5" />
                Pelunasan Dipercepat
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmDeleteId(pinjaman.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Pinjaman
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="min-w-0 bg-gradient-to-br from-sky-50/90 to-white border border-sky-200/80 rounded-xl p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-semibold text-sky-900 leading-tight">Pokok Pinjaman</p>
              <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Banknote className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <p className="text-sm sm:text-lg font-bold font-mono-tabular text-slate-900 mt-1.5 break-words">
              {formatRupiah(pinjaman.pokok)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1 break-words">
              Admin {formatRupiah(pinjaman.biayaAdmin)} ({pinjaman.biayaAdminTipe === 'tambah_tagihan' ? 'Tambah Tagihan' : 'Potong Cair'})
            </p>
          </div>
          <div className="min-w-0 bg-gradient-to-br from-violet-50/90 to-white border border-violet-200/80 rounded-xl p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-semibold text-violet-900 leading-tight">Bunga & Denda</p>
              <span className="w-7 h-7 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <p className="text-sm sm:text-lg font-bold font-mono-tabular text-slate-900 mt-1.5 break-words">
              {pinjaman.metodeBunga === 'nominal_rp'
                ? `${formatRupiah(pinjaman.nilaiBunga)} / tenor`
                : `${pinjaman.nilaiBunga}% (${pinjaman.metodeBunga === 'flat_persen' ? 'Flat' : 'Menurun'})`}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1 break-words">
              Denda {pinjaman.dendaTipe === 'nominal' ? formatRupiah(pinjaman.dendaNilai) : `${pinjaman.dendaNilai}%`}/hari (Grace {pinjaman.gracePeriod}h)
            </p>
          </div>
          <div className="min-w-0 bg-gradient-to-br from-emerald-50/90 to-white border border-emerald-200/80 rounded-xl p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-semibold text-emerald-900 leading-tight">Sudah Dibayar</p>
              <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <p className="text-sm sm:text-lg font-bold font-mono-tabular text-emerald-700 mt-1.5 break-words">
              {formatRupiah(totalDibayar)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Akumulasi angsuran masuk</p>
          </div>
          <div className="min-w-0 bg-gradient-to-br from-indigo-50/90 to-white border border-indigo-200/80 rounded-xl p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-semibold text-indigo-900 leading-tight">Sisa Kewajiban</p>
              <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <p className="text-sm sm:text-lg font-bold font-mono-tabular text-indigo-700 mt-1.5 break-words">
              {formatRupiah(totalSisaTagihan)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Termasuk denda berjalan</p>
          </div>
        </div>

        {/* Agunan Info */}
        {pinjaman.agunan && (
          <div className="bg-gradient-to-r from-amber-50/80 to-white border border-amber-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Agunan: {pinjaman.agunan.jenis} · Taksiran {formatRupiah(pinjaman.agunan.nilai)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{pinjaman.agunan.deskripsi}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="agunan-status-select" className="text-xs text-slate-500">
                Status Agunan:
              </label>
              <select
                id="agunan-status-select"
                value={pinjaman.agunan.status}
                onChange={(e) =>
                  onUpdateAgunanStatus(pinjaman.id, e.target.value as Agunan['status'])
                }
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="ditahan">Ditahan</option>
                <option value="dikembalikan">Dikembalikan</option>
                <option value="disita">Disita</option>
              </select>
            </div>
          </div>
        )}

        {/* Installment Ledger */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Jadwal & Riwayat Angsuran</h2>
          </div>

          {/* Mobile Installment Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {cicilan.map((item) => {
              const waUrl = buildWaLink(
                item.debitur?.noWa ?? '',
                buatPesanWaTagihan(item, pengaturan)
              );
              return (
                <div key={item.cicilan.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono-tabular text-xs font-bold text-slate-800">
                          Ke-{item.cicilan.cicilanKe}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {formatTanggalID(item.cicilan.tanggalJatuhTempo)}
                        </span>
                      </div>
                      {item.hariTelat > 0 && item.cicilan.status !== 'lunas' && (
                        <div className="text-xs text-rose-600 font-semibold mt-1">
                          Telat {item.hariTelat} hari
                        </div>
                      )}
                      {item.cicilan.status === 'lunas' && item.cicilan.tanggalBayar && (
                        <div className="text-[11px] text-slate-500 mt-1">
                          Dibayar {formatTanggalID(item.cicilan.tanggalBayar)}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0 max-w-[48%]">
                      {item.cicilan.status === 'lunas' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Lunas
                        </span>
                      ) : item.cicilan.status === 'sebagian' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Sebagian
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          Belum Bayar
                        </span>
                      )}
                      {item.cicilan.buktiBayar && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                          Ada Bukti
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Pokok</span>
                      <span className="font-mono-tabular font-medium text-slate-900">
                        {formatRupiah(item.cicilan.pokok)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Bunga</span>
                      <span className="font-mono-tabular font-medium text-slate-900">
                        {formatRupiah(item.cicilan.bunga)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Denda</span>
                      <span
                        className={`font-mono-tabular font-medium ${
                          item.dendaBerjalan > 0 ? 'text-rose-600 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        {item.dendaBerjalan > 0 ? formatRupiah(item.dendaBerjalan) : '-'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">
                        {item.cicilan.status === 'sebagian' ? 'Dibayar / Sisa' : 'Dibayar'}
                      </span>
                      <span className="font-mono-tabular font-semibold text-emerald-700">
                        {item.cicilan.jumlahDibayar > 0
                          ? formatRupiah(item.cicilan.jumlahDibayar)
                          : '-'}
                      </span>
                      {item.cicilan.status === 'sebagian' && (
                        <span className="block text-[11px] font-mono-tabular text-amber-700 font-semibold">
                          Sisa {formatRupiah(item.sisaTagihan)}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.cicilan.status !== 'lunas' ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onTagihWa(item.cicilan.id)}
                        title="Kirim Pengingat WhatsApp"
                        aria-label="Kirim Pengingat WhatsApp"
                        className="p-2 rounded-lg text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenPaymentModal(item, 'reschedule')}
                        title="Ubah Tanggal Jatuh Tempo"
                        aria-label="Ubah Tanggal Jatuh Tempo"
                        className="p-2 rounded-lg text-slate-700 bg-white border border-slate-200 hover:bg-slate-100"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                      </button>
                      {item.cicilan.jumlahDibayar > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setProofModalCicilanId(item.cicilan.id)}
                            title={item.cicilan.buktiBayar ? 'Lihat Bukti Pembayaran' : 'Upload Bukti Pembayaran'}
                            aria-label={item.cicilan.buktiBayar ? 'Lihat Bukti Pembayaran' : 'Upload Bukti Pembayaran'}
                            className="p-2 rounded-lg text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100"
                          >
                            {item.cicilan.buktiBayar ? (
                              <ImageIcon className="w-3.5 h-3.5" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(item)}
                            title="Cetak Kwitansi Pembayaran Sebagian"
                            aria-label="Cetak Kwitansi Pembayaran Sebagian"
                            className="p-2 rounded-lg text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenPaymentModal(item, 'penuh')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        Bayar
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setProofModalCicilanId(item.cicilan.id)}
                        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                          item.cicilan.buktiBayar
                            ? 'text-sky-700 bg-sky-50 border-sky-200 hover:bg-sky-100'
                            : 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {item.cicilan.buktiBayar ? (
                          <>
                            <ImageIcon className="w-3.5 h-3.5" />
                            Bukti
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            Upload Bukti
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(item)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Kwitansi
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">Ke</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4 text-right">Pokok</th>
                  <th className="py-3 px-4 text-right">Bunga</th>
                  <th className="py-3 px-4 text-right">Denda</th>
                  <th className="py-3 px-4 text-right">Dibayar</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {cicilan.map((item) => {
                  const waUrl = buildWaLink(
                    item.debitur?.noWa ?? '',
                    buatPesanWaTagihan(item, pengaturan)
                  );
                  return (
                    <tr key={item.cicilan.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900">
                        {item.cicilan.cicilanKe}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-900">{formatTanggalID(item.cicilan.tanggalJatuhTempo)}</div>
                        {item.hariTelat > 0 && item.cicilan.status !== 'lunas' && (
                          <div className="text-xs text-rose-600 font-medium">
                            Telat {item.hariTelat} hari
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatRupiah(item.cicilan.pokok)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {formatRupiah(item.cicilan.bunga)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular whitespace-nowrap">
                        {item.dendaBerjalan > 0 ? (
                          <span className="text-rose-600 font-medium">
                            {formatRupiah(item.dendaBerjalan)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-medium text-emerald-700 whitespace-nowrap">
                        {item.cicilan.jumlahDibayar > 0
                          ? formatRupiah(item.cicilan.jumlahDibayar)
                          : '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {item.cicilan.status === 'lunas' ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Lunas
                              </span>
                              {item.cicilan.buktiBayar && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                  Ada Bukti
                                </span>
                              )}
                            </div>
                            {item.cicilan.tanggalBayar && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {formatTanggalID(item.cicilan.tanggalBayar)}
                              </div>
                            )}
                          </div>
                        ) : item.cicilan.status === 'sebagian' ? (
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Sebagian (Sisa {formatRupiah(item.sisaTagihan)})
                            </span>
                            {item.cicilan.buktiBayar && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                Ada Bukti
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            Belum Bayar
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {item.cicilan.status !== 'lunas' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onTagihWa(item.cicilan.id)}
                              title="Kirim Pengingat WhatsApp"
                              className="p-1.5 rounded-lg text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => onOpenPaymentModal(item, 'reschedule')}
                              title="Ubah Tanggal Jatuh Tempo"
                              className="p-1.5 rounded-lg text-slate-700 bg-white border border-slate-200 hover:bg-slate-100"
                            >
                              <CalendarClock className="w-3.5 h-3.5" />
                            </button>
                            {item.cicilan.jumlahDibayar > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setProofModalCicilanId(item.cicilan.id)}
                                  title={item.cicilan.buktiBayar ? 'Lihat Bukti Pembayaran' : 'Upload Bukti Pembayaran'}
                                  className="p-1.5 rounded-lg text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100"
                                >
                                  {item.cicilan.buktiBayar ? (
                                    <ImageIcon className="w-3.5 h-3.5" />
                                  ) : (
                                    <Upload className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenReceipt(item)}
                                  title="Cetak Kwitansi Pembayaran Sebagian"
                                  className="p-1.5 rounded-lg text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenPaymentModal(item, 'penuh')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              Bayar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setProofModalCicilanId(item.cicilan.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                item.cicilan.buktiBayar
                                  ? 'text-sky-700 bg-sky-50 border-sky-200 hover:bg-sky-100'
                                  : 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {item.cicilan.buktiBayar ? (
                                <>
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  Bukti
                                </>
                              ) : (
                                <>
                                  <Upload className="w-3.5 h-3.5" />
                                  Upload Bukti
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Kwitansi
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <ProofModal
          item={
            proofModalCicilanId
              ? allCicilan.find((c) => c.cicilan.id === proofModalCicilanId) ?? null
              : null
          }
          onClose={() => setProofModalCicilanId(null)}
          onSaveProof={onUpdateCicilanBukti}
          onOpenReceipt={onOpenReceipt}
        />

        <ConfirmModal
          isOpen={Boolean(confirmDeleteId)}
          title="Hapus Data Pinjaman?"
          description="Menghapus pinjaman akan menghapus seluruh jadwal cicilan terkait. Catatan mutasi kas historis tetap dipertahankan untuk integritas akuntansi."
          confirmLabel="Hapus Pinjaman"
          onConfirm={() => {
            if (confirmDeleteId) onDeletePinjaman(confirmDeleteId);
            setConfirmDeleteId(null);
          }}
          onCancel={() => setConfirmDeleteId(null)}
        />
      </div>
    );
  }

  // CREATE LOAN + REAL-TIME AMORTIZATION CALCULATOR VIEW
  if (showCreateForm) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleCreateForm(false)}
              className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Kembali ke daftar pinjaman"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Pinjaman Baru & Kalkulator Amortisasi
              </h1>
              <p className="text-xs text-slate-500">
                Simulasikan bunga, biaya admin, denda, dan jadwal cicilan secara real-time sebelum pencairan.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Form Input */}
          <form
            onSubmit={handleSaveLoan}
            noValidate
            className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 min-w-0"
          >
            <h2 className="text-sm font-semibold text-slate-900 pb-2.5 border-b border-slate-100 flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Calculator className="w-4 h-4" />
              </span>
              Parameter Pinjaman
            </h2>

            <div>
              <label htmlFor="loan-debitur" className="block text-xs font-medium text-slate-700 mb-1.5">
                Pilih Debitur <span className="text-rose-600">*</span>
              </label>
              <select
                id="loan-debitur"
                value={debiturId}
                onChange={(e) => setDebiturId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              >
                <option value="">-- Pilih Debitur --</option>
                {debiturList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nama} ({d.noWa}) {d.status === 'blacklist' ? '[BLACKLIST]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <CurrencyInput
                id="loan-pokok"
                label="Pokok Pinjaman"
                value={pokok}
                onChange={setPokok}
                required
              />
              <div>
                <label htmlFor="loan-tanggal" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tanggal Pinjam / Cair <span className="text-rose-600">*</span>
                </label>
                <input
                  id="loan-tanggal"
                  type="date"
                  value={tanggalPinjam}
                  onChange={(e) => handleTanggalPinjamChange(e.target.value)}
                  required
                  className="w-full min-w-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="min-w-0">
                <label htmlFor="loan-skema" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Skema Tenor
                </label>
                <select
                  id="loan-skema"
                  value={skemaTenor}
                  onChange={(e) => handleSkemaChange(e.target.value as SkemaTenor)}
                  className="w-full min-w-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="bulanan">Bulanan</option>
                  <option value="mingguan">Mingguan</option>
                  <option value="harian">Harian</option>
                  <option value="sekali_bayar">Sekali Bayar (Custom)</option>
                  <option value="custom">Custom (Bebas)</option>
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="loan-tenor" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Jumlah Tenor
                </label>
                <input
                  id="loan-tenor"
                  type="number"
                  min={1}
                  max={120}
                  disabled={skemaTenor === 'sekali_bayar'}
                  value={skemaTenor === 'sekali_bayar' ? 1 : jumlahTenor}
                  onChange={(e) => handleJumlahTenorChange(Number(e.target.value))}
                  className="w-full min-w-0 px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
            </div>

            <TenorScheduleFields
              skemaTenor={skemaTenor}
              tanggalPinjam={tanggalPinjam}
              jumlahTenor={jumlahTenor}
              durasiSekaliBayar={durasiSekaliBayar}
              intervalHari={intervalHari}
              customMode={customMode}
              pakaiCustomJatuhTempo={pakaiCustomJatuhTempo}
              ubahPerTenor={ubahPerTenor}
              tanggalJatuhTempoPertama={tanggalJatuhTempoPertama}
              tanggalManual={tanggalManual}
              onChangeDurasiSekaliBayar={(hari) => {
                setDurasiSekaliBayar(hari);
                if (formError) setFormError('');
                if (isValidISODate(tanggalPinjam) && hari >= 0) {
                  setTanggalJatuhTempoPertama(addDaysISO(tanggalPinjam, hari));
                }
              }}
              onChangeTanggalSekaliBayar={(tgl) => {
                setTanggalJatuhTempoPertama(tgl);
                if (formError) setFormError('');
                if (isValidISODate(tanggalPinjam) && isValidISODate(tgl)) {
                  setDurasiSekaliBayar(Math.max(0, diffDaysISO(tanggalPinjam, tgl)));
                }
              }}
              onSelectSekaliBayarBulan={() => {
                if (!isValidISODate(tanggalPinjam)) return;
                if (formError) setFormError('');
                const next = addMonthsISO(tanggalPinjam, 1);
                setTanggalJatuhTempoPertama(next);
                setDurasiSekaliBayar(Math.max(1, diffDaysISO(tanggalPinjam, next)));
              }}
              onChangeCustomMode={(mode) => {
                setCustomMode(mode);
                setFormError('');
                if (mode === 'manual') {
                  setTanggalManual(simulasi.jadwal.map((r) => r.tanggalJatuhTempo));
                }
              }}
              onChangeIntervalHari={(hari) => {
                setIntervalHari(hari);
                if (formError) setFormError('');
              }}
              onSelectIntervalPreset={(hari) => {
                setIntervalHari(hari);
                setTanggalJatuhTempoPertama('');
                if (formError) setFormError('');
              }}
              onChangeTanggalPertama={(tgl) => {
                setTanggalJatuhTempoPertama(tgl);
                if (formError) setFormError('');
                if (ubahPerTenor && isValidISODate(tgl)) {
                  setTanggalManual(buildDefaultScheduleDates(skemaTenor, jumlahTenor, tgl));
                }
              }}
              onResetTanggalPertama={() => {
                if (formError) setFormError('');
                if (skemaTenor === 'custom') {
                  setTanggalJatuhTempoPertama('');
                } else {
                  const defaultFirst = isValidISODate(tanggalPinjam)
                    ? stepDateBySkema(tanggalPinjam, skemaTenor, 1)
                    : '';
                  setTanggalJatuhTempoPertama(defaultFirst);
                  if (ubahPerTenor) {
                    setTanggalManual(buildDefaultScheduleDates(skemaTenor, jumlahTenor));
                  }
                }
              }}
              onTogglePakaiCustom={(checked) => {
                setPakaiCustomJatuhTempo(checked);
                setFormError('');
                if (checked) {
                  const defaultFirst =
                    simulasi.jadwal[0]?.tanggalJatuhTempo ||
                    (isValidISODate(tanggalPinjam)
                      ? stepDateBySkema(tanggalPinjam, skemaTenor, 1)
                      : '');
                  setTanggalJatuhTempoPertama(defaultFirst);
                } else {
                  setTanggalJatuhTempoPertama('');
                  setUbahPerTenor(false);
                  setTanggalManual([]);
                }
              }}
              onToggleUbahPerTenor={(checked) => {
                setUbahPerTenor(checked);
                setFormError('');
                if (checked) {
                  setTanggalManual(simulasi.jadwal.map((r) => r.tanggalJatuhTempo));
                } else {
                  setTanggalManual([]);
                }
              }}
              onChangeTanggalManualItem={(index, tgl) => {
                if (formError) setFormError('');
                setTanggalManual((prev) => {
                  const next = resizeTanggalManualList(
                    prev,
                    jumlahTenor,
                    tanggalPinjam,
                    skemaTenor,
                    Math.max(1, intervalHari || 10)
                  );
                  next[index] = tgl;
                  return next;
                });
              }}
              onResetManualDates={() => {
                if (formError) setFormError('');
                const anchor =
                  skemaTenor !== 'custom' && pakaiCustomJatuhTempo && isValidISODate(tanggalJatuhTempoPertama)
                    ? tanggalJatuhTempoPertama
                    : undefined;
                setTanggalManual(buildDefaultScheduleDates(skemaTenor, jumlahTenor, anchor));
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="loan-metode-bunga" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Metode Bunga
                </label>
                <select
                  id="loan-metode-bunga"
                  value={metodeBunga}
                  onChange={(e) => setMetodeBunga(e.target.value as MetodeBunga)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="flat_persen">Flat (% per tenor)</option>
                  <option value="menurun_persen">Menurun / Efektif (% sisa pokok)</option>
                  <option value="nominal_rp">Nominal Tetap (Rp per tenor)</option>
                </select>
              </div>
              {metodeBunga === 'nominal_rp' ? (
                <CurrencyInput
                  id="loan-bunga-rp"
                  label="Bunga per Tenor (Rp)"
                  value={nilaiBunga}
                  onChange={setNilaiBunga}
                />
              ) : (
                <div>
                  <label htmlFor="loan-bunga-persen" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Suku Bunga (% per tenor)
                  </label>
                  <input
                    id="loan-bunga-persen"
                    type="number"
                    step="0.1"
                    min={0}
                    value={nilaiBunga}
                    onChange={(e) => setNilaiBunga(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <CurrencyInput
                id="loan-admin"
                label="Biaya Admin"
                value={biayaAdmin}
                onChange={setBiayaAdmin}
              />
              <div>
                <label htmlFor="loan-admin-tipe" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Perlakuan Biaya Admin
                </label>
                <select
                  id="loan-admin-tipe"
                  value={biayaAdminTipe}
                  onChange={(e) => setBiayaAdminTipe(e.target.value as BiayaAdminTipe)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="potong_cair">Potong Dana Cair</option>
                  <option value="tambah_tagihan">Tambahkan ke Tagihan Pokok</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="loan-denda-tipe" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tipe Denda
                </label>
                <select
                  id="loan-denda-tipe"
                  value={dendaTipe}
                  onChange={(e) => setDendaTipe(e.target.value as DendaTipe)}
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="nominal">Rp / Hari</option>
                  <option value="persen">% / Hari</option>
                </select>
              </div>
              {dendaTipe === 'nominal' ? (
                <CurrencyInput
                  id="loan-denda-val"
                  label="Nilai Denda"
                  value={dendaNilai}
                  onChange={setDendaNilai}
                />
              ) : (
                <div>
                  <label htmlFor="loan-denda-persen" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Denda (%/hari)
                  </label>
                  <input
                    id="loan-denda-persen"
                    type="number"
                    step="0.1"
                    min={0}
                    value={dendaNilai}
                    onChange={(e) => setDendaNilai(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}
              <div>
                <label htmlFor="loan-grace" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Grace Period (Hari)
                </label>
                <input
                  id="loan-grace"
                  type="number"
                  min={0}
                  max={30}
                  value={gracePeriod}
                  onChange={(e) => setGracePeriod(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Optional Agunan */}
            <div className="pt-2 border-t border-slate-100">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pakaiAgunan}
                  onChange={(e) => setPakaiAgunan(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Sertakan Agunan / Jaminan (Opsional)
              </label>

              {pakaiAgunan && (
                <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="agunan-jenis" className="block text-xs font-medium text-slate-700 mb-1">
                        Jenis Agunan
                      </label>
                      <input
                        id="agunan-jenis"
                        type="text"
                        value={agunanJenis}
                        onChange={(e) => setAgunanJenis(e.target.value)}
                        placeholder="BPKB Motor / SHM / Emas"
                        className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <CurrencyInput
                      id="agunan-nilai"
                      label="Nilai Taksiran"
                      value={agunanNilai}
                      onChange={setAgunanNilai}
                    />
                  </div>
                  <div>
                    <label htmlFor="agunan-desc" className="block text-xs font-medium text-slate-700 mb-1">
                      Deskripsi / Nomor Dokumen Jaminan
                    </label>
                    <input
                      id="agunan-desc"
                      type="text"
                      value={agunanDeskripsi}
                      onChange={(e) => setAgunanDeskripsi(e.target.value)}
                      placeholder="Contoh: Honda Vario 160 2024 (B 5521 KMP)"
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            {formError && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onToggleCreateForm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handlePreviewContract}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors"
              >
                <FileText className="w-4 h-4" />
                Pratinjau Kontrak
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
              >
                Cairkan & Simpan Pinjaman
              </button>
            </div>
          </form>

          {/* Real-time Amortization Preview */}
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="min-w-0 bg-gradient-to-br from-indigo-50/90 to-white border border-indigo-200/80 rounded-xl p-3 sm:p-3.5">
                <p className="text-[11px] sm:text-xs font-medium text-indigo-900">Dana Cair Bersih</p>
                <p className="text-sm sm:text-base font-bold font-mono-tabular text-indigo-700 mt-1 break-words">
                  {formatRupiah(simulasi.danaCairBersih)}
                </p>
              </div>
              <div className="min-w-0 bg-gradient-to-br from-sky-50/90 to-white border border-sky-200/80 rounded-xl p-3 sm:p-3.5">
                <p className="text-[11px] sm:text-xs font-medium text-sky-900">Pokok Ditagih</p>
                <p className="text-sm sm:text-base font-bold font-mono-tabular text-slate-900 mt-1 break-words">
                  {formatRupiah(simulasi.totalPokok)}
                </p>
              </div>
              <div className="min-w-0 bg-gradient-to-br from-emerald-50/90 to-white border border-emerald-200/80 rounded-xl p-3 sm:p-3.5">
                <p className="text-[11px] sm:text-xs font-medium text-emerald-900">Total Bunga</p>
                <p className="text-sm sm:text-base font-bold font-mono-tabular text-emerald-700 mt-1 break-words">
                  {formatRupiah(simulasi.totalBunga)}
                </p>
              </div>
              <div className="min-w-0 bg-gradient-to-br from-violet-50/90 to-white border border-violet-200/80 rounded-xl p-3 sm:p-3.5">
                <p className="text-[11px] sm:text-xs font-medium text-violet-900">Total Pengembalian</p>
                <p className="text-sm sm:text-base font-bold font-mono-tabular text-violet-800 mt-1 break-words">
                  {formatRupiah(simulasi.totalTagihan)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-indigo-100 bg-indigo-50/60 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pratinjau Tabel Amortisasi ({simulasi.jadwal.length} Angsuran
                  {totalDurasiSimulasiHari !== null && totalDurasiSimulasiHari >= 0
                    ? ` · ${totalDurasiSimulasiHari} hari`
                    : ''}
                  )
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 text-xs font-semibold shrink-0">
                  Simulasi Real-Time
                </span>
              </div>

              {/* Mobile Amortization Cards */}
              <div className="md:hidden divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
                {simulasi.jadwal.map((row) => (
                  <div key={row.cicilanKe} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono-tabular text-[11px] font-bold text-slate-800 shrink-0">
                          Ke-{row.cicilanKe}
                        </span>
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {formatTanggalID(row.tanggalJatuhTempo)}
                        </span>
                        {isValidISODate(tanggalPinjam) && isValidISODate(row.tanggalJatuhTempo) && (() => {
                          const d = diffDaysISO(tanggalPinjam, row.tanggalJatuhTempo);
                          return (
                            <span
                              className={`text-[10px] font-mono-tabular shrink-0 ${
                                d < 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'
                              }`}
                            >
                              ({d >= 0 ? `H+${d}` : `H${d}`})
                            </span>
                          );
                        })()}
                      </div>
                      <span className="text-sm font-mono-tabular font-bold text-indigo-700 shrink-0">
                        {formatRupiah(row.total)}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-lg p-2">
                      <div className="min-w-0">
                        <span className="text-slate-400 block">Pokok</span>
                        <span className="font-mono-tabular text-slate-700 font-medium block truncate">
                          {formatRupiah(row.pokok)}
                        </span>
                      </div>
                      <div className="min-w-0 text-center">
                        <span className="text-slate-400 block">Bunga</span>
                        <span className="font-mono-tabular text-slate-700 font-medium block truncate">
                          {formatRupiah(row.bunga)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right">
                        <span className="text-slate-400 block">Sisa Pokok</span>
                        <span className="font-mono-tabular text-slate-600 block truncate">
                          {formatRupiah(row.sisaPokok)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto max-h-[520px]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 px-3">Ke</th>
                      <th className="py-2.5 px-3">Jatuh Tempo</th>
                      <th className="py-2.5 px-3 text-right">Pokok</th>
                      <th className="py-2.5 px-3 text-right">Bunga</th>
                      <th className="py-2.5 px-3 text-right">Total Cicilan</th>
                      <th className="py-2.5 px-3 text-right">Sisa Pokok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {simulasi.jadwal.map((row) => (
                      <tr key={row.cicilanKe} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono-tabular font-semibold text-slate-900">
                          {row.cicilanKe}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          <div className="leading-tight">{formatTanggalID(row.tanggalJatuhTempo)}</div>
                          {isValidISODate(tanggalPinjam) && isValidISODate(row.tanggalJatuhTempo) && (() => {
                            const d = diffDaysISO(tanggalPinjam, row.tanggalJatuhTempo);
                            return (
                              <div
                                className={`text-[11px] font-mono-tabular leading-tight mt-0.5 ${
                                  d < 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {d >= 0 ? `H+${d}` : `H${d}`}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                          {formatRupiah(row.pokok)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                          {formatRupiah(row.bunga)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-indigo-700 whitespace-nowrap">
                          {formatRupiah(row.total)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-500 whitespace-nowrap">
                          {formatRupiah(row.sisaPokok)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LOAN LIST VIEW
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Pinjaman & Kalkulator Amortisasi
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola kontrak pinjaman aktif, agunan, jadwal cicilan, dan pencairan dana baru.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleCreateForm(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Pinjaman & Kalkulator
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 sm:gap-1.5 p-1 bg-slate-200/80 rounded-lg w-full sm:w-auto">
        {(['semua', 'aktif', 'lunas', 'macet'] as const).map((st) => {
          const activeClass =
            st === 'aktif'
              ? 'bg-indigo-600 text-white shadow-sm'
              : st === 'lunas'
              ? 'bg-emerald-600 text-white shadow-sm'
              : st === 'macet'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-slate-900 text-white shadow-sm';
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize text-center truncate ${
                statusFilter === st
                  ? activeClass
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              {st}
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredLoans.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada data pinjaman pada status ini.
          </div>
        ) : (
          <>
          {/* Mobile Loan Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredLoans.map((p) => {
              const deb = debiturMap.get(p.debiturId);
              return (
                <div key={p.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPinjaman(p.id)}
                      className="text-left group min-w-0"
                    >
                      <div className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 truncate">
                        {deb?.nama ?? 'Debitur'}
                      </div>
                      <div className="text-xs font-mono-tabular text-slate-500 mt-0.5">{p.id}</div>
                    </button>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold shrink-0 ${
                        p.status === 'lunas'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : p.status === 'macet'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}
                    >
                      {p.status === 'lunas'
                        ? 'Lunas'
                        : p.status === 'macet'
                        ? 'Macet'
                        : 'Aktif'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div className="min-w-0">
                      <span className="text-slate-500 block">Pokok Pinjaman</span>
                      <span className="text-sm font-mono-tabular font-bold text-slate-900">
                        {formatRupiah(p.pokok)}
                      </span>
                    </div>
                    <div className="text-right min-w-0">
                      <span className="text-slate-500 block">Tanggal Pinjam</span>
                      <span className="font-medium text-slate-800">
                        {formatTanggalID(p.tanggalPinjam)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-500 block">Skema & Bunga</span>
                      <span className="text-slate-700 font-medium break-words">
                        {formatSkemaTenorLabel(p, dueDateByLoanMap.get(p.id))} ·{' '}
                        {p.metodeBunga === 'nominal_rp'
                          ? formatRupiah(p.nilaiBunga)
                          : `${p.nilaiBunga}%`}
                      </span>
                    </div>
                    <div className="text-right min-w-0">
                      <span className="text-slate-500 block">Agunan</span>
                      {p.agunan ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 mt-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium max-w-full truncate">
                          {p.agunan.jenis} ({p.agunan.status})
                        </span>
                      ) : (
                        <span className="text-slate-400">Tanpa Agunan</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPinjaman(p.id)}
                      aria-label={`Detail pinjaman ${p.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Detail Pinjaman
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.id)}
                      aria-label={`Hapus pinjaman ${p.id}`}
                      className="p-2 rounded-lg text-slate-400 bg-white border border-slate-200 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">ID & Debitur</th>
                  <th className="py-3 px-4">Tanggal Pinjam</th>
                  <th className="py-3 px-4 text-right">Pokok</th>
                  <th className="py-3 px-4">Skema & Bunga</th>
                  <th className="py-3 px-4">Agunan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLoans.map((p) => {
                  const deb = debiturMap.get(p.debiturId);
                  return (
                    <tr key={p.id} className="hover:bg-indigo-50/35 transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectPinjaman(p.id)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 group-hover:text-indigo-600">
                            {deb?.nama ?? 'Debitur'}
                          </div>
                          <div className="text-xs font-mono-tabular text-slate-500">{p.id}</div>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {formatTanggalID(p.tanggalPinjam)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(p.pokok)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {formatSkemaTenorLabel(p, dueDateByLoanMap.get(p.id))} ·{' '}
                        {p.metodeBunga === 'nominal_rp'
                          ? formatRupiah(p.nilaiBunga)
                          : `${p.nilaiBunga}%`}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {p.agunan ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                            {p.agunan.jenis} ({p.agunan.status})
                          </span>
                        ) : (
                          <span className="text-slate-400">Tanpa Agunan</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${
                            p.status === 'lunas'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : p.status === 'macet'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          {p.status === 'lunas'
                            ? 'Lunas'
                            : p.status === 'macet'
                            ? 'Macet'
                            : 'Aktif'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectPinjaman(p.id)}
                            aria-label={`Detail pinjaman ${p.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 rounded-lg hover:bg-indigo-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            aria-label={`Hapus pinjaman ${p.id}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        title="Hapus Pinjaman?"
        description="Seluruh jadwal cicilan milik pinjaman ini akan dihapus permanen. Apakah Anda yakin ingin melanjutkan?"
        confirmLabel="Hapus Pinjaman"
        onConfirm={() => {
          if (confirmDeleteId) onDeletePinjaman(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
};
