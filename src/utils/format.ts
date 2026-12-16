const BULAN_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const BULAN_ID_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatRupiah(nilai: number, withPrefix = true): string {
  const rounded = Math.round(Number.isFinite(nilai) ? nilai : 0);
  const abs = Math.abs(rounded);
  const formatted = abs.toLocaleString('id-ID');
  const sign = rounded < 0 ? '-' : '';
  return withPrefix ? `${sign}Rp ${formatted}` : `${sign}${formatted}`;
}

export function formatInputRibuan(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export function parseInputRibuan(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return 0;
  return Number(digits);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODateLocal(dateStr: string): Date {
  const clean = dateStr.slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function toISODateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const dt = parseISODateLocal(dateStr);
  dt.setDate(dt.getDate() + days);
  return toISODateLocal(dt);
}

export function addMonthsISO(dateStr: string, months: number): string {
  const dt = parseISODateLocal(dateStr);
  const originalDay = dt.getDate();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + months);
  const maxDaysInMonth = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  dt.setDate(Math.min(originalDay, maxDaysInMonth));
  return toISODateLocal(dt);
}

export function diffDaysISO(fromStr: string, toStr: string): number {
  const a = parseISODateLocal(fromStr);
  const b = parseISODateLocal(toStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / msPerDay);
}

export function formatTanggalID(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return dateStr;
  const [y, m, d] = parts;
  const bulan = BULAN_ID[m - 1] ?? '';
  return `${String(d).padStart(2, '0')} ${bulan} ${y}`;
}

export function formatTanggalWaktuID(isoStr: string | null | undefined): string {
  if (!isoStr) return '-';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return formatTanggalID(isoStr);
  const d = String(dt.getDate()).padStart(2, '0');
  const m = BULAN_ID[dt.getMonth()] ?? '';
  const y = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y}, ${hh}:${mm}`;
}

export function formatBulanTahunID(year: number, monthIndex0: number): string {
  return `${BULAN_ID_PANJANG[monthIndex0] ?? ''} ${year}`;
}

export function formatBulanPendekID(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  return `${BULAN_ID[m - 1] ?? m} ${String(y).slice(-2)}`;
}

export function normalizeWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWaLink(phone: string, message: string): string {
  const normalized = normalizeWaPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function escapeCsvCell(val: string | number | null | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const time = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${time}${rand}`;
}

export function buildReceiptPdfTitle(params: {
  namaDebitur: string;
  cicilanKe: number;
  isPelunasanPinjaman?: boolean;
}): string {
  const safeName =
    params.namaDebitur
      .replace(/[/\\:*?"<>|\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Debitur';
  if (params.isPelunasanPinjaman) {
    return `${safeName} - Pelunasan Lunas`;
  }
  return `${safeName} - Cicilan ke-${params.cicilanKe}`;
}

export function isValidISODate(value: string | null | undefined): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function formatSkemaTenorLabel(
  pinjaman: {
    skemaTenor: 'harian' | 'mingguan' | 'bulanan' | 'sekali_bayar' | 'custom';
    jumlahTenor: number;
    tanggalPinjam: string;
    intervalHari?: number;
  },
  tanggalJatuhTempo?: string | null
): string {
  if (pinjaman.skemaTenor === 'sekali_bayar') {
    if (tanggalJatuhTempo && isValidISODate(tanggalJatuhTempo) && isValidISODate(pinjaman.tanggalPinjam)) {
      const hari = diffDaysISO(pinjaman.tanggalPinjam, tanggalJatuhTempo);
      if (hari === 0) return 'Sekali Bayar (Hari sama)';
      if (hari > 0) return `Sekali Bayar (${hari} hari)`;
    }
    if (pinjaman.intervalHari && pinjaman.intervalHari > 0) {
      return `Sekali Bayar (${pinjaman.intervalHari} hari)`;
    }
    return 'Sekali Bayar';
  }
  if (pinjaman.skemaTenor === 'custom') {
    if (pinjaman.intervalHari && pinjaman.intervalHari > 0) {
      return `${pinjaman.jumlahTenor}x per ${pinjaman.intervalHari} hari`;
    }
    return `${pinjaman.jumlahTenor}x Custom`;
  }
  const labelMap: Record<'bulanan' | 'mingguan' | 'harian', string> = {
    bulanan: 'Bulanan',
    mingguan: 'Mingguan',
    harian: 'Harian',
  };
  return `${pinjaman.jumlahTenor}x ${labelMap[pinjaman.skemaTenor]}`;
}

export function buildContractPdfTitle(params: {
  namaDebitur: string;
  idPinjaman: string;
  isDraft?: boolean;
}): string {
  const safeName =
    params.namaDebitur
      .replace(/[/\\:*?"<>|\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Debitur';
  if (params.isDraft) {
    return `Draf Kontrak - ${safeName}`;
  }
  const safeId =
    params.idPinjaman
      .replace(/[/\\:*?"<>|\r\n]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim() || 'Pinjaman';
  return `Kontrak - ${safeName} - ${safeId}`;
}

export function formatMetodeBungaLabel(
  metodeBunga: 'flat_persen' | 'menurun_persen' | 'nominal_rp',
  nilaiBunga: number,
  isSekaliBayar = false
): string {
  const suffix = isSekaliBayar ? '' : ' / tenor';
  if (metodeBunga === 'nominal_rp') {
    return `${formatRupiah(nilaiBunga)} tetap${suffix}`;
  }
  if (metodeBunga === 'menurun_persen') {
    return `${nilaiBunga}% menurun${suffix}`;
  }
  return `${nilaiBunga}% flat${suffix}`;
}

export function formatDendaLabel(
  dendaTipe: 'nominal' | 'persen',
  dendaNilai: number,
  gracePeriod: number
): string {
  const nominalText = dendaTipe === 'nominal' ? formatRupiah(dendaNilai) : `${dendaNilai}%`;
  const grace = Math.max(0, Math.round(gracePeriod || 0));
  return `${nominalText} / hari (masa tenggang ${grace} hari)`;
}
