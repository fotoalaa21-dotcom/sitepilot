import { PlatformSettings } from '../types';

export type CloudinarySection = 'cover' | 'gallery' | 'catalog' | 'staff' | 'avatar' | 'logo';

export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
  rootFolder: string;
}

export interface UploadedImageResult {
  url: string;
  dataUrl: string;
  storage: 'cloudinary' | 'local';
  folder: string;
  publicId?: string;
}

interface ImageOptimizationProfile {
  maxDimension: number;
  quality: number;
  fallbackDimension: number;
  fallbackQuality: number;
  maxLocalDataUrlChars: number;
}

const IMAGE_PROFILES: Record<CloudinarySection, ImageOptimizationProfile> = {
  staff: {
    maxDimension: 400,
    quality: 0.82,
    fallbackDimension: 320,
    fallbackQuality: 0.7,
    maxLocalDataUrlChars: 48_000,
  },
  avatar: {
    maxDimension: 400,
    quality: 0.82,
    fallbackDimension: 320,
    fallbackQuality: 0.7,
    maxLocalDataUrlChars: 48_000,
  },
  logo: {
    maxDimension: 512,
    quality: 0.86,
    fallbackDimension: 384,
    fallbackQuality: 0.74,
    maxLocalDataUrlChars: 55_000,
  },
  cover: {
    maxDimension: 1280,
    quality: 0.82,
    fallbackDimension: 900,
    fallbackQuality: 0.68,
    maxLocalDataUrlChars: 75_000,
  },
  gallery: {
    maxDimension: 1280,
    quality: 0.8,
    fallbackDimension: 860,
    fallbackQuality: 0.66,
    maxLocalDataUrlChars: 70_000,
  },
  catalog: {
    maxDimension: 1000,
    quality: 0.8,
    fallbackDimension: 720,
    fallbackQuality: 0.66,
    maxLocalDataUrlChars: 65_000,
  },
};

export function getCloudinaryConfig(settings?: PlatformSettings): CloudinaryConfig {
  const envCloud = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim() || '';
  const envPreset = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined)?.trim() || '';
  const envFolder = (import.meta.env.VITE_CLOUDINARY_ROOT_FOLDER as string | undefined)?.trim() || '';

  return {
    cloudName: settings?.cloudinaryCloudName?.trim() || envCloud,
    uploadPreset: settings?.cloudinaryUploadPreset?.trim() || envPreset,
    rootFolder: settings?.cloudinaryRootFolder?.trim() || envFolder || 'sitepilot/sites',
  };
}

export function isCloudinaryConfigured(settings?: PlatformSettings): boolean {
  const cfg = getCloudinaryConfig(settings);
  return Boolean(cfg.cloudName && cfg.uploadPreset);
}

/**
 * Organizes every uploaded image inside a dedicated sub-folder for the subsite:
 * e.g. "sitepilot/sites/al-nokhba-clinic/gallery"
 */
export function buildSubsiteFolder(
  tenantSlug: string,
  section: CloudinarySection,
  rootFolder = 'sitepilot/sites'
): string {
  const cleanRoot = rootFolder.replace(/^\/+|\/+$/g, '') || 'sitepilot/sites';
  const safeSlug = (tenantSlug || 'general')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-');
  return `${cleanRoot}/${safeSlug}/${section}`;
}

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (!file.type || file.type === 'application/octet-stream') {
    if (!file.name) return true; // Clipboard image blob without name/type
    return /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico)$/i.test(file.name);
  }
  return false;
}

function readRawDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('تعذّر قراءة ملف الصورة.'));
        return;
      }
      const rawDataUrl = reader.result;
      const safeRawDataUrl = rawDataUrl.startsWith('data:application/octet-stream;base64,')
        ? rawDataUrl.replace('data:application/octet-stream;base64,', 'data:image/png;base64,')
        : rawDataUrl;
      resolve(safeRawDataUrl);
    };
    reader.onerror = () => reject(new Error('فشل في قراءة الصورة المختارة.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذّر فك ترميز ملف الصورة المختار.'));
    img.src = src;
  });
}

