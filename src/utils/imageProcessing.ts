import type { EmbedProvider } from '../types/canvas';

export interface ProcessedImage {
  dataUrl: string;
  assetId: string;
  naturalWidth: number;
  naturalHeight: number;
  name: string;
  isGif: boolean;
  isExternal?: boolean;
  compressed: boolean;
  originalBytes: number;
  finalBytes: number;
}

export interface EmbedMeta {
  url: string;
  provider: EmbedProvider;
  title: string;
  domain: string;
  thumbnailUrl?: string;
}

const MAX_RASTER_EDGE = 1920;
const COMPRESS_THRESHOLD_BYTES = 420 * 1024; // 420 KB

/** Fast deterministic FNV-1a 64-bit hex hash for image asset deduplication. */
export function hashImageSource(source: string): string {
  let h1 = 0xdeadbeef ^ source.length;
  let h2 = 0x41c6ce57 ^ source.length;
  for (let i = 0; i < source.length; i++) {
    const ch = source.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `asset_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function computeInitialImageSize(naturalW: number, naturalH: number, maxDim = 420): { w: number; h: number } {
  const safeW = Math.max(1, naturalW || 320);
  const safeH = Math.max(1, naturalH || 240);
  const scale = Math.min(1, maxDim / Math.max(safeW, safeH));
  let w = Math.round(safeW * scale);
  let h = Math.round(safeH * scale);
  // Keep very small icons/avatars readable without distorting aspect ratio
  if (Math.max(w, h) < 80) {
    const up = 80 / Math.max(w, h);
    w = Math.round(w * up);
    h = Math.round(h * up);
  }
  return { w: Math.max(40, w), h: Math.max(40, h) };
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unsupported image data.'));
    };
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The browser could not decode this image format.'));
    img.src = src;
  });
}

function hasAlphaChannel(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const sampleW = Math.min(w, 64);
    const sampleH = Math.min(h, 64);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) return true;
    }
  } catch {
    return true;
  }
  return false;
}

export async function processImageFile(file: File): Promise<ProcessedImage> {
  const cleanName = file.name ? file.name.replace(/\.[^.]+$/, '') : 'Image';
  const lowerName = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (lowerName.endsWith('.heic') || lowerName.endsWith('.heif') || mime.includes('heic') || mime.includes('heif')) {
    throw new Error(`"${file.name || 'Image'}" uses HEIC format, which browsers cannot decode directly. Convert to PNG, JPEG, or WebP first.`);
  }

  let dataUrl = await readAsDataUrl(file);
  const originalBytes = file.size || Math.round(dataUrl.length * 0.75);

  // Preserve SVG as crisp base64 data URI without rasterizing
  const isSvg = mime === 'image/svg+xml' || lowerName.endsWith('.svg') || dataUrl.startsWith('data:image/svg+xml');
  if (isSvg) {
    if (!dataUrl.startsWith('data:image/svg+xml;base64,')) {
      const svgText = await file.text();
      dataUrl = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgText)))}`;
    }
    const img = await loadHtmlImage(dataUrl);
    const naturalWidth = img.naturalWidth || 320;
    const naturalHeight = img.naturalHeight || 240;
    return {
      dataUrl,
      assetId: hashImageSource(dataUrl),
      naturalWidth,
      naturalHeight,
      name: cleanName,
      isGif: false,
      compressed: false,
      originalBytes,
      finalBytes: Math.round(dataUrl.length * 0.75),
    };
  }

  const isGif = mime === 'image/gif' || lowerName.endsWith('.gif') || dataUrl.startsWith('data:image/gif');
  const img = await loadHtmlImage(dataUrl);
  const naturalWidth = img.naturalWidth || 320;
  const naturalHeight = img.naturalHeight || 240;

  // Keep animated GIFs intact so animation data isn't stripped
  if (isGif) {
    return {
      dataUrl,
      assetId: hashImageSource(dataUrl),
      naturalWidth,
      naturalHeight,
      name: cleanName,
      isGif: true,
      compressed: false,
      originalBytes,
      finalBytes: Math.round(dataUrl.length * 0.75),
    };
  }

  // Auto-resize & compress oversized raster images to keep board storage fast
  const longestEdge = Math.max(naturalWidth, naturalHeight);
  let finalDataUrl = dataUrl;
  let finalW = naturalWidth;
  let finalH = naturalHeight;
  let compressed = false;

  if (longestEdge > MAX_RASTER_EDGE || originalBytes > COMPRESS_THRESHOLD_BYTES) {
    const scale = Math.min(1, MAX_RASTER_EDGE / longestEdge);
    const targetW = Math.max(1, Math.round(naturalWidth * scale));
    const targetH = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const transparent = (mime === 'image/png' || mime === 'image/webp') && hasAlphaChannel(ctx, targetW, targetH);
      const candidate = transparent
        ? canvas.toDataURL('image/webp', 0.88)
        : canvas.toDataURL('image/jpeg', 0.86);
      if (candidate.startsWith('data:image/') && candidate.length < dataUrl.length) {
        finalDataUrl = candidate;
        finalW = targetW;
        finalH = targetH;
        compressed = true;
      }
    }
  }

  return {
    dataUrl: finalDataUrl,
    assetId: hashImageSource(finalDataUrl),
    naturalWidth: finalW,
    naturalHeight: finalH,
    name: cleanName,
    isGif: false,
    compressed,
    originalBytes,
    finalBytes: Math.round(finalDataUrl.length * 0.75),
  };
}

