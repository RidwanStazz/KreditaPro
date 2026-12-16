import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CreditCard,
  MessageCircle,
  PieChart as PieChartIcon,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CicilanTerkalkulasi, Pengaturan } from '../../types';
import { buatPesanWaTagihan, type DashboardMetrics } from '../../utils/finance';
import { buildWaLink, formatRupiah, formatTanggalID } from '../../utils/format';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  urgentCicilan: CicilanTerkalkulasi[];
  pengaturan: Pengaturan;
  onTagihWa: (cicilanId: string) => void;
  onCatatBayar: (item: CicilanTerkalkulasi) => void;
  onOpenPinjamanDetail: (pinjamanId: string) => void;
  onGoToReminder: () => void;
  onGoToNewLoan: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metrics,
  urgentCicilan,
  pengaturan,
  onTagihWa,
  onCatatBayar,
  onOpenPinjamanDetail,
  onGoToReminder,
  onGoToNewLoan,
}) => {
  const top5Urgent = urgentCicilan.slice(0, 5);

  const kpiCards = [
    {
      label: 'Saldo Kas Tersedia',
      value: formatRupiah(metrics.saldoKasTersedia),
      sub: 'Likuiditas modal operasional',
      icon: Wallet,
      cardClass: 'bg-gradient-to-br from-white to-sky-50/90 border-sky-200',
      iconBoxClass: 'bg-sky-100 text-sky-700',
      valueClass: 'text-sky-900',
    },
    {
      label: 'Total Pokok Beredar',
      value: formatRupiah(metrics.totalPokokBeredar),
      sub: 'Pokok aktif di tangan debitur',
      icon: Banknote,
      cardClass: 'bg-gradient-to-br from-white to-indigo-50/90 border-indigo-200',
      iconBoxClass: 'bg-indigo-100 text-indigo-700',
      valueClass: 'text-indigo-800',
    },
    {
      label: 'Estimasi Piutang',
      value: formatRupiah(metrics.estimasiPiutang),
      sub: 'Sisa pokok + bunga + denda',
      icon: Receipt,
      cardClass: 'bg-gradient-to-br from-white to-violet-50/90 border-violet-200',
      iconBoxClass: 'bg-violet-100 text-violet-700',
      valueClass: 'text-violet-900',
    },
    {
      label: 'Profit Terealisasi',
      value: formatRupiah(metrics.profitTerealisasi),
      sub: 'Bunga, admin & denda masuk',
      icon: TrendingUp,
      cardClass: 'bg-gradient-to-br from-white to-emerald-50/90 border-emerald-200',
      iconBoxClass: 'bg-emerald-100 text-emerald-700',
      valueClass: 'text-emerald-700',
    },
    {
      label: 'Rasio Menunggak',
      value: `${metrics.rasioMenunggak}%`,
      sub: `${metrics.jumlahTagihanKritis} tagihan kritis aktif`,
      icon: AlertTriangle,
      cardClass:
        metrics.rasioMenunggak > 20
          ? 'bg-gradient-to-br from-white to-rose-50/90 border-rose-200'
          : 'bg-gradient-to-br from-white to-amber-50/90 border-amber-200',
      iconBoxClass:
        metrics.rasioMenunggak > 20
          ? 'bg-rose-100 text-rose-700'
          : 'bg-amber-100 text-amber-700',
      valueClass: metrics.rasioMenunggak > 20 ? 'text-rose-700' : 'text-amber-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Ringkasan Portofolio & Arus Kas
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pantau likuiditas kas, piutang beredar, dan tagihan jatuh tempo secara real-time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={onGoToReminder}
            className="flex-1 sm:flex-none px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap text-center"
          >
            Cek Jatuh Tempo
          </button>
          <button
            type="button"
            onClick={onGoToNewLoan}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Buat Pinjaman Baru
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <section aria-label="Indikator Kinerja Utama" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`border rounded-xl p-4 flex flex-col justify-between ${kpi.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600">{kpi.label}</p>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${kpi.iconBoxClass}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className={`text-lg sm:text-xl font-bold font-mono-tabular mt-2.5 ${kpi.valueClass}`}>
                {kpi.value}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">{kpi.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart Arus Kas Bulanan */}
        <section className="lg:col-span-2 min-w-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900">Arus Kas Bulanan</h2>
                <p className="text-xs text-slate-500">
                  Perbandingan dana masuk (angsuran & modal) terhadap dana keluar (pencairan & biaya)
                </p>
              </div>
            </div>
          </div>

          <div className="h-60 sm:h-72 w-full min-w-0">
            {metrics.arusKasBulanan.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Belum ada transaksi kas tercatat.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.arusKasBulanan}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="bulan"
                    tick={{ fill: '#64748b', fontSize: 12 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      v >= 1000000 ? `${(v / 1000000).toFixed(0)}jt` : `${(v / 1000).toFixed(0)}rb`
                    }
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatRupiah(Number(value ?? 0)),
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="masuk"
                    name="Kas Masuk"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="keluar"
                    name="Kas Keluar"
                    fill="#6366f1"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Donut Chart Status Pinjaman */}
        <section className="min-w-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <PieChartIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Status Pinjaman</h2>
              <p className="text-xs text-slate-500">Distribusi kesehatan kredit aktif</p>
            </div>
          </div>

          <div className="h-56 w-full my-auto">
            {metrics.statusPinjamanDonut.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Belum ada data pinjaman.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minHeight={224}>
                <PieChart>
                  <Pie
                    data={metrics.statusPinjamanDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {metrics.statusPinjamanDonut.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${value} pinjaman`,
                      String(name),
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            {metrics.statusPinjamanDonut.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {item.value} Pinjaman
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Daftar 5 Tagihan Paling Mendesak */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              5 Tagihan Paling Mendesak
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Diurutkan berdasarkan keterlambatan dan tanggal jatuh tempo terdekat
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToReminder}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap self-start sm:self-auto"
          >
            Buka Kalender Reminder
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {top5Urgent.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Seluruh angsuran sudah lunas atau belum ada tagihan jatuh tempo.
          </div>
        ) : (
          <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {top5Urgent.map((item) => {
              const waUrl = buildWaLink(
                item.debitur?.noWa ?? '',
                buatPesanWaTagihan(item, pengaturan)
              );
              return (
                <div key={item.cicilan.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                      className="text-left group min-w-0"
                    >
                      <div className="font-semibold text-sm text-slate-900 group-hover:text-indigo-600 truncate">
                        {item.debitur?.nama ?? 'Debitur'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <span className="font-mono-tabular">{item.pinjaman.id}</span> · Ke-
                        {item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor}
                      </div>
                    </button>
                    <div className="shrink-0">
                      {item.kategori === 'menunggak' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          Telat {item.hariTelat} Hari
                        </span>
                      ) : item.kategori === 'hari_ini' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                          Hari Ini
                        </span>
                      ) : item.kategori === 'segera' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-[11px] font-semibold text-sky-700">
                          H-{item.selisihHari}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700">
                          H-{item.selisihHari}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Jatuh Tempo</span>
                      <span className="font-medium text-slate-800 mt-0.5 block">
                        {formatTanggalID(item.cicilan.tanggalJatuhTempo)}
                      </span>
                      {item.dendaBerjalan > 0 && (
                        <span className="text-[11px] font-mono-tabular text-rose-600 font-semibold mt-0.5 block">
                          Denda {formatRupiah(item.dendaBerjalan)}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Sisa Tagihan</span>
                      <span className="text-sm font-mono-tabular font-bold text-slate-900 mt-0.5 block">
                        {formatRupiah(item.sisaTagihan)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onTagihWa(item.cicilan.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Tagih WA
                    </a>
                    <button
                      type="button"
                      onClick={() => onCatatBayar(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      Bayar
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
                  <th className="py-3 px-4">Debitur & Pinjaman</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status Waktu</th>
                  <th className="py-3 px-4 text-right">Denda Berjalan</th>
                  <th className="py-3 px-4 text-right">Sisa Tagihan</th>
                  <th className="py-3 px-4 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {top5Urgent.map((item) => {
                  const waUrl = buildWaLink(
                    item.debitur?.noWa ?? '',
                    buatPesanWaTagihan(item, pengaturan)
                  );
                  return (
                    <tr key={item.cicilan.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 group-hover:text-indigo-600">
                            {item.debitur?.nama ?? 'Debitur'}
                          </div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono-tabular">{item.pinjaman.id}</span> · Cicilan ke-
                            {item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor}
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {formatTanggalID(item.cicilan.tanggalJatuhTempo)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {item.kategori === 'menunggak' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Menunggak {item.hariTelat} Hari
                          </span>
                        ) : item.kategori === 'hari_ini' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                            Jatuh Tempo Hari Ini
                          </span>
                        ) : item.kategori === 'segera' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-700">
                            H-{item.selisihHari}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
                            H-{item.selisihHari}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                        {item.dendaBerjalan > 0 ? (
                          <span className="text-rose-600 font-semibold">
                            {formatRupiah(item.dendaBerjalan)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                        {formatRupiah(item.sisaTagihan)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onTagihWa(item.cicilan.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Tagih WA
                          </a>
                          <button
                            type="button"
                            onClick={() => onCatatBayar(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Bayar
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
      </section>
    </div>
  );
};
