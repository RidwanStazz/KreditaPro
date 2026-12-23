import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Share2,
  Shield,
  X,
} from 'lucide-react';
import type { Pengaturan } from '../../types';
import { buatPesanWaKontrak, resolveKrediturIdentity, type ContractPayload } from '../../utils/finance';
import {
  buildContractPdfTitle,
  buildWaLink,
  diffDaysISO,
  formatDendaLabel,
  formatMetodeBungaLabel,
  formatRupiah,
  formatSkemaTenorLabel,
  formatTanggalID,
  isValidISODate,
  normalizeWaPhone,
} from '../../utils/format';
import {
  downloadBlob,
  generateContractPdf,
  loadLogoDataUrl,
  shareOrDownloadPdfToWa,
  supportsNativePdfShare,
  type GeneratedPdf,
} from '../../utils/pdfShare';
import { BRAND_LOGO_SRC, BrandLogo } from '../ui/BrandLogo';

interface ContractModalProps {
  contract: ContractPayload | null;
  pengaturan: Pengaturan;
  onClose: () => void;
  onConfirmDraft?: () => void;
}

interface ContractSheetProps {
  contract: ContractPayload;
  pengaturan: Pengaturan;
  forPrint?: boolean;
}

const ContractSheet: React.FC<ContractSheetProps> = ({
  contract,
  pengaturan,
  forPrint = false,
}) => {
  const kreditur = resolveKrediturIdentity(pengaturan);
  const firstDue = contract.jadwal[0]?.tanggalJatuhTempo;
  const lastDue = contract.jadwal[contract.jadwal.length - 1]?.tanggalJatuhTempo;
  const totalHari =
    lastDue && isValidISODate(contract.tanggalPinjam) && isValidISODate(lastDue)
      ? diffDaysISO(contract.tanggalPinjam, lastDue)
      : null;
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
  const dendaLabel = formatDendaLabel(
    contract.dendaTipe,
    contract.dendaNilai,
    contract.gracePeriod
  );
  const adminTipeLabel =
    contract.biayaAdminTipe === 'tambah_tagihan' ? 'Tambahkan ke Tagihan' : 'Potong Dana Cair';

  const padClass = forPrint ? 'p-0 space-y-3.5 text-[11px] leading-snug' : 'p-4 sm:p-7 space-y-5 text-xs sm:text-[13px] leading-relaxed';

  return (
    <div className={`bg-white text-slate-900 ${padClass}`}>
      {/* Letterhead / Kop Surat */}
      <div
        className={`contract-avoid-break pb-3 border-b-2 border-indigo-900 flex ${
          forPrint
            ? 'flex-row items-center justify-between gap-4'
            : 'flex-col sm:flex-row sm:items-center justify-between gap-3'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo
            size={forPrint ? 'md' : 'md'}
            alt={`Logo ${pengaturan.namaUsaha}`}
            className="ring-slate-200"
          />
          <div className="min-w-0">
            <p className={forPrint ? 'text-base font-bold text-slate-900 leading-tight' : 'text-base sm:text-lg font-bold text-slate-900 leading-tight'}>
              {pengaturan.namaUsaha}
            </p>
            {pengaturan.alamatUsaha && (
              <p className={forPrint ? 'text-[10px] text-slate-500 mt-0.5' : 'text-xs text-slate-500 mt-0.5 break-words'}>
                {pengaturan.alamatUsaha}
              </p>
            )}
          </div>
        </div>

        <div className={forPrint ? 'text-right shrink-0' : 'sm:text-right shrink-0'}>
          <p className={forPrint ? 'text-sm font-bold tracking-wide text-indigo-900 uppercase' : 'text-sm sm:text-base font-bold tracking-wide text-indigo-900 uppercase'}>
            Surat Perjanjian Pinjaman
          </p>
          <div className={`flex items-center gap-2 mt-0.5 ${forPrint ? 'justify-end' : 'sm:justify-end flex-wrap'}`}>
            {contract.isDraft ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-300">
                Draf Pratinjau
              </span>
            ) : (
              <span className="font-mono-tabular text-[11px] font-semibold text-slate-700">
                No. KTR/{contract.idPinjaman}
              </span>
            )}
            <span className="text-slate-300">·</span>
            <span className="text-[11px] text-slate-500">
              {formatTanggalID(contract.tanggalPinjam)}
            </span>
          </div>
        </div>
      </div>

      {/* Intro */}
      <p className="text-slate-700">
        Pada hari ini, tanggal{' '}
        <strong className="text-slate-900">{formatTanggalID(contract.tanggalPinjam)}</strong>, telah
        dibuat dan disepakati perjanjian pinjam-meminjam dana antara kedua belah pihak berikut:
      </p>

      {/* Para Pihak */}
      <div
        className={`contract-avoid-break grid gap-3 ${
          forPrint ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        <div className={`rounded-lg border border-slate-200 bg-slate-50/70 ${forPrint ? 'p-2.5' : 'p-3.5'}`}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 mb-1.5">
            Pihak Pertama (Pemberi Pinjaman)
          </p>
          <dl className="space-y-1">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">Nama Lengkap</dt>
              <dd className="font-semibold text-slate-900 text-right break-words">
                {kreditur.namaPenandatangan}
              </dd>
            </div>
            {kreditur.nikPenandatangan && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 shrink-0">NIK / KTP</dt>
                <dd className="font-mono-tabular text-slate-800 text-right break-words">
                  {kreditur.nikPenandatangan}
                </dd>
              </div>
            )}
            {kreditur.isSeparateSigner && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 shrink-0">Unit / Usaha</dt>
                <dd className="text-slate-800 text-right break-words">
                  {kreditur.namaUsaha}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">Alamat</dt>
              <dd className="text-slate-800 text-right break-words">
                {pengaturan.alamatUsaha || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">Rek. Resmi</dt>
              <dd className="font-medium text-slate-800 text-right break-words">
                {pengaturan.rekeningPembayaran || '-'}
              </dd>
            </div>
          </dl>
        </div>

        <div className={`rounded-lg border border-slate-200 bg-slate-50/70 ${forPrint ? 'p-2.5' : 'p-3.5'}`}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 mb-1.5">
            Pihak Kedua (Penerima Pinjaman)
          </p>
          <dl className="space-y-1">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">Nama Lengkap</dt>
              <dd className="font-semibold text-slate-900 text-right break-words">
                {contract.debitur.nama}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">NIK / KTP</dt>
              <dd className="font-mono-tabular text-slate-800 text-right break-words">
                {contract.debitur.nik || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">No. WhatsApp</dt>
              <dd className="font-mono-tabular text-slate-800 text-right break-words">
                {contract.debitur.noWa || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 shrink-0">Alamat</dt>
              <dd className="text-slate-800 text-right break-words">
                {contract.debitur.alamat || '-'}
              </dd>
            </div>
            {contract.debitur.kontakDarurat && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 shrink-0">Kontak Darurat</dt>
                <dd className="text-slate-800 text-right break-words">
                  {contract.debitur.kontakDarurat}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Pasal 1: Rincian Pinjaman & Biaya */}
      <div className="contract-avoid-break space-y-2">
        <h4 className="font-bold text-slate-900 uppercase tracking-wide text-[11px] border-b border-slate-200 pb-1">
          Pasal 1 — Rincian Pinjaman & Biaya
        </h4>

        <div
          className={`grid gap-2 ${
            forPrint ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          <div className={`rounded-lg border border-slate-200 bg-white ${forPrint ? 'p-2' : 'p-2.5'}`}>
            <p className="text-[10px] font-medium text-slate-500">Pokok Pinjaman</p>
            <p className={`font-mono-tabular font-bold text-slate-900 mt-0.5 break-words ${forPrint ? 'text-xs' : 'text-xs sm:text-sm'}`}>
              {formatRupiah(contract.pokok)}
            </p>
          </div>
          <div className={`rounded-lg border border-indigo-200 bg-indigo-50/60 ${forPrint ? 'p-2' : 'p-2.5'}`}>
            <p className="text-[10px] font-medium text-indigo-900">Dana Cair Bersih</p>
            <p className={`font-mono-tabular font-bold text-indigo-700 mt-0.5 break-words ${forPrint ? 'text-xs' : 'text-xs sm:text-sm'}`}>
              {formatRupiah(contract.danaCairBersih)}
            </p>
          </div>
          <div className={`rounded-lg border border-emerald-200 bg-emerald-50/60 ${forPrint ? 'p-2' : 'p-2.5'}`}>
            <p className="text-[10px] font-medium text-emerald-900">Total Bunga / Jasa</p>
            <p className={`font-mono-tabular font-bold text-emerald-700 mt-0.5 break-words ${forPrint ? 'text-xs' : 'text-xs sm:text-sm'}`}>
              {formatRupiah(contract.totalBunga)}
            </p>
          </div>
          <div className={`rounded-lg border border-violet-200 bg-violet-50/60 ${forPrint ? 'p-2' : 'p-2.5'}`}>
            <p className="text-[10px] font-medium text-violet-900">Total Pengembalian</p>
            <p className={`font-mono-tabular font-bold text-violet-800 mt-0.5 break-words ${forPrint ? 'text-xs' : 'text-xs sm:text-sm'}`}>
              {formatRupiah(contract.totalTagihan)}
            </p>
          </div>
        </div>

        <div
          className={`grid gap-x-6 gap-y-1 pt-1 ${
            forPrint ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
            <span className="text-slate-500">Skema & Tenor</span>
            <span className="font-semibold text-slate-900 text-right">{skemaLabel}</span>
          </div>
          <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
            <span className="text-slate-500">Metode & Bunga</span>
            <span className="font-medium text-slate-900 text-right">{bungaLabel}</span>
          </div>
          <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
            <span className="text-slate-500">Biaya Admin</span>
            <span className="font-medium text-slate-900 text-right">
              {contract.biayaAdmin > 0
                ? `${formatRupiah(contract.biayaAdmin)} (${adminTipeLabel})`
                : 'Rp 0'}
            </span>
          </div>
          <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
            <span className="text-slate-500">Periode Pinjaman</span>
            <span className="font-medium text-slate-900 text-right">
              {firstDue && lastDue
                ? contract.jadwal.length === 1
                  ? `${formatTanggalID(lastDue)}${totalHari !== null ? ` (${totalHari} hr)` : ''}`
                  : `${formatTanggalID(firstDue)} – ${formatTanggalID(lastDue)}${
                      totalHari !== null ? ` (${totalHari} hr)` : ''
                    }`
                : '-'}
            </span>
          </div>
          <div
            className={`flex justify-between gap-2 py-0.5 border-b border-slate-100 ${
              forPrint ? 'col-span-2' : 'sm:col-span-2'
            }`}
          >
            <span className="text-slate-500">Denda Keterlambatan</span>
            <span className="font-medium text-slate-900 text-right">{dendaLabel}</span>
          </div>
        </div>

        {contract.agunan && (
          <div className="mt-1.5 px-3 py-2 rounded-lg bg-amber-50/70 border border-amber-200 flex items-start gap-2">
            <Shield className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-semibold text-amber-900">
                Agunan / Jaminan: {contract.agunan.jenis}
              </span>{' '}
              <span className="text-amber-800">
                — {contract.agunan.deskripsi} (Taksiran{' '}
                <span className="font-mono-tabular font-semibold">
                  {formatRupiah(contract.agunan.nilai)}
                </span>
                ).
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Pasal 2: Jadwal Pembayaran */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-900 uppercase tracking-wide text-[11px] border-b border-slate-200 pb-1">
          Pasal 2 — Jadwal Pembayaran ({contract.jadwal.length} Angsuran)
        </h4>

        {/* Mobile stacked cards (screen only) */}
        {!forPrint && (
          <div className="md:hidden divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {contract.jadwal.map((row) => (
              <div key={row.cicilanKe} className="p-2.5 bg-white space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono-tabular text-[11px] font-bold text-slate-800">
                      Ke-{row.cicilanKe}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 truncate">
                      {formatTanggalID(row.tanggalJatuhTempo)}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-indigo-700 shrink-0">
                    {formatRupiah(row.total)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-600 bg-slate-50 rounded px-2 py-1">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Pokok</span>
                    <span className="font-mono-tabular">{formatRupiah(row.pokok)}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-slate-400 block text-[10px]">Bunga</span>
                    <span className="font-mono-tabular">{formatRupiah(row.bunga)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-[10px]">Sisa Pokok</span>
                    <span className="font-mono-tabular">{formatRupiah(row.sisaPokok)}</span>
                  </div>
                </div>
              </div>
            ))}
            <div className="px-3 py-2 bg-indigo-50/70 flex items-center justify-between text-xs font-bold text-indigo-900">
              <span>Total Pengembalian</span>
              <span className="font-mono-tabular">{formatRupiah(contract.totalTagihan)}</span>
            </div>
          </div>
        )}

        {/* Desktop & Print Table */}
        <div
          className={
            forPrint
              ? 'border border-slate-200 rounded-lg overflow-hidden'
              : 'hidden md:block border border-slate-200 rounded-lg overflow-hidden'
          }
        >
          <table className="contract-print-table w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <th className={forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}>Ke</th>
                <th className={forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}>Jatuh Tempo</th>
                <th className={`text-right ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>Pokok</th>
                <th className={`text-right ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>Bunga</th>
                <th className={`text-right ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>
                  Total Bayar
                </th>
                <th className={`text-right ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>
                  Sisa Pokok
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contract.jadwal.map((row) => (
                <tr key={row.cicilanKe}>
                  <td
                    className={`font-mono-tabular font-semibold text-slate-900 ${
                      forPrint ? 'py-1 px-2.5' : 'py-1.5 px-3'
                    }`}
                  >
                    {row.cicilanKe}
                  </td>
                  <td className={`text-slate-700 whitespace-nowrap ${forPrint ? 'py-1 px-2.5' : 'py-1.5 px-3'}`}>
                    {formatTanggalID(row.tanggalJatuhTempo)}
                  </td>
                  <td
                    className={`text-right font-mono-tabular text-slate-700 whitespace-nowrap ${
                      forPrint ? 'py-1 px-2.5' : 'py-1.5 px-3'
                    }`}
                  >
                    {formatRupiah(row.pokok)}
                  </td>
                  <td
                    className={`text-right font-mono-tabular text-slate-700 whitespace-nowrap ${
                      forPrint ? 'py-1 px-2.5' : 'py-1.5 px-3'
                    }`}
                  >
                    {formatRupiah(row.bunga)}
                  </td>
                  <td
                    className={`text-right font-mono-tabular font-semibold text-indigo-700 whitespace-nowrap ${
                      forPrint ? 'py-1 px-2.5' : 'py-1.5 px-3'
                    }`}
                  >
                    {formatRupiah(row.total)}
                  </td>
                  <td
                    className={`text-right font-mono-tabular text-slate-500 whitespace-nowrap ${
                      forPrint ? 'py-1 px-2.5' : 'py-1.5 px-3'
                    }`}
                  >
                    {formatRupiah(row.sisaPokok)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-indigo-50/70 border-t border-indigo-200 font-bold text-slate-900">
                <td colSpan={2} className={forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}>
                  Total
                </td>
                <td className={`text-right font-mono-tabular ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>
                  {formatRupiah(contract.totalPokokDitagih)}
                </td>
                <td className={`text-right font-mono-tabular ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>
                  {formatRupiah(contract.totalBunga)}
                </td>
                <td
                  className={`text-right font-mono-tabular text-indigo-800 ${
                    forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'
                  }`}
                >
                  {formatRupiah(contract.totalTagihan)}
                </td>
                <td className={`text-right font-mono-tabular ${forPrint ? 'py-1.5 px-2.5' : 'py-2 px-3'}`}>
                  Rp 0
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Pasal 3: Ketentuan Umum */}
      <div className="contract-avoid-break space-y-1.5">
        <h4 className="font-bold text-slate-900 uppercase tracking-wide text-[11px] border-b border-slate-200 pb-1">
          Pasal 3 — Ketentuan & Tata Cara Pembayaran
        </h4>
        <ol className="list-decimal pl-4 space-y-1 text-slate-700">
          <li>
            Pihak Kedua wajib melakukan pembayaran sesuai jadwal pada Pasal 2 melalui rekening resmi{' '}
            <strong className="text-slate-900">{pengaturan.rekeningPembayaran || '-'}</strong> atau
            tunai dengan meminta kwitansi resmi, serta mengirimkan bukti transfer kepada Pihak
            Pertama.
          </li>
          <li>
            Apabila terjadi keterlambatan melewati masa tenggang ({contract.gracePeriod} hari),
            dikenakan denda sebesar{' '}
            <strong className="text-slate-900">
              {contract.dendaTipe === 'nominal'
                ? formatRupiah(contract.dendaNilai)
                : `${contract.dendaNilai}%`}
            </strong>{' '}
            per hari keterlambatan di luar kewajiban pokok dan bunga.
          </li>
          <li>
            Pelunasan dipercepat dapat dilakukan sebelum tanggal jatuh tempo terakhir sesuai
            perhitungan sisa kewajiban dan kesepakatan kedua belah pihak.
          </li>
          {contract.agunan && (
            <li>
              Agunan berupa <strong>{contract.agunan.jenis}</strong> ({contract.agunan.deskripsi})
              disimpan oleh Pihak Pertama selama masa pinjaman dan akan dikembalikan penuh setelah
              seluruh kewajiban dinyatakan lunas.
            </li>
          )}
          <li>
            Perjanjian ini dibuat dengan sadar dan tanpa paksaan dari pihak mana pun serta mulai
            berlaku sejak dana pinjaman diterima oleh Pihak Kedua.
          </li>
        </ol>
      </div>

      {/* Signatures */}
      <div
        className={`contract-avoid-break grid grid-cols-2 gap-6 text-center ${
          forPrint ? 'pt-5' : 'pt-6'
        }`}
      >
        <div>
          <p className="text-slate-500">Pihak Pertama</p>
          <p className="font-semibold text-slate-800">{kreditur.jabatanPenandatangan}</p>
          <div className={forPrint ? 'h-14' : 'h-16'} />
          <div className="border-t border-slate-400 pt-1 mx-auto max-w-[190px]">
            <p className="font-bold text-slate-900 break-words">{kreditur.namaPenandatangan}</p>
            {kreditur.isSeparateSigner && (
              <p className="text-[10px] text-slate-500 break-words">
                Unit Usaha: {kreditur.namaUsaha}
              </p>
            )}
          </div>
        </div>
        <div>
          <p className="text-slate-500">Pihak Kedua</p>
          <p className="font-semibold text-slate-800">Penerima Pinjaman</p>
          <div className={forPrint ? 'h-14' : 'h-16'} />
          <div className="border-t border-slate-400 pt-1 mx-auto max-w-[190px]">
            <p className="font-bold text-slate-900 break-words">{contract.debitur.nama}</p>
          </div>
        </div>
      </div>

      {forPrint && (
        <p className="text-[9.5px] text-slate-400 text-center pt-2 border-t border-slate-100">
          Dokumen ini dicetak secara elektronik melalui {kreditur.namaUsaha}.
        </p>
      )}
    </div>
  );
};

export const ContractModal: React.FC<ContractModalProps> = ({
  contract,
  pengaturan,
  onClose,
  onConfirmDraft,
}) => {
  const [copied, setCopied] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<'download' | 'share' | 'direct_wa' | null>(null);
  const [pdfNotice, setPdfNotice] = useState<{
    tone: 'success' | 'info' | 'error';
    message: string;
    fileName?: string;
    showWaLink?: boolean;
  } | null>(null);
  const canNativeSharePdf = useMemo(() => supportsNativePdfShare(), []);
  const logoDataUrlRef = useRef<string | null>(null);

  const isOpen = Boolean(contract);
  const contractPdfTitle = contract
    ? buildContractPdfTitle({
        namaDebitur: contract.debitur.nama,
        idPinjaman: contract.idPinjaman,
        isDraft: contract.isDraft,
      })
    : '';

  useEffect(() => {
    setPdfNotice(null);
    setPdfBusy(null);
  }, [contract?.idPinjaman, contract?.isDraft, contract?.debitur.nama]);

  useEffect(() => {
    if (!isOpen || !contractPdfTitle) return;
    let active = true;
    loadLogoDataUrl(BRAND_LOGO_SRC).then((dataUrl) => {
      if (active) logoDataUrlRef.current = dataUrl;
    });

    const previousTitle = document.title;
    document.title = contractPdfTitle;
    document.body.classList.add('printing-contract');

    const handleBeforePrint = () => {
      document.title = contractPdfTitle;
    };
    window.addEventListener('beforeprint', handleBeforePrint);

    return () => {
      active = false;
      window.removeEventListener('beforeprint', handleBeforePrint);
      document.title = previousTitle;
      document.body.classList.remove('printing-contract');
    };
  }, [isOpen, contractPdfTitle]);

  if (!contract) return null;

  const teksWa = buatPesanWaKontrak(contract, pengaturan, 20);
  const teksCopy = buatPesanWaKontrak(contract, pengaturan, Infinity);
  const waUrl = buildWaLink(contract.debitur.noWa, teksWa);
  const hasValidWaPhone = Boolean(normalizeWaPhone(contract.debitur.noWa));

  const createPdf = async (): Promise<GeneratedPdf> => {
    const logoDataUrl = logoDataUrlRef.current ?? (await loadLogoDataUrl(BRAND_LOGO_SRC));
    logoDataUrlRef.current = logoDataUrl;
    return generateContractPdf(contract, pengaturan, { logoDataUrl });
  };

  const handlePrint = () => {
    document.title = contractPdfTitle;
    document.body.classList.add('printing-contract');
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy('download');
    setPdfNotice(null);
    try {
      const pdf = await createPdf();
      downloadBlob(pdf.blob, pdf.fileName);
      setPdfNotice({
        tone: 'success',
        message: `PDF "${pdf.fileName}" berhasil diunduh.`,
        fileName: pdf.fileName,
        showWaLink: hasValidWaPhone,
      });
    } catch {
      setPdfNotice({
        tone: 'error',
        message: 'Gagal membuat file PDF kontrak. Silakan coba lagi atau gunakan Cetak PDF.',
      });
    } finally {
      setPdfBusy(null);
    }
  };

  const handleSendPdfToWa = async (preferDirectWa = false) => {
    if (pdfBusy) return;
    setPdfBusy(preferDirectWa ? 'direct_wa' : 'share');
    setPdfNotice(null);
    try {
      const pdf = await createPdf();
      const result = await shareOrDownloadPdfToWa({
        pdf,
        phone: contract.debitur.noWa,
        waUrl,
        title: contractPdfTitle,
        text: teksWa,
        preferDirectWa,
      });
      if (result.status === 'shared') {
        setPdfNotice({
          tone: 'success',
          message: result.captionCopied
            ? `PDF "${result.fileName}" siap dibagikan. Caption template juga disalin ke clipboard jika tidak muncul otomatis di WA.`
            : `PDF "${result.fileName}" siap dikirim ke WhatsApp.`,
          fileName: result.fileName,
          showWaLink: hasValidWaPhone,
        });
      } else if (result.status === 'downloaded_open_wa') {
        setPdfNotice({
          tone: 'info',
          message: `PDF "${result.fileName}" diunduh & chat ${contract.debitur.nama} dibuka dengan pesan template. Tinggal lampirkan file PDF tersebut.`,
          fileName: result.fileName,
          showWaLink: true,
        });
      } else if (result.status === 'downloaded_no_phone') {
        setPdfNotice({
          tone: 'error',
          message: `PDF "${result.fileName}" diunduh, tetapi nomor WA debitur belum diisi.`,
          fileName: result.fileName,
        });
      }
    } catch {
      setPdfNotice({
        tone: 'error',
        message: 'Gagal menyiapkan PDF untuk WhatsApp. Silakan coba Unduh PDF secara manual.',
      });
    } finally {
      setPdfBusy(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(teksCopy);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = teksCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/35 backdrop-blur-md no-print"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contract-modal-title"
      >
        <div className="w-full max-w-3xl bg-white rounded-t-[28px] sm:rounded-[26px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-black/[0.06] bg-gradient-to-r from-[#5856D6]/[0.08] via-[#0A84FF]/[0.05] to-transparent">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#5856D6] to-[#007AFF] text-white shadow-sm flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3
                  id="contract-modal-title"
                  className="text-sm sm:text-base font-bold text-[#1C1C1E] tracking-tight truncate"
                >
                  {contract.isDraft
                    ? 'Pratinjau Kontrak Pinjaman (Draf)'
                    : 'Kontrak Perjanjian Pinjaman'}
                </h3>
                <p className="text-[11px] text-[#636366] truncate">
                  {contract.debitur.nama}
                  {!contract.isDraft ? ` · KTR/${contract.idPinjaman}` : ' · Belum dicairkan'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kontrak pinjaman"
              className="w-8 h-8 rounded-full bg-black/[0.06] text-[#48484A] hover:bg-black/[0.11] hover:text-[#1C1C1E] flex items-center justify-center transition-colors shrink-0 ios-btn-press"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {contract.isDraft && (
            <div className="px-4 sm:px-5 py-2.5 bg-[#FF9500]/[0.11] border-b border-black/[0.06] text-xs text-[#8A3B00] font-medium flex flex-wrap items-center justify-between gap-2">
              <span>
                Ini adalah draf pratinjau sebelum pencairan. Anda bisa cetak/kirim ke WA untuk
                persetujuan debitur terlebih dahulu.
              </span>
            </div>
          )}

          {/* Body */}
          <div className="overflow-y-auto flex-1 bg-[#F2F2F7]/75 p-2 sm:p-4">
            <div className="bg-white border border-black/[0.06] rounded-[18px] shadow-sm overflow-hidden">
              <ContractSheet contract={contract} pengaturan={pengaturan} />
            </div>
          </div>

          {pdfNotice && (
            <div
              role="status"
              className={`px-4 sm:px-5 py-2.5 border-t border-black/[0.06] text-xs flex flex-wrap items-center justify-between gap-2 ${
                pdfNotice.tone === 'success'
                  ? 'bg-[#34C759]/12 text-[#14532D]'
                  : pdfNotice.tone === 'error'
                  ? 'bg-[#FF3B30]/10 text-[#991B1B]'
                  : 'bg-[#007AFF]/10 text-[#0040DD]'
              }`}
            >
              <span className="font-medium leading-snug">{pdfNotice.message}</span>
              {pdfNotice.showWaLink && hasValidWaPhone && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1B7A37] text-white text-[11px] font-semibold hover:bg-[#15652C] transition-colors shrink-0"
                >
                  <MessageCircle className="w-3 h-3" />
                  Buka Chat WA
                </a>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="p-3 sm:p-4 bg-[#F2F2F7]/75 border-t border-black/[0.06] space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              {canNativeSharePdf ? (
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={pdfBusy !== null}
                    onClick={() => handleSendPdfToWa(false)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-[#1B7A37] rounded-full shadow-xs hover:bg-[#15652C] transition-colors disabled:opacity-60 whitespace-nowrap ios-btn-press"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{pdfBusy === 'share' ? 'Proses...' : 'Bagikan PDF'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusy !== null}
                    onClick={() => handleSendPdfToWa(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-[#0062D6] rounded-full shadow-xs hover:bg-[#0051B5] transition-colors disabled:opacity-60 whitespace-nowrap ios-btn-press"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{pdfBusy === 'direct_wa' ? 'Proses...' : 'Chat WA Debitur'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => handleSendPdfToWa(true)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1B7A37] rounded-full shadow-xs hover:bg-[#15652C] transition-colors disabled:opacity-60 whitespace-nowrap ios-btn-press"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {pdfBusy === 'direct_wa' ? 'Menyiapkan PDF...' : 'Unduh PDF & Chat WA Debitur'}
                  </span>
                </button>
              )}

              {contract.isDraft && onConfirmDraft ? (
                <button
                  type="button"
                  onClick={onConfirmDraft}
                  className="sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap ios-btn-press"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Cairkan & Simpan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="sm:w-auto px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1C1E] bg-white shadow-xs rounded-full hover:bg-white/80 transition-colors whitespace-nowrap ios-btn-press"
                >
                  Selesai
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={pdfBusy !== null}
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap text-[#0062D6] bg-[#007AFF]/12 rounded-full hover:bg-[#007AFF]/20 transition-colors disabled:opacity-60 ios-btn-press"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{pdfBusy === 'download' ? 'Proses...' : 'Unduh PDF'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap text-[#3A3A3C] bg-white shadow-xs rounded-full hover:bg-white/80 transition-colors ios-btn-press"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Cetak PDF</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap text-[#3A3A3C] bg-white shadow-xs rounded-full hover:bg-white/80 transition-colors ios-btn-press"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#1B7A37] shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div className="contract-print-portal" aria-hidden="true">
            <ContractSheet contract={contract} pengaturan={pengaturan} forPrint />
          </div>,
          document.body
        )}
    </>
  );
};
