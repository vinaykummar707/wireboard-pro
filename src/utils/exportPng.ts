import type { CanvasElement } from '../types/canvas';
import { isEmbeddedImage, isSafeImageUrl } from '../store/boardStorage';
import { measureExportScene, type PageExportOptions } from './exportSvg';
import { drawElement, roundRectPath } from './renderer';
import { getAncestorClipChain, isEffectivelyHidden } from './autoLayout';
import { drawMidFiWireframe } from './renderMidFiWireframe';
import { getStickerDataUri } from '../data/stickers';

const SCALE = 2;
const MAX_EDGE = 8192;
const MAX_PIXELS = 16 * 1024 * 1024;

export async function exportElementsToPng(elements: CanvasElement[], options: PageExportOptions = {}): Promise<Blob> {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const visible = elements.filter((element) => !element.containerOnly && !isEffectivelyHidden(element, byId));
  const { x, y, width, height } = measureExportScene(visible, options);
  const pixelWidth = width * SCALE;
  const pixelHeight = height * SCALE;
  if (![pixelWidth, pixelHeight].every((size) => Number.isFinite(size) && size > 0 && size <= MAX_EDGE) ||
      pixelWidth * pixelHeight > MAX_PIXELS) {
    throw new Error('This page is too large for a 2× PNG. Download it as SVG instead.');
  }

  const images = new Map<string, HTMLImageElement>();
  const sources = new Set(visible.flatMap((element) => {
    if ((element.type === 'image' || element.type === 'embed') && element.imageSrc) return [element.imageSrc];
    if (element.type === 'stamp') return [getStickerDataUri(element.stampKind)];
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
      if (embedded) throw new Error('An image could not be loaded for PNG export.');
      // External CORS-blocked images gracefully fall back to placeholder in PNG export
    }
  }));

  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable.');
  const effectiveMode = options.renderMode ?? (options.sketchMode ? 'sketch' : 'clean');
  const drawing = Object.assign(context, {
    drawMidFi: drawMidFiWireframe,
    renderOptions: {
      sketchMode: effectiveMode === 'sketch',
      renderMode: effectiveMode,
      fastRender: false,
      wireframeTheme: options.wireframeTheme ?? 'indigo',
    },
  });
  if (options.background) {
    drawing.fillStyle = options.background;
    drawing.fillRect(0, 0, pixelWidth, pixelHeight);
  }
  drawing.setTransform(SCALE, 0, 0, SCALE, -x * SCALE, -y * SCALE);
  const assets = { get: (_element: CanvasElement, source: string) => images.get(source) };
  for (const element of visible) {
    const clips = getAncestorClipChain(element, byId);
    if (clips.length) {
      drawing.save();
      for (const cf of clips) {
        roundRectPath(drawing, cf.bounds.x, cf.bounds.y, cf.bounds.w, cf.bounds.h, cf.radius);
        drawing.clip();
      }
    }
    drawElement(drawing, element, null, options.theme, options.font, undefined, { images: assets });
    if (clips.length) drawing.restore();
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (blob) resolve(blob);
    else reject(new Error('The browser could not encode the PNG.'));
  }, 'image/png'));
}