function encodeCanvasDataUrl(
  canvas: HTMLCanvasElement,
  quality: number,
  preserveTransparency: boolean
): string {
  const webpDataUrl = canvas.toDataURL('image/webp', quality);
  if (webpDataUrl.startsWith('data:image/webp')) {
    return webpDataUrl;
  }
  return preserveTransparency
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', quality);
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64 = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Client-side WebP optimizer:
 * - Resizes immediately according to image role (staff/avatar 400px, logo 512px, cover/gallery 1280px).
 * - Converts to lightweight WebP in the browser before saving locally or uploading to Cloudinary.
 * - Preserves alpha transparency for logos & PNGs, with safe fallback for legacy browsers.
 */
async function optimizeImageToWebp(
  file: File,
  section: CloudinarySection
): Promise<{ uploadFile: File; localDataUrl: string }> {
  const profile = IMAGE_PROFILES[section] || IMAGE_PROFILES.gallery;
  const rawDataUrl = await readRawDataUrl(file);
  const isSvg =
    file.type === 'image/svg+xml' ||
    /\.svg$/i.test(file.name) ||
    rawDataUrl.startsWith('data:image/svg+xml');

  if (isSvg || typeof document === 'undefined') {
    return { uploadFile: file, localDataUrl: rawDataUrl };
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(rawDataUrl);
  } catch {
    if (/^data:image\//i.test(rawDataUrl)) {
      return { uploadFile: file, localDataUrl: rawDataUrl };
    }
    throw new Error('تعذّر فك ترميز ملف الصورة المختار.');
  }

  const preserveTransparency =
    section === 'logo' ||
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    /\.png$/i.test(file.name);

  const srcW = Math.max(1, img.width || 1);
  const srcH = Math.max(1, img.height || 1);
  const scale = Math.min(1, profile.maxDimension / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { uploadFile: file, localDataUrl: rawDataUrl };
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const primaryDataUrl = encodeCanvasDataUrl(canvas, profile.quality, preserveTransparency);
  let webpBlob = await canvasToBlobAsync(canvas, 'image/webp', profile.quality);
  if (!webpBlob || webpBlob.type !== 'image/webp') {
    webpBlob = dataUrlToBlob(primaryDataUrl);
  }

  const baseName = (file.name || `image-${section}`).replace(/\.[^.]+$/, '') || 'image';
  const ext = webpBlob.type === 'image/webp' ? 'webp' : preserveTransparency ? 'png' : 'jpg';
  const uploadFile = new File([webpBlob], `${baseName}.${ext}`, {
    type: webpBlob.type || 'image/webp',
    lastModified: Date.now(),
  });

  // Ensure local DataURL fallback stays compact enough for Firestore document limits
  let localDataUrl = primaryDataUrl;
  if (localDataUrl.length > profile.maxLocalDataUrlChars) {
    const tightScale = Math.min(1, profile.fallbackDimension / Math.max(srcW, srcH));
    const tightW = Math.max(1, Math.round(srcW * tightScale));
    const tightH = Math.max(1, Math.round(srcH * tightScale));
    canvas.width = tightW;
    canvas.height = tightH;
    ctx.clearRect(0, 0, tightW, tightH);
    ctx.drawImage(img, 0, 0, tightW, tightH);
    localDataUrl = encodeCanvasDataUrl(canvas, profile.fallbackQuality, preserveTransparency);
  }

  if (localDataUrl.length > profile.maxLocalDataUrlChars) {
    const microScale = Math.min(1, 560 / Math.max(srcW, srcH));
    const microW = Math.max(1, Math.round(srcW * microScale));
    const microH = Math.max(1, Math.round(srcH * microScale));
    canvas.width = microW;
    canvas.height = microH;
    ctx.clearRect(0, 0, microW, microH);
    ctx.drawImage(img, 0, 0, microW, microH);
    localDataUrl = encodeCanvasDataUrl(canvas, 0.56, preserveTransparency);
  }

  return {
    uploadFile: uploadFile.size <= file.size || file.type !== 'image/webp' ? uploadFile : file,
    localDataUrl,
  };
}

/**
 * Optimizes every image to lightweight WebP in the browser first, then uploads directly
 * to Cloudinary inside the subsite's dedicated folder (zero load on the app server),
 * falling back cleanly to the compressed WebP DataURL if Cloudinary is unconfigured.
 */
export async function uploadImageToCloudinary(
  file: File,
  options: {
    tenantSlug: string;
    section: CloudinarySection;
    settings?: PlatformSettings;
  }
): Promise<UploadedImageResult> {
  if (!isLikelyImageFile(file)) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG / PNG / WebP).');
  }
  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('حجم الصورة يتجاوز الحد المسموح (20 ميغابايت).');
  }

  const cfg = getCloudinaryConfig(options.settings);
  const folder = buildSubsiteFolder(options.tenantSlug, options.section, cfg.rootFolder);

  const { uploadFile, localDataUrl } = await optimizeImageToWebp(file, options.section);

  if (cfg.cloudName && cfg.uploadPreset) {
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('upload_preset', cfg.uploadPreset);
      formData.append('folder', folder);

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data?.secure_url) {
          return {
            url: data.secure_url as string,
            dataUrl: localDataUrl,
            storage: 'cloudinary',
            folder,
            publicId: data.public_id as string | undefined,
          };
        }
      }
    } catch {
      // Fall back cleanly to compressed local WebP DataURL when Cloudinary is unreachable or misconfigured
    }
  }

  return {
    url: localDataUrl,
    dataUrl: localDataUrl,
    storage: 'local',
    folder,
  };
}
