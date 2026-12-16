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
      return 'inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold';
    }
    if (skor === 'Grade B - Pernah Telat') {
      return 'inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold';
    }
    if (skor === 'Grade C - Menunggak') {
      return 'inline-flex items-center px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-semibold';
    }
    return 'inline-flex items-center px-2 py-0.5 rounded-md bg-slate-900 text-rose-200 border border-slate-800 font-bold';
  };

  const renderAvatarTint = (skor: SkorKredit) => {
    if (skor === 'Grade A - Lancar') return 'bg-emerald-100 text-emerald-700';
    if (skor === 'Grade B - Pernah Telat') return 'bg-amber-100 text-amber-800';
    if (skor === 'Grade C - Menunggak') return 'bg-rose-100 text-rose-700';
    return 'bg-slate-900 text-rose-200';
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
              className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
              aria-label="Kembali ke daftar debitur"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">{debitur.nama}</h1>
                <span className={`text-xs ${renderSkorBadge(skor)}`}>{skor}</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 break-words">
                {debitur.id} · Terdaftar {formatTanggalID(debitur.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Chat WA
            </a>
            <button
              type="button"
              onClick={() => openEditModal(debitur)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profil
            </button>
            <button
              type="button"
              onClick={() => onCreateLoanForDebitur(debitur.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Pinjaman
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-gradient-to-b from-violet-50/50 to-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 pb-2.5 border-b border-slate-200/80 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center">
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

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Riwayat Pinjaman ({loans.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pokok aktif saat ini:{' '}
                    <span className="font-mono-tabular font-semibold text-indigo-700">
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Data Debitur (CRM)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola profil nasabah, pemeringkatan skor kredit otomatis, dan riwayat pinjaman.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Tambah Debitur
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Cari debitur"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIK, nomor WA, atau usaha..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <label htmlFor="filter-skor" className="text-xs font-medium text-slate-500 shrink-0">
            Skor Kredit:
          </label>
          <select
            id="filter-skor"
            value={filterSkor}
            onChange={(e) => setFilterSkor(e.target.value as 'semua' | SkorKredit)}
            className="flex-1 sm:flex-none min-w-0 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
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

                <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-500 block">WhatsApp</span>
                    <span className="font-mono-tabular font-medium text-slate-900 mt-0.5 block truncate">
                      {debitur.noWa}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-400 block truncate">
                      NIK: {debitur.nik || '-'}
                    </span>
                  </div>
                  <div className="text-right min-w-0">
                    <span className="text-slate-500 block">Pinjaman Aktif</span>
                    <span className="font-mono-tabular font-bold text-slate-900 mt-0.5 block">
                      {formatRupiah(totalPokokAktif)}
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      {loans.length} total pinjaman
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectDebitur(debitur.id)}
                    aria-label={`Lihat profil ${debitur.nama}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(debitur)}
                    aria-label={`Edit ${debitur.nama}`}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(debitur)}
                    aria-label={`Hapus ${debitur.nama}`}
                    className="p-1.5 rounded-lg text-slate-500 bg-white border border-slate-200 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200"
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
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">Nama & Pekerjaan</th>
                  <th className="py-3 px-4">No. WhatsApp / NIK</th>
                  <th className="py-3 px-4">Skor Kredit</th>
                  <th className="py-3 px-4 text-right">Pinjaman Aktif</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredList.map(({ debitur, loans, skor, totalPokokAktif }) => (
                  <tr key={debitur.id} className="hover:bg-indigo-50/35 transition-colors">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectDebitur(debitur.id)}
                        className="flex items-center gap-3 text-left group"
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
                        <span>
                          <span className="block font-semibold text-slate-900 group-hover:text-indigo-600">
                            {debitur.nama}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {debitur.pekerjaan || 'Pekerjaan belum diisi'} · {debitur.id}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono-tabular text-slate-900">{debitur.noWa}</div>
                      <div className="text-xs font-mono-tabular text-slate-400">
                        NIK: {debitur.nik || '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`text-xs ${renderSkorBadge(skor)}`}>{skor}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-mono-tabular font-semibold text-slate-900">
                        {formatRupiah(totalPokokAktif)}
                      </div>
                      <div className="text-xs text-slate-400">
                        {loans.length} total pinjaman
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectDebitur(debitur.id)}
                          aria-label={`Lihat profil ${debitur.nama}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(debitur)}
                          aria-label={`Edit ${debitur.nama}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(debitur)}
                          aria-label={`Hapus ${debitur.nama}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="debitur-modal-title"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 id="debitur-modal-title" className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Data Debitur' : 'Tambah Debitur Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal debitur"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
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
