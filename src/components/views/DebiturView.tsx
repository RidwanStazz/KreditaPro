import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Eye,
  FileText,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CicilanTerkalkulasi,
  Debitur,
  DebiturStatus,
  Pinjaman,
  SkorKredit,
} from '../../types';
import { hitungSkorKreditDebitur } from '../../utils/finance';
import {
  buildWaLink,
  formatRupiah,
  formatSkemaTenorLabel,
  formatTanggalID,
  getTodayISO,
} from '../../utils/format';
import { ConfirmModal } from '../ui/ConfirmModal';

interface DebiturViewProps {
  debiturList: Debitur[];
  pinjamanList: Pinjaman[];
  allCicilan: CicilanTerkalkulasi[];
  selectedDebiturId: string | null;
  onSelectDebitur: (id: string | null) => void;
  onSaveDebitur: (data: Omit<Debitur, 'id' | 'createdAt'>, existingId?: string) => void;
  onDeleteDebitur: (id: string) => void;
  onOpenPinjamanDetail: (pinjamanId: string) => void;
  onCreateLoanForDebitur: (debiturId: string) => void;
}

const EMPTY_FORM = {
  nama: '',
  noWa: '',
  nik: '',
  alamat: '',
  pekerjaan: '',
  kontakDarurat: '',
  catatan: '',
  status: 'aktif' as DebiturStatus,
};

