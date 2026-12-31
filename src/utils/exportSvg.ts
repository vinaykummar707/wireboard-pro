import type { CanvasElement, ThemeMode } from '../types/canvas';
import { isEmbeddedImage } from '../store/boardStorage';
import { getBounds } from './geometry';
import { drawElement } from './renderer';
import { drawMidFiWireframe } from './renderMidFiWireframe';
import { SvgDrawingContext, svgPaint, svgTag } from './svgDrawingContext';

export interface PageExportOptions {
  theme?: ThemeMode;
  font?: string;
  background?: string;
  sketchMode?: boolean;
}

export function measureExportScene(
  elements: CanvasElement[],
  { theme = 'light', font, sketchMode = false }: PageExportOptions,
) {
  const metrics = document.createElement('canvas').getContext('2d');
  if (!metrics) throw new Error('Canvas is unavailable.');
  const context = Object.assign(new SvgDrawingContext(metrics, sketchMode), { drawMidFi: drawMidFiWireframe });
  const visible = elements.filter((el) => !el.hidden && !el.containerOnly);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let pad = 40;
  for (const element of visible) {
    const { x, y, w, h } = getBounds(element);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
    pad = Math.max(pad, (element.strokeWidth || 0) * 2.5);
    drawElement(context, element, null, theme, font, (source, bounds) => {
      if (isEmbeddedImage(source)) context.image(source, bounds);
    });
  }
  const { definitions, body } = context.finish();
  const namespace = 'http://www.w3.org/2000/svg';

  // Measure emitted geometry as well as the model bounds. Labels and overflowing
  // widget content can extend past their element boxes.
  if (body) {
    const markup = svgTag('svg', { xmlns: namespace, width: 0, height: 0 }, definitions + svgTag('g', {}, body));
    const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
    const group = svg.lastElementChild as SVGGElement | null;
    if (group) {
      svg.setAttribute('style', 'position:fixed;visibility:hidden;pointer-events:none');
      document.body.append(svg);
      try {
        const box = group.getBBox();
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
        maxX = Math.max(maxX, box.x + box.width);
        maxY = Math.max(maxY, box.y + box.height);
      } finally {
        svg.remove();
      }
    }
  }
  const x = visible.length ? Math.floor(minX - pad) : 0;
  const y = visible.length ? Math.floor(minY - pad) : 0;
  const width = visible.length ? Math.ceil(maxX + pad - x) : 400;
  const height = visible.length ? Math.ceil(maxY + pad - y) : 300;
  return { x, y, width, height, definitions, body, metrics, namespace };
}

export function exportElementsToSvg(elements: CanvasElement[], options: PageExportOptions = {}): string {
  const { x, y, width, height, definitions, body, metrics, namespace } = measureExportScene(elements, options);
  const { background } = options;
  const bg = background
    ? svgTag('rect', { x, y, width, height, fill: svgPaint(metrics, background, 'transparent') })
    : '';
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + svgTag('svg', {
    xmlns: namespace, width, height, viewBox: `${x} ${y} ${width} ${height}`,
  }, `${definitions}\n${bg}\n${body}\n`);
}
