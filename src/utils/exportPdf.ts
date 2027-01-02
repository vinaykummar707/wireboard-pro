import type { BoardPage, CanvasElement, RenderMode, ThemeMode, WireframeTheme } from '../types/canvas';
import { resolveRenderSurface } from './renderModeContext';
import { isEmbeddedImage, isSafeImageUrl } from '../store/boardStorage';
import { measureExportScene } from './exportSvg';
import { drawElement, roundRectPath } from './renderer';
import { getAncestorClipChain, isEffectivelyHidden } from './autoLayout';
import { drawMidFiWireframe } from './renderMidFiWireframe';
import { getStickerDataUri } from '../data/stickers';

interface PdfPageRender {
  jpeg: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  pageWidthPt: number;
  pageHeightPt: number;
}

const MAX_PDF_EDGE = 1800;

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function renderPageToJpeg(
  page: BoardPage,
  options: { theme?: ThemeMode; font?: string; sketchMode?: boolean; renderMode?: RenderMode; wireframeTheme?: WireframeTheme },
): Promise<PdfPageRender> {
  const byId = new Map(page.elements.map((el) => [el.id, el]));
  const visible = page.elements.filter((el) => !el.containerOnly && !isEffectivelyHidden(el, byId));
  const effectiveMode: RenderMode = options.renderMode ?? (options.sketchMode ? 'sketch' : 'clean');
  const surface = resolveRenderSurface(effectiveMode, page.background, options.theme ?? 'light');
  const fallbackBg = surface.background;
  const scene = visible.length > 0
    ? measureExportScene(visible, { background: fallbackBg, theme: surface.effectiveTheme, font: options.font, sketchMode: effectiveMode === 'sketch', renderMode: effectiveMode, wireframeTheme: options.wireframeTheme })
    : { x: 0, y: 0, width: 960, height: 600 };

  const scale = Math.min(2, MAX_PDF_EDGE / Math.max(scene.width, scene.height, 1));
  const pixelWidth = Math.max(1, Math.round(scene.width * scale));
  const pixelHeight = Math.max(1, Math.round(scene.height * scale));

  const images = new Map<string, HTMLImageElement>();
  const sources = new Set(visible.flatMap((el) => {
    if ((el.type === 'image' || el.type === 'embed') && el.imageSrc) return [el.imageSrc];
    if (el.type === 'stamp') return [getStickerDataUri(el.stampKind)];
    return [];
  }));
  await Promise.all([...sources].map(async (source) => {
    const embedded = isEmbeddedImage(source);
    if (!embedded && !isSafeImageUrl(source)) return;
    const image = new Image();
    if (!embedded) image.crossOrigin = 'anonymous';
    image.src = source;
    try {
      await image.decode();
      images.set(source, image);
    } catch {
      // Skip unreadable images rather than aborting multi-page PDF export
    }
  }));

  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable for PDF export.');
  const drawing = Object.assign(ctx, {
    drawMidFi: drawMidFiWireframe,
    renderOptions: { sketchMode: effectiveMode === 'sketch', renderMode: effectiveMode, fastRender: false, wireframeTheme: options.wireframeTheme ?? 'indigo' },
  });
  drawing.fillStyle = fallbackBg;
  drawing.fillRect(0, 0, pixelWidth, pixelHeight);
  drawing.setTransform(scale, 0, 0, scale, -scene.x * scale, -scene.y * scale);
  const assets = { get: (_element: CanvasElement, source: string) => images.get(source) };
  for (const el of visible) {
    const clips = getAncestorClipChain(el, byId);
    if (clips.length) {
      drawing.save();
      for (const cf of clips) {
        roundRectPath(drawing, cf.bounds.x, cf.bounds.y, cf.bounds.w, cf.bounds.h, cf.radius);
        drawing.clip();
      }
    }
    drawElement(drawing, el, null, surface.effectiveTheme, options.font, undefined, { images: assets });
    if (clips.length) drawing.restore();
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const comma = dataUrl.indexOf(',');
  if (comma === -1) throw new Error('Could not encode PDF page image.');
  const jpeg = base64ToBytes(dataUrl.slice(comma + 1));

  // Normalize page size to ~842pt max edge (A4 landscape reference) preserving aspect ratio
  const ptScale = Math.min(842 / Math.max(scene.width, 1), 842 / Math.max(scene.height, 1));
  const pageWidthPt = Math.max(200, Math.round(scene.width * ptScale));
  const pageHeightPt = Math.max(200, Math.round(scene.height * ptScale));
  return { jpeg, pixelWidth, pixelHeight, pageWidthPt, pageHeightPt };
}

function concatBytes(chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export async function exportPagesToPdf(
  pages: BoardPage[],
  options: { theme?: ThemeMode; font?: string; sketchMode?: boolean; renderMode?: RenderMode; wireframeTheme?: WireframeTheme } = {},
): Promise<Blob> {
  if (pages.length === 0) throw new Error('There are no pages to export.');
  const rendered: PdfPageRender[] = [];
  for (const page of pages) {
    rendered.push(await renderPageToJpeg(page, options));
  }

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 is free
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Object layout:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   pageObj = 3 + i * 3
  //   imgObj  = 4 + i * 3
  //   cntObj  = 5 + i * 3
  const pageObjIds = rendered.map((_, i) => 3 + i * 3);

  // Obj 1: Catalog
  offsets.push(byteLen);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(byteLen);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${rendered.length} >>\nendobj\n`);

  rendered.forEach((p, i) => {
    const pageId = 3 + i * 3;
    const imgId = 4 + i * 3;
    const cntId = 5 + i * 3;

    // Page object
    offsets.push(byteLen);
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.pageWidthPt} ${p.pageHeightPt}] ` +
      `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`,
    );

    // Image XObject (DCTDecode JPEG)
    offsets.push(byteLen);
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.pixelWidth} /Height ${p.pixelHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
    );
    pushBytes(p.jpeg);
    pushStr('\nendstream\nendobj\n');

    // Content stream drawing image full-bleed onto page
    const stream = `q\n${p.pageWidthPt} 0 0 ${p.pageHeightPt} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets.push(byteLen);
    pushStr(`${cntId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);
  });

  const xrefOffset = byteLen;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Blob([concatBytes(chunks)], { type: 'application/pdf' });
}
