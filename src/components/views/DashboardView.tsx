import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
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
  const totalPinjamanDonut = metrics.statusPinjamanDonut.reduce((acc, cur) => acc + cur.value, 0);

  const kpiCards = [
    {
      label: 'Saldo Kas Tersedia',
      value: formatRupiah(metrics.saldoKasTersedia),
      sub: 'Likuiditas modal operasional',
      icon: Wallet,
      cardClass:
        'col-span-2 lg:col-span-1 bg-gradient-to-br from-[#0068E1] via-[#0058CC] to-[#0071B8] text-white shadow-[0_10px_26px_rgba(0,104,225,0.28)]',
      isHeroMobile: true,
    },
    {
      label: 'Total Pokok Beredar',
      value: formatRupiah(metrics.totalPokokBeredar),
      sub: 'Pokok aktif di tangan debitur',
      icon: Banknote,
      cardClass:
        'bg-gradient-to-br from-[#4F46E5] via-[#5856D6] to-[#7E22CE] text-white shadow-[0_10px_24px_rgba(88,86,214,0.25)]',
      isHeroMobile: false,
    },
    {
      label: 'Estimasi Piutang',
      value: formatRupiah(metrics.estimasiPiutang),
      sub: 'Sisa pokok + bunga + denda',
      icon: Receipt,
      cardClass:
        'bg-gradient-to-br from-[#026AA2] via-[#0071A4] to-[#0E7490] text-white shadow-[0_10px_24px_rgba(0,113,164,0.24)]',
      isHeroMobile: false,
    },
    {
      label: 'Profit Terealisasi',
      value: formatRupiah(metrics.profitTerealisasi),
      sub: 'Bunga, admin & denda masuk',
      icon: TrendingUp,
      cardClass:
        'bg-gradient-to-br from-[#1B7A37] via-[#15803D] to-[#0F766E] text-white shadow-[0_10px_24px_rgba(27,122,55,0.25)]',
      isHeroMobile: false,
    },
    {
      label: 'Rasio Menunggak',
      value: `${metrics.rasioMenunggak}%`,
      sub: `${metrics.jumlahTagihanKritis} tagihan kritis aktif`,
      icon: AlertTriangle,
      cardClass:
        metrics.rasioMenunggak > 20
          ? 'bg-gradient-to-br from-[#D70015] via-[#DC2626] to-[#BE123C] text-white shadow-[0_10px_24px_rgba(215,0,21,0.25)]'
          : 'bg-gradient-to-br from-[#C93400] via-[#C2410C] to-[#B45309] text-white shadow-[0_10px_24px_rgba(201,52,0,0.24)]',
      isHeroMobile: false,
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[28px] font-extrabold text-[#1C1C1E] tracking-tight leading-tight">
            Ringkasan Portofolio & Arus Kas
          </h1>
          <p className="text-xs sm:text-sm text-[#636366] mt-1">
            Pantau likuiditas kas, piutang beredar, dan tagihan jatuh tempo secara real-time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={onGoToReminder}
            className="flex-1 sm:flex-none px-4 py-2.5 text-xs font-semibold text-[#C93400] bg-white/90 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.05),0_0_0_1px_rgba(0,0,0,0.05)] hover:bg-white whitespace-nowrap text-center ios-btn-press"
          >
            Cek Jatuh Tempo
          </button>
          <button
            type="button"
            onClick={onGoToNewLoan}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-[0_4px_14px_rgba(0,98,214,0.3)] hover:opacity-95 whitespace-nowrap ios-btn-press"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Buat Pinjaman Baru
          </button>
        </div>
      </div>

      {/* 5 Apple Wallet-Style Vibrant KPI Cards */}
      <section aria-label="Indikator Kinerja Utama" className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`ios-wallet-sheen rounded-[22px] p-4 flex flex-col justify-between min-w-0 ${kpi.cardClass}`}
            >
              <div className="relative z-10 flex items-start justify-between gap-2">
                <p className="text-[11.5px] sm:text-xs font-semibold text-white/90 leading-snug">
                  {kpi.label}
                </p>
                <div className="w-8 h-8 rounded-[10px] bg-white/20 backdrop-blur-xs text-white flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p
                className={`relative z-10 font-bold font-mono-tabular text-white tracking-tight mt-3 truncate ${
                  kpi.isHeroMobile
                    ? 'text-[22px] sm:text-xl xl:text-[20px]'
                    : 'text-[15px] sm:text-lg xl:text-[20px]'
                }`}
              >
                {kpi.value}
              </p>
              <p className="relative z-10 text-[11px] sm:text-[11.5px] text-white/85 mt-1.5 leading-snug line-clamp-1">
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Bar Chart Arus Kas Bulanan */}
        <section className="lg:col-span-2 min-w-0 ios-card-solid p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#34C759] to-[#00C7BE] text-white shadow-sm shadow-[#34C759]/25 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] sm:text-base font-bold text-[#1C1C1E]">Arus Kas Bulanan</h2>
                <p className="text-xs text-[#636366] truncate sm:whitespace-normal">
                  Perbandingan dana masuk (angsuran & modal) terhadap dana keluar (pencairan & biaya)
                </p>
              </div>
            </div>
          </div>

          <div className="h-60 sm:h-72 w-full min-w-0">
            {metrics.arusKasBulanan.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#8E8E93]">
                Belum ada transaksi kas tercatat.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.arusKasBulanan}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  barGap={8}
                >
                  <defs>
                    <linearGradient id="iosGradMasuk" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34C759" />
                      <stop offset="100%" stopColor="#00C7BE" />
                    </linearGradient>
                    <linearGradient id="iosGradKeluar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0A84FF" />
                      <stop offset="100%" stopColor="#5856D6" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(60,60,67,0.09)" vertical={false} />
                  <XAxis
                    dataKey="bulan"
                    tick={{ fill: '#636366', fontSize: 12, fontWeight: 500 }}
                    axisLine={{ stroke: 'rgba(60,60,67,0.12)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      v >= 1000000 ? `${(v / 1000000).toFixed(0)}jt` : `${(v / 1000).toFixed(0)}rb`
                    }
                    tick={{ fill: '#636366', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(0, 122, 255, 0.05)', radius: 8 }}
                    formatter={(value: unknown, name: unknown) => [
                      formatRupiah(Number(value ?? 0)),
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid rgba(0,0,0,0.06)',
                      boxShadow: '0 12px 32px rgba(15,23,42,0.12)',
                      fontSize: '12px',
                      fontWeight: 600,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} iconType="circle" />
                  <Bar
                    dataKey="masuk"
                    name="Kas Masuk"
                    fill="url(#iosGradMasuk)"
                    radius={[8, 8, 3, 3]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="keluar"
                    name="Kas Keluar"
                    fill="url(#iosGradKeluar)"
                    radius={[8, 8, 3, 3]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Donut Chart Status Pinjaman */}
        <section className="min-w-0 ios-card-solid p-4 sm:p-5 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#AF52DE] to-[#5856D6] text-white shadow-sm shadow-[#AF52DE]/25 flex items-center justify-center shrink-0">
              <PieChartIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] sm:text-base font-bold text-[#1C1C1E]">Status Pinjaman</h2>
              <p className="text-xs text-[#636366]">Distribusi kesehatan kredit aktif</p>
            </div>
          </div>

          <div className="h-56 w-full my-auto relative">
            {metrics.statusPinjamanDonut.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#8E8E93]">
                Belum ada data pinjaman.
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%" minHeight={224}>
                  <PieChart>
                    <Pie
                      data={metrics.statusPinjamanDonut}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={4}
                      cornerRadius={8}
                      stroke="none"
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
                      contentStyle={{
                        borderRadius: '14px',
                        border: '1px solid rgba(0,0,0,0.06)',
                        boxShadow: '0 10px 26px rgba(15,23,42,0.12)',
                        fontSize: '12px',
                        fontWeight: 600,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold font-mono-tabular text-[#1C1C1E] leading-none">
                    {totalPinjamanDonut}
                  </span>
                  <span className="text-[11px] font-medium text-[#636366] mt-1">Pinjaman</span>
                </div>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-black/[0.06] space-y-2">
            {metrics.statusPinjamanDonut.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-[#3A3A3C] font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono-tabular font-bold text-[#1C1C1E]">
                  {item.value} Pinjaman
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Daftar 5 Tagihan Paling Mendesak */}
      <section className="ios-card-solid overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-black/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#FF9500] to-[#FF3B30] text-white shadow-sm shadow-[#FF3B30]/25 flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-base font-bold text-[#1C1C1E]">
                5 Tagihan Paling Mendesak
              </h2>
              <p className="text-xs text-[#636366]">
                Diurutkan berdasarkan keterlambatan dan tanggal jatuh tempo terdekat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToReminder}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0062D6] hover:text-[#0040DD] whitespace-nowrap self-start sm:self-auto"
          >
            Buka Kalender Reminder
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {top5Urgent.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#636366]">
            Seluruh angsuran sudah lunas atau belum ada tagihan jatuh tempo.
          </div>
        ) : (
          <>
            {/* Mobile Grouped List */}
            <div className="md:hidden divide-y divide-black/[0.06]">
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
                        <div className="font-bold text-sm text-[#1C1C1E] group-hover:text-[#0062D6] truncate">
                          {item.debitur?.nama ?? 'Debitur'}
                        </div>
                        <div className="text-xs text-[#636366] mt-0.5">
                          <span className="font-mono-tabular">{item.pinjaman.id}</span> · Ke-
                          {item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor} ·{' '}
                          {formatTanggalID(item.cicilan.tanggalJatuhTempo)}
                        </div>
                      </button>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-mono-tabular font-bold text-[#1C1C1E] block">
                          {formatRupiah(item.sisaTagihan)}
                        </span>
                        {item.kategori === 'menunggak' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D70015]">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            Telat {item.hariTelat} Hari
                          </span>
                        ) : item.kategori === 'hari_ini' ? (
                          <span className="text-[11px] font-semibold text-[#C93400]">Hari Ini</span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#0062D6]">
                            H-{item.selisihHari}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.dendaBerjalan > 0 && (
                      <p className="text-[11.5px] font-mono-tabular text-[#D70015] font-semibold">
                        Termasuk denda {formatRupiah(item.dendaBerjalan)}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onTagihWa(item.cicilan.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1B7A37] bg-[#34C759]/14 rounded-[12px] hover:bg-[#34C759]/22 ios-btn-press"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Tagih WA
                      </a>
                      <button
                        type="button"
                        onClick={() => onCatatBayar(item)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0062D6] rounded-[12px] hover:bg-[#0051B3] shadow-xs ios-btn-press"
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
                  <tr className="border-b border-black/[0.06] bg-[#F2F2F7]/55 text-xs font-semibold text-[#636366]">
                    <th className="py-3 px-5">Debitur & Pinjaman</th>
                    <th className="py-3 px-4">Jatuh Tempo</th>
                    <th className="py-3 px-4">Status Waktu</th>
                    <th className="py-3 px-4 text-right">Denda Berjalan</th>
                    <th className="py-3 px-4 text-right">Sisa Tagihan</th>
                    <th className="py-3 px-5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] text-sm">
                  {top5Urgent.map((item) => {
                    const waUrl = buildWaLink(
                      item.debitur?.noWa ?? '',
                      buatPesanWaTagihan(item, pengaturan)
                    );
                    return (
                      <tr key={item.cicilan.id} className="hover:bg-[#007AFF]/[0.03] transition-colors">
                        <td className="py-3.5 px-5">
                          <button
                            type="button"
                            onClick={() => onOpenPinjamanDetail(item.pinjaman.id)}
                            className="text-left group"
                          >
                            <div className="font-semibold text-[#1C1C1E] group-hover:text-[#0062D6]">
                              {item.debitur?.nama ?? 'Debitur'}
                            </div>
                            <div className="text-xs text-[#636366]">
                              <span className="font-mono-tabular">{item.pinjaman.id}</span> · Cicilan ke-
                              {item.cicilan.cicilanKe}/{item.pinjaman.jumlahTenor}
                            </div>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-[#3A3A3C] whitespace-nowrap">
                          {formatTanggalID(item.cicilan.tanggalJatuhTempo)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {item.kategori === 'menunggak' ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D70015]">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Menunggak {item.hariTelat} Hari
                            </span>
                          ) : item.kategori === 'hari_ini' ? (
                            <span className="text-xs font-semibold text-[#C93400]">
                              Jatuh Tempo Hari Ini
                            </span>
                          ) : item.kategori === 'segera' ? (
                            <span className="text-xs font-semibold text-[#0062D6]">
                              H-{item.selisihHari}
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-[#636366]">
                              H-{item.selisihHari}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-[#636366] whitespace-nowrap">
                          {item.dendaBerjalan > 0 ? (
                            <span className="text-[#D70015] font-semibold">
                              {formatRupiah(item.dendaBerjalan)}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#1C1C1E] whitespace-nowrap">
                          {formatRupiah(item.sisaTagihan)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onTagihWa(item.cicilan.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1B7A37] bg-[#34C759]/14 rounded-full hover:bg-[#34C759]/22 ios-btn-press"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Tagih WA
                            </a>
                            <button
                              type="button"
                              onClick={() => onCatatBayar(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0062D6] rounded-full hover:bg-[#0051B3] shadow-xs ios-btn-press"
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
