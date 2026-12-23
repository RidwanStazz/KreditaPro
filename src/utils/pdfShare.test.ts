import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensurePdfExtension,
  generateContractPdf,
  generateReceiptPdf,
  resolvePdfWaAction,
  supportsNativePdfShare,
} from './pdfShare';
import { createSeedData } from '../data/seed';
import { buildContractPayloadFromLoan } from './finance';

test('ensurePdfExtension sanitizes invalid characters and avoids double extension', () => {
  assert.equal(ensurePdfExtension('Budi Santoso - Cicilan ke-1'), 'Budi Santoso - Cicilan ke-1.pdf');
  assert.equal(ensurePdfExtension('Kontrak.pdf'), 'Kontrak.pdf');
  assert.equal(ensurePdfExtension('Kontrak / A:*?  '), 'Kontrak A.pdf');
  assert.equal(ensurePdfExtension('   '), 'Dokumen.pdf');
});

test('resolvePdfWaAction picks native share, direct WA+download, or download-only accurately', () => {
  assert.equal(resolvePdfWaAction({ canShareFile: true, hasValidPhone: true }), 'share_file');
  assert.equal(resolvePdfWaAction({ canShareFile: true, hasValidPhone: false }), 'share_file');
  assert.equal(
    resolvePdfWaAction({ canShareFile: true, hasValidPhone: true, preferDirectWa: true }),
    'download_and_wa'
  );
  assert.equal(
    resolvePdfWaAction({ canShareFile: true, hasValidPhone: false, preferDirectWa: true }),
    'download_only'
  );
  assert.equal(resolvePdfWaAction({ canShareFile: false, hasValidPhone: true }), 'download_and_wa');
  assert.equal(resolvePdfWaAction({ canShareFile: false, hasValidPhone: false }), 'download_only');
  assert.equal(supportsNativePdfShare(), false);
});

test('generateReceiptPdf creates a valid %PDF- binary blob with exact filename', async () => {
  const seed = createSeedData('2026-12-22');
  const receipt = {
    idReferensi: 'KAS-ABC123',
    cicilanId: 'CIC-001',
    namaDebitur: 'Budi Santoso',
    noWaDebitur: '081234567890',
    idPinjaman: 'PJM-2026-001',
    cicilanKe: 1,
    jumlahTenor: 3,
    tanggalBayar: '2026-12-22',
    pokokDibayar: 4000000,
    bungaDibayar: 300000,
    dendaDibayar: 0,
    nominalDibayar: 4300000,
    status: 'lunas' as const,
    keterangan: 'Transfer BCA',
  };

  const pdf = await generateReceiptPdf(receipt, seed.pengaturan, {
    includeProofImage: false,
    proofFileName: 'bukti.jpg',
    logoDataUrl: null,
  });

  assert.equal(pdf.fileName, 'Budi Santoso - Cicilan ke-1.pdf');
  assert.equal(pdf.file.type, 'application/pdf');
  assert.ok(pdf.blob.size > 1000, 'Expected non-empty PDF blob');
  const header = new TextDecoder().decode(new Uint8Array(await pdf.blob.slice(0, 5).arrayBuffer()));
  assert.equal(header, '%PDF-');

  const pelunasanPdf = await generateReceiptPdf(
    { ...receipt, isPelunasanPinjaman: true, status: 'lunas' },
    seed.pengaturan,
    { includeProofImage: false, proofFileName: 'bukti.jpg', logoDataUrl: null }
  );
  assert.equal(pelunasanPdf.fileName, 'Budi Santoso - Pelunasan Lunas.pdf');
});

test('generateContractPdf creates valid single and multi-page %PDF- blobs with exact filenames', async () => {
  const seed = createSeedData('2026-12-22');
  const debitur = seed.debitur[0];
  const loan = seed.pinjaman[0];
  const cicilan = seed.cicilan.filter((c) => c.pinjamanId === loan.id);
  const contract = buildContractPayloadFromLoan(loan, debitur, cicilan);

  const pdf = await generateContractPdf(contract, seed.pengaturan, { logoDataUrl: null });
  assert.equal(pdf.fileName, `Kontrak - ${debitur.nama} - ${loan.id}.pdf`);
  assert.equal(pdf.file.type, 'application/pdf');
  assert.ok(pdf.blob.size > 2000, 'Expected non-empty contract PDF blob');
  const header = new TextDecoder().decode(new Uint8Array(await pdf.blob.slice(0, 5).arrayBuffer()));
  assert.equal(header, '%PDF-');

  const draftJadwal = Array.from({ length: 30 }, (_, idx) => ({
    cicilanKe: idx + 1,
    tanggalJatuhTempo: `2027-01-${String((idx % 28) + 1).padStart(2, '0')}`,
    pokok: 100000,
    bunga: 10000,
    total: 110000,
    sisaPokok: (29 - idx) * 100000,
  }));
  const draftPdf = await generateContractPdf(
    {
      ...contract,
      idPinjaman: 'DRAF',
      isDraft: true,
      jumlahTenor: 30,
      jadwal: draftJadwal,
    },
    seed.pengaturan,
    { logoDataUrl: null }
  );
  assert.equal(draftPdf.fileName, `Draf Kontrak - ${debitur.nama}.pdf`);
  assert.ok(draftPdf.blob.size > 2000);
});

test('generateReceiptPdf and generateContractPdf support separate personal signer and NIK', async () => {
  const seed = createSeedData('2026-12-22');
  const personalPengaturan = {
    ...seed.pengaturan,
    namaUsaha: 'KreditaPro Capital',
    namaPenandatangan: 'Ridwan Watanabe',
    nikPenandatangan: '3174019901010001',
    jabatanPenandatangan: 'Pemberi Pinjaman (Pribadi)',
  };

  const receiptPdf = await generateReceiptPdf(
    {
      idReferensi: 'KAS-XYZ999',
      cicilanId: 'CIC-001',
      namaDebitur: 'Budi Santoso',
      noWaDebitur: '081234567890',
      idPinjaman: 'PJM-2026-001',
      cicilanKe: 1,
      jumlahTenor: 3,
      tanggalBayar: '2026-12-22',
      pokokDibayar: 4000000,
      bungaDibayar: 300000,
      dendaDibayar: 0,
      nominalDibayar: 4300000,
      status: 'lunas',
      keterangan: 'Transfer BCA',
    },
    personalPengaturan,
    { includeProofImage: false, proofFileName: 'bukti.jpg', logoDataUrl: null }
  );
  const receiptText = new TextDecoder('latin1').decode(await receiptPdf.blob.arrayBuffer());
  assert.ok(receiptText.includes('Ridwan Watanabe'));
  assert.ok(receiptText.includes('KreditaPro Capital'));

  const debitur = seed.debitur[0];
  const loan = seed.pinjaman[0];
  const contract = buildContractPayloadFromLoan(
    loan,
    debitur,
    seed.cicilan.filter((c) => c.pinjamanId === loan.id)
  );
  const contractPdf = await generateContractPdf(contract, personalPengaturan, {
    logoDataUrl: null,
  });
  const contractText = new TextDecoder('latin1').decode(await contractPdf.blob.arrayBuffer());
  assert.ok(contractText.includes('Ridwan Watanabe'));
  assert.ok(contractText.includes('3174019901010001'));
  assert.ok(
    contractText.includes('Pemberi Pinjaman (Pribadi)') ||
      contractText.includes('Pemberi Pinjaman \\(Pribadi\\)')
  );
  assert.ok(contractText.includes('KreditaPro Capital'));
});

