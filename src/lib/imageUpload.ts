// Image compression and upload utility for web and standalone Capacitor Android APKs.
// Compresses images client-side using Canvas, attempts server upload when available,
// and falls back safely to a compact Data URL so uploads always work offline/in-APK.

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface ProcessedImageResult {
  url: string;
  storedOnServer: boolean;
  byteSize: number;
}

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  maxDataUrlBytes?: number;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error('حدث خطأ أثناء قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('الملف المحدد ليس صورة صالحة.'));
    img.src = src;
  });
}

function renderToCompressedDataUrl(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  quality: number
): string {
  const naturalW = img.naturalWidth || img.width || maxWidth;
  const naturalH = img.naturalHeight || img.height || maxHeight;
  const scale = Math.min(1, maxWidth / Math.max(1, naturalW), maxHeight / Math.max(1, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة معالج ضغط الصور.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Prefer WebP for best quality-to-size ratio; fallback to JPEG if browser lacks WebP encoding
  const webpUrl = canvas.toDataURL('image/webp', quality);
  if (webpUrl.startsWith('data:image/webp')) {
    return webpUrl;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressImageFile(
  file: File,
  options: CompressOptions = {}
): Promise<string> {
  const maxWidth = options.maxWidth ?? 960;
  const maxHeight = options.maxHeight ?? 960;
  const initialQuality = options.quality ?? 0.8;
  const maxDataUrlBytes = options.maxDataUrlBytes ?? 180_000;

  if (!file.type.startsWith('image/') && !ALLOWED_IMAGE_MIMES.has(file.type)) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى قبل الضغط 15 ميجابايت).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(rawDataUrl);

  // Progressive compression pass to ensure Firestore document safety
  const attempts: { scaleFactor: number; quality: number }[] = [
    { scaleFactor: 1, quality: initialQuality },
    { scaleFactor: 0.85, quality: Math.min(0.7, initialQuality) },
    { scaleFactor: 0.68, quality: 0.58 },
    { scaleFactor: 0.52, quality: 0.48 },
  ];

  let bestUrl = rawDataUrl;
  for (const attempt of attempts) {
    const candidate = renderToCompressedDataUrl(
      img,
      Math.round(maxWidth * attempt.scaleFactor),
      Math.round(maxHeight * attempt.scaleFactor),
      attempt.quality
    );
    bestUrl = candidate;
    if (candidate.length <= maxDataUrlBytes) {
      return candidate;
    }
  }

  return bestUrl;
}

function canUseRelativeServerUpload(): boolean {
  if (API_BASE) return true;
  if (typeof window === 'undefined') return false;
  const { protocol, hostname } = window.location;
  // Capacitor WebView runs on https://localhost or capacitor://localhost with static dist/ only
  const isCapacitorRuntime =
    Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
    protocol === 'capacitor:' ||
    (protocol === 'https:' && hostname === 'localhost');
  return !isCapacitorRuntime;
}

async function tryUploadToServer(dataUrl: string, folder: string): Promise<string | null> {
  if (!canUseRelativeServerUpload()) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const endpoint = `${API_BASE}/api/upload-image`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, folder }),
      signal: controller.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return null;
    }
    const payload = (await res.json()) as { ok?: boolean; url?: string };
    if (payload.ok && typeof payload.url === 'string' && payload.url.trim()) {
      const url = payload.url.trim();
      return API_BASE && url.startsWith('/') ? `${API_BASE}${url}` : url;
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function processAndUploadImage(
  file: File,
  folder: 'products' | 'categories' | 'banners' | 'requests' | 'avatars' | 'reviews' = 'products',
  options?: CompressOptions
): Promise<ProcessedImageResult> {
  const defaultDims: CompressOptions =
    folder === 'banners'
      ? { maxWidth: 1280, maxHeight: 720, quality: 0.8, maxDataUrlBytes: 240_000 }
      : { maxWidth: 920, maxHeight: 920, quality: 0.78, maxDataUrlBytes: 165_000 };

  const compressedDataUrl = await compressImageFile(file, { ...defaultDims, ...options });

  const serverUrl = await tryUploadToServer(compressedDataUrl, folder);
  if (serverUrl) {
    return {
      url: serverUrl,
      storedOnServer: true,
      byteSize: compressedDataUrl.length,
    };
  }

  return {
    url: compressedDataUrl,
    storedOnServer: false,
    byteSize: compressedDataUrl.length,
  };
}

export function isValidImageInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('data:image/')
  );
}