export function isImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(url.pathname);
  } catch {
    return false;
  }
}

export async function loadImageFromUrl(rawUrl: string): Promise<ProcessedImage> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Only http:// and https:// image URLs are supported.');
    }
  } catch {
    throw new Error('Enter a valid image URL starting with https://');
  }

  const name = decodeURIComponent(parsed.pathname.split('/').pop() || 'Web Image').replace(/\.[^.]+$/, '') || 'Web Image';

  // 1. Try CORS-enabled fetch so the image is embedded offline & export-safe
  try {
    const res = await fetch(trimmed, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      if (blob.type.startsWith('image/')) {
        const file = new File([blob], `${name}.${blob.type.split('/')[1] || 'png'}`, { type: blob.type });
        return await processImageFile(file);
      }
    }
  } catch {
    // Fall through to HTMLImageElement loading
  }

  // 2. Try loading with crossOrigin="anonymous" and converting via canvas
  try {
    const img = await loadHtmlImage(trimmed, 'anonymous');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, MAX_RASTER_EDGE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');
      return {
        dataUrl,
        assetId: hashImageSource(dataUrl),
        naturalWidth: canvas.width,
        naturalHeight: canvas.height,
        name,
        isGif: false,
        compressed: scale < 1,
        originalBytes: Math.round(dataUrl.length * 0.75),
        finalBytes: Math.round(dataUrl.length * 0.75),
      };
    }
  } catch {
    // Fall through to external image URL reference
  }

  // 3. Fallback: load directly without CORS so it still renders on canvas
  const img = await loadHtmlImage(trimmed);
  return {
    dataUrl: trimmed,
    assetId: hashImageSource(trimmed),
    naturalWidth: img.naturalWidth || 320,
    naturalHeight: img.naturalHeight || 240,
    name,
    isGif: /\.gif$/i.test(parsed.pathname),
    isExternal: true,
    compressed: false,
    originalBytes: 0,
    finalBytes: 0,
  };
}

export function parseEmbedUrl(rawUrl: string): EmbedMeta | null {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const path = parsed.pathname;

  // YouTube
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
    let videoId = '';
    if (host === 'youtu.be') videoId = path.slice(1).split('/')[0];
    else if (path.startsWith('/shorts/')) videoId = path.split('/')[2] || '';
    else if (path.startsWith('/embed/')) videoId = path.split('/')[2] || '';
    else videoId = parsed.searchParams.get('v') || '';
    if (videoId) {
      return {
        url: trimmed,
        provider: 'youtube',
        title: 'YouTube Video',
        domain: 'youtube.com',
        thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
      };
    }
  }

  // Loom
  if (host === 'loom.com' && (path.startsWith('/share/') || path.startsWith('/embed/'))) {
    return {
      url: trimmed,
      provider: 'loom',
      title: 'Loom Walkthrough',
      domain: 'loom.com',
    };
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    return {
      url: trimmed,
      provider: 'vimeo',
      title: 'Vimeo Video',
      domain: 'vimeo.com',
    };
  }

  // Figma
  if (host === 'figma.com' && /^\/(file|proto|design|board|deck)\//.test(path)) {
    const slug = decodeURIComponent((path.split('/')[3] || 'Figma Prototype').replace(/[-_]+/g, ' '));
    return {
      url: trimmed,
      provider: 'figma',
      title: slug || 'Figma Prototype',
      domain: 'figma.com',
    };
  }

  return null;
}

export function createGenericEmbedMeta(rawUrl: string): EmbedMeta | null {
  const known = parseEmbedUrl(rawUrl);
  if (known) return known;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    const domain = parsed.hostname.replace(/^www\./, '');
    return {
      url: trimmed,
      provider: 'link',
      title: domain,
      domain,
    };
  } catch {
    return null;
  }
}

export function downloadImageSrc(src: string, filename = 'image'): void {
  const extMatch = /^data:image\/([a-z0-9+.-]+);/i.exec(src);
  let ext = extMatch ? extMatch[1].toLowerCase() : 'png';
  if (ext === 'jpeg') ext = 'jpg';
  if (ext === 'svg+xml') ext = 'svg';
  const safeName = (filename || 'image').replace(/[^a-z0-9._-]+/gi, '-');
  const a = document.createElement('a');
  a.href = src;
  a.download = safeName.endsWith(`.${ext}`) ? safeName : `${safeName}.${ext}`;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
}

export async function copyImageToClipboard(src: string): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
  try {
    const img = await loadHtmlImage(src, src.startsWith('http') ? 'anonymous' : undefined);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 320;
    canvas.height = img.naturalHeight || 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
