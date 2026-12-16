import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import {
  PaymentModal,
  type PaymentActionMode,
  type ReceiptPayload,
} from './components/modals/PaymentModal';
import { ContractModal } from './components/modals/ContractModal';
import { ReceiptModal } from './components/modals/ReceiptModal';
import { PinLockScreen } from './components/ui/PinLockScreen';
import { DashboardView } from './components/views/DashboardView';
import { DebiturView } from './components/views/DebiturView';
import { KasView } from './components/views/KasView';
import { LaporanPengaturanView } from './components/views/LaporanPengaturanView';
import { PinjamanView } from './components/views/PinjamanView';
import { ReminderView } from './components/views/ReminderView';
import { createSeedData } from './data/seed';
import type {
  Agunan,
  AppState,
  BiayaAdminTipe,
  Cicilan,
  CicilanTerkalkulasi,
  CloudConfig,
  Debitur,
  DendaTipe,
  MetodeBunga,
  MutasiKas,
  NavTab,
  Pengaturan,
  Pinjaman,
  SkemaTenor,
  SyncStatus,
} from './types';
import {
  buildContractPayloadFromLoan,
  generateJadwalCicilan,
  hitungDashboardMetrics,
  kalkulasiSemuaCicilan,
  type ContractPayload,
} from './utils/finance';
import { generateId, getTodayISO } from './utils/format';
import {
  loadCloudConfig,
  loadLocalState,
  pullCloudState,
  pushCloudState,
  saveCloudConfig,
  saveLocalState,
  testCloudConnection,
} from './utils/storage';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadLocalState());
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>(() => loadCloudConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadCloudConfig().apiSecretKey.trim() ? 'syncing' : 'local'
  );

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !loadLocalState().pengaturan.pinAktif);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedDebiturId, setSelectedDebiturId] = useState<string | null>(null);
  const [selectedPinjamanId, setSelectedPinjamanId] = useState<string | null>(null);
  const [showCreateLoanForm, setShowCreateLoanForm] = useState(false);
  const [preselectedDebiturId, setPreselectedDebiturId] = useState<string | null>(null);

  const [paymentModalItem, setPaymentModalItem] = useState<CicilanTerkalkulasi | null>(null);
  const [paymentModalMode, setPaymentModalMode] = useState<PaymentActionMode>('penuh');
  const [receiptPayload, setReceiptPayload] = useState<ReceiptPayload | null>(null);
  const [contractModalState, setContractModalState] = useState<{
    contract: ContractPayload;
    onConfirmDraft?: () => void;
  } | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  const skipNextAutoPushRef = useRef(false);
  const isFirstMountRef = useRef(true);

  const showToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Persist locally immediately on every state change
  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  // Initial pull from Cloudflare D1 when API Secret Key is present
  useEffect(() => {
    const cfg = loadCloudConfig();
    if (!cfg.apiSecretKey.trim()) {
      setSyncStatus('local');
      return;
    }

    let cancelled = false;
    setSyncStatus('syncing');
    pullCloudState(cfg).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) {
        skipNextAutoPushRef.current = true;
        setState(res.data);
        setSyncStatus('synced');
      } else {
        setSyncStatus('error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-sync debounced 1.5s when state changes and Secret Key is set
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }

    if (!cloudConfig.apiSecretKey.trim()) {
      setSyncStatus('local');
      return;
    }

    setSyncStatus('syncing');
    const timer = setTimeout(async () => {
      const res = await pushCloudState(cloudConfig, state);
      setSyncStatus(res.ok ? 'synced' : 'error');
    }, 1500);

    return () => clearTimeout(timer);
  }, [state, cloudConfig]);

  const today = getTodayISO();

  const allCicilanTerkalkulasi = useMemo(() => {
    return kalkulasiSemuaCicilan(state, today);
  }, [state, today]);

  const urgentUnpaidCicilan = useMemo(() => {
    return allCicilanTerkalkulasi.filter((c) => c.cicilan.status !== 'lunas');
  }, [allCicilanTerkalkulasi]);

  const criticalCicilan = useMemo(() => {
    return allCicilanTerkalkulasi.filter(
      (c) =>
        c.kategori === 'menunggak' ||
        c.kategori === 'hari_ini' ||
        c.kategori === 'segera'
    );
  }, [allCicilanTerkalkulasi]);

  const dashboardMetrics = useMemo(() => {
    return hitungDashboardMetrics(state, allCicilanTerkalkulasi);
  }, [state, allCicilanTerkalkulasi]);

  // Handlers
  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab !== 'debitur') setSelectedDebiturId(null);
    if (tab !== 'pinjaman') {
      setSelectedPinjamanId(null);
      setShowCreateLoanForm(false);
    }
  };

  const handleOpenDebiturDetail = (debiturId: string) => {
    setSelectedDebiturId(debiturId);
    setActiveTab('debitur');
  };

  const handleOpenPinjamanDetail = (pinjamanId: string) => {
    setSelectedPinjamanId(pinjamanId);
    setShowCreateLoanForm(false);
    setActiveTab('pinjaman');
  };

  const handleTagihWa = (cicilanId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      cicilan: prev.cicilan.map((c) =>
        c.id === cicilanId ? { ...c, terakhirDiingatkan: nowIso } : c
      ),
    }));
  };

  const handleOpenPaymentModal = (
    item: CicilanTerkalkulasi,
    mode: PaymentActionMode = 'penuh'
  ) => {
    setPaymentModalItem(item);
    setPaymentModalMode(mode);
  };

  const handleConfirmBayar = ({
    cicilanId,
    mode,
    nominalBayar,
    dendaFinal,
    tanggalBayar,
    catatan,
    buktiBayar,
    buktiBayarNama,
  }: {
    cicilanId: string;
    mode: 'penuh' | 'sebagian' | 'pelunasan';
    nominalBayar: number;
    dendaFinal: number;
    tanggalBayar: string;
    catatan: string;
    buktiBayar: string | null;
    buktiBayarNama: string | null;
  }) => {
    const targetItem = allCicilanTerkalkulasi.find((c) => c.cicilan.id === cicilanId);
    if (!targetItem) return;

    const mutasiId = generateId('KAS');
    let nextStatusCicilan: 'lunas' | 'sebagian' = 'lunas';

    setState((prev) => {
      let updatedCicilan: Cicilan[];

      if (mode === 'pelunasan') {
        // Mark all unpaid installments of this loan as lunas
        updatedCicilan = prev.cicilan.map((c) => {
          if (c.pinjamanId !== targetItem.pinjaman.id || c.status === 'lunas') {
            return c;
          }
          if (c.id === cicilanId) {
            return {
              ...c,
              denda: dendaFinal,
              jumlahDibayar: nominalBayar,
              tanggalBayar,
              status: 'lunas',
              catatan: catatan || 'Pelunasan dipercepat',
              buktiBayar: buktiBayar ?? c.buktiBayar ?? null,
              buktiBayarNama: buktiBayarNama ?? c.buktiBayarNama ?? null,
            };
          }
          return {
            ...c,
            denda: 0,
            jumlahDibayar: c.pokok,
            tanggalBayar,
            status: 'lunas',
            catatan: 'Dilunasi melalui pelunasan dipercepat',
            buktiBayar: buktiBayar ?? c.buktiBayar ?? null,
            buktiBayarNama: buktiBayarNama ?? c.buktiBayarNama ?? null,
          };
        });
        nextStatusCicilan = 'lunas';
      } else {
        updatedCicilan = prev.cicilan.map((c) => {
          if (c.id !== cicilanId) return c;
          const totalHarusBayar = c.pokok + c.bunga + dendaFinal;
          const totalTerbayarBaru = c.jumlahDibayar + nominalBayar;
          const isLunas = mode === 'penuh' || totalTerbayarBaru >= totalHarusBayar;
          nextStatusCicilan = isLunas ? 'lunas' : 'sebagian';
          return {
            ...c,
            denda: dendaFinal,
            jumlahDibayar: isLunas ? Math.max(totalHarusBayar, totalTerbayarBaru) : totalTerbayarBaru,
            tanggalBayar,
            status: nextStatusCicilan,
            catatan: catatan || c.catatan,
            buktiBayar: buktiBayar ?? c.buktiBayar ?? null,
            buktiBayarNama: buktiBayarNama ?? c.buktiBayarNama ?? null,
          };
        });
      }

      // Check if entire loan is now lunas
      const loanInstallments = updatedCicilan.filter(
        (c) => c.pinjamanId === targetItem.pinjaman.id
      );
      const allLunas = loanInstallments.every((c) => c.status === 'lunas');

      const updatedPinjaman = prev.pinjaman.map((p) => {
        if (p.id !== targetItem.pinjaman.id) return p;
        return {
          ...p,
          status: allLunas ? ('lunas' as const) : p.status,
          agunan:
            allLunas && p.agunan
              ? { ...p.agunan, status: 'dikembalikan' as const }
              : p.agunan,
        };
      });

      const newMutasi: MutasiKas = {
        id: mutasiId,
        tanggal: tanggalBayar,
        tipe: 'masuk',
        kategori: 'Pembayaran Cicilan',
        nominal: nominalBayar,
        keterangan:
          mode === 'pelunasan'
            ? `Pelunasan dipercepat ${targetItem.pinjaman.id} (${targetItem.debitur?.nama ?? 'Debitur'})`
            : `Cicilan ke-${targetItem.cicilan.cicilanKe} ${targetItem.pinjaman.id} (${
                targetItem.debitur?.nama ?? 'Debitur'
              })`,
        referensiId: cicilanId,
      };

      return {
        ...prev,
        cicilan: updatedCicilan,
        pinjaman: updatedPinjaman,
        mutasiKas: [...prev.mutasiKas, newMutasi],
      };
    });

    // Compute breakdown for receipt
    const dendaReceipt = dendaFinal;
    const sisaSetelahDenda = Math.max(0, nominalBayar - dendaReceipt);
    const bungaReceipt = Math.min(targetItem.cicilan.bunga, sisaSetelahDenda);
    const pokokReceipt = Math.max(0, sisaSetelahDenda - bungaReceipt);

    setPaymentModalItem(null);
    setReceiptPayload({
      idReferensi: mutasiId,
      cicilanId,
      namaDebitur: targetItem.debitur?.nama ?? 'Debitur',
      noWaDebitur: targetItem.debitur?.noWa ?? '',
      idPinjaman: targetItem.pinjaman.id,
      cicilanKe: targetItem.cicilan.cicilanKe,
      jumlahTenor: targetItem.pinjaman.jumlahTenor,
      tanggalBayar,
      pokokDibayar: pokokReceipt,
      bungaDibayar: bungaReceipt,
      dendaDibayar: dendaReceipt,
      nominalDibayar: nominalBayar,
      status: mode === 'sebagian' && nominalBayar < targetItem.sisaTagihan ? 'sebagian' : 'lunas',
      keterangan: catatan || (mode === 'pelunasan' ? 'Pelunasan Dipercepat' : 'Pembayaran Angsuran'),
      buktiBayar: buktiBayar ?? targetItem.cicilan.buktiBayar ?? null,
      buktiBayarNama: buktiBayarNama ?? targetItem.cicilan.buktiBayarNama ?? null,
    });
    showToast('success', 'Pembayaran berhasil dicatat dan kwitansi diterbitkan.');
  };

  const handleUpdateCicilanBukti = (
    cicilanId: string,
    buktiBayar: string | null,
    buktiBayarNama: string | null
  ) => {
    setState((prev) => ({
      ...prev,
      cicilan: prev.cicilan.map((c) =>
        c.id === cicilanId ? { ...c, buktiBayar, buktiBayarNama } : c
      ),
    }));
    setReceiptPayload((prev) =>
      prev && prev.cicilanId === cicilanId
        ? { ...prev, buktiBayar, buktiBayarNama }
        : prev
    );
    showToast(
      buktiBayar ? 'success' : 'info',
      buktiBayar ? 'Bukti pembayaran berhasil disimpan.' : 'Bukti pembayaran dihapus.'
    );
  };

  const handleOpenReceiptForCicilan = (item: CicilanTerkalkulasi) => {
    const matchedMutasi = [...state.mutasiKas]
      .reverse()
      .find((m) => m.referensiId === item.cicilan.id && m.tipe === 'masuk');

    const totalPaid = item.cicilan.jumlahDibayar;
    const dendaReceipt = item.cicilan.denda;
    const sisaSetelahDenda = Math.max(0, totalPaid - dendaReceipt);
    const bungaReceipt = Math.min(item.cicilan.bunga, sisaSetelahDenda);
    const pokokReceipt = Math.max(0, sisaSetelahDenda - bungaReceipt);

    setReceiptPayload({
      idReferensi: matchedMutasi?.id ?? `KWT-${item.cicilan.id}`,
      cicilanId: item.cicilan.id,
      namaDebitur: item.debitur?.nama ?? 'Debitur',
      noWaDebitur: item.debitur?.noWa ?? '',
      idPinjaman: item.pinjaman.id,
      cicilanKe: item.cicilan.cicilanKe,
      jumlahTenor: item.pinjaman.jumlahTenor,
      tanggalBayar: item.cicilan.tanggalBayar ?? matchedMutasi?.tanggal ?? getTodayISO(),
      pokokDibayar: pokokReceipt,
      bungaDibayar: bungaReceipt,
      dendaDibayar: dendaReceipt,
      nominalDibayar: totalPaid,
      status: item.cicilan.status === 'lunas' ? 'lunas' : 'sebagian',
      keterangan: item.cicilan.catatan || 'Pembayaran Angsuran',
      buktiBayar: item.cicilan.buktiBayar ?? null,
      buktiBayarNama: item.cicilan.buktiBayarNama ?? null,
    });
  };

  const handleOpenLoanSettlementReceipt = (pinjamanId: string) => {
    const pinjaman = state.pinjaman.find((p) => p.id === pinjamanId);
    if (!pinjaman) return;
    const debitur = state.debitur.find((d) => d.id === pinjaman.debiturId);
    const loanCicilan = state.cicilan
      .filter((c) => c.pinjamanId === pinjamanId)
      .sort((a, b) => a.cicilanKe - b.cicilanKe);

    let totalPokok = 0;
    let totalBunga = 0;
    let totalDenda = 0;
    let totalDibayar = 0;
    let latestTanggal = pinjaman.tanggalPinjam;
    let latestProof: string | null = null;
    let latestProofName: string | null = null;

    for (const c of loanCicilan) {
      totalDibayar += c.jumlahDibayar;
      totalDenda += c.denda;
      const afterDenda = Math.max(0, c.jumlahDibayar - c.denda);
      const b = Math.min(c.bunga, afterDenda);
      totalBunga += b;
      totalPokok += Math.max(0, afterDenda - b);
      if (c.tanggalBayar && c.tanggalBayar > latestTanggal) {
        latestTanggal = c.tanggalBayar;
      }
      if (c.buktiBayar) {
        latestProof = c.buktiBayar;
        latestProofName = c.buktiBayarNama ?? null;
      }
    }

    const lastPaidCicilan = [...loanCicilan].reverse().find((c) => c.jumlahDibayar > 0);

    setReceiptPayload({
      idReferensi: `LNS-${pinjaman.id}`,
      cicilanId: lastPaidCicilan?.id,
      namaDebitur: debitur?.nama ?? 'Debitur',
      noWaDebitur: debitur?.noWa ?? '',
      idPinjaman: pinjaman.id,
      cicilanKe: pinjaman.jumlahTenor,
      jumlahTenor: pinjaman.jumlahTenor,
      tanggalBayar: latestTanggal,
      pokokDibayar: totalPokok,
      bungaDibayar: totalBunga,
      dendaDibayar: totalDenda,
      nominalDibayar: totalDibayar,
      status: 'lunas',
      keterangan: 'Pelunasan Penuh Pinjaman',
      isPelunasanPinjaman: true,
      buktiBayar: latestProof,
      buktiBayarNama: latestProofName,
    });
  };

  const handleConfirmReschedule = ({
    cicilanId,
    tanggalBaru,
    catatan,
  }: {
    cicilanId: string;
    tanggalBaru: string;
    catatan: string;
  }) => {
    setState((prev) => ({
      ...prev,
      cicilan: prev.cicilan.map((c) =>
        c.id === cicilanId
          ? { ...c, tanggalJatuhTempo: tanggalBaru, catatan }
          : c
      ),
    }));
    setPaymentModalItem(null);
    showToast('success', 'Tanggal jatuh tempo cicilan berhasil diubah.');
  };

  const handleSaveDebitur = (
    data: Omit<Debitur, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      setState((prev) => ({
        ...prev,
        debitur: prev.debitur.map((d) =>
          d.id === existingId ? { ...d, ...data } : d
        ),
      }));
      showToast('success', `Profil debitur "${data.nama}" berhasil diperbarui.`);
    } else {
      const newDebitur: Debitur = {
        ...data,
        id: generateId('DEB'),
        createdAt: getTodayISO(),
      };
      setState((prev) => ({
        ...prev,
        debitur: [newDebitur, ...prev.debitur],
      }));
      showToast('success', `Debitur baru "${data.nama}" berhasil ditambahkan.`);
    }
  };

  const handleDeleteDebitur = (id: string) => {
    setState((prev) => ({
      ...prev,
      debitur: prev.debitur.filter((d) => d.id !== id),
    }));
    if (selectedDebiturId === id) setSelectedDebiturId(null);
    showToast('info', 'Data debitur telah dihapus.');
  };

  const handleCreatePinjaman = (payload: {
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
  }) => {
    const newId = `PJM-${new Date().getFullYear()}-${String(
      state.pinjaman.length + 1
    ).padStart(3, '0')}`;
    const sim = generateJadwalCicilan({
      pokok: payload.pokok,
      tanggalPinjam: payload.tanggalPinjam,
      skemaTenor: payload.skemaTenor,
      jumlahTenor: payload.jumlahTenor,
      intervalHari: payload.intervalHari,
      tanggalJatuhTempoPertama: payload.tanggalJatuhTempoPertama,
      tanggalJatuhTempoCustom: payload.tanggalJatuhTempoCustom,
      metodeBunga: payload.metodeBunga,
      nilaiBunga: payload.nilaiBunga,
      biayaAdmin: payload.biayaAdmin,
      biayaAdminTipe: payload.biayaAdminTipe,
    });

    const newPinjaman: Pinjaman = {
      id: newId,
      debiturId: payload.debiturId,
      tanggalPinjam: payload.tanggalPinjam,
      pokok: payload.pokok,
      skemaTenor: payload.skemaTenor,
      jumlahTenor: payload.jumlahTenor,
      ...(payload.intervalHari && payload.intervalHari > 0
        ? { intervalHari: payload.intervalHari }
        : {}),
      metodeBunga: payload.metodeBunga,
      nilaiBunga: payload.nilaiBunga,
      biayaAdmin: payload.biayaAdmin,
      biayaAdminTipe: payload.biayaAdminTipe,
      dendaTipe: payload.dendaTipe,
      dendaNilai: payload.dendaNilai,
      gracePeriod: payload.gracePeriod,
      agunan: payload.agunan,
      status: 'aktif',
      createdAt: new Date().toISOString(),
    };

    const newCicilan: Cicilan[] = sim.jadwal.map((row) => ({
      id: generateId('CCL'),
      pinjamanId: newId,
      cicilanKe: row.cicilanKe,
      tanggalJatuhTempo: row.tanggalJatuhTempo,
      pokok: row.pokok,
      bunga: row.bunga,
      denda: 0,
      jumlahDibayar: 0,
      tanggalBayar: null,
      status: 'belum_bayar',
      terakhirDiingatkan: null,
      catatan: '',
    }));

    const deb = state.debitur.find((d) => d.id === payload.debiturId);
    const kasEntry: MutasiKas = {
      id: generateId('KAS'),
      tanggal: payload.tanggalPinjam,
      tipe: 'keluar',
      kategori: 'Pencairan Pinjaman',
      nominal: sim.danaCairBersih,
      keterangan: `Pencairan ${newId} (${deb?.nama ?? 'Debitur'})`,
      referensiId: newId,
    };

    setState((prev) => ({
      ...prev,
      pinjaman: [newPinjaman, ...prev.pinjaman],
      cicilan: [...prev.cicilan, ...newCicilan],
      mutasiKas: [...prev.mutasiKas, kasEntry],
    }));

    setShowCreateLoanForm(false);
    setPreselectedDebiturId(null);
    setSelectedPinjamanId(newId);
    setContractModalState({
      contract: buildContractPayloadFromLoan(newPinjaman, deb, newCicilan),
    });
    showToast('success', `Pinjaman ${newId} berhasil dicairkan dan kontrak diterbitkan.`);
  };

  const handleOpenLoanContract = (pinjamanId: string) => {
    const pinjaman = state.pinjaman.find((p) => p.id === pinjamanId);
    if (!pinjaman) return;
    const deb = state.debitur.find((d) => d.id === pinjaman.debiturId);
    const loanCicilan = state.cicilan.filter((c) => c.pinjamanId === pinjamanId);
    setContractModalState({
      contract: buildContractPayloadFromLoan(pinjaman, deb, loanCicilan),
    });
  };

  const handlePreviewDraftContract = (contract: ContractPayload, onConfirmDraft: () => void) => {
    setContractModalState({ contract, onConfirmDraft });
  };

  const handleDeletePinjaman = (pinjamanId: string) => {
    setState((prev) => ({
      ...prev,
      pinjaman: prev.pinjaman.filter((p) => p.id !== pinjamanId),
      cicilan: prev.cicilan.filter((c) => c.pinjamanId !== pinjamanId),
    }));
    if (selectedPinjamanId === pinjamanId) setSelectedPinjamanId(null);
    showToast('info', `Pinjaman ${pinjamanId} dan jadwal cicilannya telah dihapus.`);
  };

  const handleUpdateAgunanStatus = (pinjamanId: string, status: Agunan['status']) => {
    setState((prev) => ({
      ...prev,
      pinjaman: prev.pinjaman.map((p) =>
        p.id === pinjamanId && p.agunan ? { ...p, agunan: { ...p.agunan, status } } : p
      ),
    }));
    showToast('success', 'Status agunan diperbarui.');
  };

  const handleAddMutasi = (payload: Omit<MutasiKas, 'id'>) => {
    const newMutasi: MutasiKas = {
      ...payload,
      id: generateId('KAS'),
    };
    setState((prev) => ({
      ...prev,
      mutasiKas: [...prev.mutasiKas, newMutasi],
    }));
    showToast('success', 'Mutasi kas berhasil dicatat.');
  };

  const handleDeleteMutasi = (id: string) => {
    setState((prev) => ({
      ...prev,
      mutasiKas: prev.mutasiKas.filter((m) => m.id !== id),
    }));
    showToast('info', 'Catatan mutasi kas telah dihapus.');
  };

  // Cloud D1 Actions
  const handleUpdateCloudConfig = (next: CloudConfig) => {
    setCloudConfig(next);
    saveCloudConfig(next);
    if (!next.apiSecretKey.trim()) {
      setSyncStatus('local');
    }
  };

  const handleTestCloud = async () => {
    const res = await testCloudConnection(cloudConfig);
    if (res.ok) {
      showToast('success', res.message);
    } else {
      showToast('error', res.message);
    }
  };

  const handlePullCloud = async () => {
    if (!cloudConfig.apiSecretKey.trim()) {
      showToast('error', 'Isi API Secret Key terlebih dahulu sebelum menarik data cloud.');
      return;
    }
    setSyncStatus('syncing');
    const res = await pullCloudState(cloudConfig);
    if (res.ok && res.data) {
      skipNextAutoPushRef.current = true;
      setState(res.data);
      setSyncStatus('synced');
      showToast('success', res.message);
    } else {
      setSyncStatus('error');
      showToast('error', res.message);
    }
  };

  const handlePushCloud = async () => {
    if (!cloudConfig.apiSecretKey.trim()) {
      showToast('error', 'Isi API Secret Key terlebih dahulu sebelum mengirim data ke cloud.');
      return;
    }
    setSyncStatus('syncing');
    const res = await pushCloudState(cloudConfig, state);
    if (res.ok) {
      setSyncStatus('synced');
      showToast('success', res.message);
    } else {
      setSyncStatus('error');
      showToast('error', res.message);
    }
  };

  const handleUpdatePengaturan = (next: Pengaturan) => {
    setState((prev) => ({ ...prev, pengaturan: next }));
  };

  const handleImportBackup = (imported: AppState) => {
    setState(imported);
  };

  const handleResetData = () => {
    const fresh = createSeedData();
    setState(fresh);
    setSelectedDebiturId(null);
    setSelectedPinjamanId(null);
    setShowCreateLoanForm(false);
    showToast('info', 'Seluruh data berhasil direset ke 5 data simulasi awal.');
  };

  // PIN Lock Gate
  if (state.pengaturan.pinAktif && !isUnlocked) {
    return (
      <PinLockScreen
        namaUsaha={state.pengaturan.namaUsaha}
        expectedPin={state.pengaturan.pinKode}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const loanInstallmentsForModal = paymentModalItem
    ? allCicilanTerkalkulasi.filter((c) => c.pinjaman.id === paymentModalItem.pinjaman.id)
    : [];

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      pengaturan={state.pengaturan}
      syncStatus={syncStatus}
      debiturList={state.debitur}
      pinjamanList={state.pinjaman}
      criticalCicilan={criticalCicilan}
      onOpenDebiturDetail={handleOpenDebiturDetail}
      onOpenPinjamanDetail={handleOpenPinjamanDetail}
      onTagihWa={handleTagihWa}
      onCatatBayar={(item) => handleOpenPaymentModal(item, 'penuh')}
      onLockApp={() => setIsUnlocked(false)}
      toastMessage={toast}
      onDismissToast={() => setToast(null)}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          metrics={dashboardMetrics}
          urgentCicilan={urgentUnpaidCicilan}
          pengaturan={state.pengaturan}
          onTagihWa={handleTagihWa}
          onCatatBayar={(item) => handleOpenPaymentModal(item, 'penuh')}
          onOpenPinjamanDetail={handleOpenPinjamanDetail}
          onGoToReminder={() => handleSelectTab('reminder')}
          onGoToNewLoan={() => {
            setActiveTab('pinjaman');
            setSelectedPinjamanId(null);
            setShowCreateLoanForm(true);
          }}
        />
      )}

      {activeTab === 'reminder' && (
        <ReminderView
          allCicilan={allCicilanTerkalkulasi}
          pengaturan={state.pengaturan}
          onTagihWa={handleTagihWa}
          onCatatBayar={(item) => handleOpenPaymentModal(item, 'penuh')}
          onOpenReceipt={handleOpenReceiptForCicilan}
          onOpenPinjamanDetail={handleOpenPinjamanDetail}
          onNotifyToast={showToast}
        />
      )}

      {activeTab === 'debitur' && (
        <DebiturView
          debiturList={state.debitur}
          pinjamanList={state.pinjaman}
          allCicilan={allCicilanTerkalkulasi}
          selectedDebiturId={selectedDebiturId}
          onSelectDebitur={setSelectedDebiturId}
          onSaveDebitur={handleSaveDebitur}
          onDeleteDebitur={handleDeleteDebitur}
          onOpenPinjamanDetail={handleOpenPinjamanDetail}
          onCreateLoanForDebitur={(debId) => {
            setPreselectedDebiturId(debId);
            setSelectedPinjamanId(null);
            setShowCreateLoanForm(true);
            setActiveTab('pinjaman');
          }}
        />
      )}

      {activeTab === 'pinjaman' && (
        <PinjamanView
          pinjamanList={state.pinjaman}
          debiturList={state.debitur}
          allCicilan={allCicilanTerkalkulasi}
          pengaturan={state.pengaturan}
          selectedPinjamanId={selectedPinjamanId}
          showCreateForm={showCreateLoanForm}
          preselectedDebiturId={preselectedDebiturId}
          onSelectPinjaman={setSelectedPinjamanId}
          onToggleCreateForm={setShowCreateLoanForm}
          onCreatePinjaman={handleCreatePinjaman}
          onDeletePinjaman={handleDeletePinjaman}
          onUpdateAgunanStatus={handleUpdateAgunanStatus}
          onOpenPaymentModal={handleOpenPaymentModal}
          onOpenReceipt={handleOpenReceiptForCicilan}
          onOpenLoanReceipt={handleOpenLoanSettlementReceipt}
          onOpenLoanContract={handleOpenLoanContract}
          onPreviewDraftContract={handlePreviewDraftContract}
          onUpdateCicilanBukti={handleUpdateCicilanBukti}
          onTagihWa={handleTagihWa}
        />
      )}

      {activeTab === 'kas' && (
        <KasView
          mutasiKas={state.mutasiKas}
          onAddMutasi={handleAddMutasi}
          onDeleteMutasi={handleDeleteMutasi}
        />
      )}

      {activeTab === 'laporan' && (
        <LaporanPengaturanView
          state={state}
          cloudConfig={cloudConfig}
          onUpdateCloudConfig={handleUpdateCloudConfig}
          onTestCloud={handleTestCloud}
          onPullCloud={handlePullCloud}
          onPushCloud={handlePushCloud}
          onUpdatePengaturan={handleUpdatePengaturan}
          onImportBackup={handleImportBackup}
          onResetData={handleResetData}
          onNotifyToast={showToast}
        />
      )}

      <PaymentModal
        isOpen={Boolean(paymentModalItem)}
        item={paymentModalItem}
        allLoanInstallments={loanInstallmentsForModal}
        initialMode={paymentModalMode}
        onClose={() => setPaymentModalItem(null)}
        onConfirmBayar={handleConfirmBayar}
        onConfirmReschedule={handleConfirmReschedule}
      />

      <ReceiptModal
        receipt={receiptPayload}
        pengaturan={state.pengaturan}
        onClose={() => setReceiptPayload(null)}
        onUpdateProof={handleUpdateCicilanBukti}
      />

      <ContractModal
        contract={contractModalState?.contract ?? null}
        pengaturan={state.pengaturan}
        onClose={() => setContractModalState(null)}
        onConfirmDraft={contractModalState?.onConfirmDraft}
      />
    </AppShell>
  );
}
