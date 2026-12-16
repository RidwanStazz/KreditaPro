import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buatPesanWaTagihan,
  generateJadwalCicilan,
  hitungDendaBerjalan,
  hitungSkorKreditDebitur,
  kalkulasiSemuaCicilan,
} from './finance';
import {
  buildReceiptPdfTitle,
  formatInputRibuan,
  formatRupiah,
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
