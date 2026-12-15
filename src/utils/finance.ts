import type {
  AppState,
  BiayaAdminTipe,
  Cicilan,
  CicilanTerkalkulasi,
  Debitur,
  DendaTipe,
  KategoriReminder,
  MetodeBunga,
  MutasiKas,
  Pengaturan,
  Pinjaman,
  SkemaTenor,
  SkorKredit,
} from '../types';
import {
  addDaysISO,
  addMonthsISO,
  diffDaysISO,
  formatBulanPendekID,
  formatRupiah,
  formatTanggalID,
  getTodayISO,
} from './format';

export interface SimulasiItem {
  cicilanKe: number;
  tanggalJatuhTempo: string;
  pokok: number;
  bunga: number;
  total: number;
  sisaPokok: number;
}

export interface SimulasiPinjamanInput {
  pokok: number;
  tanggalPinjam: string;
  skemaTenor: SkemaTenor;
  jumlahTenor: number;
  metodeBunga: MetodeBunga;
  nilaiBunga: number;
  biayaAdmin: number;
  biayaAdminTipe: BiayaAdminTipe;
}

export interface SimulasiPinjamanResult {
  jadwal: SimulasiItem[];
  totalPokok: number;
  totalBunga: number;
  totalTagihan: number;
  danaCairBersih: number;
}

export function generateJadwalCicilan(input: SimulasiPinjamanInput): SimulasiPinjamanResult {
  const pokok = Math.max(0, Math.round(input.pokok));
  const tenor = input.skemaTenor === 'sekali_bayar' ? 1 : Math.max(1, Math.round(input.jumlahTenor));
  const admin = Math.max(0, Math.round(input.biayaAdmin));
  const pokokDitagih = input.biayaAdminTipe === 'tambah_tagihan' ? pokok + admin : pokok;
  const danaCairBersih = input.biayaAdminTipe === 'potong_cair' ? Math.max(0, pokok - admin) : pokok;

  const basePokokPerTenor = Math.floor(pokokDitagih / tenor);
  const sisaPembulatanPokok = pokokDitagih - basePokokPerTenor * tenor;

  const jadwal: SimulasiItem[] = [];
  let sisaPokok = pokokDitagih;
  let totalBunga = 0;

  for (let i = 1; i <= tenor; i++) {
    let tanggalJatuhTempo = input.tanggalPinjam;
    if (input.skemaTenor === 'harian') {
      tanggalJatuhTempo = addDaysISO(input.tanggalPinjam, i);
    } else if (input.skemaTenor === 'mingguan') {
      tanggalJatuhTempo = addDaysISO(input.tanggalPinjam, i * 7);
    } else if (input.skemaTenor === 'bulanan') {
      tanggalJatuhTempo = addMonthsISO(input.tanggalPinjam, i);
    } else {
      // Sekali bayar defaults to 30 days after loan date (1 month)
      tanggalJatuhTempo = addMonthsISO(input.tanggalPinjam, 1);
    }

    const pokokTenor = i === tenor ? basePokokPerTenor + sisaPembulatanPokok : basePokokPerTenor;

    let bungaTenor = 0;
    if (input.metodeBunga === 'flat_persen') {
      bungaTenor = Math.round((pokokDitagih * input.nilaiBunga) / 100);
    } else if (input.metodeBunga === 'menurun_persen') {
      bungaTenor = Math.round((sisaPokok * input.nilaiBunga) / 100);
    } else {
      bungaTenor = Math.round(input.nilaiBunga);
    }

    sisaPokok = Math.max(0, sisaPokok - pokokTenor);
    totalBunga += bungaTenor;

    jadwal.push({
      cicilanKe: i,
      tanggalJatuhTempo,
      pokok: pokokTenor,
      bunga: bungaTenor,
      total: pokokTenor + bungaTenor,
      sisaPokok,
    });
  }

  return {
    jadwal,
    totalPokok: pokokDitagih,
    totalBunga,
    totalTagihan: pokokDitagih + totalBunga,
    danaCairBersih,
  };
}

export function hitungDendaBerjalan(
  cicilan: Cicilan,
  pinjaman: Pinjaman,
  todayStr: string = getTodayISO()
): { hariTelat: number; dendaBerjalan: number } {
  if (cicilan.status === 'lunas') {
    return { hariTelat: 0, dendaBerjalan: cicilan.denda };
  }

  const selisihHari = diffDaysISO(todayStr, cicilan.tanggalJatuhTempo);
  if (selisihHari >= 0) {
    return { hariTelat: 0, dendaBerjalan: cicilan.denda };
  }

  const hariTelat = Math.abs(selisihHari);
  const hariKenaDenda = Math.max(0, hariTelat - Math.max(0, pinjaman.gracePeriod || 0));

  if (hariKenaDenda === 0) {
    return { hariTelat, dendaBerjalan: cicilan.denda };
  }

  let dendaHarian = 0;
  if (pinjaman.dendaTipe === 'nominal') {
    dendaHarian = pinjaman.dendaNilai;
  } else {
    const dasar = cicilan.pokok + cicilan.bunga;
    dendaHarian = Math.round((dasar * pinjaman.dendaNilai) / 100);
  }

  const calculated = hariKenaDenda * dendaHarian;
  return {
    hariTelat,
    dendaBerjalan: Math.max(cicilan.denda, calculated),
  };
}

