import type {
  Agunan,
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
  formatDendaLabel,
  formatMetodeBungaLabel,
  formatRupiah,
  formatSkemaTenorLabel,
  formatTanggalID,
  getTodayISO,
  isValidISODate,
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
  intervalHari?: number;
  tanggalJatuhTempoPertama?: string;
  tanggalJatuhTempoCustom?: string[];
}

export interface SimulasiPinjamanResult {
  jadwal: SimulasiItem[];
  totalPokok: number;
  totalBunga: number;
  totalTagihan: number;
  danaCairBersih: number;
}

export function stepDateBySkema(
  baseDate: string,
  skemaTenor: SkemaTenor,
  steps: number,
  intervalHari = 7
): string {
  if (steps === 0) return baseDate;
  if (skemaTenor === 'harian') return addDaysISO(baseDate, steps);
  if (skemaTenor === 'mingguan') return addDaysISO(baseDate, steps * 7);
  if (skemaTenor === 'custom') {
    const safeInterval = Math.max(1, Math.round(intervalHari || 7));
    return addDaysISO(baseDate, steps * safeInterval);
  }
  return addMonthsISO(baseDate, steps);
}

export function resizeTanggalManualList(
  current: string[],
  targetLength: number,
  tanggalPinjam: string,
  skemaTenor: SkemaTenor,
  intervalHari = 10
): string[] {
  const safeLen = Math.max(1, Math.round(targetLength));
  const next = current.slice(0, safeLen);
  while (next.length < safeLen) {
    const prevDate = next[next.length - 1];
    const anchor = isValidISODate(prevDate) ? prevDate : tanggalPinjam;
    next.push(stepDateBySkema(anchor, skemaTenor, 1, intervalHari));
  }
  return next;
}

export function validateJadwalJatuhTempo(
  tanggalPinjam: string,
  tanggalList: string[]
): string | null {
  if (!isValidISODate(tanggalPinjam)) {
    return 'Tanggal pinjam tidak valid.';
  }
  if (tanggalList.length === 0) {
    return 'Jadwal jatuh tempo belum tersedia.';
  }
  for (let i = 0; i < tanggalList.length; i++) {
    const tgl = tanggalList[i];
    if (!isValidISODate(tgl)) {
      return `Tanggal jatuh tempo cicilan ke-${i + 1} wajib diisi dengan benar.`;
    }
    if (diffDaysISO(tanggalPinjam, tgl) < 0) {
      return `Tanggal jatuh tempo cicilan ke-${i + 1} tidak boleh sebelum tanggal pinjam.`;
    }
    if (i > 0 && diffDaysISO(tanggalList[i - 1], tgl) < 0) {
      return `Tanggal jatuh tempo cicilan ke-${i + 1} tidak boleh lebih awal dari cicilan ke-${i}.`;
    }
  }
  return null;
}

