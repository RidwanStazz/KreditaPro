export type DebiturStatus = 'aktif' | 'blacklist';

export interface Debitur {
  id: string;
  nama: string;
  noWa: string;
  nik: string;
  alamat: string;
  pekerjaan: string;
  kontakDarurat: string;
  catatan: string;
  status: DebiturStatus;
  createdAt: string;
}

export type SkemaTenor = 'harian' | 'mingguan' | 'bulanan' | 'sekali_bayar' | 'custom';
export type MetodeBunga = 'flat_persen' | 'menurun_persen' | 'nominal_rp';
export type DendaTipe = 'nominal' | 'persen';
export type BiayaAdminTipe = 'potong_cair' | 'tambah_tagihan';
export type PinjamanStatus = 'aktif' | 'lunas' | 'macet';

export interface Agunan {
  jenis: string;
  deskripsi: string;
  nilai: number;
  status: 'ditahan' | 'dikembalikan' | 'disita';
}

export interface Pinjaman {
  id: string;
  debiturId: string;
  tanggalPinjam: string;
  pokok: number;
  skemaTenor: SkemaTenor;
  jumlahTenor: number;
  intervalHari?: number;
  metodeBunga: MetodeBunga;
  nilaiBunga: number;
  biayaAdmin: number;
  biayaAdminTipe?: BiayaAdminTipe;
  dendaTipe: DendaTipe;
  dendaNilai: number;
  gracePeriod: number;
  agunan: Agunan | null;
  status: PinjamanStatus;
  createdAt: string;
}

export type CicilanStatus = 'belum_bayar' | 'sebagian' | 'lunas';

export interface Cicilan {
  id: string;
  pinjamanId: string;
  cicilanKe: number;
  tanggalJatuhTempo: string;
  pokok: number;
  bunga: number;
  denda: number;
  jumlahDibayar: number;
  tanggalBayar: string | null;
  status: CicilanStatus;
  terakhirDiingatkan: string | null;
  catatan: string;
  buktiBayar?: string | null;
  buktiBayarNama?: string | null;
}

export type MutasiTipe = 'masuk' | 'keluar';

export interface MutasiKas {
  id: string;
  tanggal: string;
  tipe: MutasiTipe;
  kategori: string;
  nominal: number;
  keterangan: string;
  referensiId: string | null;
}

export interface Pengaturan {
  namaUsaha: string;
  namaPenandatangan?: string;
  nikPenandatangan?: string;
  jabatanPenandatangan?: string;
  alamatUsaha: string;
  rekeningPembayaran: string;
  dendaDefault: number;
  gracePeriodDefault: number;
  templateWaH3: string;
  templateWaH0: string;
  templateWaTelat: string;
  pinAktif: boolean;
  pinKode: string;
}

export interface AppState {
  debitur: Debitur[];
  pinjaman: Pinjaman[];
  cicilan: Cicilan[];
  mutasiKas: MutasiKas[];
  pengaturan: Pengaturan;
}

export interface CloudConfig {
  apiBaseUrl: string;
  apiSecretKey: string;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export type NavTab =
  | 'dashboard'
  | 'reminder'
  | 'debitur'
  | 'pinjaman'
  | 'kas'
  | 'laporan';

export type SkorKredit =
  | 'Grade A - Lancar'
  | 'Grade B - Pernah Telat'
  | 'Grade C - Menunggak'
  | 'Blacklist';

export type KategoriReminder =
  | 'menunggak'
  | 'hari_ini'
  | 'segera'
  | 'minggu_ini'
  | 'mendatang'
  | 'lunas';

export interface CicilanTerkalkulasi {
  cicilan: Cicilan;
  pinjaman: Pinjaman;
  debitur: Debitur | undefined;
  selisihHari: number; // < 0 means overdue by |selisihHari| days, 0 means today, > 0 means due in N days
  hariTelat: number;
  dendaBerjalan: number;
  totalTagihan: number; // pokok + bunga + dendaBerjalan
  sisaTagihan: number; // max(0, totalTagihan - jumlahDibayar)
  kategori: KategoriReminder;
}
