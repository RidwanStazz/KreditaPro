import { createSeedData, DEFAULT_PENGATURAN } from '../data/seed';
import type { AppState, CloudConfig } from '../types';
import { escapeCsvCell } from './format';

const APP_STATE_KEY = 'kreditapro_app_state_v1';
const CLOUD_CONFIG_KEY = 'kredita_cloud_config_v1';

export function isValidAppState(data: unknown): data is AppState {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    Array.isArray(obj.debitur) &&
    Array.isArray(obj.pinjaman) &&
    Array.isArray(obj.cicilan) &&
    Array.isArray(obj.mutasiKas) &&
    typeof obj.pengaturan === 'object' &&
    obj.pengaturan !== null
  );
}

export function loadLocalState(): AppState {
  try {
    const raw = localStorage.getItem(APP_STATE_KEY);
    if (!raw) {
      const seed = createSeedData();
      saveLocalState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (isValidAppState(parsed)) {
      return {
        ...parsed,
        pengaturan: {
          ...DEFAULT_PENGATURAN,
          ...parsed.pengaturan,
        },
      };
    }
  } catch {
    // Fallback to seed on corrupted storage
  }
  const seed = createSeedData();
  saveLocalState(seed);
  return seed;
}

export function saveLocalState(state: AppState): void {
  try {
    localStorage.setItem(APP_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadCloudConfig(): CloudConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiBaseUrl: typeof parsed.apiBaseUrl === 'string' ? parsed.apiBaseUrl : '',
        apiSecretKey: typeof parsed.apiSecretKey === 'string' ? parsed.apiSecretKey : '',
      };
    }
  } catch {
    // ignore
  }
  return { apiBaseUrl: '', apiSecretKey: '' };
}

export function saveCloudConfig(config: CloudConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
}

export async function testCloudConnection(
  config: CloudConfig
): Promise<{ ok: boolean; message: string }> {
  const base = normalizeBaseUrl(config.apiBaseUrl);
  const url = `${base}/api/health`;
  try {
    const headers: Record<string, string> = {};
    if (config.apiSecretKey.trim()) {
      headers['Authorization'] = `Bearer ${config.apiSecretKey.trim()}`;
    }
    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) {
      return { ok: false, message: `Server merespons status ${res.status}` };
    }
    return { ok: true, message: 'Koneksi Cloudflare D1 berhasil terhubung' };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Gagal menghubungi ${url}: ${err.message}`
          : 'Gagal menghubungi endpoint',
    };
  }
}

export async function pullCloudState(
  config: CloudConfig
): Promise<{ ok: boolean; data?: AppState; message: string }> {
  const base = normalizeBaseUrl(config.apiBaseUrl);
  const url = `${base}/api/sync`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${config.apiSecretKey.trim()}`,
      },
    });
    if (!res.ok) {
      return { ok: false, message: `Pull gagal (HTTP ${res.status})` };
    }
    const json = await res.json();
    const payload = json?.data ?? json;
    if (!isValidAppState(payload)) {
      return { ok: false, message: 'Format data cloud tidak sesuai kontrak JSON' };
    }
    return { ok: true, data: payload, message: 'Data berhasil ditarik dari Cloudflare D1' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menarik data cloud',
    };
  }
}

export async function pushCloudState(
  config: CloudConfig,
  state: AppState
): Promise<{ ok: boolean; message: string }> {
  const base = normalizeBaseUrl(config.apiBaseUrl);
  const url = `${base}/api/sync`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiSecretKey.trim()}`,
      },
      body: JSON.stringify(state),
    });
    if (!res.ok) {
      return { ok: false, message: `Push gagal (HTTP ${res.status})` };
    }
    return { ok: true, message: 'Data berhasil dikirim ke Cloudflare D1' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal mengirim data ke cloud',
    };
  }
}

export function buildBackupJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function buildLaporanCsv(state: AppState): string {
  const debiturMap = new Map(state.debitur.map((d) => [d.id, d]));
  const pinjamanMap = new Map(state.pinjaman.map((p) => [p.id, p]));

  const headers = [
    'ID Pinjaman',
    'Nama Debitur',
    'No WhatsApp',
    'Tanggal Pinjam',
    'Pokok Pinjaman',
    'Cicilan Ke',
    'Jatuh Tempo',
    'Pokok Cicilan',
    'Bunga Cicilan',
    'Denda',
    'Jumlah Dibayar',
    'Tanggal Bayar',
    'Status Cicilan',
  ];

  const rows = state.cicilan.map((c) => {
    const p = pinjamanMap.get(c.pinjamanId);
    const d = p ? debiturMap.get(p.debiturId) : undefined;
    return [
      c.pinjamanId,
      d?.nama ?? '-',
      d?.noWa ?? '-',
      p?.tanggalPinjam ?? '-',
      p?.pokok ?? 0,
      c.cicilanKe,
      c.tanggalJatuhTempo,
      c.pokok,
      c.bunga,
      c.denda,
      c.jumlahDibayar,
      c.tanggalBayar ?? '-',
      c.status,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
