import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buatPesanWaKontrak,
  buatPesanWaKwitansi,
  buatPesanWaTagihan,
  buildContractPayloadFromLoan,
  generateJadwalCicilan,
  hitungDendaBerjalan,
  hitungSkorKreditDebitur,
  kalkulasiSemuaCicilan,
  resizeTanggalManualList,
  resolveKrediturIdentity,
  validateJadwalJatuhTempo,
} from './finance';
import {
  buildContractPdfTitle,
  buildReceiptPdfTitle,
  formatDendaLabel,
  formatInputRibuan,
  formatMetodeBungaLabel,
  formatRupiah,
  formatSkemaTenorLabel,
  formatTanggalID,
  normalizeWaPhone,
  parseInputRibuan,
} from './format';
import { createSeedData } from '../data/seed';
import { isValidAppState } from './storage';

test('formatRupiah and input parser work accurately', () => {
  assert.equal(formatRupiah(1500000), 'Rp 1.500.000');
  assert.equal(formatInputRibuan('1000000'), '1.000.000');
  assert.equal(parseInputRibuan('1.000.000'), 1000000);
  assert.equal(formatTanggalID('2026-12-14'), '14 Des 2026');
});

test('normalizeWaPhone converts 08 to 628', () => {
  assert.equal(normalizeWaPhone('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeWaPhone('+62 813 999 888'), '62813999888');
  assert.equal(normalizeWaPhone('812345678'), '62812345678');
});

test('generateJadwalCicilan computes flat_persen and potong_cair accurately', () => {
  const res = generateJadwalCicilan({
    pokok: 10000000,
    tanggalPinjam: '2026-01-10',
    skemaTenor: 'bulanan',
    jumlahTenor: 4,
    metodeBunga: 'flat_persen',
    nilaiBunga: 2,
    biayaAdmin: 250000,
    biayaAdminTipe: 'potong_cair',
  });

  assert.equal(res.jadwal.length, 4);
  assert.equal(res.danaCairBersih, 9750000);
  assert.equal(res.totalPokok, 10000000);
  assert.equal(res.totalBunga, 800000);
  assert.equal(res.jadwal[0].tanggalJatuhTempo, '2026-02-10');
  assert.equal(res.jadwal[0].pokok, 2500000);
  assert.equal(res.jadwal[0].bunga, 200000);
});

test('generateJadwalCicilan supports menurun_persen and tambah_tagihan', () => {
  const res = generateJadwalCicilan({
    pokok: 10000000,
    tanggalPinjam: '2026-03-01',
    skemaTenor: 'bulanan',
    jumlahTenor: 2,
    metodeBunga: 'menurun_persen',
    nilaiBunga: 5,
    biayaAdmin: 500000,
    biayaAdminTipe: 'tambah_tagihan',
  });

  assert.equal(res.danaCairBersih, 10000000);
  assert.equal(res.totalPokok, 10500000);
  assert.equal(res.jadwal[0].bunga, Math.round(10500000 * 0.05));
  assert.equal(res.jadwal[1].bunga, Math.round(5250000 * 0.05));
});

test('seed data produces all 5 required loan scenarios and overdue penalty', () => {
  const today = '2026-12-14';
  const seed = createSeedData(today);
  assert.equal(isValidAppState(seed), true);
  assert.equal(seed.pinjaman.length, 5);

  const items = kalkulasiSemuaCicilan(seed, today);
  const menunggak = items.filter((i) => i.kategori === 'menunggak');
  const hariIni = items.filter((i) => i.kategori === 'hari_ini');
  const segera = items.filter((i) => i.kategori === 'segera');

  assert.equal(menunggak.length, 1);
  assert.equal(menunggak[0].hariTelat, 5);
  // Grace period = 1 day, denda = Rp 50.000/day -> 4 * 50.000 = 200.000
  assert.equal(menunggak[0].dendaBerjalan, 200000);

  assert.equal(hariIni.length, 1);
  assert.equal(segera.length, 1);
  assert.equal(segera[0].selisihHari, 2); // H-2

  const waMsg = buatPesanWaTagihan(menunggak[0], seed.pengaturan);
  assert.ok(waMsg.includes('Dedi Kurniawan'));
  assert.ok(waMsg.includes('5 hari'));
  assert.ok(waMsg.includes('Rp 200.000'));
});

test('hitungDendaBerjalan respects percentage penalty and grace period', () => {
  const dendaRes = hitungDendaBerjalan(
    {
      id: 'C1',
      pinjamanId: 'P1',
      cicilanKe: 1,
      tanggalJatuhTempo: '2026-12-10',
      pokok: 1000000,
      bunga: 100000,
      denda: 0,
      jumlahDibayar: 0,
      tanggalBayar: null,
      status: 'belum_bayar',
      terakhirDiingatkan: null,
      catatan: '',
    },
    {
      id: 'P1',
      debiturId: 'D1',
      tanggalPinjam: '2026-11-10',
      pokok: 1000000,
      skemaTenor: 'bulanan',
      jumlahTenor: 1,
      metodeBunga: 'nominal_rp',
      nilaiBunga: 100000,
      biayaAdmin: 0,
      dendaTipe: 'persen',
      dendaNilai: 1, // 1% per hari dari total cicilan (1.100.000) = 11.000/hari
      gracePeriod: 2,
      agunan: null,
      status: 'aktif',
      createdAt: '2026-11-10T00:00:00Z',
    },
    '2026-12-14'
  );

  assert.equal(dendaRes.hariTelat, 4);
  assert.equal(dendaRes.dendaBerjalan, 22000); // (4 - 2) * 11.000
});

test('hitungSkorKreditDebitur classifies Grade A, B, C, and Blacklist', () => {
  const today = '2026-12-14';
  const seed = createSeedData(today);
  const allCicilan = kalkulasiSemuaCicilan(seed, today);

  const budi = seed.debitur.find((d) => d.id === 'DEB-001')!;
  const budiLoans = seed.pinjaman.filter((p) => p.debiturId === budi.id);
  assert.equal(hitungSkorKreditDebitur(budi, budiLoans, allCicilan, today), 'Grade A - Lancar');

  const dedi = seed.debitur.find((d) => d.id === 'DEB-004')!;
  const dediLoans = seed.pinjaman.filter((p) => p.debiturId === dedi.id);
  assert.equal(hitungSkorKreditDebitur(dedi, dediLoans, allCicilan, today), 'Grade C - Menunggak');
});

test('validateProofFileMetadata accepts valid images/PDFs and rejects oversized/invalid files', async () => {
  const { validateProofFileMetadata, isPdfDataUrl } = await import('./fileUpload');

  assert.deepEqual(validateProofFileMetadata('image/jpeg', 500_000), { ok: true, kind: 'image' });
  assert.deepEqual(validateProofFileMetadata('image/png', 1_000_000), { ok: true, kind: 'image' });
  assert.deepEqual(validateProofFileMetadata('application/pdf', 900_000), { ok: true, kind: 'pdf' });

  const oversizedPdf = validateProofFileMetadata('application/pdf', 2_000_000);
  assert.equal(oversizedPdf.ok, false);

  const unsupported = validateProofFileMetadata('text/plain', 100);
  assert.equal(unsupported.ok, false);

  assert.equal(isPdfDataUrl('data:application/pdf;base64,JVBERi0='), true);
  assert.equal(isPdfDataUrl('data:image/jpeg;base64,/9j/4AAQ'), false);
  assert.equal(isPdfDataUrl(null), false);
});

test('buildReceiptPdfTitle formats debtor name and installment number cleanly', () => {
  assert.equal(
    buildReceiptPdfTitle({ namaDebitur: 'Diar', cicilanKe: 1 }),
    'Diar - Cicilan ke-1'
  );
  assert.equal(
    buildReceiptPdfTitle({ namaDebitur: 'Maya Puspitasari', cicilanKe: 2, isPelunasanPinjaman: true }),
    'Maya Puspitasari - Pelunasan Lunas'
  );
  assert.equal(
    buildReceiptPdfTitle({ namaDebitur: 'Budi / Santoso:*?  ', cicilanKe: 3 }),
    'Budi Santoso - Cicilan ke-3'
  );
  assert.equal(
    buildReceiptPdfTitle({ namaDebitur: '   ', cicilanKe: 1 }),
    'Debitur - Cicilan ke-1'
  );
});

test('generateJadwalCicilan supports short-term sekali_bayar with custom due date or default 1 month', () => {
  const custom10 = generateJadwalCicilan({
    pokok: 2000000,
    tanggalPinjam: '2026-12-15',
    skemaTenor: 'sekali_bayar',
    jumlahTenor: 5, // ignored for sekali_bayar
    tanggalJatuhTempoPertama: '2026-12-25',
    metodeBunga: 'nominal_rp',
    nilaiBunga: 150000,
    biayaAdmin: 0,
    biayaAdminTipe: 'potong_cair',
  });
  assert.equal(custom10.jadwal.length, 1);
  assert.equal(custom10.jadwal[0].tanggalJatuhTempo, '2026-12-25');
  assert.equal(custom10.totalTagihan, 2150000);

  const fallback = generateJadwalCicilan({
    pokok: 2000000,
    tanggalPinjam: '2026-12-15',
    skemaTenor: 'sekali_bayar',
    jumlahTenor: 1,
    metodeBunga: 'nominal_rp',
    nilaiBunga: 200000,
    biayaAdmin: 0,
    biayaAdminTipe: 'potong_cair',
  });
  assert.equal(fallback.jadwal[0].tanggalJatuhTempo, '2027-01-15');
});

test('generateJadwalCicilan supports custom interval, custom anchor, and manual per-tenor dates', () => {
  const per10 = generateJadwalCicilan({
    pokok: 3000000,
    tanggalPinjam: '2026-12-15',
    skemaTenor: 'custom',
    jumlahTenor: 3,
    intervalHari: 10,
    metodeBunga: 'nominal_rp',
    nilaiBunga: 100000,
    biayaAdmin: 0,
    biayaAdminTipe: 'potong_cair',
  });
  assert.deepEqual(
    per10.jadwal.map((r) => r.tanggalJatuhTempo),
    ['2026-12-25', '2027-01-04', '2027-01-14']
  );

  const per10WithAnchor = generateJadwalCicilan({
    pokok: 3000000,
    tanggalPinjam: '2026-12-15',
    skemaTenor: 'custom',
    jumlahTenor: 3,
    intervalHari: 7,
    tanggalJatuhTempoPertama: '2026-12-18',
    metodeBunga: 'nominal_rp',
    nilaiBunga: 100000,
    biayaAdmin: 0,
    biayaAdminTipe: 'potong_cair',
  });
  assert.deepEqual(
    per10WithAnchor.jadwal.map((r) => r.tanggalJatuhTempo),
    ['2026-12-18', '2026-12-25', '2027-01-01']
  );

  const manual = generateJadwalCicilan({
    pokok: 3000000,
    tanggalPinjam: '2026-12-15',
    skemaTenor: 'custom',
    jumlahTenor: 3,
    tanggalJatuhTempoCustom: ['2026-12-20', '2026-12-28', '2027-01-05'],
    metodeBunga: 'nominal_rp',
    nilaiBunga: 50000,
    biayaAdmin: 0,
    biayaAdminTipe: 'potong_cair',
  });
  assert.deepEqual(
    manual.jadwal.map((r) => r.tanggalJatuhTempo),
    ['2026-12-20', '2026-12-28', '2027-01-05']
  );

  const bulananAnchor = generateJadwalCicilan({
    pokok: 3000000,
    tanggalPinjam: '2026-12-15',
    skemaTenor: 'bulanan',
    jumlahTenor: 3,
    tanggalJatuhTempoPertama: '2027-01-31',
    metodeBunga: 'flat_persen',
    nilaiBunga: 2,
    biayaAdmin: 0,
    biayaAdminTipe: 'potong_cair',
  });
  assert.deepEqual(
    bulananAnchor.jadwal.map((r) => r.tanggalJatuhTempo),
    ['2027-01-31', '2027-02-28', '2027-03-31']
  );
});

test('validateJadwalJatuhTempo and resizeTanggalManualList enforce valid chronological dates', () => {
  assert.equal(validateJadwalJatuhTempo('2026-12-15', ['2026-12-15', '2026-12-20']), null);
  assert.ok(validateJadwalJatuhTempo('2026-12-15', ['2026-12-14'])?.includes('sebelum tanggal pinjam'));
  assert.ok(
    validateJadwalJatuhTempo('2026-12-15', ['2026-12-25', '2026-12-20'])?.includes('lebih awal')
  );
  assert.ok(validateJadwalJatuhTempo('2026-12-15', ['2026-12-20', ''])?.includes('wajib diisi'));

  assert.deepEqual(
    resizeTanggalManualList(['2026-12-20', '2026-12-28'], 4, '2026-12-15', 'custom', 5),
    ['2026-12-20', '2026-12-28', '2027-01-02', '2027-01-07']
  );
  assert.deepEqual(
    resizeTanggalManualList(['2026-12-20', '2026-12-28', '2027-01-02'], 2, '2026-12-15', 'custom', 5),
    ['2026-12-20', '2026-12-28']
  );
});

test('formatSkemaTenorLabel formats standard, short-term, and custom loan schemes cleanly', () => {
  assert.equal(
    formatSkemaTenorLabel(
      { skemaTenor: 'sekali_bayar', jumlahTenor: 1, tanggalPinjam: '2026-12-15' },
      '2026-12-25'
    ),
    'Sekali Bayar (10 hari)'
  );
  assert.equal(
    formatSkemaTenorLabel(
      { skemaTenor: 'sekali_bayar', jumlahTenor: 1, tanggalPinjam: '2026-12-15' },
      '2026-12-15'
    ),
    'Sekali Bayar (Hari sama)'
  );
  assert.equal(
    formatSkemaTenorLabel({
      skemaTenor: 'custom',
      jumlahTenor: 3,
      tanggalPinjam: '2026-12-15',
      intervalHari: 10,
    }),
    '3x per 10 hari'
  );
  assert.equal(
    formatSkemaTenorLabel({ skemaTenor: 'custom', jumlahTenor: 3, tanggalPinjam: '2026-12-15' }),
    '3x Custom'
  );
  assert.equal(
    formatSkemaTenorLabel({ skemaTenor: 'bulanan', jumlahTenor: 4, tanggalPinjam: '2026-12-15' }),
    '4x Bulanan'
  );
});

test('buildContractPdfTitle, formatMetodeBungaLabel, and formatDendaLabel format cleanly', () => {
  assert.equal(
    buildContractPdfTitle({ namaDebitur: 'Budi Santoso', idPinjaman: 'PJM-2026-006' }),
    'Kontrak - Budi Santoso - PJM-2026-006'
  );
  assert.equal(
    buildContractPdfTitle({ namaDebitur: 'Budi Santoso', idPinjaman: 'DRAF', isDraft: true }),
    'Draf Kontrak - Budi Santoso'
  );
  assert.equal(
    buildContractPdfTitle({ namaDebitur: 'Rina / Sari:*?', idPinjaman: 'PJM/01' }),
    'Kontrak - Rina Sari - PJM-01'
  );
  assert.equal(
    buildContractPdfTitle({ namaDebitur: '   ', idPinjaman: '   ' }),
    'Kontrak - Debitur - Pinjaman'
  );

  assert.equal(formatMetodeBungaLabel('flat_persen', 3), '3% flat / tenor');
  assert.equal(formatMetodeBungaLabel('flat_persen', 5, true), '5% flat');
  assert.equal(formatMetodeBungaLabel('menurun_persen', 2.5), '2.5% menurun / tenor');
  assert.equal(formatMetodeBungaLabel('nominal_rp', 150000, true), 'Rp 150.000 tetap');
  assert.equal(formatDendaLabel('nominal', 25000, 1), 'Rp 25.000 / hari (masa tenggang 1 hari)');
  assert.equal(formatDendaLabel('persen', 0.5, 0), '0.5% / hari (masa tenggang 0 hari)');
});

test('buildContractPayloadFromLoan computes potong_cair, tambah_tagihan, and running sisaPokok', () => {
  const seed = createSeedData('2026-12-15');
  const debitur = seed.debitur[0];
  const loanPotong = seed.pinjaman[0];
  const cicilanPotong = seed.cicilan.filter((c) => c.pinjamanId === loanPotong.id);

  const payloadPotong = buildContractPayloadFromLoan(loanPotong, debitur, cicilanPotong);
  assert.equal(payloadPotong.isDraft, false);
  assert.equal(payloadPotong.danaCairBersih, Math.max(0, loanPotong.pokok - loanPotong.biayaAdmin));
  assert.equal(payloadPotong.jadwal.length, cicilanPotong.length);
  assert.equal(payloadPotong.jadwal[payloadPotong.jadwal.length - 1].sisaPokok, 0);
  assert.equal(payloadPotong.totalTagihan, payloadPotong.totalPokokDitagih + payloadPotong.totalBunga);

  const loanTambah = {
    ...loanPotong,
    id: 'PJM-TAMBAH',
    pokok: 2000000,
    biayaAdmin: 200000,
    biayaAdminTipe: 'tambah_tagihan' as const,
  };
  const cicilanTambah = [
    { ...cicilanPotong[0], pinjamanId: 'PJM-TAMBAH', cicilanKe: 2, pokok: 1100000, bunga: 100000 },
    { ...cicilanPotong[0], pinjamanId: 'PJM-TAMBAH', cicilanKe: 1, pokok: 1100000, bunga: 100000 },
  ];
  const payloadTambah = buildContractPayloadFromLoan(loanTambah, debitur, cicilanTambah);
  assert.equal(payloadTambah.danaCairBersih, 2000000);
  assert.equal(payloadTambah.totalPokokDitagih, 2200000);
  assert.equal(payloadTambah.jadwal[0].cicilanKe, 1);
  assert.equal(payloadTambah.jadwal[0].sisaPokok, 1100000);
  assert.equal(payloadTambah.jadwal[1].sisaPokok, 0);
});

test('buatPesanWaKontrak handles draft badge, collateral, and long schedule truncation', () => {
  const seed = createSeedData('2026-12-15');
  const jadwal30 = Array.from({ length: 30 }, (_, idx) => ({
    cicilanKe: idx + 1,
    tanggalJatuhTempo: `2027-01-${String((idx % 28) + 1).padStart(2, '0')}`,
    pokok: 100000,
    bunga: 10000,
    total: 110000,
    sisaPokok: (29 - idx) * 100000,
  }));

  const draftContract = {
    idPinjaman: 'DRAF',
    isDraft: true,
    tanggalPinjam: '2026-12-15',
    debitur: {
      nama: 'Budi Santoso',
      noWa: '081234567890',
      nik: '3174000000000001',
      alamat: 'Jl. Merdeka 1',
      pekerjaan: 'Wiraswasta',
      kontakDarurat: '081200000000',
    },
    pokok: 3000000,
    biayaAdmin: 50000,
    biayaAdminTipe: 'potong_cair' as const,
    danaCairBersih: 2950000,
    totalPokokDitagih: 3000000,
    totalBunga: 300000,
    totalTagihan: 3300000,
    skemaTenor: 'harian' as const,
    jumlahTenor: 30,
    metodeBunga: 'nominal_rp' as const,
    nilaiBunga: 10000,
    dendaTipe: 'nominal' as const,
    dendaNilai: 5000,
    gracePeriod: 0,
    agunan: {
      jenis: 'BPKB Motor',
      deskripsi: 'Vario 160',
      nilai: 18000000,
      status: 'ditahan' as const,
    },
    jadwal: jadwal30,
  };

  const truncated = buatPesanWaKontrak(draftContract, seed.pengaturan, 12);
  assert.ok(truncated.includes('_(DRAF)_'));
  assert.ok(truncated.includes('Draf Pratinjau'));
  assert.ok(truncated.includes('BPKB Motor'));
  assert.ok(truncated.includes('... (18 angsuran lainnya, lihat PDF kontrak lengkap)'));
  assert.ok(truncated.includes('30. '));

  const full = buatPesanWaKontrak({ ...draftContract, isDraft: false, idPinjaman: 'PJM-99' }, seed.pengaturan, Infinity);
  assert.ok(full.includes('KTR/PJM-99'));
  assert.ok(!full.includes('angsuran lainnya'));
  assert.ok(full.includes('15. '));
  assert.ok(full.includes('30. '));
});

test('detectPwaPlatform and getPwaInstallState resolve iOS, Android, Desktop, and install states', async () => {
  const { detectPwaPlatform, getPwaInstallState } = await import('./pwa');

  assert.equal(detectPwaPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'ios');
  assert.equal(detectPwaPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'ios');
  assert.equal(detectPwaPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), 'desktop');
  assert.equal(detectPwaPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36'), 'android');
  assert.equal(detectPwaPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0'), 'desktop');

  assert.equal(getPwaInstallState({ isStandalone: true, hasDeferredPrompt: true }), 'installed');
  assert.equal(getPwaInstallState({ isStandalone: true, hasDeferredPrompt: false }), 'installed');
  assert.equal(getPwaInstallState({ isStandalone: false, hasDeferredPrompt: true }), 'prompt');
  assert.equal(getPwaInstallState({ isStandalone: false, hasDeferredPrompt: false }), 'guide');
});

test('resolveKrediturIdentity separates brand name from personal signer across WA documents', () => {
  const seed = createSeedData('2026-12-22');

  const fallbackId = resolveKrediturIdentity({
    ...seed.pengaturan,
    namaPenandatangan: '',
    nikPenandatangan: '',
    jabatanPenandatangan: '',
  });
  assert.equal(fallbackId.namaPenandatangan, seed.pengaturan.namaUsaha);
  assert.equal(fallbackId.isSeparateSigner, false);
  assert.equal(fallbackId.jabatanPenandatangan, 'Pemberi Pinjaman');

  const sameId = resolveKrediturIdentity({
    ...seed.pengaturan,
    namaPenandatangan: seed.pengaturan.namaUsaha.toUpperCase(),
  });
  assert.equal(sameId.isSeparateSigner, false);

  const personalPengaturan = {
    ...seed.pengaturan,
    namaUsaha: 'KreditaPro Capital',
    namaPenandatangan: 'Ridwan Watanabe',
    nikPenandatangan: '3174019901010001',
    jabatanPenandatangan: 'Pemberi Pinjaman (Pribadi)',
  };
  const separateId = resolveKrediturIdentity(personalPengaturan);
  assert.equal(separateId.namaUsaha, 'KreditaPro Capital');
  assert.equal(separateId.namaPenandatangan, 'Ridwan Watanabe');
  assert.equal(separateId.nikPenandatangan, '3174019901010001');
  assert.equal(separateId.jabatanPenandatangan, 'Pemberi Pinjaman (Pribadi)');
  assert.equal(separateId.isSeparateSigner, true);

  const kwitansiMsg = buatPesanWaKwitansi(
    {
      namaDebitur: 'Budi Santoso',
      idPinjaman: 'PJM-2026-001',
      cicilanKe: 1,
      jumlahTenor: 3,
      tanggalBayar: '2026-12-22',
      nominalDibayar: 4300000,
      dendaDibayar: 0,
      status: 'lunas',
    },
    personalPengaturan
  );
  assert.ok(kwitansiMsg.includes('KreditaPro Capital'));
  assert.ok(kwitansiMsg.includes('Diterima Oleh: Ridwan Watanabe'));

  const contract = buildContractPayloadFromLoan(
    seed.pinjaman[0],
    seed.debitur[0],
    seed.cicilan.filter((c) => c.pinjamanId === seed.pinjaman[0].id)
  );
  const kontrakMsg = buatPesanWaKontrak(contract, personalPengaturan);
  assert.ok(kontrakMsg.includes('*DATA KREDITUR (PIHAK PERTAMA)*'));
  assert.ok(kontrakMsg.includes('Nama        : Ridwan Watanabe'));
  assert.ok(kontrakMsg.includes('NIK         : 3174019901010001'));
  assert.ok(kontrakMsg.includes('Unit/Usaha  : KreditaPro Capital'));
});