export function tentukanKategoriReminder(
  status: Cicilan['status'],
  selisihHari: number
): KategoriReminder {
  if (status === 'lunas') return 'lunas';
  if (selisihHari < 0) return 'menunggak';
  if (selisihHari === 0) return 'hari_ini';
  if (selisihHari >= 1 && selisihHari <= 3) return 'segera';
  if (selisihHari >= 4 && selisihHari <= 7) return 'minggu_ini';
  return 'mendatang';
}

export function kalkulasiSemuaCicilan(
  state: Pick<AppState, 'cicilan' | 'pinjaman' | 'debitur'>,
  todayStr: string = getTodayISO()
): CicilanTerkalkulasi[] {
  const pinjamanMap = new Map(state.pinjaman.map((p) => [p.id, p]));
  const debiturMap = new Map(state.debitur.map((d) => [d.id, d]));

  const results: CicilanTerkalkulasi[] = [];

  for (const cicilan of state.cicilan) {
    const pinjaman = pinjamanMap.get(cicilan.pinjamanId);
    if (!pinjaman) continue;
    const debitur = debiturMap.get(pinjaman.debiturId);

    const selisihHari = diffDaysISO(todayStr, cicilan.tanggalJatuhTempo);
    const { hariTelat, dendaBerjalan } = hitungDendaBerjalan(cicilan, pinjaman, todayStr);
    const totalTagihan = cicilan.pokok + cicilan.bunga + dendaBerjalan;
    const sisaTagihan =
      cicilan.status === 'lunas' ? 0 : Math.max(0, totalTagihan - cicilan.jumlahDibayar);
    const kategori = tentukanKategoriReminder(cicilan.status, selisihHari);

    results.push({
      cicilan,
      pinjaman,
      debitur,
      selisihHari,
      hariTelat,
      dendaBerjalan,
      totalTagihan,
      sisaTagihan,
      kategori,
    });
  }

  return results.sort((a, b) => a.selisihHari - b.selisihHari);
}

export function hitungSkorKreditDebitur(
  debitur: Debitur,
  pinjamanDebitur: Pinjaman[],
  cicilanTerkalkulasi: CicilanTerkalkulasi[],
  todayStr: string = getTodayISO()
): SkorKredit {
  if (debitur.status === 'blacklist') return 'Blacklist';

  const pinjamanIds = new Set(pinjamanDebitur.map((p) => p.id));
  const cicilanMilik = cicilanTerkalkulasi.filter((c) => pinjamanIds.has(c.pinjaman.id));

  const sedangMenunggak = cicilanMilik.some((c) => c.kategori === 'menunggak');
  if (sedangMenunggak) return 'Grade C - Menunggak';

  const pernahTelatBayar = cicilanMilik.some((c) => {
    if (!c.cicilan.tanggalBayar) return false;
    return diffDaysISO(c.cicilan.tanggalJatuhTempo, c.cicilan.tanggalBayar) > 0;
  });

  if (pernahTelatBayar) return 'Grade B - Pernah Telat';

  // Also check if any loan is marked macet
  if (pinjamanDebitur.some((p) => p.status === 'macet')) {
    return 'Grade C - Menunggak';
  }

  // Silence unused todayStr lint if needed
  void todayStr;
  return 'Grade A - Lancar';
}

export function buatPesanWaTagihan(
  item: CicilanTerkalkulasi,
  pengaturan: Pengaturan
): string {
  let template = pengaturan.templateWaH3;
  if (item.kategori === 'menunggak') {
    template = pengaturan.templateWaTelat;
  } else if (item.kategori === 'hari_ini') {
    template = pengaturan.templateWaH0;
  }

  const nama = item.debitur?.nama ?? 'Bapak/Ibu';
  const sisaPokokDanBunga = Math.max(0, item.cicilan.pokok + item.cicilan.bunga - item.cicilan.jumlahDibayar);

  const replacements: Record<string, string> = {
    '{nama}': nama,
    '{id_pinjaman}': item.pinjaman.id,
    '{cicilan_ke}': `${item.cicilan.cicilanKe}/${item.pinjaman.jumlahTenor}`,
    '{jatuh_tempo}': formatTanggalID(item.cicilan.tanggalJatuhTempo),
    '{pokok}': formatRupiah(item.cicilan.pokok),
    '{bunga}': formatRupiah(item.cicilan.bunga),
    '{hari_telat}': String(item.hariTelat),
    '{denda}': formatRupiah(item.dendaBerjalan),
    '{total}': formatRupiah(item.sisaTagihan),
    '{sisa_pokok_bunga}': formatRupiah(sisaPokokDanBunga),
    '{rekening}': pengaturan.rekeningPembayaran,
    '{nama_usaha}': pengaturan.namaUsaha,
  };

  let hasil = template;
  for (const [key, val] of Object.entries(replacements)) {
    hasil = hasil.split(key).join(val);
  }
  return hasil;
}

