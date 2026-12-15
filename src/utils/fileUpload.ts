const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB before client-side compression
const MAX_PDF_BYTES = 1.5 * 1024 * 1024; // 1.5 MB for PDF storage in localStorage/D1

export function validateProofFileMetadata(
  mimeType: string,
  sizeBytes: number
): { ok: true; kind: 'image' | 'pdf' } | { ok: false; error: string } {
  const normalized = mimeType.toLowerCase();

  if (ALLOWED_IMAGE_TYPES.has(normalized)) {
    if (sizeBytes > MAX_RAW_IMAGE_BYTES) {
      return {
        ok: false,
        error: 'Ukuran gambar maksimal 10 MB sebelum kompresi.',
      };
    }
    return { ok: true, kind: 'image' };
  }

  if (normalized === 'application/pdf') {
    if (sizeBytes > MAX_PDF_BYTES) {
      return {
        ok: false,
        error: 'Ukuran file PDF maksimal 1,5 MB agar aman disimpan.',
      };
    }
    return { ok: true, kind: 'pdf' };
  }

  return {
    ok: false,
    error: 'Format tidak didukung. Unggah foto (JPG, PNG, WebP) atau PDF.',
  };
}

export function isPdfDataUrl(dataUrl: string | null | undefined): boolean {
  return Boolean(dataUrl && dataUrl.startsWith('data:application/pdf'));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file bukti pembayaran.'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(rawDataUrl: string, maxDim = 1080, quality = 0.78): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function processPaymentProofFile(
  file: File
): Promise<{ dataUrl: string; fileName: string }> {
  const validation = validateProofFileMetadata(file.type, file.size);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (validation.kind === 'image') {
    const compressed = await compressImageDataUrl(rawDataUrl);
    return {
      dataUrl: compressed,
      fileName: file.name,
    };
  }

  return {
    dataUrl: rawDataUrl,
    fileName: file.name,
  };
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
