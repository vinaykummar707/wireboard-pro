import { makeEl } from '../data/templates';
import type { CanvasElement, ThemeMode, WireframeTheme } from '../types/canvas';
import { getBounds } from './geometry';
import { drawElement } from './renderer';
import { drawMidFiWireframe } from './renderMidFiWireframe';
import { SvgDrawingContext, svgTag } from './svgDrawingContext';

function tone(node: Element, key: 'fill' | 'stroke') {
  const value = node.getAttribute(key);
  return value && value !== 'none' ? value : 'transparent';
}

// Keep the actual painted paths and labels, including control points, theme,
// component-specific strokes, and text positioning. The resulting parts use
// the same selection, styling, and history operations as other board elements.
export function ungroupWireframe(
  el: CanvasElement,
  theme: ThemeMode,
  font: string,
  sketchMode: boolean,
  wireframeTheme: WireframeTheme = 'indigo',
): CanvasElement[] {
  if (el.locked || typeof document === 'undefined') return [];
  const metrics = document.createElement('canvas').getContext('2d');
  if (!metrics) return [];
  const context = Object.assign(new SvgDrawingContext(metrics, sketchMode, wireframeTheme), { drawMidFi: drawMidFiWireframe });
  drawElement(context, { ...el, hidden: false }, null, theme, font);
  const { definitions, body } = context.finish();
  const markup = svgTag('svg', { xmlns: 'http://www.w3.org/2000/svg', width: 0, height: 0 }, definitions + svgTag('g', {}, body));
  const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
  const group = svg.lastElementChild;
  if (!group || group.localName !== 'g') return [];
  svg.setAttribute('style', 'position:fixed;visibility:hidden;pointer-events:none');
  document.body.append(svg);

  const parts: CanvasElement[] = [];
  try {
    for (const node of group.children) {
      const element = node as SVGGraphicsElement;
      const { x, y, width, height } = element.getBBox();
      const bounds = { x, y, w: Math.max(1, width), h: Math.max(1, height) };
      const opacity = Number(node.getAttribute('opacity') ?? 1);
      const shared = { ...bounds, opacity, hidden: el.hidden, parentFrameId: el.id, layoutPosition: 'absolute' as const };

      if (node.localName === 'path') {
        const path = node.getAttribute('d');
        if (!path) continue;
        const fill = tone(node, 'fill');
        const stroke = tone(node, 'stroke');
        const filter = node.getAttribute('filter')?.match(/^url\(#([\w-]+)\)$/)?.[1];
        const shadow = filter ? svg.querySelector(`#${filter} feDropShadow`) : null;
        const vector: NonNullable<CanvasElement['vector']> = {
          path,
          bounds,
          dash: (node.getAttribute('stroke-dasharray') ?? '').split(' ').filter(Boolean).map(Number),
          lineCap: node.getAttribute('stroke-linecap') as CanvasLineCap ?? 'butt',
          lineJoin: node.getAttribute('stroke-linejoin') as CanvasLineJoin ?? 'miter',
          shadow: shadow ? {
            color: shadow.getAttribute('flood-color') ?? 'transparent',
            blur: Number(shadow.getAttribute('stdDeviation')) * 2,
            offsetY: Number(shadow.getAttribute('dy')),
          } : undefined,
        };
        const strokeWidth = Number(node.getAttribute('stroke-width') ?? 1);

        // Consecutive fill and outline of the same shape are one editable part.
        const previous = parts.at(-1);
        if (fill === 'transparent' && previous?.vector?.path === path && previous.stroke === 'transparent' &&
            previous.opacity === opacity && !previous.vector.shadow && !vector.shadow) {
          previous.stroke = stroke;
          previous.strokeWidth = strokeWidth;
          previous.vector = vector;
        } else {
          parts.push(makeEl('path', { ...shared, text: `Shape ${parts.length + 1}`, fill, stroke, strokeWidth, strokeStyle: undefined, vector }));
        }
      } else if (node.localName === 'text' && node.textContent?.trim()) {
        const anchor = node.getAttribute('text-anchor');
        const length = node.getAttribute('textLength');
        parts.push(makeEl('text', {
          ...shared,
          text: node.textContent,
          stroke: tone(node, 'fill'),
          fontFamily: node.getAttribute('font-family') ?? font,
          fontSize: parseFloat(node.getAttribute('font-size') ?? '14'),
          textPlacement: {
            offsetX: Number(node.getAttribute('x')) - x,
            offsetY: Number(node.getAttribute('y')) - y,
            align: anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left',
            weight: node.getAttribute('font-weight') ?? '400',
            maxWidth: length ? Number(length) : undefined,
          },
        }));
      }
    }
  } finally {
    svg.remove();
  }

  // A non-painted frame retains the original footprint, ID, and parent layout
  // slot, so connectors stay attached and Auto Layout moves the parts together.
  return parts.length ? [
    { ...el, ...getBounds(el), type: 'frame', containerOnly: true, text: el.text?.split('\n')[0] || 'Wireframe parts' },
    ...parts,
  ] : [];
}