export const DebiturView: React.FC<DebiturViewProps> = ({
  debiturList,
  pinjamanList,
  allCicilan,
  selectedDebiturId,
  onSelectDebitur,
  onSaveDebitur,
  onDeleteDebitur,
  onOpenPinjamanDetail,
  onCreateLoanForDebitur,
}) => {
  const [search, setSearch] = useState('');
  const [filterSkor, setFilterSkor] = useState<'semua' | SkorKredit>('semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Debitur | null>(null);

  const today = getTodayISO();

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

  const enrichedDebitur = useMemo(() => {
    return debiturList.map((d) => {
      const loans = pinjamanList.filter((p) => p.debiturId === d.id);
      const skor = hitungSkorKreditDebitur(d, loans, allCicilan, today);
      const aktifLoans = loans.filter((p) => p.status !== 'lunas');
      const totalPokokAktif = aktifLoans.reduce((acc, p) => acc + p.pokok, 0);
      return {
        debitur: d,
        loans,
        skor,
        totalPokokAktif,
      };
    });
  }, [debiturList, pinjamanList, allCicilan, today]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedDebitur.filter(({ debitur, skor }) => {
      if (filterSkor !== 'semua' && skor !== filterSkor) return false;
      if (!q) return true;
      return (
        debitur.nama.toLowerCase().includes(q) ||
        debitur.nik.toLowerCase().includes(q) ||
        debitur.noWa.toLowerCase().includes(q) ||
        debitur.pekerjaan.toLowerCase().includes(q)
      );
    });
  }, [enrichedDebitur, search, filterSkor]);

  const selectedDetail = useMemo(() => {
    if (!selectedDebiturId) return null;
    return enrichedDebitur.find((e) => e.debitur.id === selectedDebiturId) ?? null;
  }, [enrichedDebitur, selectedDebiturId]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (d: Debitur) => {
    setEditingId(d.id);
    setForm({
      nama: d.nama,
      noWa: d.noWa,
      nik: d.nik,
      alamat: d.alamat,
      pekerjaan: d.pekerjaan,
      kontakDarurat: d.kontakDarurat,
      catatan: d.catatan,
      status: d.status,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.noWa.trim()) {
      setFormError('Nama lengkap dan nomor WhatsApp wajib diisi.');
      return;
    }
    onSaveDebitur(
      {
        nama: form.nama.trim(),
        noWa: form.noWa.trim(),
        nik: form.nik.trim(),
        alamat: form.alamat.trim(),
        pekerjaan: form.pekerjaan.trim(),
        kontakDarurat: form.kontakDarurat.trim(),
        catatan: form.catatan.trim(),
        status: form.status,
      },
      editingId ?? undefined
    );
    setModalOpen(false);
  };

  const renderSkorBadge = (skor: SkorKredit) => {
    if (skor === 'Grade A - Lancar') {
      return 'text-[#1B7A37] font-semibold';
    }
    if (skor === 'Grade B - Pernah Telat') {
      return 'text-[#C93400] font-semibold';
    }
    if (skor === 'Grade C - Menunggak') {
      return 'text-[#D70015] font-semibold';
    }
    return 'text-[#1C1C1E] font-bold underline decoration-[#FF3B30] decoration-2 underline-offset-2';
  };

  const renderAvatarTint = (skor: SkorKredit) => {
    if (skor === 'Grade A - Lancar') return 'bg-gradient-to-br from-[#34C759] to-[#00C7BE] text-white shadow-xs';
    if (skor === 'Grade B - Pernah Telat') return 'bg-gradient-to-br from-[#FF9500] to-[#FFCC00] text-white shadow-xs';
    if (skor === 'Grade C - Menunggak') return 'bg-gradient-to-br from-[#FF3B30] to-[#FF2D55] text-white shadow-xs';
    return 'bg-gradient-to-br from-[#3A3A3C] to-[#1C1C1E] text-white shadow-xs';
  };

  if (selectedDetail) {
    const { debitur, loans, skor, totalPokokAktif } = selectedDetail;
    const waUrl = buildWaLink(debitur.noWa, `Halo Bapak/Ibu ${debitur.nama}, `);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectDebitur(null)}
              className="w-9 h-9 rounded-full bg-white/90 text-[#1C1C1E] shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:bg-white flex items-center justify-center shrink-0 ios-btn-press"
              aria-label="Kembali ke daftar debitur"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C1C1E] break-words">{debitur.nama}</h1>
                <span className={`text-xs ${renderSkorBadge(skor)}`}>{skor}</span>
              </div>
              <p className="text-xs text-[#636366] mt-0.5 break-words">
                {debitur.id} · Terdaftar {formatTanggalID(debitur.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1B7A37] bg-[#34C759]/14 rounded-full hover:bg-[#34C759]/22 ios-btn-press"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Chat WA
            </a>
            <button
              type="button"
              onClick={() => openEditModal(debitur)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1C1E] bg-white/90 rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.06)] hover:bg-white ios-btn-press"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profil
            </button>
            <button
              type="button"
              onClick={() => onCreateLoanForDebitur(debitur.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-[0_3px_10px_rgba(0,98,214,0.28)] hover:opacity-95 ios-btn-press"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Pinjaman
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
          <div className="ios-card-solid p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#1C1C1E] pb-3 border-b border-black/[0.06] flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#AF52DE] to-[#5856D6] text-white flex items-center justify-center shadow-xs">
                <UserCheck className="w-4 h-4" />
              </span>
              Informasi Identitas & Kontak
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">NIK KTP</dt>
                <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {debitur.nik || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">No. WhatsApp</dt>
                <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {debitur.noWa}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pekerjaan / Usaha</dt>
                <dd className="text-slate-900 mt-0.5">{debitur.pekerjaan || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Alamat</dt>
                <dd className="text-slate-700 mt-0.5 leading-relaxed">{debitur.alamat || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Kontak Darurat</dt>
                <dd className="text-slate-900 mt-0.5">{debitur.kontakDarurat || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Catatan Internal</dt>
                <dd className="text-slate-600 text-xs mt-0.5">{debitur.catatan || '-'}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-2 ios-card-solid overflow-hidden">
            <div className="px-5 py-4 border-b border-black/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#0A84FF] to-[#5856D6] text-white flex items-center justify-center shadow-xs">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#1C1C1E]">
                    Riwayat Pinjaman ({loans.length})
                  </h2>
                  <p className="text-xs text-[#636366]">
                    Pokok aktif saat ini:{' '}
                    <span className="font-mono-tabular font-bold text-[#0062D6]">
                      {formatRupiah(totalPokokAktif)}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {loans.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Debitur ini belum memiliki riwayat pinjaman.
              </div>
            ) : (
              <>
              {/* Mobile Loan History Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {loans.map((loan) => (
                  <div key={loan.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-sm font-semibold text-slate-900">
                          {loan.id}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatTanggalID(loan.tanggalPinjam)} ·{' '}
                          {formatSkemaTenorLabel(loan, dueDateByLoanMap.get(loan.id))}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold shrink-0 ${
                          loan.status === 'lunas'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : loan.status === 'macet'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        {loan.status === 'lunas'
                          ? 'Lunas'
                          : loan.status === 'macet'
                          ? 'Macet'
                          : 'Aktif'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-[11px] text-slate-500 block">Pokok Pinjaman</span>
                        <span className="text-sm font-mono-tabular font-bold text-slate-900">
                          {formatRupiah(loan.pokok)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenPinjamanDetail(loan.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4">ID Pinjaman</th>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4 text-right">Pokok</th>
                      <th className="py-3 px-4">Tenor</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {loans.map((loan) => (
                      <tr key={loan.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono-tabular font-medium text-slate-900">
                          {loan.id}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatTanggalID(loan.tanggalPinjam)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                          {formatRupiah(loan.pokok)}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatSkemaTenorLabel(loan, dueDateByLoanMap.get(loan.id))}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${
                              loan.status === 'lunas'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : loan.status === 'macet'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            }`}
                          >
                            {loan.status === 'lunas'
                              ? 'Lunas'
                              : loan.status === 'macet'
                              ? 'Macet'
                              : 'Aktif'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenPinjamanDetail(loan.id)}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                          >
                            Lihat Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[28px] font-extrabold text-[#1C1C1E] tracking-tight leading-tight">
            Data Debitur (CRM)
          </h1>
          <p className="text-xs sm:text-sm text-[#636366] mt-1">
            Kelola profil nasabah, pemeringkatan skor kredit otomatis, dan riwayat pinjaman.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-[0_4px_14px_rgba(0,98,214,0.3)] hover:opacity-95 whitespace-nowrap shrink-0 ios-btn-press"
        >
          <UserPlus className="w-4 h-4" />
          Tambah Debitur
        </button>
      </div>

      {/* Filters */}
      <div className="ios-card-solid p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Cari debitur"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIK, nomor WA, atau usaha..."
            className="w-full pl-9 pr-3.5 py-2 text-sm ios-input rounded-full"
          />
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <label htmlFor="filter-skor" className="text-xs font-semibold text-[#636366] shrink-0">
            Skor Kredit:
          </label>
          <select
            id="filter-skor"
            value={filterSkor}
            onChange={(e) => setFilterSkor(e.target.value as 'semua' | SkorKredit)}
            className="flex-1 sm:flex-none min-w-0 px-3 py-2 text-xs font-semibold ios-input"
          >
            <option value="semua">Semua Grade</option>
            <option value="Grade A - Lancar">Grade A - Lancar</option>
            <option value="Grade B - Pernah Telat">Grade B - Pernah Telat</option>
            <option value="Grade C - Menunggak">Grade C - Menunggak</option>
            <option value="Blacklist">Blacklist</option>
          </select>
        </div>
      </div>

      {/* Debitur Table */}
      <div className="ios-card-solid overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#636366]">
            Tidak ada data debitur yang sesuai dengan filter pencarian.
          </div>
        ) : (
          <>
          {/* Mobile Debitur Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredList.map(({ debitur, loans, skor, totalPokokAktif }) => (
              <div key={debitur.id} className="p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => onSelectDebitur(debitur.id)}
                  className="w-full flex items-center gap-3 text-left group min-w-0"
                >
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${renderAvatarTint(
                      skor
                    )}`}
                  >
                    {debitur.nama
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 group-hover:text-indigo-600 truncate">
                      {debitur.nama}
                    </span>
                    <span className="block text-xs text-slate-500 truncate">
                      {debitur.pekerjaan || 'Pekerjaan belum diisi'} · {debitur.id}
                    </span>
                  </span>
                </button>

                <div>
                  <span className={`text-[11px] ${renderSkorBadge(skor)}`}>{skor}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 p-3 rounded-[14px] bg-[#F2F2F7]/80 text-xs">
                  <div className="min-w-0">
                    <span className="text-[#636366] block">WhatsApp</span>
                    <span className="font-mono-tabular font-semibold text-[#1C1C1E] mt-0.5 block truncate">
                      {debitur.noWa}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-[#8E8E93] block truncate">
                      NIK: {debitur.nik || '-'}
                    </span>
                  </div>
                  <div className="text-right min-w-0">
                    <span className="text-[#636366] block">Pinjaman Aktif</span>
                    <span className="font-mono-tabular font-bold text-[#1C1C1E] mt-0.5 block">
                      {formatRupiah(totalPokokAktif)}
                    </span>
                    <span className="text-[11px] text-[#8E8E93] block">
                      {loans.length} total pinjaman
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectDebitur(debitur.id)}
                    aria-label={`Lihat profil ${debitur.nama}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0062D6] bg-[#007AFF]/10 rounded-full hover:bg-[#007AFF]/16 ios-btn-press"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(debitur)}
                    aria-label={`Edit ${debitur.nama}`}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] ios-btn-press"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(debitur)}
                    aria-label={`Hapus ${debitur.nama}`}
                    className="w-8 h-8 rounded-full text-[#636366] bg-[#F2F2F7] hover:text-[#D70015] hover:bg-[#FF3B30]/12 flex items-center justify-center ios-btn-press"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] bg-[#F2F2F7]/55 text-xs font-semibold text-[#636366]">
                  <th className="py-3 px-5">Nama & Pekerjaan</th>
                  <th className="py-3 px-4">No. WhatsApp / NIK</th>
                  <th className="py-3 px-4">Skor Kredit</th>
                  <th className="py-3 px-4 text-right">Pinjaman Aktif</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] text-sm">
                {filteredList.map(({ debitur, loans, skor, totalPokokAktif }) => (
                  <tr key={debitur.id} className="hover:bg-[#007AFF]/[0.03] transition-colors">
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => onSelectDebitur(debitur.id)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${renderAvatarTint(
                            skor
                          )}`}
                        >
                          {debitur.nama
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase()}
                        </span>
                        <span>
                          <span className="block font-semibold text-[#1C1C1E] group-hover:text-[#0062D6]">
                            {debitur.nama}
                          </span>
                          <span className="block text-xs text-[#636366]">
                            {debitur.pekerjaan || 'Pekerjaan belum diisi'} · {debitur.id}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono-tabular text-[#1C1C1E]">{debitur.noWa}</div>
                      <div className="text-xs font-mono-tabular text-[#8E8E93]">
                        NIK: {debitur.nik || '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`text-xs ${renderSkorBadge(skor)}`}>{skor}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-mono-tabular font-bold text-[#1C1C1E]">
                        {formatRupiah(totalPokokAktif)}
                      </div>
                      <div className="text-xs text-[#8E8E93]">
                        {loans.length} total pinjaman
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectDebitur(debitur.id)}
                          aria-label={`Lihat profil ${debitur.nama}`}
                          className="p-2 rounded-full text-[#636366] hover:text-[#0062D6] hover:bg-[#007AFF]/10 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(debitur)}
                          aria-label={`Edit ${debitur.nama}`}
                          className="p-2 rounded-full text-[#636366] hover:text-[#1C1C1E] hover:bg-black/[0.06] transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(debitur)}
                          aria-label={`Hapus ${debitur.nama}`}
                          className="p-2 rounded-full text-[#636366] hover:text-[#D70015] hover:bg-[#FF3B30]/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Add / Edit Debitur Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/35 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="debitur-modal-title"
        >
          <div className="w-full max-w-lg bg-white rounded-t-[28px] sm:rounded-[26px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06]">
              <h3 id="debitur-modal-title" className="text-base font-bold text-[#1C1C1E]">
                {editingId ? 'Edit Data Debitur' : 'Tambah Debitur Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal debitur"
                className="w-8 h-8 rounded-full bg-black/[0.06] text-[#3A3A3C] hover:bg-black/[0.1] flex items-center justify-center ios-btn-press"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="deb-nama" className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="deb-nama"
                    type="text"
                    required
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="Contoh: Hendra Kusuma"
                    className="w-full px-3.5 py-2.5 text-sm ios-input"
                  />
                </div>
                <div>
                  <label htmlFor="deb-wa" className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor WhatsApp <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="deb-wa"
                    type="text"
                    required
                    value={form.noWa}
                    onChange={(e) => setForm({ ...form, noWa: e.target.value })}
                    placeholder="081234567890"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular ios-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="deb-nik" className="block text-xs font-medium text-slate-700 mb-1">
                    NIK KTP
                  </label>
                  <input
                    id="deb-nik"
                    type="text"
                    value={form.nik}
                    onChange={(e) => setForm({ ...form, nik: e.target.value })}
                    placeholder="16 digit NIK"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular ios-input"
                  />
                </div>
                <div>
                  <label htmlFor="deb-pekerjaan" className="block text-xs font-medium text-slate-700 mb-1">
                    Pekerjaan / Bidang Usaha
                  </label>
                  <input
                    id="deb-pekerjaan"
                    type="text"
                    value={form.pekerjaan}
                    onChange={(e) => setForm({ ...form, pekerjaan: e.target.value })}
                    placeholder="Contoh: Pedagang Sembako"
                    className="w-full px-3.5 py-2.5 text-sm ios-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="deb-alamat" className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat Lengkap
                </label>
                <textarea
                  id="deb-alamat"
                  rows={2}
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  placeholder="Alamat domisili saat ini"
                  className="w-full px-3.5 py-2.5 text-sm ios-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="deb-darurat" className="block text-xs font-medium text-slate-700 mb-1">
                    Kontak Darurat
                  </label>
                  <input
                    id="deb-darurat"
                    type="text"
                    value={form.kontakDarurat}
                    onChange={(e) => setForm({ ...form, kontakDarurat: e.target.value })}
                    placeholder="Nama (Hubungan) - No HP"
                    className="w-full px-3.5 py-2.5 text-sm ios-input"
                  />
                </div>
                <div>
                  <label htmlFor="deb-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Status Debitur
                  </label>
                  <select
                    id="deb-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as DebiturStatus })}
                    className="w-full px-3.5 py-2.5 text-sm ios-input"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="blacklist">Blacklist</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="deb-catatan" className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Tambahan
                </label>
                <input
                  id="deb-catatan"
                  type="text"
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  placeholder="Catatan riwayat atau kesepakatan khusus"
                  className="w-full px-3.5 py-2.5 text-sm ios-input"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.06]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-[#1C1C1E] bg-[#F2F2F7] rounded-full hover:bg-black/[0.08] ios-btn-press"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0062D6] rounded-full hover:bg-[#0051B3] shadow-xs ios-btn-press"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Debitur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        title="Hapus Data Debitur?"
        description={`Apakah Anda yakin ingin menghapus data "${confirmDelete?.nama ?? ''}"? Data pinjaman terkait yang sudah ada tidak akan dihapus otomatis, namun referensi nama debitur akan hilang.`}
        confirmLabel="Hapus Debitur"
        onConfirm={() => {
          if (confirmDelete) onDeleteDebitur(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