export function generateJadwalCicilan(input: SimulasiPinjamanInput): SimulasiPinjamanResult {
  const pokok = Math.max(0, Math.round(input.pokok));
  const tenor = input.skemaTenor === 'sekali_bayar' ? 1 : Math.max(1, Math.round(input.jumlahTenor));
  const admin = Math.max(0, Math.round(input.biayaAdmin));
  const pokokDitagih = input.biayaAdminTipe === 'tambah_tagihan' ? pokok + admin : pokok;
  const danaCairBersih = input.biayaAdminTipe === 'potong_cair' ? Math.max(0, pokok - admin) : pokok;
  const safeInterval = Math.max(1, Math.round(input.intervalHari || 7));
  const hasAnchor = isValidISODate(input.tanggalJatuhTempoPertama);
  const anchor = hasAnchor ? input.tanggalJatuhTempoPertama! : input.tanggalPinjam;

  const basePokokPerTenor = Math.floor(pokokDitagih / tenor);
  const sisaPembulatanPokok = pokokDitagih - basePokokPerTenor * tenor;

  const jadwal: SimulasiItem[] = [];
  let sisaPokok = pokokDitagih;
  let totalBunga = 0;

  for (let i = 1; i <= tenor; i++) {
    const customOverride = input.tanggalJatuhTempoCustom?.[i - 1];
    let tanggalJatuhTempo = input.tanggalPinjam;
    if (isValidISODate(customOverride)) {
      tanggalJatuhTempo = customOverride!;
    } else if (input.skemaTenor === 'sekali_bayar') {
      if (hasAnchor) {
        tanggalJatuhTempo = anchor;
      } else if (input.intervalHari && input.intervalHari > 0) {
        tanggalJatuhTempo = addDaysISO(input.tanggalPinjam, Math.round(input.intervalHari));
      } else {
        tanggalJatuhTempo = addMonthsISO(input.tanggalPinjam, 1);
      }
    } else {
      tanggalJatuhTempo = stepDateBySkema(
        anchor,
        input.skemaTenor,
        hasAnchor ? i - 1 : i,
        safeInterval
      );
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

export interface KrediturIdentity {
  namaUsaha: string;
  namaPenandatangan: string;
  nikPenandatangan: string;
  jabatanPenandatangan: string;
  isSeparateSigner: boolean;
}

export function resolveKrediturIdentity(pengaturan: Pengaturan): KrediturIdentity {
  const namaUsaha = (pengaturan.namaUsaha || '').trim() || 'KreditaPro';
  const rawSigner = (pengaturan.namaPenandatangan || '').trim();
  const namaPenandatangan = rawSigner || namaUsaha;
  const nikPenandatangan = (pengaturan.nikPenandatangan || '').trim();
  const jabatanPenandatangan = (pengaturan.jabatanPenandatangan || '').trim() || 'Pemberi Pinjaman';
  const isSeparateSigner =
    Boolean(rawSigner) && rawSigner.toLowerCase() !== namaUsaha.toLowerCase();

  return {
    namaUsaha,
    namaPenandatangan,
    nikPenandatangan,
    jabatanPenandatangan,
    isSeparateSigner,
  };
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
  const kreditur = resolveKrediturIdentity(pengaturan);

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
    '{nama_usaha}': kreditur.namaUsaha,
    '{nama_penandatangan}': kreditur.namaPenandatangan,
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
  const kreditur = resolveKrediturIdentity(pengaturan);
  return [
    `*KWITANSI PEMBAYARAN RESMI*`,
    `${kreditur.namaUsaha}`,
    `--------------------------------`,
    `Nama Debitur : ${item.namaDebitur}`,
    kreditur.isSeparateSigner ? `Diterima Oleh: ${kreditur.namaPenandatangan}` : null,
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

export interface ContractPayload {
  idPinjaman: string;
  isDraft?: boolean;
  tanggalPinjam: string;
  debitur: {
    nama: string;
    noWa: string;
    nik: string;
    alamat: string;
    pekerjaan: string;
    kontakDarurat: string;
  };
  pokok: number;
  biayaAdmin: number;
  biayaAdminTipe: BiayaAdminTipe;
  danaCairBersih: number;
  totalPokokDitagih: number;
  totalBunga: number;
  totalTagihan: number;
  skemaTenor: SkemaTenor;
  jumlahTenor: number;
  intervalHari?: number;
  metodeBunga: MetodeBunga;
  nilaiBunga: number;
  dendaTipe: DendaTipe;
  dendaNilai: number;
  gracePeriod: number;
  agunan: Agunan | null;
  jadwal: SimulasiItem[];
}

export function buildContractPayloadFromLoan(
  pinjaman: Pinjaman,
  debitur: Debitur | undefined,
  cicilanList: Cicilan[]
): ContractPayload {
  const sorted = [...cicilanList].sort((a, b) => a.cicilanKe - b.cicilanKe);
  const totalPokokDitagih = sorted.reduce((acc, c) => acc + c.pokok, 0);
  const totalBunga = sorted.reduce((acc, c) => acc + c.bunga, 0);
  const adminTipe: BiayaAdminTipe = pinjaman.biayaAdminTipe ?? 'potong_cair';
  const danaCairBersih =
    adminTipe === 'potong_cair'
      ? Math.max(0, pinjaman.pokok - pinjaman.biayaAdmin)
      : pinjaman.pokok;

  let sisaPokok = totalPokokDitagih;
  const jadwal: SimulasiItem[] = sorted.map((c) => {
    sisaPokok = Math.max(0, sisaPokok - c.pokok);
    return {
      cicilanKe: c.cicilanKe,
      tanggalJatuhTempo: c.tanggalJatuhTempo,
      pokok: c.pokok,
      bunga: c.bunga,
      total: c.pokok + c.bunga,
      sisaPokok,
    };
  });

  return {
    idPinjaman: pinjaman.id,
    isDraft: false,
    tanggalPinjam: pinjaman.tanggalPinjam,
    debitur: {
      nama: debitur?.nama ?? 'Debitur',
      noWa: debitur?.noWa ?? '',
      nik: debitur?.nik ?? '',
      alamat: debitur?.alamat ?? '',
      pekerjaan: debitur?.pekerjaan ?? '',
      kontakDarurat: debitur?.kontakDarurat ?? '',
    },
    pokok: pinjaman.pokok,
    biayaAdmin: pinjaman.biayaAdmin,
    biayaAdminTipe: adminTipe,
    danaCairBersih,
    totalPokokDitagih,
    totalBunga,
    totalTagihan: totalPokokDitagih + totalBunga,
    skemaTenor: pinjaman.skemaTenor,
    jumlahTenor: pinjaman.jumlahTenor,
    intervalHari: pinjaman.intervalHari,
    metodeBunga: pinjaman.metodeBunga,
    nilaiBunga: pinjaman.nilaiBunga,
    dendaTipe: pinjaman.dendaTipe,
    dendaNilai: pinjaman.dendaNilai,
    gracePeriod: pinjaman.gracePeriod,
    agunan: pinjaman.agunan,
    jadwal,
  };
}

export function buatPesanWaKontrak(
  contract: ContractPayload,
  pengaturan: Pengaturan,
  maxScheduleRows = 20
): string {
  const lastDue = contract.jadwal[contract.jadwal.length - 1]?.tanggalJatuhTempo;
  const skemaLabel = formatSkemaTenorLabel(
    {
      skemaTenor: contract.skemaTenor,
      jumlahTenor: contract.jumlahTenor,
      tanggalPinjam: contract.tanggalPinjam,
      intervalHari: contract.intervalHari,
    },
    lastDue
  );
  const bungaLabel = formatMetodeBungaLabel(
    contract.metodeBunga,
    contract.nilaiBunga,
    contract.skemaTenor === 'sekali_bayar'
  );
  const adminLabel =
    contract.biayaAdmin > 0
      ? `${formatRupiah(contract.biayaAdmin)} (${
          contract.biayaAdminTipe === 'tambah_tagihan' ? 'Tambahkan ke Tagihan' : 'Potong Dana Cair'
        })`
      : 'Rp 0';
  const dendaLabel = formatDendaLabel(
    contract.dendaTipe,
    contract.dendaNilai,
    contract.gracePeriod
  );

  const scheduleLines: string[] = [];
  if (contract.jadwal.length <= maxScheduleRows) {
    for (const row of contract.jadwal) {
      scheduleLines.push(
        `${row.cicilanKe}. ${formatTanggalID(row.tanggalJatuhTempo)} — ${formatRupiah(row.total)}`
      );
    }
  } else {
    const headCount = Math.max(1, maxScheduleRows - 2);
    for (const row of contract.jadwal.slice(0, headCount)) {
      scheduleLines.push(
        `${row.cicilanKe}. ${formatTanggalID(row.tanggalJatuhTempo)} — ${formatRupiah(row.total)}`
      );
    }
    const omitted = contract.jadwal.length - headCount - 2;
    if (omitted > 0) {
      scheduleLines.push(`... (${omitted} angsuran lainnya, lihat PDF kontrak lengkap)`);
    }
    for (const row of contract.jadwal.slice(-2)) {
      scheduleLines.push(
        `${row.cicilanKe}. ${formatTanggalID(row.tanggalJatuhTempo)} — ${formatRupiah(row.total)}`
      );
    }
  }

  const kreditur = resolveKrediturIdentity(pengaturan);
  const lines: Array<string | null> = [
    `*SURAT PERJANJIAN PINJAMAN*${contract.isDraft ? ' _(DRAF)_' : ''}`,
    `${kreditur.namaUsaha}`,
    pengaturan.alamatUsaha ? pengaturan.alamatUsaha : null,
    `--------------------------------`,
    contract.isDraft ? `Status      : Draf Pratinjau` : `No. Kontrak : KTR/${contract.idPinjaman}`,
    `Tanggal     : ${formatTanggalID(contract.tanggalPinjam)}`,
    ``,
    `*DATA KREDITUR (PIHAK PERTAMA)*`,
    `Nama        : ${kreditur.namaPenandatangan}`,
    kreditur.nikPenandatangan ? `NIK         : ${kreditur.nikPenandatangan}` : null,
    kreditur.isSeparateSigner ? `Unit/Usaha  : ${kreditur.namaUsaha}` : null,
    pengaturan.alamatUsaha ? `Alamat      : ${pengaturan.alamatUsaha}` : null,
    ``,
    `*DATA DEBITUR (PIHAK KEDUA)*`,
    `Nama        : ${contract.debitur.nama}`,
    contract.debitur.noWa ? `No. WA      : ${contract.debitur.noWa}` : null,
    contract.debitur.nik ? `NIK         : ${contract.debitur.nik}` : null,
    contract.debitur.alamat ? `Alamat      : ${contract.debitur.alamat}` : null,
    ``,
    `*RINCIAN PINJAMAN & BIAYA*`,
    `Pokok Pinjaman   : ${formatRupiah(contract.pokok)}`,
    `Biaya Admin      : ${adminLabel}`,
    `Dana Cair Bersih : *${formatRupiah(contract.danaCairBersih)}*`,
    `Skema & Tenor    : ${skemaLabel}`,
    `Bunga / Jasa     : ${bungaLabel}`,
    `Total Bunga      : ${formatRupiah(contract.totalBunga)}`,
    `Total Pengembalian: *${formatRupiah(contract.totalTagihan)}*`,
    contract.agunan
      ? `Agunan           : ${contract.agunan.jenis} — ${contract.agunan.deskripsi} (Taksiran ${formatRupiah(contract.agunan.nilai)})`
      : null,
    ``,
    `*JADWAL PEMBAYARAN (${contract.jadwal.length} Angsuran)*`,
    ...scheduleLines,
    ``,
    `*KETENTUAN PEMBAYARAN*`,
    `• Transfer resmi ke: ${pengaturan.rekeningPembayaran}`,
    `• Denda keterlambatan: ${dendaLabel}`,
    `• Mohon kirimkan bukti transfer setiap kali melakukan pembayaran.`,
    `--------------------------------`,
    `Dengan menerima dana pencairan ini, kedua belah pihak menyetujui seluruh rincian di atas. Mohon balas pesan ini dengan *SETUJU* sebagai konfirmasi. Terima kasih.`,
  ];

  return lines.filter((line): line is string => line !== null).join('\n');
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
    { name: 'Lancar', value: countLancar, color: '#007AFF' },
    { name: 'Menunggak', value: countMenunggak, color: '#FF3B30' },
    { name: 'Lunas', value: countLunas, color: '#34C759' },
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