export function buatPesanWaKwitansi(
  item: {
    namaDebitur: string;
    idPinjaman: string;
    cicilanKe: number;
    jumlahTenor: number;
    tanggalBayar: string;
    nominalDibayar: number;
    dendaDibayar: number;
    status: string;
  },
  pengaturan: Pengaturan
): string {
  return [
    `*KWITANSI PEMBAYARAN RESMI*`,
    `${pengaturan.namaUsaha}`,
    `--------------------------------`,
    `Nama Debitur : ${item.namaDebitur}`,
    `ID Pinjaman  : ${item.idPinjaman}`,
    `Cicilan Ke   : ${item.cicilanKe} dari ${item.jumlahTenor}`,
    `Tanggal Bayar: ${formatTanggalID(item.tanggalBayar)}`,
    `Nominal Bayar: ${formatRupiah(item.nominalDibayar)}`,
    item.dendaDibayar > 0 ? `Termasuk Denda: ${formatRupiah(item.dendaDibayar)}` : null,
    `Status       : ${item.status === 'lunas' ? 'LUNAS' : 'SEBAGIAN'}`,
    `--------------------------------`,
    `Terima kasih atas pembayaran Anda.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function hitungSaldoKas(mutasiKas: MutasiKas[]): number {
  return mutasiKas.reduce((acc, m) => {
    return m.tipe === 'masuk' ? acc + m.nominal : acc - m.nominal;
  }, 0);
}

export interface DashboardMetrics {
  saldoKasTersedia: number;
  totalPokokBeredar: number;
  estimasiPiutang: number;
  profitTerealisasi: number;
  rasioMenunggak: number;
  jumlahTagihanKritis: number;
  arusKasBulanan: Array<{
    bulanKey: string;
    bulan: string;
    masuk: number;
    keluar: number;
  }>;
  statusPinjamanDonut: Array<{
    name: string;
    value: number;
    color: string;
  }>;
}

export function hitungDashboardMetrics(
  state: AppState,
  cicilanList: CicilanTerkalkulasi[]
): DashboardMetrics {
  const saldoKasTersedia = hitungSaldoKas(state.mutasiKas);

  // Active principal still out (unpaid principal across active/macet loans)
  let totalPokokBeredar = 0;
  let estimasiPiutang = 0;
  let profitTerealisasi = 0;

  const pinjamanMap = new Map(state.pinjaman.map((p) => [p.id, p]));

  // Calculate admin fee profit realized on loan disbursement
  for (const p of state.pinjaman) {
    if (p.biayaAdminTipe !== 'tambah_tagihan') {
      profitTerealisasi += p.biayaAdmin;
    }
  }

  for (const item of cicilanList) {
    if (item.cicilan.status !== 'lunas') {
      const rasioTerbayar =
        item.totalTagihan > 0 ? Math.min(1, item.cicilan.jumlahDibayar / item.totalTagihan) : 0;
      const sisaPokok = Math.round(item.cicilan.pokok * (1 - rasioTerbayar));
      totalPokokBeredar += Math.max(0, sisaPokok);
      estimasiPiutang += item.sisaTagihan;

      // Partial interest realized proportionally
      if (item.cicilan.jumlahDibayar > 0) {
        const bagianBungaDanDenda = item.cicilan.bunga + item.dendaBerjalan;
        const proporsiNonPokok = item.totalTagihan > 0 ? bagianBungaDanDenda / item.totalTagihan : 0;
        profitTerealisasi += Math.round(item.cicilan.jumlahDibayar * proporsiNonPokok);
      }
    } else {
      // Paid installment: bunga + denda + (if tambah_tagihan admin portion is inside pokok)
      profitTerealisasi += item.cicilan.bunga + item.cicilan.denda;
    }
  }

  // Subtract operational expenses from realized net profit? Let's keep Profit Terealisasi = gross interest+fee+penalty or net?
  // Note: Operational expenses are tracked separately in Laba Rugi, while gross profit terealisasi from lending is bunga + denda + admin.
  // Actually let's compute overdue ratio by active loans / installments
  const pinjamanAktifDanMacet = state.pinjaman.filter((p) => p.status !== 'lunas');
  const pinjamanMenunggakIds = new Set(
    cicilanList.filter((c) => c.kategori === 'menunggak').map((c) => c.pinjaman.id)
  );
  const rasioMenunggak =
    pinjamanAktifDanMacet.length > 0
      ? Number(((pinjamanMenunggakIds.size / pinjamanAktifDanMacet.length) * 100).toFixed(1))
      : 0;

  const jumlahTagihanKritis = cicilanList.filter(
    (c) => c.kategori === 'menunggak' || c.kategori === 'hari_ini' || c.kategori === 'segera'
  ).length;

  // Monthly cashflow for last 6 months (sorted chronologically)
  const monthlyMap = new Map<string, { masuk: number; keluar: number }>();
  for (const m of state.mutasiKas) {
    const key = m.tanggal.slice(0, 7);
    const existing = monthlyMap.get(key) ?? { masuk: 0, keluar: 0 };
    if (m.tipe === 'masuk') {
      existing.masuk += m.nominal;
    } else {
      existing.keluar += m.nominal;
    }
    monthlyMap.set(key, existing);
  }

  const arusKasBulanan = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([bulanKey, val]) => ({
      bulanKey,
      bulan: formatBulanPendekID(bulanKey),
      masuk: val.masuk,
      keluar: val.keluar,
    }));

  // Donut chart: Status Pinjaman (Lancar, Menunggak, Lunas)
  let countLancar = 0;
  let countMenunggak = 0;
  let countLunas = 0;

  for (const p of pinjamanMap.values()) {
    if (p.status === 'lunas') {
      countLunas++;
    } else if (p.status === 'macet' || pinjamanMenunggakIds.has(p.id)) {
      countMenunggak++;
    } else {
      countLancar++;
    }
  }

  const statusPinjamanDonut = [
    { name: 'Lancar', value: countLancar, color: '#4f46e5' },
    { name: 'Menunggak', value: countMenunggak, color: '#dc2626' },
    { name: 'Lunas', value: countLunas, color: '#059669' },
  ].filter((d) => d.value > 0);

  return {
    saldoKasTersedia,
    totalPokokBeredar,
    estimasiPiutang,
    profitTerealisasi,
    rasioMenunggak,
    jumlahTagihanKritis,
    arusKasBulanan,
    statusPinjamanDonut,
  };
}

export interface LaporanLabaRugi {
  pendapatanBunga: number;
  pendapatanDenda: number;
  pendapatanAdmin: number;
  totalPendapatan: number;
  biayaOperasional: number;
  labaBersih: number;
  totalPencairan: number;
  totalPembayaranMasuk: number;
}

export function hitungLaporanLabaRugi(
  state: AppState,
  dariTanggal: string,
  sampaiTanggal: string
): LaporanLabaRugi {
  const inRange = (tgl: string | null) => {
    if (!tgl) return false;
    const d = tgl.slice(0, 10);
    return (!dariTanggal || d >= dariTanggal) && (!sampaiTanggal || d <= sampaiTanggal);
  };

  let pendapatanBunga = 0;
  let pendapatanDenda = 0;
  let pendapatanAdmin = 0;
  let biayaOperasional = 0;
  let totalPencairan = 0;
  let totalPembayaranMasuk = 0;

  for (const c of state.cicilan) {
    if (c.tanggalBayar && inRange(c.tanggalBayar) && c.jumlahDibayar > 0) {
      const total = c.pokok + c.bunga + c.denda;
      if (c.status === 'lunas') {
        pendapatanBunga += c.bunga;
        pendapatanDenda += c.denda;
      } else if (total > 0) {
        const ratio = Math.min(1, c.jumlahDibayar / total);
        pendapatanBunga += Math.round(c.bunga * ratio);
        pendapatanDenda += Math.round(c.denda * ratio);
      }
    }
  }

  for (const p of state.pinjaman) {
    if (inRange(p.tanggalPinjam)) {
      pendapatanAdmin += p.biayaAdmin;
    }
  }

  for (const m of state.mutasiKas) {
    if (!inRange(m.tanggal)) continue;
    if (m.tipe === 'keluar' && m.kategori === 'Biaya Operasional') {
      biayaOperasional += m.nominal;
    }
    if (m.tipe === 'keluar' && m.kategori === 'Pencairan Pinjaman') {
      totalPencairan += m.nominal;
    }
    if (m.tipe === 'masuk' && m.kategori === 'Pembayaran Cicilan') {
      totalPembayaranMasuk += m.nominal;
    }
  }

  const totalPendapatan = pendapatanBunga + pendapatanDenda + pendapatanAdmin;
  const labaBersih = totalPendapatan - biayaOperasional;

  return {
    pendapatanBunga,
    pendapatanDenda,
    pendapatanAdmin,
    totalPendapatan,
    biayaOperasional,
    labaBersih,
    totalPencairan,
    totalPembayaranMasuk,
  };
}
