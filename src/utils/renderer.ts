import type { ArrowHead, Bounds, CanvasElement, Point, StrokeStyle, TextDecoration, ThemeMode, VerticalAlign } from '../types/canvas';
import { getBounds, getConnectorMidpoint } from './geometry';
import { getContrastTextColor } from '../theme/tokens';
import { ICON_BY_ID } from '../data/icons';
import { vectorPath, vectorTransform } from './vectorPath';
import type { drawMidFiWireframe } from './renderMidFiWireframe';

export type DrawingContext = Pick<CanvasRenderingContext2D,
  'arc' | 'arcTo' | 'beginPath' | 'bezierCurveTo' | 'clip' | 'closePath' |
  'ellipse' | 'fill' | 'fillStyle' | 'fillText' | 'font' | 'globalAlpha' |
  'lineCap' | 'lineJoin' | 'lineTo' | 'lineWidth' | 'measureText' | 'moveTo' |
  'quadraticCurveTo' | 'restore' | 'rotate' | 'save' | 'scale' | 'setLineDash' |
  'shadowBlur' | 'shadowColor' | 'shadowOffsetY' | 'stroke' | 'strokeStyle' |
  'textAlign' | 'textBaseline' | 'translate'
> & Partial<Pick<CanvasRenderingContext2D, 'drawImage'>> & {
  renderOptions?: { sketchMode: boolean; fastRender: boolean };
  drawMidFi?: typeof drawMidFiWireframe;
  paintVector?: (path: string, matrix: ReturnType<typeof vectorTransform>, fill: boolean, stroke: boolean) => void;
};

function isDarkInkColor(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 75;
}

function sketchJit(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

function strokeWithSketch(c: DrawingContext) {
  c.stroke();
  if (c.renderOptions?.sketchMode && !c.renderOptions?.fastRender) {
    c.save();
    c.translate(1.05, -0.85);
    c.globalAlpha *= 0.45;
    c.lineWidth = Math.max(0.85, c.lineWidth * 0.82);
    c.stroke();
    c.restore();
  }
}

const CANVAS_FONT = '"Patrick Hand", "Caveat", "Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive';

export function getDashPattern(style: StrokeStyle | undefined, sw: number): number[] {
  if (style === 'dashed') return [Math.max(8, sw * 3.5), Math.max(6, sw * 2.5)];
  if (style === 'dotted') return [Math.max(1.5, sw * 0.7), Math.max(5, sw * 2.4)];
  return [];
}

export function roundRectPath(c: DrawingContext, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  if (!c.renderOptions?.sketchMode || Math.abs(w) < 18 || Math.abs(h) < 16) {
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
    return;
  }
  const seed = Math.round(Math.abs(w)) * 31 + Math.round(Math.abs(h)) * 17;
  const amp = Math.min(2.6, Math.max(0.8, Math.min(Math.abs(w), Math.abs(h)) * 0.014));
  const j = (k: number) => sketchJit(seed + k) * amp;
  c.beginPath();
  c.moveTo(x + rr + j(1), y + j(2));
  c.quadraticCurveTo(x + w * 0.5 + j(3), y + j(4) * 1.35, x + w - rr + j(5), y + j(6));
  if (rr > 0) c.quadraticCurveTo(x + w + j(7) * 0.5, y + j(8) * 0.5, x + w + j(9), y + rr + j(10));
  c.quadraticCurveTo(x + w + j(11) * 1.35, y + h * 0.5 + j(12), x + w + j(13), y + h - rr + j(14));
  if (rr > 0) c.quadraticCurveTo(x + w + j(15) * 0.5, y + h + j(16) * 0.5, x + w - rr + j(17), y + h + j(18));
  c.quadraticCurveTo(x + w * 0.5 + j(19), y + h + j(20) * 1.35, x + rr + j(21), y + h + j(22));
  if (rr > 0) c.quadraticCurveTo(x + j(23) * 0.5, y + h + j(24) * 0.5, x + j(25), y + h - rr + j(26));
  c.quadraticCurveTo(x + j(27) * 1.35, y + h * 0.5 + j(28), x + j(29), y + rr + j(30));
  if (rr > 0) c.quadraticCurveTo(x + j(31) * 0.5, y + j(32) * 0.5, x + rr + j(1), y + j(2));
  c.closePath();
}

function drawHead(
  c: DrawingContext,
  x: number,
  y: number,
  angle: number,
  head: ArrowHead,
  sw: number,
  color: string
) {
  if (head === 'none') return;
  c.save();
  c.setLineDash([]);
  c.fillStyle = color;
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.6, sw * 0.85);
  const len = Math.max(12, sw * 4.2);

  if (head === 'arrow' || head === 'double') {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - len * Math.cos(angle - Math.PI / 6), y - len * Math.sin(angle - Math.PI / 6));
    c.lineTo(x - len * Math.cos(angle + Math.PI / 6), y - len * Math.sin(angle + Math.PI / 6));
    c.closePath();
    c.fill();
  } else if (head === 'dot') {
    c.beginPath();
    c.arc(x, y, Math.max(4.5, sw * 1.6), 0, Math.PI * 2);
    c.fill();
  } else if (head === 'diamond') {
    const d = Math.max(7, sw * 2.5);
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(d * 0.4, 0);
    c.lineTo(-d * 0.8, -d * 0.65);
    c.lineTo(-d * 2, 0);
    c.lineTo(-d * 0.8, d * 0.65);
    c.closePath();
    c.fill();
  }
  c.restore();
}

export function wrapTextLines(
  c: Pick<DrawingContext, 'measureText'>,
  text: string,
  maxW: number
): string[] {
  const safeMaxW = Math.max(24, maxW);
  const paras = String(text || '').split('\n');
  const lines: string[] = [];
  for (const para of paras) {
    const words = para.split(' ');
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (c.measureText(test).width > safeMaxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
      // Break long unbroken words / URLs cleanly so they never overflow
      if (c.measureText(cur).width > safeMaxW && cur.length > 1) {
        let chunk = '';
        for (const ch of cur) {
          if (c.measureText(chunk + ch).width > safeMaxW && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        cur = chunk;
      }
    }
    lines.push(cur);
  }
  return lines;
}

export function drawWrappedText(
  c: DrawingContext,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  align: CanvasTextAlign = 'left',
  opts?: { decoration?: TextDecoration; fontSize?: number; boxH?: number; vAlign?: VerticalAlign }
) {
  const lines = wrapTextLines(c, text, maxW);
  const totalH = lines.length * lineH;
  let startY = y;
  if (opts?.boxH !== undefined && opts.vAlign && opts.vAlign !== 'top') {
    if (opts.vAlign === 'middle') startY = y + Math.max(0, (opts.boxH - totalH) / 2);
    else if (opts.vAlign === 'bottom') startY = y + Math.max(0, opts.boxH - totalH);
  }
  c.textAlign = align;
  c.textBaseline = 'top';
  const deco = opts?.decoration;
  const fsz = opts?.fontSize ?? Math.round(lineH / 1.3);
  lines.forEach((ln, i) => {
    const ly = startY + i * lineH;
    c.fillText(ln, x, ly);
    if (deco && deco !== 'none' && ln.trim()) {
      const lw = c.measureText(ln).width;
      const lx = align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x;
      const decY = deco === 'underline' ? ly + fsz * 1.06 : ly + fsz * 0.54;
      c.save();
      c.strokeStyle = c.fillStyle as string;
      c.lineWidth = Math.max(1, fsz * 0.075);
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(lx, decY);
      c.lineTo(lx + lw, decY);
      c.stroke();
      c.restore();
    }
  });
}

function roundPolygonPath(c: DrawingContext, pts: Point[], radius: number) {
  const n = pts.length;
  if (n < 3) return;
  const r = Math.max(0, radius);
  c.beginPath();
  if (r <= 0.5) {
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    return;
  }
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const rr = Math.min(r, d1 * 0.35, d2 * 0.35);
    const p1x = curr.x - ((curr.x - prev.x) / Math.max(0.001, d1)) * rr;
    const p1y = curr.y - ((curr.y - prev.y) / Math.max(0.001, d1)) * rr;
    const p2x = curr.x + ((next.x - curr.x) / Math.max(0.001, d2)) * rr;
    const p2y = curr.y + ((next.y - curr.y) / Math.max(0.001, d2)) * rr;
    if (i === 0) c.moveTo(p1x, p1y);
    else c.lineTo(p1x, p1y);
    c.quadraticCurveTo(curr.x, curr.y, p2x, p2y);
  }
  c.closePath();
}

function drawIconPaths(c: DrawingContext, iconId: string, b: Bounds, stroke: string, sw: number) {
  const def = ICON_BY_ID[iconId] || ICON_BY_ID['star'];
  const sx = b.w / 24;
  const sy = b.h / 24;
  const tx = (v: number) => b.x + v * sx;
  const ty = (v: number) => b.y + v * sy;
  const scaleAvg = Math.min(sx, sy);

  c.save();
  c.strokeStyle = stroke;
  c.lineWidth = Math.max(1.25, sw * Math.max(0.5, scaleAvg));
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([]);

  for (const d of def.paths) {
    const tokens = d.match(/[MLHVCQZ]|-?\d*\.?\d+/g);
    if (!tokens) continue;
    c.beginPath();
    let idx = 0;
    let cx = 0;
    let cy = 0;
    let cmd = '';
    while (idx < tokens.length) {
      const t = tokens[idx];
      if (/^[MLHVCQZ]$/.test(t)) {
        cmd = t;
        idx++;
        if (cmd === 'Z') {
          c.closePath();
          continue;
        }
      }
      if (cmd === 'M') {
        cx = parseFloat(tokens[idx++]);
        cy = parseFloat(tokens[idx++]);
        c.moveTo(tx(cx), ty(cy));
        cmd = 'L';
      } else if (cmd === 'L') {
        cx = parseFloat(tokens[idx++]);
        cy = parseFloat(tokens[idx++]);
        c.lineTo(tx(cx), ty(cy));
      } else if (cmd === 'H') {
        cx = parseFloat(tokens[idx++]);
        c.lineTo(tx(cx), ty(cy));
      } else if (cmd === 'V') {
        cy = parseFloat(tokens[idx++]);
        c.lineTo(tx(cx), ty(cy));
      } else if (cmd === 'C') {
        const x1 = parseFloat(tokens[idx++]), y1 = parseFloat(tokens[idx++]);
        const x2 = parseFloat(tokens[idx++]), y2 = parseFloat(tokens[idx++]);
        cx = parseFloat(tokens[idx++]); cy = parseFloat(tokens[idx++]);
        c.bezierCurveTo(tx(x1), ty(y1), tx(x2), ty(y2), tx(cx), ty(cy));
      } else if (cmd === 'Q') {
        const x1 = parseFloat(tokens[idx++]), y1 = parseFloat(tokens[idx++]);
        cx = parseFloat(tokens[idx++]); cy = parseFloat(tokens[idx++]);
        c.quadraticCurveTo(tx(x1), ty(y1), tx(cx), ty(cy));
      } else {
        idx++;
      }
    }
    c.stroke();
  }

  if (def.circles) {
    for (const [cx, cy, r] of def.circles) {
      c.beginPath();
      c.ellipse(tx(cx), ty(cy), Math.max(0.5, r * sx), Math.max(0.5, r * sy), 0, 0, Math.PI * 2);
      if (r <= 1.45) {
        c.fillStyle = stroke;
        c.fill();
      } else {
        c.stroke();
      }
    }
  }
  c.restore();
}

function drawShapeLabel(
  c: DrawingContext,
  el: CanvasElement,
  b: Bounds,
  fill: string,
  stroke: string,
  isDark: boolean,
  ACTIVE_FONT: string,
  editingId: string | null,
  padX = 12,
  padY = 10
) {
  if (editingId === el.id || !el.text || !el.text.trim()) return;
  const fsz = el.fontSize || 14;
  const fStyle = el.fontStyle === 'italic' ? 'italic ' : '';
  const fWeight = el.fontWeight === 'bold' ? '700' : el.fontWeight === 'normal' ? '500' : '600';
  const align = el.textAlign || 'center';
  const vAlign = el.verticalAlign || 'middle';
  const lh = fsz * (el.lineHeight || 1.3);
  const innerW = Math.max(24, b.w - padX * 2);
  const innerH = Math.max(18, b.h - padY * 2);
  const tx = align === 'center' ? b.x + padX + innerW / 2 : align === 'right' ? b.x + padX + innerW : b.x + padX;
  c.fillStyle = el.textColor && el.textColor !== 'transparent'
    ? el.textColor
    : (fill !== 'transparent'
        ? getContrastTextColor(fill, '#f8fafc', '#0f172a')
        : (stroke !== 'transparent' ? stroke : (isDark ? '#f1f5f9' : '#0f172a')));
  c.font = `${fStyle}${fWeight} ${fsz}px ${ACTIVE_FONT}`;
  drawWrappedText(c, el.text, tx, b.y + padY, innerW, lh, align, {
    decoration: el.textDecoration,
    fontSize: fsz,
    boxH: innerH,
    vAlign,
  });
}

function traceStroke(target: Pick<DrawingContext, 'moveTo' | 'lineTo' | 'quadraticCurveTo'>, points: Point[]) {
  target.moveTo(points[0].x, points[0].y);
  if (points.length === 1) {
    target.lineTo(points[0].x + 0.1, points[0].y + 0.1);
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const current = points[i], next = points[i + 1];
      target.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }
    const last = points[points.length - 1];
    target.lineTo(last.x, last.y);
  }
}

export function drawElement(
  c: DrawingContext,
  el: CanvasElement,
  editingId: string | null,
  theme: ThemeMode = 'light',
  defaultFont?: string,
  drawEmbeddedImage?: (source: string, bounds: Bounds) => void,
  prepared?: { bounds?: Bounds; strokes?: WeakMap<Point[], Path2D>; images?: { get(element: CanvasElement, source: string): HTMLImageElement | undefined } },
) {
  if (el.hidden || el.containerOnly) return;
  c.save();
  c.globalAlpha = el.opacity ?? 1;
  const isDark = theme === 'dark';
  const ACTIVE_FONT = el.fontFamily || defaultFont || CANVAS_FONT;
  const noStroke = el.stroke === 'transparent';
  let stroke = noStroke ? 'transparent' : (el.stroke || (isDark ? '#e3e3ea' : '#0f172a'));
  if (isDark && isDarkInkColor(stroke)) {
    stroke = el.type.startsWith('wf-') ? '#484857' : '#e3e3ea';
  }
  const fill = el.fill || 'transparent';
  const sw = el.strokeWidth || 2;
  const r = el.radius !== undefined ? el.radius : 10;
  const dash = getDashPattern(el.strokeStyle, sw);
  const b = prepared?.bounds ?? getBounds(el);
  if ((el.rotation && el.rotation % 360 !== 0) || el.flipX || el.flipY) {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    c.translate(cx, cy);
    if (el.rotation && el.rotation % 360 !== 0) c.rotate((el.rotation * Math.PI) / 180);
    if (el.flipX || el.flipY) c.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    c.translate(-cx, -cy);
  }

  if (el.type === 'path' && el.vector) {
    const vector = el.vector;
    const hasFill = fill !== 'transparent';
    c.fillStyle = fill;
    c.strokeStyle = el.stroke;
    c.lineWidth = sw;
    c.lineCap = vector.lineCap;
    c.lineJoin = vector.lineJoin;
    c.setLineDash(el.strokeStyle ? dash : vector.dash);
    if (vector.shadow && !c.renderOptions?.fastRender) {
      c.shadowColor = vector.shadow.color;
      c.shadowBlur = vector.shadow.blur;
      c.shadowOffsetY = vector.shadow.offsetY;
    }
    if (c.paintVector) c.paintVector(vector.path, vectorTransform(vector, b), hasFill, !noStroke);
    else {
      const path = vectorPath(vector, b);
      if (hasFill) c.fill(path);
      if (!noStroke) c.stroke(path);
    }
  } else if (el.type === 'pen' || el.type === 'pen-arrow' || el.type === 'highlighter') {
    const pts = el.points || [];
    if (pts.length > 0) {
      c.strokeStyle = stroke;
      c.lineWidth = el.type === 'highlighter' ? Math.max(14, sw * 4.5) : sw;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.setLineDash(el.type === 'highlighter' ? [] : dash);
      if (el.type === 'highlighter') c.globalAlpha = (el.opacity ?? 1) * 0.34;
      const strokes = prepared?.strokes;
      if (strokes) {
        let path = strokes.get(pts);
        if (!path) {
          path = new Path2D();
          traceStroke(path, pts);
          strokes.set(pts, path);
        }
        c.stroke(path);
      } else {
        c.beginPath();
        traceStroke(c, pts);
        c.stroke();
      }
      if ((el.type === 'pen' || el.type === 'pen-arrow') && pts.length >= 2) {
        const head = el.arrowHead ?? (el.type === 'pen-arrow' ? 'arrow' : 'none');
        if (head !== 'none') {
          const end = pts[pts.length - 1];
          const prev = pts[Math.max(0, pts.length - 4)];
          const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
          c.setLineDash([]);
          drawHead(c, end.x, end.y, angle, head, sw, stroke);
          const startHead = el.startArrowHead ?? (head === 'double' ? 'arrow' : 'none');
          if (startHead !== 'none') {
            const p0 = pts[0], p1 = pts[Math.min(pts.length - 1, 3)];
            drawHead(c, p0.x, p0.y, Math.atan2(p0.y - p1.y, p0.x - p1.x), startHead, sw, stroke);
          }
        }
      }
    }
  } else if (el.type === 'rect') {
    roundRectPath(c, b.x, b.y, b.w, b.h, r);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, b, fill, stroke, isDark, ACTIVE_FONT, editingId);
  } else if (el.type === 'ellipse') {
    c.beginPath();
    c.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(1, b.w / 2), Math.max(1, b.h / 2), 0, 0, Math.PI * 2);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, b, fill, stroke, isDark, ACTIVE_FONT, editingId, Math.round(b.w * 0.16), Math.round(b.h * 0.16));
  } else if (el.type === 'diamond') {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const dr = el.radius !== undefined ? el.radius : 0;
    roundPolygonPath(c, [{ x: cx, y: b.y }, { x: b.x + b.w, y: cy }, { x: cx, y: b.y + b.h }, { x: b.x, y: cy }], dr);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, b, fill, stroke, isDark, ACTIVE_FONT, editingId, Math.round(b.w * 0.22), Math.round(b.h * 0.22));
  } else if (el.type === 'triangle') {
    const tr = el.radius !== undefined ? el.radius : 0;
    roundPolygonPath(c, [{ x: b.x + b.w / 2, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }], tr);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, { x: b.x, y: b.y + b.h * 0.26, w: b.w, h: b.h * 0.72 }, fill, stroke, isDark, ACTIVE_FONT, editingId, Math.round(b.w * 0.2), 6);
  } else if (el.type === 'star') {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const rx = b.w / 2, ry = b.h / 2;
    const pts: Point[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const mul = i % 2 === 0 ? 1 : 0.42;
      pts.push({ x: cx + Math.cos(ang) * rx * mul, y: cy + Math.sin(ang) * ry * mul });
    }
    roundPolygonPath(c, pts, 0);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, b, fill, stroke, isDark, ACTIVE_FONT, editingId, Math.round(b.w * 0.24), Math.round(b.h * 0.24));
  } else if (el.type === 'hexagon') {
    const dx = b.w * 0.22;
    const cy = b.y + b.h / 2;
    const hr = el.radius !== undefined ? el.radius : 0;
    roundPolygonPath(c, [
      { x: b.x + dx, y: b.y },
      { x: b.x + b.w - dx, y: b.y },
      { x: b.x + b.w, y: cy },
      { x: b.x + b.w - dx, y: b.y + b.h },
      { x: b.x + dx, y: b.y + b.h },
      { x: b.x, y: cy },
    ], hr);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, b, fill, stroke, isDark, ACTIVE_FONT, editingId, Math.round(dx + 6), 8);
  } else if (el.type === 'parallelogram') {
    const skew = Math.min(b.w * 0.22, 36);
    const pr = el.radius !== undefined ? el.radius : 0;
    roundPolygonPath(c, [
      { x: b.x + skew, y: b.y },
      { x: b.x + b.w, y: b.y },
      { x: b.x + b.w - skew, y: b.y + b.h },
      { x: b.x, y: b.y + b.h },
    ], pr);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    drawShapeLabel(c, el, b, fill, stroke, isDark, ACTIVE_FONT, editingId, Math.round(skew + 6), 8);
  } else if (el.type === 'divider') {
    c.beginPath();
    c.setLineDash(dash);
    c.strokeStyle = stroke;
    c.lineWidth = Math.max(1, sw);
    c.lineCap = 'round';
    if (b.w >= b.h) {
      const my = b.y + b.h / 2;
      c.moveTo(b.x, my);
      c.lineTo(b.x + b.w, my);
    } else {
      const mx = b.x + b.w / 2;
      c.moveTo(mx, b.y);
      c.lineTo(mx, b.y + b.h);
    }
    strokeWithSketch(c);
    c.setLineDash([]);
  } else if (el.type === 'placeholder') {
    roundRectPath(c, b.x, b.y, b.w, b.h, r);
    c.fillStyle = fill !== 'transparent' ? fill : (isDark ? 'rgba(148,163,184,0.08)' : '#f8fafc');
    c.fill();
    if (!noStroke) {
      c.setLineDash(dash);
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      strokeWithSketch(c);
      c.save();
      c.globalAlpha *= 0.35;
      c.lineWidth = Math.max(1, sw * 0.75);
      c.beginPath();
      c.moveTo(b.x + 2, b.y + 2);
      c.lineTo(b.x + b.w - 2, b.y + b.h - 2);
      c.moveTo(b.x + b.w - 2, b.y + 2);
      c.lineTo(b.x + 2, b.y + b.h - 2);
      c.stroke();
      c.restore();
    }
    drawShapeLabel(c, el, b, fill !== 'transparent' ? fill : (isDark ? '#1e293b' : '#f8fafc'), stroke, isDark, ACTIVE_FONT, editingId);
  } else if (el.type === 'icon') {
    if (fill !== 'transparent') {
      roundRectPath(c, b.x, b.y, b.w, b.h, Math.min(r, b.w / 2, b.h / 2));
      c.fillStyle = fill;
      c.fill();
    }
    const iconPad = fill !== 'transparent' ? Math.min(b.w, b.h) * 0.16 : 0;
    const iconBounds = { x: b.x + iconPad, y: b.y + iconPad, w: Math.max(8, b.w - iconPad * 2), h: Math.max(8, b.h - iconPad * 2) };
    const iconStroke = noStroke
      ? (fill !== 'transparent' ? getContrastTextColor(fill, '#f8fafc', '#0f172a') : (isDark ? '#e3e3ea' : '#0f172a'))
      : stroke;
    drawIconPaths(c, el.iconName || 'star', iconBounds, iconStroke, sw);
  } else if (el.type === 'callout') {
    const tail = 14;
    const bh = Math.max(24, b.h - tail);
    const cr = el.radius !== undefined ? el.radius : 12;
    const tailPos = el.calloutTail || 'bl';
    const isTop = tailPos === 'tl' || tailPos === 'tr';
    const isRight = tailPos === 'br' || tailPos === 'tr';
    const bodyY = isTop ? b.y + tail : b.y;
    const baseY = isTop ? bodyY + 1 : bodyY + bh - 1;
    const tipY = isTop ? b.y : b.y + b.h;
    const tLeft = isRight ? b.x + b.w - 38 : b.x + 22;
    const tTip = isRight ? b.x + b.w - 12 : b.x + 12;
    const tRight = isRight ? b.x + b.w - 22 : b.x + 38;
    const resolvedFill = fill !== 'transparent' ? fill : (isDark ? '#232329' : '#ffffff');
    roundRectPath(c, b.x, bodyY, b.w, bh, cr);
    c.fillStyle = resolvedFill;
    c.fill();
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    c.beginPath();
    c.moveTo(tLeft, baseY);
    c.lineTo(tTip, tipY);
    c.lineTo(tRight, baseY);
    c.closePath();
    c.fillStyle = resolvedFill;
    c.fill();
    if (!noStroke) {
      c.setLineDash(dash);
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      c.beginPath();
      c.moveTo(tLeft, isTop ? bodyY : bodyY + bh);
      c.lineTo(tTip, tipY);
      c.lineTo(tRight, isTop ? bodyY : bodyY + bh);
      strokeWithSketch(c);
      c.setLineDash([]);
    }
    if (editingId !== el.id && el.text) {
      const cf = el.fontSize || 13;
      const cs = el.fontStyle === 'italic' ? 'italic ' : '';
      const cw = el.fontWeight === 'bold' ? '700' : el.fontWeight === 'normal' ? '400' : '600';
      const ca = el.textAlign || 'left';
      const cMaxW = Math.max(40, b.w - 24);
      const cx = ca === 'center' ? b.x + 12 + cMaxW / 2 : ca === 'right' ? b.x + 12 + cMaxW : b.x + 12;
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (fill !== 'transparent' ? getContrastTextColor(fill, '#f8fafc', '#0f172a') : (isDark ? '#f1f5f9' : '#0f172a'));
      c.font = `${cs}${cw} ${cf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, el.text, cx, bodyY + 12, cMaxW, cf * (el.lineHeight || 1.32), ca, {
        decoration: el.textDecoration,
        fontSize: cf,
        boxH: Math.max(16, bh - 24),
        vAlign: el.verticalAlign || 'top',
      });
    }
  } else if (el.type === 'line' || el.type === 'arrow') {
    const x2 = el.x2 ?? el.x + el.w;
    const y2 = el.y2 ?? el.y + el.h;
    const connStyle = el.connectorStyle || 'straight';
    c.strokeStyle = stroke;
    c.lineWidth = sw;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash(dash);
    c.beginPath();
    let endAngle = Math.atan2(y2 - el.y, x2 - el.x);
    let startAngle = endAngle + Math.PI;
    if (connStyle === 'curved') {
      const dx = (x2 - el.x) * 0.5;
      const c1x = el.x + dx;
      const c1y = el.y;
      const c2x = x2 - dx;
      const c2y = y2;
      c.moveTo(el.x, el.y);
      c.bezierCurveTo(c1x, c1y, c2x, c2y, x2, y2);
      endAngle = Math.atan2(y2 - c2y, x2 - c2x);
      startAngle = Math.atan2(el.y - c1y, el.x - c1x);
    } else if (connStyle === 'elbow') {
      const mx = (el.x + x2) / 2;
      c.moveTo(el.x, el.y);
      c.lineTo(mx, el.y);
      c.lineTo(mx, y2);
      c.lineTo(x2, y2);
      endAngle = Math.abs(x2 - mx) > 1 ? Math.atan2(0, x2 - mx) : Math.atan2(y2 - el.y, 0);
      startAngle = Math.abs(el.x - mx) > 1 ? Math.atan2(0, el.x - mx) : Math.atan2(el.y - y2, 0);
    } else if (c.renderOptions?.sketchMode) {
      const len = Math.hypot(x2 - el.x, y2 - el.y);
      const bow = Math.min(4.5, Math.max(1.2, len * 0.015)) * sketchJit(Math.round(len) * 13);
      const mx = (el.x + x2) / 2 - ((y2 - el.y) / Math.max(1, len)) * bow;
      const my = (el.y + y2) / 2 + ((x2 - el.x) / Math.max(1, len)) * bow;
      c.moveTo(el.x, el.y);
      c.quadraticCurveTo(mx, my, x2, y2);
    } else {
      c.moveTo(el.x, el.y);
      c.lineTo(x2, y2);
    }
    strokeWithSketch(c);
    const head = el.arrowHead ?? (el.type === 'arrow' ? 'arrow' : 'none');
    const startHead = el.startArrowHead ?? (head === 'double' ? 'arrow' : 'none');
    c.setLineDash([]);
    drawHead(c, x2, y2, endAngle, head, sw, stroke);
    if (startHead !== 'none') {
      drawHead(c, el.x, el.y, startAngle, startHead, sw, stroke);
    }
    if (editingId !== el.id && el.text && el.text.trim()) {
      const label = el.text.trim();
      const mid = getConnectorMidpoint(el);
      const lf = Math.max(11, Math.min(20, el.fontSize || 12));
      const lw = el.fontWeight === 'bold' ? '700' : '600';
      c.font = `${lw} ${lf}px ${ACTIVE_FONT}`;
      const textW = c.measureText(label).width;
      const padX = 10;
      const pillW = Math.max(36, textW + padX * 2);
      const pillH = Math.max(22, lf + 10);
      roundRectPath(c, mid.x - pillW / 2, mid.y - pillH / 2, pillW, pillH, pillH / 2);
      c.fillStyle = isDark ? '#1e1e26' : '#ffffff';
      c.fill();
      c.strokeStyle = isDark ? '#3f3f52' : '#cbd5e1';
      c.lineWidth = 1.25;
      c.stroke();
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#f1f5f9' : '#0f172a');
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, mid.x, mid.y + 0.5);
    }
  } else if (el.type === 'pin') {
    const r = Math.max(13, Math.min(b.w, b.h) / 2);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    c.shadowColor = 'rgba(15, 23, 42, 0.22)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 8;
    c.shadowOffsetY = 2;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    const pinFill = fill !== 'transparent' ? fill : '#4f46e5';
    c.fillStyle = pinFill;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.25;
    c.stroke();
    const numLabel = String(el.pinNumber ?? 1);
    c.fillStyle = getContrastTextColor(pinFill, '#ffffff', '#0f172a');
    c.font = `700 ${Math.max(11, Math.round(r * 0.92))}px "Inter", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(numLabel, cx, cy + 0.5);
    if (editingId !== el.id && el.text && el.text.trim()) {
      const note = el.text.trim();
      const nf = Math.max(11, Math.min(18, el.fontSize || 12));
      const nw = el.fontWeight === 'bold' ? '700' : '500';
      c.font = `${nw} ${nf}px ${ACTIVE_FONT}`;
      const lines = note.split('\n');
      const maxLineW = Math.min(240, Math.max(...lines.map((ln) => c.measureText(ln).width), 48));
      const lineH = nf * 1.32;
      const boxW = maxLineW + 18;
      const boxH = Math.max(26, lines.length * lineH + 10);
      const bx = cx + r + 8;
      const by = cy - boxH / 2;
      roundRectPath(c, bx, by, boxW, boxH, 8);
      c.fillStyle = isDark ? '#232329' : '#ffffff';
      c.fill();
      c.strokeStyle = isDark ? '#3f3f52' : '#cbd5e1';
      c.lineWidth = 1.25;
      c.stroke();
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#f1f5f9' : '#0f172a');
      drawWrappedText(c, note, bx + 9, by + 6, maxLineW, lineH, 'left');
    }
  } else if (el.type === 'frame') {
    const radF = el.radius !== undefined ? el.radius : 12;
    roundRectPath(c, b.x, b.y, b.w, b.h, radF);
    c.fillStyle = fill !== 'transparent' ? fill : (isDark ? 'rgba(35,35,41,0.45)' : 'rgba(255,255,255,0.65)');
    c.fill();
    if (!noStroke) {
      c.setLineDash(dash.length ? dash : [6, 4]);
      c.strokeStyle = stroke;
      c.lineWidth = Math.max(1.25, sw * 0.75);
      c.stroke();
      c.setLineDash([]);
    }
    if (editingId !== el.id) {
      const alIcon = el.autoLayout?.enabled ? (el.autoLayout.direction === 'horizontal' ? ' ↔' : el.autoLayout.direction === 'wrap' ? ' ⊞' : ' ↕') : '';
      const label = (el.text || 'Frame') + alIcon;
      c.font = `600 12px ${ACTIVE_FONT}`;
      const tw = c.measureText(label).width + 16;
      roundRectPath(c, b.x, b.y - 26, Math.min(b.w, Math.max(58, tw)), 22, 6);
      c.fillStyle = isDark ? '#232329' : '#ffffff';
      c.fill();
      c.strokeStyle = isDark ? '#34343f' : '#e6e6ef';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#c7c5ff' : '#4f46e5');
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, b.x + 8, b.y - 15, Math.max(40, b.w - 16));
    }
  } else if (el.type === 'image') {
    const radI = el.radius !== undefined ? el.radius : 8;
    roundRectPath(c, b.x, b.y, b.w, b.h, radI);
    c.fillStyle = isDark ? '#232329' : '#f1f5f9';
    c.fill();
    if (el.imageSrc) {
      const source = el.imageSrc;
      const img = drawEmbeddedImage ? undefined : prepared?.images?.get(el, source);
      if (drawEmbeddedImage || (img?.complete && img.naturalWidth > 0)) {
        c.save();
        roundRectPath(c, b.x, b.y, b.w, b.h, radI);
        c.clip();
        if (drawEmbeddedImage) drawEmbeddedImage(source, b);
        else if (img) c.drawImage?.(img, b.x, b.y, b.w, b.h);
        c.restore();
      }
    }
    if (!noStroke) {
      roundRectPath(c, b.x, b.y, b.w, b.h, radI);
      c.setLineDash(dash);
      c.strokeStyle = stroke;
      c.lineWidth = Math.max(1, sw * 0.75);
      c.stroke();
      c.setLineDash([]);
    }
  } else if (el.type === 'text') {
    if (editingId !== el.id) {
      const fsize = el.fontSize || 18;
      const explicitTextCol = el.textColor && el.textColor !== 'transparent' ? el.textColor : null;
      c.fillStyle = explicitTextCol ?? (el.textPlacement
        ? (isDark && isDarkInkColor(el.stroke) ? '#e3e3ea' : el.stroke)
        : stroke);
      if (el.textPlacement) {
        const { align, offsetX, offsetY, weight, maxWidth } = el.textPlacement;
        c.font = `${weight} ${fsize}px ${ACTIVE_FONT}`;
        c.textAlign = align;
        c.textBaseline = 'alphabetic';
        (el.text ?? '').split('\n').forEach((line, i) => {
          c.fillText(line, b.x + offsetX, b.y + offsetY + i * fsize * 1.28, maxWidth);
        });
      } else {
        const ts = el.fontStyle === 'italic' ? 'italic ' : '';
        const tw = el.fontWeight === 'bold' ? '700' : el.fontWeight === 'normal' ? '400' : '600';
        const ta = el.textAlign || 'left';
        const tMaxW = Math.max(60, b.w);
        const tx = ta === 'center' ? b.x + tMaxW / 2 : ta === 'right' ? b.x + tMaxW : b.x + 2;
        c.font = `${ts}${tw} ${fsize}px ${ACTIVE_FONT}`;
        drawWrappedText(c, el.text || 'Text', tx, b.y + 2, tMaxW, fsize * (el.lineHeight || 1.28), ta, {
          decoration: el.textDecoration,
          fontSize: fsize,
          boxH: Math.max(fsize, b.h - 4),
          vAlign: el.verticalAlign || 'top',
        });
      }
    }
  } else if (el.type === 'sticky') {
    const variant = el.stickyVariant || 'classic';
    const noteColor = fill !== 'transparent' ? fill : '#fef08a';
    const sr = el.radius !== undefined ? el.radius : (variant === 'taped' || variant === 'pinned' ? 4 : 10);
    const hasExplicitStroke = !noStroke && Boolean(el.stroke);
    const surfaceBg = variant === 'minimal' ? (isDark ? '#232329' : '#ffffff') : noteColor;

    // Soft realistic paper lift shadow
    c.shadowColor = isDark ? 'rgba(0, 0, 0, 0.34)' : 'rgba(15, 23, 42, 0.13)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : (variant === 'outline' ? 4 : 14);
    c.shadowOffsetY = variant === 'outline' ? 2 : 6;

    if (variant === 'classic' && sr <= 14 && b.w >= 48 && b.h >= 48) {
      // Paper peel with real cut bottom-right corner
      const fold = Math.min(20, Math.round(Math.min(b.w, b.h) * 0.14));
      const r0 = Math.min(sr, b.w / 2, b.h / 2);
      c.beginPath();
      c.moveTo(b.x + r0, b.y);
      c.lineTo(b.x + b.w - r0, b.y);
      c.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + r0);
      c.lineTo(b.x + b.w, b.y + b.h - fold);
      c.lineTo(b.x + b.w - fold, b.y + b.h);
      c.lineTo(b.x + r0, b.y + b.h);
      c.quadraticCurveTo(b.x, b.y + b.h, b.x, b.y + b.h - r0);
      c.lineTo(b.x, b.y + r0);
      c.quadraticCurveTo(b.x, b.y, b.x + r0, b.y);
      c.closePath();
      c.fillStyle = surfaceBg;
      c.fill();
      c.shadowColor = 'transparent';
      // Subtle top paper sheen strip
      c.save();
      c.clip();
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.beginPath();
      c.moveTo(b.x, b.y);
      c.lineTo(b.x + b.w, b.y);
      c.lineTo(b.x + b.w, b.y + 18);
      c.lineTo(b.x, b.y + 18);
      c.closePath();
      c.fill();
      c.restore();
      // Subtle edge or explicit stroke
      c.beginPath();
      c.moveTo(b.x + r0, b.y);
      c.lineTo(b.x + b.w - r0, b.y);
      c.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + r0);
      c.lineTo(b.x + b.w, b.y + b.h - fold);
      c.lineTo(b.x + b.w - fold, b.y + b.h);
      c.lineTo(b.x + r0, b.y + b.h);
      c.quadraticCurveTo(b.x, b.y + b.h, b.x, b.y + b.h - r0);
      c.lineTo(b.x, b.y + r0);
      c.quadraticCurveTo(b.x, b.y, b.x + r0, b.y);
      c.closePath();
      c.setLineDash(hasExplicitStroke ? dash : []);
      c.strokeStyle = hasExplicitStroke ? stroke : 'rgba(15,23,42,0.09)';
      c.lineWidth = hasExplicitStroke ? (el.strokeWidth || 1.5) : 1;
      c.stroke();
      c.setLineDash([]);
      // Folded corner flap
      c.beginPath();
      c.moveTo(b.x + b.w - fold, b.y + b.h);
      c.lineTo(b.x + b.w - fold, b.y + b.h - fold);
      c.lineTo(b.x + b.w, b.y + b.h - fold);
      c.closePath();
      c.fillStyle = 'rgba(15,23,42,0.11)';
      c.fill();
      c.strokeStyle = 'rgba(15,23,42,0.08)';
      c.lineWidth = 0.75;
      c.stroke();
    } else {
      roundRectPath(c, b.x, b.y, b.w, b.h, sr);
      c.fillStyle = variant === 'outline' ? (isDark ? 'rgba(35,35,41,0.88)' : '#ffffff') : surfaceBg;
      c.fill();
      c.shadowColor = 'transparent';

      // Variant decorative details clipped cleanly inside card
      c.save();
      roundRectPath(c, b.x, b.y, b.w, b.h, sr);
      c.clip();
      if (variant === 'minimal') {
        c.fillStyle = noteColor;
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x + b.w, b.y);
        c.lineTo(b.x + b.w, b.y + 7);
        c.lineTo(b.x, b.y + 7);
        c.closePath();
        c.fill();
      } else if (variant === 'outline') {
        c.fillStyle = noteColor;
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x + 6, b.y);
        c.lineTo(b.x + 6, b.y + b.h);
        c.lineTo(b.x, b.y + b.h);
        c.closePath();
        c.fill();
      } else if (variant === 'lined') {
        // Subtle header tint + horizontal ruled lines
        c.fillStyle = 'rgba(15,23,42,0.06)';
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x + b.w, b.y);
        c.lineTo(b.x + b.w, b.y + 24);
        c.lineTo(b.x, b.y + 24);
        c.closePath();
        c.fill();
        const lineGap = Math.max(18, Math.round((el.fontSize || 14) * (el.lineHeight || 1.45)));
        c.strokeStyle = 'rgba(15,23,42,0.12)';
        c.lineWidth = 1;
        c.beginPath();
        for (let ly = b.y + 24 + lineGap; ly < b.y + b.h - 8; ly += lineGap) {
          c.moveTo(b.x + 12, ly);
          c.lineTo(b.x + b.w - 12, ly);
        }
        c.stroke();
      }
      c.restore();

      // Border
      roundRectPath(c, b.x, b.y, b.w, b.h, sr);
      if (variant === 'outline') {
        c.setLineDash(hasExplicitStroke ? dash : [5, 4]);
        c.strokeStyle = hasExplicitStroke ? stroke : (isDark ? '#4c4c5d' : '#94a3b8');
        c.lineWidth = hasExplicitStroke ? (el.strokeWidth || 1.5) : 1.4;
        strokeWithSketch(c);
        c.setLineDash([]);
      } else if (hasExplicitStroke || variant === 'minimal') {
        c.setLineDash(hasExplicitStroke ? dash : []);
        c.strokeStyle = hasExplicitStroke ? stroke : (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)');
        c.lineWidth = hasExplicitStroke ? (el.strokeWidth || 1.5) : 1;
        c.stroke();
        c.setLineDash([]);
      } else {
        c.strokeStyle = 'rgba(15,23,42,0.08)';
        c.lineWidth = 1;
        c.stroke();
      }
    }

    // Washi tape strip across top center
    if (variant === 'taped') {
      const tw = Math.min(68, Math.max(36, b.w * 0.38));
      const th = 16;
      c.save();
      c.translate(b.x + b.w / 2, b.y + 1);
      c.rotate(-0.045);
      roundRectPath(c, -tw / 2, -th / 2, tw, th, 2);
      c.fillStyle = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.68)';
      c.fill();
      c.strokeStyle = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)';
      c.lineWidth = 0.85;
      c.stroke();
      c.restore();
    }

    // Pushpin at top center
    if (variant === 'pinned') {
      const px = b.x + b.w / 2;
      const py = b.y + 11;
      // Pin drop shadow
      c.beginPath();
      c.ellipse(px + 2, py + 5, 7, 3.5, 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(15,23,42,0.22)';
      c.fill();
      // Pin head
      c.beginPath();
      c.arc(px, py, 7, 0, Math.PI * 2);
      c.fillStyle = '#e11d48';
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 1.25;
      c.stroke();
      // Glossy dot
      c.beginPath();
      c.arc(px - 2.2, py - 2.2, 2.1, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fill();
    }

    if (editingId !== el.id) {
      const sf = el.fontSize || 14;
      const ss = el.fontStyle === 'italic' ? 'italic ' : '';
      const swWeight = el.fontWeight === 'bold' ? '700' : el.fontWeight === 'normal' ? '400' : '500';
      const sa = el.textAlign || 'left';
      const padL = variant === 'outline' ? 18 : 16;
      const padR = 16;
      const padT = variant === 'pinned' ? 28 : variant === 'lined' ? 30 : variant === 'minimal' ? 18 : 16;
      const padB = 16;
      const sMaxW = Math.max(40, b.w - padL - padR);
      const sx = sa === 'center' ? b.x + padL + sMaxW / 2 : sa === 'right' ? b.x + padL + sMaxW : b.x + padL;
      const textBg = variant === 'minimal' || variant === 'outline'
        ? (isDark ? '#232329' : '#ffffff')
        : noteColor;
      c.fillStyle = el.textColor && el.textColor !== 'transparent'
        ? el.textColor
        : getContrastTextColor(textBg, '#f8fafc', '#1e293b');
      c.font = `${ss}${swWeight} ${sf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, el.text || 'Sticky note', sx, b.y + padT, sMaxW, sf * (el.lineHeight || 1.38), sa, {
        decoration: el.textDecoration,
        fontSize: sf,
        boxH: Math.max(20, b.h - padT - padB),
        vAlign: el.verticalAlign || 'top',
      });
    }
  } else if (el.type === 'note-checklist') {
    const noteBg = fill !== 'transparent' ? fill : '#fef9c3';
    const sr = el.radius !== undefined ? el.radius : 12;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.32)' : 'rgba(15,23,42,0.12)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 12;
    c.shadowOffsetY = 5;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = noteBg;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = !noStroke && el.stroke ? stroke : 'rgba(15,23,42,0.12)';
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1;
    c.stroke();

    if (editingId !== el.id) {
      const baseTextColor = el.textColor && el.textColor !== 'transparent'
        ? el.textColor
        : getContrastTextColor(noteBg, '#f8fafc', '#1e293b');
      const lines = (el.text || 'Checklist\n[x] Define flow\n[ ] Review copy\n[ ] Share link').split('\n');
      const title = lines[0] || 'Checklist';
      const items = lines.slice(1).filter((l) => l.trim().length > 0);
      const sf = el.fontSize || 13;
      c.fillStyle = baseTextColor;
      c.font = `700 ${sf + 1}px ${ACTIVE_FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText(title, b.x + 14, b.y + 13, Math.max(40, b.w - 28));
      // Divider under header
      c.beginPath();
      c.moveTo(b.x + 14, b.y + 13 + sf + 9);
      c.lineTo(b.x + b.w - 14, b.y + 13 + sf + 9);
      c.strokeStyle = 'rgba(15,23,42,0.14)';
      c.lineWidth = 1;
      c.stroke();

      let curY = b.y + 13 + sf + 17;
      const rowH = Math.max(22, Math.round(sf * 1.65));
      for (const raw of items) {
        if (curY + rowH * 0.7 > b.y + b.h - 8) break;
        const checked = /^\[[xX✓✔]\]\s*/.test(raw.trim());
        const label = raw.trim().replace(/^\[[ xX✓✔]?\]\s*/, '');
        const boxSz = 13;
        const bx = b.x + 14;
        const by = curY + 1;
        roundRectPath(c, bx, by, boxSz, boxSz, 3.5);
        if (checked) {
          c.fillStyle = '#4f46e5';
          c.fill();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 1.8;
          c.beginPath();
          c.moveTo(bx + 3, by + 6.5);
          c.lineTo(bx + 5.6, by + 9.4);
          c.lineTo(bx + 10.2, by + 3.8);
          c.stroke();
        } else {
          c.fillStyle = 'rgba(255,255,255,0.65)';
          c.fill();
          c.strokeStyle = 'rgba(15,23,42,0.35)';
          c.lineWidth = 1.25;
          c.stroke();
        }
        c.fillStyle = baseTextColor;
        c.globalAlpha = checked ? (el.opacity ?? 1) * 0.55 : (el.opacity ?? 1);
        c.font = `500 ${sf}px ${ACTIVE_FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(label, bx + boxSz + 8, curY, Math.max(24, b.w - 46));
        if (checked && label) {
          const lw = Math.min(c.measureText(label).width, Math.max(24, b.w - 46));
          c.beginPath();
          c.moveTo(bx + boxSz + 8, curY + sf * 0.55);
          c.lineTo(bx + boxSz + 8 + lw, curY + sf * 0.55);
          c.strokeStyle = baseTextColor;
          c.lineWidth = 1;
          c.stroke();
        }
        c.globalAlpha = el.opacity ?? 1;
        curY += rowH;
      }
    }
  } else if (el.type === 'note-card') {
    // Classic Ruled Index Card
    const cardBg = fill !== 'transparent' ? fill : (isDark ? '#232329' : '#fffdf7');
    const sr = el.radius !== undefined ? el.radius : 8;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.32)' : 'rgba(15,23,42,0.11)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 12;
    c.shadowOffsetY = 5;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = cardBg;
    c.fill();
    c.shadowColor = 'transparent';

    c.save();
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.clip();
    // Classic pink/red header rule + faint blue body rules
    const headY = b.y + 36;
    c.strokeStyle = isDark ? 'rgba(244,63,94,0.55)' : 'rgba(244,63,94,0.45)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(b.x, headY);
    c.lineTo(b.x + b.w, headY);
    c.stroke();
    c.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(59,130,246,0.18)';
    c.lineWidth = 1;
    c.beginPath();
    for (let ly = headY + 22; ly < b.y + b.h - 6; ly += 22) {
      c.moveTo(b.x, ly);
      c.lineTo(b.x + b.w, ly);
    }
    c.stroke();
    c.restore();

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.strokeStyle = !noStroke && el.stroke ? stroke : (isDark ? '#3a3a48' : 'rgba(15,23,42,0.14)');
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1;
    c.stroke();

    if (editingId !== el.id) {
      const textCol = el.textColor && el.textColor !== 'transparent'
        ? el.textColor
        : getContrastTextColor(cardBg, '#f8fafc', '#1e293b');
      const parts = (el.text || 'Index Card\nCapture user stories, ideas, or edge cases here.').split('\n');
      const sf = el.fontSize || 13;
      c.fillStyle = textCol;
      c.font = `700 ${sf + 1}px ${ACTIVE_FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(parts[0] || 'Index Card', b.x + 14, b.y + 18, Math.max(40, b.w - 28));
      c.font = `500 ${sf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, parts.slice(1).join('\n'), b.x + 14, b.y + 42, Math.max(40, b.w - 28), 22, 'left');
    }
  } else if (el.type === 'note-todo') {
    // Kanban / Task Card
    const accent = fill !== 'transparent' ? fill : '#6366f1';
    const cardBg = isDark ? '#232329' : '#ffffff';
    const sr = el.radius !== undefined ? el.radius : 12;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.1)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 12;
    c.shadowOffsetY = 4;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = cardBg;
    c.fill();
    c.shadowColor = 'transparent';

    c.save();
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.clip();
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(b.x, b.y);
    c.lineTo(b.x + 5, b.y);
    c.lineTo(b.x + 5, b.y + b.h);
    c.lineTo(b.x, b.y + b.h);
    c.closePath();
    c.fill();
    c.restore();

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.strokeStyle = !noStroke && el.stroke ? stroke : (isDark ? '#34343f' : '#e2e8f0');
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1.25;
    c.stroke();

    if (editingId !== el.id) {
      const lines = (el.text || 'IN PROGRESS\nRedesign onboarding flow\nOwner: UX · P1').split('\n');
      const badge = (lines[0] || 'TODO').trim();
      const title = lines[1] || 'Task title';
      const meta = lines.slice(2).join(' · ');
      const sf = el.fontSize || 13;

      // Status pill
      c.font = `700 10px "Inter", system-ui, sans-serif`;
      const pillW = Math.min(b.w - 32, Math.max(46, c.measureText(badge.toUpperCase()).width + 14));
      roundRectPath(c, b.x + 16, b.y + 12, pillW, 18, 9);
      c.fillStyle = accent;
      c.globalAlpha = (el.opacity ?? 1) * 0.16;
      c.fill();
      c.globalAlpha = el.opacity ?? 1;
      c.fillStyle = accent;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(badge.toUpperCase(), b.x + 23, b.y + 21, pillW - 12);

      // Title
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#f1f5f9' : '#0f172a');
      c.font = `700 ${sf + 1}px ${ACTIVE_FONT}`;
      drawWrappedText(c, title, b.x + 16, b.y + 38, Math.max(40, b.w - 30), (sf + 1) * 1.32, 'left');

      // Footer meta
      if (meta) {
        c.fillStyle = isDark ? '#94a3b8' : '#64748b';
        c.font = `500 11px ${ACTIVE_FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'bottom';
        c.fillText(meta, b.x + 16, b.y + b.h - 11, Math.max(40, b.w - 30));
      }
    }
  } else if (el.type === 'note-feedback') {
    // Reviewer Comment Card
    const accent = fill !== 'transparent' ? fill : '#3b82f6';
    const cardBg = isDark ? '#232329' : '#ffffff';
    const sr = el.radius !== undefined ? el.radius : 14;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.12)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 14;
    c.shadowOffsetY = 5;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = cardBg;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = !noStroke && el.stroke ? stroke : (isDark ? '#3a3a48' : '#dbeafe');
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1.5;
    c.stroke();

    if (editingId !== el.id) {
      const lines = (el.text || 'Design Review\nCan we simplify this step to 2 fields?').split('\n');
      const author = (lines[0] || 'Reviewer').trim();
      const body = lines.slice(1).join('\n') || 'Add feedback comment…';
      const initials = author.split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase() || 'DR';
      const sf = el.fontSize || 13;

      // Avatar badge
      c.beginPath();
      c.arc(b.x + 24, b.y + 24, 11, 0, Math.PI * 2);
      c.fillStyle = accent;
      c.fill();
      c.fillStyle = getContrastTextColor(accent, '#ffffff', '#0f172a');
      c.font = `700 10px "Inter", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(initials, b.x + 24, b.y + 24.5);

      // Author name
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#e2e8f0' : '#0f172a');
      c.font = `700 ${sf}px ${ACTIVE_FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(author, b.x + 42, b.y + 24, Math.max(40, b.w - 56));

      // Comment body
      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#cbd5e1' : '#334155');
      c.font = `500 ${sf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, body, b.x + 14, b.y + 44, Math.max(40, b.w - 28), sf * (el.lineHeight || 1.38), 'left');
    }
  } else if (el.type === 'note-decision') {
    // Decision / Assumption Callout Banner
    const accent = fill !== 'transparent' ? fill : '#10b981';
    const cardBg = isDark ? 'rgba(16,185,129,0.12)' : '#ecfdf5';
    const sr = el.radius !== undefined ? el.radius : 10;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = fill !== 'transparent' ? fill : cardBg;
    c.globalAlpha = fill !== 'transparent' ? (el.opacity ?? 1) * 0.16 : (el.opacity ?? 1);
    c.fill();
    c.globalAlpha = el.opacity ?? 1;

    c.save();
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.clip();
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(b.x, b.y);
    c.lineTo(b.x + 5, b.y);
    c.lineTo(b.x + 5, b.y + b.h);
    c.lineTo(b.x, b.y + b.h);
    c.closePath();
    c.fill();
    c.restore();

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.strokeStyle = !noStroke && el.stroke ? stroke : accent;
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1.25;
    c.stroke();

    if (editingId !== el.id) {
      const lines = (el.text || 'DECISION\nUse single-column checkout to reduce drop-off.').split('\n');
      const heading = lines[0] || 'DECISION';
      const body = lines.slice(1).join('\n');
      const sf = el.fontSize || 13;

      c.beginPath();
      c.arc(b.x + 22, b.y + 22, 9, 0, Math.PI * 2);
      c.fillStyle = accent;
      c.fill();
      c.fillStyle = getContrastTextColor(accent, '#ffffff', '#0f172a');
      c.font = `700 11px "Inter", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('★', b.x + 22, b.y + 22.5);

      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#f8fafc' : '#0f172a');
      c.font = `700 ${sf}px ${ACTIVE_FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(heading, b.x + 38, b.y + 22, Math.max(40, b.w - 50));

      if (body) {
        c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#cbd5e1' : '#334155');
        c.font = `500 ${sf}px ${ACTIVE_FONT}`;
        drawWrappedText(c, body, b.x + 16, b.y + 39, Math.max(40, b.w - 28), sf * (el.lineHeight || 1.38), 'left');
      }
    }
  } else if (el.type === 'note-quote') {
    // User Research Quote / Insight Card
    const noteBg = fill !== 'transparent' ? fill : '#f3e8ff';
    const sr = el.radius !== undefined ? el.radius : 14;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.32)' : 'rgba(15,23,42,0.1)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 12;
    c.shadowOffsetY = 5;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = noteBg;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = !noStroke && el.stroke ? stroke : 'rgba(15,23,42,0.1)';
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1;
    c.stroke();

    if (editingId !== el.id) {
      const textCol = el.textColor && el.textColor !== 'transparent'
        ? el.textColor
        : getContrastTextColor(noteBg, '#f8fafc', '#1e293b');
      const lines = (el.text || 'I expected to see my saved items right on the home screen.\n— User Interview #4').split('\n');
      const hasAttr = lines.length > 1 && lines[lines.length - 1].trim().startsWith('—');
      const attr = hasAttr ? lines[lines.length - 1].trim() : '';
      const quote = (hasAttr ? lines.slice(0, -1) : lines).join('\n');
      const sf = el.fontSize || 14;

      // Oversized decorative quote mark
      c.fillStyle = textCol;
      c.globalAlpha = (el.opacity ?? 1) * 0.22;
      c.font = `700 42px Georgia, serif`;
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('“', b.x + 12, b.y + 4);
      c.globalAlpha = el.opacity ?? 1;

      c.fillStyle = textCol;
      c.font = `italic 500 ${sf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, quote, b.x + 18, b.y + 30, Math.max(40, b.w - 36), sf * (el.lineHeight || 1.4), 'left');

      if (attr) {
        c.fillStyle = textCol;
        c.globalAlpha = (el.opacity ?? 1) * 0.72;
        c.font = `700 11.5px ${ACTIVE_FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'bottom';
        c.fillText(attr, b.x + 18, b.y + b.h - 12, Math.max(40, b.w - 36));
        c.globalAlpha = el.opacity ?? 1;
      }
    }
  } else if (el.type === 'link-card') {
    const accent = fill !== 'transparent' ? fill : '#4f46e5';
    const cardBg = isDark ? '#232329' : '#ffffff';
    const sr = el.radius !== undefined ? el.radius : 12;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.34)' : 'rgba(15,23,42,0.1)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 12;
    c.shadowOffsetY = 4;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = cardBg;
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = !noStroke && el.stroke ? stroke : (isDark ? '#34343f' : '#e2e8f0');
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1.25;
    c.stroke();

    // Left icon tile
    const tileSz = Math.min(44, Math.max(30, b.h - 28));
    const tx = b.x + 14;
    const ty = b.y + (b.h - tileSz) / 2;
    roundRectPath(c, tx, ty, tileSz, tileSz, 9);
    c.fillStyle = accent;
    c.globalAlpha = (el.opacity ?? 1) * 0.14;
    c.fill();
    c.globalAlpha = el.opacity ?? 1;
    // Crisp chain/link glyph
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.lineCap = 'round';
    const lcx = tx + tileSz / 2;
    const lcy = ty + tileSz / 2;
    c.beginPath();
    c.arc(lcx - 3.5, lcy + 2.5, 4.5, Math.PI * 0.35, Math.PI * 1.45);
    c.stroke();
    c.beginPath();
    c.arc(lcx + 3.5, lcy - 2.5, 4.5, -Math.PI * 0.65, Math.PI * 0.45);
    c.stroke();
    c.beginPath();
    c.moveTo(lcx - 2.5, lcy + 1.5);
    c.lineTo(lcx + 2.5, lcy - 1.5);
    c.stroke();

    if (editingId !== el.id) {
      const lines = (el.text || 'Spec Document\nReference link & notes').split('\n');
      const title = lines[0] || 'Spec Link';
      const desc = lines.slice(1).join(' ');
      const rawUrl = (el.linkUrl || '').trim();
      let domain = rawUrl;
      try {
        if (rawUrl) domain = new URL(rawUrl).hostname.replace(/^www\./, '');
      } catch {
        domain = rawUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'example.com';
      }
      const textX = tx + tileSz + 12;
      const maxW = Math.max(48, b.w - (tileSz + 40));
      const sf = el.fontSize || 13;

      c.fillStyle = el.textColor && el.textColor !== 'transparent' ? el.textColor : (isDark ? '#f1f5f9' : '#0f172a');
      c.font = `700 ${sf}px ${ACTIVE_FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText(title, textX, b.y + 14, maxW - 18);

      // External arrow badge top-right
      c.fillStyle = accent;
      c.font = `700 12px "Inter", system-ui, sans-serif`;
      c.textAlign = 'right';
      c.fillText('↗', b.x + b.w - 13, b.y + 13);

      // Domain badge pill
      if (domain) {
        c.font = `600 10px "JetBrains Mono", ui-monospace, monospace`;
        const dw = Math.min(maxW, c.measureText(domain).width + 12);
        roundRectPath(c, textX, b.y + 14 + sf + 6, dw, 18, 6);
        c.fillStyle = isDark ? 'rgba(148,163,184,0.14)' : '#f1f5f9';
        c.fill();
        c.fillStyle = accent;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(domain, textX + 6, b.y + 14 + sf + 15, dw - 10);
      }

      if (desc && b.h >= 78) {
        c.fillStyle = isDark ? '#94a3b8' : '#64748b';
        c.font = `500 11.5px ${ACTIVE_FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(desc, textX, b.y + 14 + sf + 29, maxW);
      }
    }
  } else if (el.type === 'code-block') {
    const bgCol = fill !== 'transparent' ? fill : '#0f172a';
    const sr = el.radius !== undefined ? el.radius : 12;
    const isLightCode = getContrastTextColor(bgCol, '#f8fafc', '#0f172a') === '#0f172a';
    c.shadowColor = isDark ? 'rgba(0,0,0,0.4)' : 'rgba(15,23,42,0.16)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 14;
    c.shadowOffsetY = 5;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = bgCol;
    c.fill();
    c.shadowColor = 'transparent';

    c.save();
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.clip();
    // Header bar
    const headH = 28;
    c.fillStyle = isLightCode ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)';
    c.beginPath();
    c.moveTo(b.x, b.y);
    c.lineTo(b.x + b.w, b.y);
    c.lineTo(b.x + b.w, b.y + headH);
    c.lineTo(b.x, b.y + headH);
    c.closePath();
    c.fill();
    // Window dots
    ['#f87171', '#fbbf24', '#34d399'].forEach((col, i) => {
      c.beginPath();
      c.arc(b.x + 14 + i * 12, b.y + 14, 3.5, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
    });
    // Language pill
    const lang = (el.codeLang || 'JSON').toUpperCase();
    c.font = `700 9.5px "JetBrains Mono", ui-monospace, monospace`;
    c.fillStyle = isLightCode ? '#475569' : '#94a3b8';
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillText(lang, b.x + b.w - 12, b.y + 14);
    c.restore();

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.strokeStyle = !noStroke && el.stroke ? stroke : (isLightCode ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.12)');
    c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1;
    c.stroke();

    if (editingId !== el.id) {
      const codeLines = (el.text || '{\n  "ok": true\n}').split('\n');
      const sf = Math.max(10, Math.min(20, el.fontSize || 12));
      const lh = Math.round(sf * 1.48);
      const codeColor = el.textColor && el.textColor !== 'transparent'
        ? el.textColor
        : (isLightCode ? '#0f172a' : '#e2e8f0');
      const gutterColor = isLightCode ? 'rgba(15,23,42,0.35)' : 'rgba(148,163,184,0.45)';
      c.save();
      roundRectPath(c, b.x + 2, b.y + 28, b.w - 4, Math.max(10, b.h - 30), 0);
      c.clip();
      codeLines.forEach((ln, idx) => {
        const ly = b.y + 36 + idx * lh;
        if (ly > b.y + b.h - 8) return;
        c.font = `500 ${sf}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
        c.fillStyle = gutterColor;
        c.textAlign = 'right';
        c.textBaseline = 'top';
        c.fillText(String(idx + 1), b.x + 26, ly);
        c.fillStyle = codeColor;
        c.textAlign = 'left';
        c.fillText(ln, b.x + 34, ly, Math.max(20, b.w - 44));
      });
      c.restore();
    }
  } else if (el.type === 'stamp') {
    const kind = el.stampKind || 'approved';
    const isCircle = kind === 'dot-vote' || kind === 'thumbs-up' || kind === 'question';
    const accent = fill !== 'transparent' ? fill : '#10b981';
    c.shadowColor = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.16)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 10;
    c.shadowOffsetY = 3;
    if (isCircle) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const rad = Math.min(b.w, b.h) / 2;
      c.beginPath();
      c.arc(cx, cy, rad, 0, Math.PI * 2);
      c.fillStyle = accent;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.5;
      c.stroke();
      if (editingId !== el.id) {
        const label = el.text || (kind === 'dot-vote' ? '+1' : kind === 'thumbs-up' ? '👍' : '?');
        const fs = Math.max(12, Math.round(rad * (kind === 'thumbs-up' ? 0.92 : 0.82)));
        c.fillStyle = el.textColor && el.textColor !== 'transparent'
          ? el.textColor
          : getContrastTextColor(accent, '#ffffff', '#0f172a');
        c.font = `800 ${fs}px "Inter", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, cx, cy + 0.5);
      }
    } else {
      const pillR = Math.min(b.h / 2, el.radius !== undefined ? el.radius : b.h / 2);
      roundRectPath(c, b.x, b.y, b.w, b.h, pillR);
      c.fillStyle = accent;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = !noStroke && el.stroke ? stroke : 'rgba(255,255,255,0.45)';
      c.lineWidth = !noStroke && el.stroke ? (el.strokeWidth || 1.5) : 1.5;
      c.stroke();
      if (editingId !== el.id) {
        const prefix = kind === 'approved' ? '✓ ' : kind === 'wip' ? '⚙ ' : kind === 'blocked' ? '✕ ' : '● ';
        const raw = (el.text || kind.toUpperCase()).trim();
        const label = /^[✓⚙✕●]/.test(raw) ? raw : prefix + raw;
        const sf = Math.max(10, Math.min(20, el.fontSize || 12));
        c.fillStyle = el.textColor && el.textColor !== 'transparent'
          ? el.textColor
          : getContrastTextColor(accent, '#ffffff', '#0f172a');
        c.font = `800 ${sf}px "Inter", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, Math.max(24, b.w - 16));
      }
    }
  } else if (el.type === 'swimlane') {
    const orient = el.swimlaneOrientation || 'horizontal';
    const sr = el.radius !== undefined ? el.radius : 12;
    const laneNames = (el.text || 'Phase 1\nPhase 2').split('\n').filter((s) => s.trim().length > 0);
    const lanes = laneNames.length > 0 ? laneNames : ['Section'];
    const baseFill = fill !== 'transparent' ? fill : (isDark ? 'rgba(99,102,241,0.08)' : 'rgba(99,102,241,0.05)');
    const headerFill = fill !== 'transparent' ? fill : (isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.11)');
    const borderCol = !noStroke && el.stroke ? stroke : (isDark ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.28)');

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = baseFill;
    c.globalAlpha = fill !== 'transparent' ? (el.opacity ?? 1) * 0.14 : (el.opacity ?? 1);
    c.fill();
    c.globalAlpha = el.opacity ?? 1;

    c.save();
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.clip();

    const sf = el.fontSize || 13;
    const labelColor = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : (isDark ? '#e2e8f0' : '#1e293b');

    if (orient === 'horizontal') {
      const headerW = Math.min(120, Math.max(72, b.w * 0.16));
      const laneH = b.h / lanes.length;
      // Left header strip
      c.fillStyle = headerFill;
      c.globalAlpha = fill !== 'transparent' ? (el.opacity ?? 1) * 0.24 : (el.opacity ?? 1);
      c.beginPath();
      c.moveTo(b.x, b.y);
      c.lineTo(b.x + headerW, b.y);
      c.lineTo(b.x + headerW, b.y + b.h);
      c.lineTo(b.x, b.y + b.h);
      c.closePath();
      c.fill();
      c.globalAlpha = el.opacity ?? 1;

      // Vertical divider between header and body
      c.strokeStyle = borderCol;
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(b.x + headerW, b.y);
      c.lineTo(b.x + headerW, b.y + b.h);
      c.stroke();

      lanes.forEach((lbl, idx) => {
        const ly = b.y + idx * laneH;
        if (idx > 0) {
          c.setLineDash([6, 4]);
          c.beginPath();
          c.moveTo(b.x, ly);
          c.lineTo(b.x + b.w, ly);
          c.stroke();
          c.setLineDash([]);
        }
        if (editingId !== el.id) {
          c.fillStyle = labelColor;
          c.font = `700 ${sf}px ${ACTIVE_FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(lbl.trim(), b.x + headerW / 2, ly + laneH / 2, headerW - 14);
        }
      });
    } else {
      const headerH = 38;
      const laneW = b.w / lanes.length;
      c.fillStyle = headerFill;
      c.globalAlpha = fill !== 'transparent' ? (el.opacity ?? 1) * 0.24 : (el.opacity ?? 1);
      c.beginPath();
      c.moveTo(b.x, b.y);
      c.lineTo(b.x + b.w, b.y);
      c.lineTo(b.x + b.w, b.y + headerH);
      c.lineTo(b.x, b.y + headerH);
      c.closePath();
      c.fill();
      c.globalAlpha = el.opacity ?? 1;

      c.strokeStyle = borderCol;
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(b.x, b.y + headerH);
      c.lineTo(b.x + b.w, b.y + headerH);
      c.stroke();

      lanes.forEach((lbl, idx) => {
        const lx = b.x + idx * laneW;
        if (idx > 0) {
          c.setLineDash([6, 4]);
          c.beginPath();
          c.moveTo(lx, b.y);
          c.lineTo(lx, b.y + b.h);
          c.stroke();
          c.setLineDash([]);
        }
        if (editingId !== el.id) {
          c.fillStyle = labelColor;
          c.font = `700 ${sf}px ${ACTIVE_FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(lbl.trim(), lx + laneW / 2, b.y + headerH / 2, laneW - 14);
        }
      });
    }
    c.restore();

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.setLineDash(dash.length ? dash : [6, 4]);
    c.strokeStyle = borderCol;
    c.lineWidth = Math.max(1.25, sw * 0.75);
    c.stroke();
    c.setLineDash([]);
  } else if (el.type === 'table') {
    const rows: string[][] = el.tableData?.rows?.length
      ? el.tableData.rows
      : (el.text || 'Col 1 | Col 2 | Col 3\nItem A | Value | Notes\nItem B | Value | Notes')
          .split('\n')
          .map((line) => line.split('|').map((cell) => cell.trim()));
    const nRows = Math.max(1, rows.length);
    const nCols = Math.max(1, ...rows.map((row) => row.length));
    const headerRow = el.tableData?.headerRow ?? true;
    const headerCol = el.tableData?.headerCol ?? false;
    const sr = el.radius !== undefined ? el.radius : 10;
    const tableBg = isDark ? '#1e1e26' : '#ffffff';
    const headerBg = fill !== 'transparent'
      ? fill
      : (isDark ? '#2b2b38' : '#f1f5f9');
    const gridStroke = !noStroke && el.stroke ? stroke : (isDark ? '#383848' : '#cbd5e1');

    c.shadowColor = isDark ? 'rgba(0,0,0,0.3)' : 'rgba(15,23,42,0.08)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 10;
    c.shadowOffsetY = 3;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = tableBg;
    c.fill();
    c.shadowColor = 'transparent';

    c.save();
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.clip();

    const cw = b.w / nCols;
    const rh = b.h / nRows;

    // Header shading
    if (headerRow) {
      c.fillStyle = headerBg;
      c.globalAlpha = fill !== 'transparent' ? (el.opacity ?? 1) * 0.22 : (el.opacity ?? 1);
      c.beginPath();
      c.moveTo(b.x, b.y);
      c.lineTo(b.x + b.w, b.y);
      c.lineTo(b.x + b.w, b.y + rh);
      c.lineTo(b.x, b.y + rh);
      c.closePath();
      c.fill();
      c.globalAlpha = el.opacity ?? 1;
    }
    if (headerCol) {
      c.fillStyle = headerBg;
      c.globalAlpha = fill !== 'transparent' ? (el.opacity ?? 1) * 0.14 : (el.opacity ?? 1) * 0.65;
      c.beginPath();
      c.moveTo(b.x, b.y + (headerRow ? rh : 0));
      c.lineTo(b.x + cw, b.y + (headerRow ? rh : 0));
      c.lineTo(b.x + cw, b.y + b.h);
      c.lineTo(b.x, b.y + b.h);
      c.closePath();
      c.fill();
      c.globalAlpha = el.opacity ?? 1;
    }

    // Grid lines
    c.strokeStyle = gridStroke;
    c.lineWidth = 1;
    c.beginPath();
    for (let rIdx = 1; rIdx < nRows; rIdx++) {
      const ly = b.y + rIdx * rh;
      c.moveTo(b.x, ly);
      c.lineTo(b.x + b.w, ly);
    }
    for (let cIdx = 1; cIdx < nCols; cIdx++) {
      const lx = b.x + cIdx * cw;
      c.moveTo(lx, b.y);
      c.lineTo(lx, b.y + b.h);
    }
    c.stroke();

    // Cell text
    const sf = Math.max(10, Math.min(20, el.fontSize || 12.5));
    const baseText = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : (isDark ? '#e2e8f0' : '#0f172a');
    const mutedText = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : (isDark ? '#cbd5e1' : '#334155');
    for (let rIdx = 0; rIdx < nRows; rIdx++) {
      for (let cIdx = 0; cIdx < nCols; cIdx++) {
        if (editingId === `${el.id}:${rIdx}:${cIdx}` || editingId === el.id) continue;
        const val = rows[rIdx]?.[cIdx] ?? '';
        if (!val) continue;
        const isHdr = (headerRow && rIdx === 0) || (headerCol && cIdx === 0);
        c.fillStyle = isHdr ? baseText : mutedText;
        c.font = `${isHdr ? '700' : '500'} ${sf}px ${ACTIVE_FONT}`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(val, b.x + cIdx * cw + 10, b.y + rIdx * rh + rh / 2, Math.max(16, cw - 18));
      }
    }
    c.restore();

    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.strokeStyle = gridStroke;
    c.lineWidth = Math.max(1.25, sw * 0.75);
    c.stroke();
  } else if (el.type.startsWith('wf-')) {
    drawWireframe(c, el, b, stroke, fill, sw, dash, editingId === el.id, isDark, ACTIVE_FONT);
  }

  c.restore();
}

function drawWireframe(
  c: DrawingContext,
  el: CanvasElement,
  b: { x: number; y: number; w: number; h: number },
  stroke: string,
  fill: string,
  sw: number,
  dash: number[],
  hideText: boolean,
  isDark: boolean,
  ACTIVE_FONT: string
) {
  const hasCustomFill = Boolean(fill && fill !== 'transparent' && fill !== '#ffffff');
  const isDefaultWhite = !hasCustomFill;
  const frameBg = isDefaultWhite ? (isDark ? '#1a1a20' : '#ffffff') : fill;
  const bg = isDefaultWhite ? (isDark ? '#232329' : '#ffffff') : fill;
  const userRadius = el.radius !== undefined ? el.radius : null;
  const rad = (def: number) => (userRadius !== null ? userRadius : def);
  const fScale = el.fontSize ? el.fontSize / 14 : 1;
  const fsz = (def: number) => Math.max(8, Math.round(def * fScale * 10) / 10);
  const applyStroke = () => {
    if (stroke === 'transparent') return;
    c.setLineDash(dash);
    c.strokeStyle = stroke;
    c.lineWidth = Math.max(1, sw);
    strokeWithSketch(c);
    c.setLineDash([]);
  };
  const soft = isDark ? '#2b2b34' : '#f1f5f9';
  const muted = isDark ? '#8e8e9f' : '#64748b';
  const fg = isDark ? '#e3e3ea' : '#0f172a';
  const fgMuted = isDark ? '#b4b4c4' : '#475569';
  const trackBg = isDark ? '#34343f' : '#e2e8f0';
  const borderSub = isDark ? '#3c3c4a' : '#cbd5e1';

  const frameLabel = () => {
    if (!hideText && el.text) {
      c.fillStyle = muted;
      c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`;
      c.textAlign = 'left';
      c.textBaseline = 'bottom';
      c.fillText(el.text, b.x + 6, b.y - 6);
    }
  };

  if (el.type === 'wf-phone' || el.type === 'wf-android') {
    c.shadowColor = 'rgba(15,23,42,0.1)'; c.shadowBlur = c.renderOptions?.fastRender ? 0 : 16; c.shadowOffsetY = 6;
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(el.type === 'wf-phone' ? 30 : 18));
    c.fillStyle = frameBg; c.fill(); c.shadowColor = 'transparent';
    applyStroke();
    if (el.type === 'wf-phone') {
      const nw = Math.min(84, b.w * 0.32);
      roundRectPath(c, b.x + (b.w - nw) / 2, b.y + 10, nw, 18, 9);
      c.fillStyle = isDark ? '#2e2e3a' : '#020617'; c.fill();
    } else {
      c.beginPath(); c.arc(b.x + b.w / 2, b.y + 14, 5, 0, Math.PI * 2);
      c.fillStyle = fg; c.fill();
    }
    const hw = Math.min(96, b.w * 0.36);
    roundRectPath(c, b.x + (b.w - hw) / 2, b.y + b.h - 14, hw, 4, 2);
    c.fillStyle = borderSub; c.fill();
    frameLabel();
  } else if (el.type === 'wf-tablet' || el.type === 'wf-tablet-port') {
    c.shadowColor = 'rgba(15,23,42,0.1)'; c.shadowBlur = c.renderOptions?.fastRender ? 0 : 16; c.shadowOffsetY = 6;
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(20));
    c.fillStyle = frameBg; c.fill(); c.shadowColor = 'transparent';
    applyStroke();
    c.beginPath();
    if (el.type === 'wf-tablet') c.arc(b.x + 12, b.y + b.h / 2, 4, 0, Math.PI * 2);
    else c.arc(b.x + b.w / 2, b.y + 12, 4, 0, Math.PI * 2);
    c.fillStyle = borderSub; c.fill();
    frameLabel();
  } else if (el.type === 'wf-laptop') {
    const baseH = 18;
    const screenH = Math.max(80, b.h - baseH);
    const padX = Math.max(18, b.w * 0.045);
    c.shadowColor = 'rgba(15,23,42,0.12)'; c.shadowBlur = c.renderOptions?.fastRender ? 0 : 16; c.shadowOffsetY = 6;
    roundRectPath(c, b.x + padX, b.y, b.w - padX * 2, screenH, 12);
    c.fillStyle = frameBg; c.fill(); c.shadowColor = 'transparent';
    applyStroke();
    // notch
    roundRectPath(c, b.x + b.w / 2 - 26, b.y + 2, 52, 8, 4);
    c.fillStyle = fg; c.fill();
    // deck base
    roundRectPath(c, b.x, b.y + screenH, b.w, baseH, 8);
    c.fillStyle = borderSub; c.fill();
    c.strokeStyle = '#94a3b8'; c.lineWidth = 1; c.stroke();
    frameLabel();
  } else if (el.type === 'wf-watch') {
    const bandW = b.w * 0.48;
    roundRectPath(c, b.x + (b.w - bandW) / 2, b.y, bandW, 24, 6);
    c.fillStyle = fgMuted; c.fill();
    roundRectPath(c, b.x + (b.w - bandW) / 2, b.y + b.h - 24, bandW, 24, 6);
    c.fillStyle = fgMuted; c.fill();
    // digital crown
    roundRectPath(c, b.x + b.w - 4, b.y + b.h * 0.36, 9, 28, 3);
    c.fillStyle = muted; c.fill();
    roundRectPath(c, b.x + 8, b.y + 20, b.w - 16, b.h - 40, 32);
    c.fillStyle = fill !== 'transparent' ? fill : (isDark ? '#18181d' : '#0f172a'); c.fill();
    c.strokeStyle = '#64748b'; c.lineWidth = 3; c.stroke();
    if (!hideText && el.text) {
      c.fillStyle = trackBg; c.font = `700 ${fsz(13)}px ${ACTIVE_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(el.text, b.x + b.w / 2, b.y + b.h / 2 - 14);
      c.fillStyle = '#818cf8'; c.font = `700 ${fsz(26)}px ${ACTIVE_FONT}`;
      c.fillText('10:09', b.x + b.w / 2, b.y + b.h / 2 + 16);
    }
  } else if (el.type === 'wf-browser') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12));
    c.fillStyle = frameBg; c.fill();
    applyStroke();
    c.fillStyle = soft; roundRectPath(c, b.x + 1, b.y + 1, b.w - 2, 36, 11); c.fill();
    ['#f87171', '#fbbf24', '#34d399'].forEach((col, i) => {
      c.beginPath(); c.arc(b.x + 18 + i * 16, b.y + 19, 5, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    });
    const uw = Math.max(60, b.w - 110);
    roundRectPath(c, b.x + 76, b.y + 9, uw, 20, 6);
    c.fillStyle = isDark ? '#232329' : '#fff'; c.fill(); c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke();
    if (!hideText && el.text) {
      c.fillStyle = muted; c.font = `500 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(el.text, b.x + 86, b.y + 19, uw - 14);
    }
  } else if (el.type === 'wf-navbar') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(6)); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    c.setLineDash(dash); applyStroke(); c.setLineDash([]);
    for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(b.x + 14, b.y + b.h / 2 + i * 5); c.lineTo(b.x + 28, b.y + b.h / 2 + i * 5);
      c.strokeStyle = fgMuted; c.lineWidth = 2; c.stroke();
    }
    c.beginPath(); c.arc(b.x + b.w - 20, b.y + b.h / 2, 8, 0, Math.PI * 2); c.stroke();
    if (!hideText && el.text) {
      c.fillStyle = fg; c.font = `600 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(el.text, b.x + b.w / 2, b.y + b.h / 2, Math.max(40, b.w - 90));
    }
  } else if (el.type === 'wf-sidebar') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(8)); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    applyStroke();
    const items = (el.text || 'Home\nAnalytics\nSettings').split('\n').filter(Boolean);
    if (!hideText) {
      items.forEach((it, i) => {
        const iy = b.y + 14 + i * 34;
        if (iy > b.y + b.h - 20) return;
        if (i === 0) { roundRectPath(c, b.x + 8, iy, b.w - 16, 28, 6); c.fillStyle = '#e0e7ff'; c.fill(); }
        c.fillStyle = i === 0 ? (isDark ? '#8b87f5' : '#4f46e5') : muted;
        c.font = `${i === 0 ? 700 : 500} 12.5px ${ACTIVE_FONT}`;
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(it, b.x + 18, iy + 14, b.w - 28);
      });
    }
  } else if (el.type === 'wf-tabbar') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(8)); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    applyStroke();
    const items = (el.text || 'Home | Search | Profile').split('|').map(s => s.trim()).filter(Boolean);
    const step = b.w / Math.max(1, items.length);
    items.forEach((lbl, i) => {
      const cx = b.x + step * (i + 0.5);
      roundRectPath(c, cx - 7, b.y + 9, 14, 14, 3); c.fillStyle = i === 0 ? '#4f46e5' : '#94a3b8'; c.fill();
      if (!hideText) {
        c.fillStyle = i === 0 ? (isDark ? '#8b87f5' : '#4f46e5') : muted; c.font = `600 ${fsz(10)}px ${ACTIVE_FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(lbl, cx, b.y + 27, step - 8);
      }
    });
  } else if (el.type === 'wf-tabs') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(b.h / 2)); c.fillStyle = hasCustomFill ? fill : trackBg; c.fill();
    const items = (el.text || 'One | Two | Three').split('|').map(s => s.trim()).filter(Boolean);
    const sw2 = (b.w - 6) / Math.max(1, items.length);
    roundRectPath(c, b.x + 3, b.y + 3, sw2, b.h - 6, (b.h - 6) / 2); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill();
    if (!hideText) {
      c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      items.forEach((t, i) => { c.fillStyle = i === 0 ? fg : muted; c.fillText(t, b.x + 3 + sw2 * (i + 0.5), b.y + b.h / 2, sw2 - 6); });
    }
  } else if (el.type === 'wf-breadcrumbs' || el.type === 'wf-pagination') {
    if (!hideText) {
      c.fillStyle = fgMuted; c.font = `500 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(el.text || '', b.x + 8, b.y + b.h / 2, b.w - 16);
    }
  } else if (el.type === 'wf-button') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10));
    c.fillStyle = fill && fill !== 'transparent' && fill !== '#ffffff' ? fill : '#4f46e5'; c.fill();
    if (!hideText) {
      c.fillStyle = '#fff'; c.font = `600 ${fsz(13.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(el.text || 'Button', b.x + b.w / 2, b.y + b.h / 2, b.w - 16);
    }
  } else if (el.type === 'wf-btn-outline' || el.type === 'wf-input' || el.type === 'wf-textarea' || el.type === 'wf-dropdown') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(8)); c.fillStyle = bg; c.fill();
    applyStroke();
    if (!hideText) {
      c.fillStyle = el.type === 'wf-btn-outline' ? fg : muted;
      c.font = `${el.type === 'wf-btn-outline' ? 600 : 500} 13px ${ACTIVE_FONT}`;
      c.textAlign = el.type === 'wf-btn-outline' ? 'center' : 'left';
      c.textBaseline = el.type === 'wf-textarea' ? 'top' : 'middle';
      const tx = el.type === 'wf-btn-outline' ? b.x + b.w / 2 : b.x + 12;
      const ty = el.type === 'wf-textarea' ? b.y + 12 : b.y + b.h / 2;
      c.fillText(el.text || '', tx, ty, b.w - 28);
    }
    if (el.type === 'wf-dropdown') {
      c.strokeStyle = '#64748b'; c.lineWidth = 2; c.beginPath();
      c.moveTo(b.x + b.w - 20, b.y + b.h / 2 - 2);
      c.lineTo(b.x + b.w - 15, b.y + b.h / 2 + 3);
      c.lineTo(b.x + b.w - 10, b.y + b.h / 2 - 2); c.stroke();
    }
  } else if (el.type === 'wf-search') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(b.h / 2)); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    applyStroke();
    c.beginPath(); c.arc(b.x + 17, b.y + b.h / 2 - 1, 5.5, 0, Math.PI * 2); c.strokeStyle = '#64748b'; c.lineWidth = 1.8; c.stroke();
    c.beginPath(); c.moveTo(b.x + 21, b.y + b.h / 2 + 3); c.lineTo(b.x + 25, b.y + b.h / 2 + 7); c.stroke();
    if (!hideText) {
      c.fillStyle = muted; c.font = `500 ${fsz(12.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(el.text || 'Search...', b.x + 32, b.y + b.h / 2, b.w - 42);
    }
  } else if (el.type === 'wf-toggle') {
    if (!hideText) { c.fillStyle = fg; c.font = `500 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(el.text || '', b.x + 4, b.y + b.h / 2); }
    const tx = b.x + b.w - 46, ty = b.y + (b.h - 26) / 2;
    roundRectPath(c, tx, ty, 44, 26, 13); c.fillStyle = '#4f46e5'; c.fill();
    c.beginPath(); c.arc(tx + 31, ty + 13, 10, 0, Math.PI * 2); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill();
  } else if (el.type === 'wf-check') {
    const cy = b.y + (b.h - 18) / 2;
    roundRectPath(c, b.x + 2, cy, 18, 18, 4); c.fillStyle = '#4f46e5'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(b.x + 6, cy + 9); c.lineTo(b.x + 9.5, cy + 12.5); c.lineTo(b.x + 15.5, cy + 5.5); c.stroke();
    if (!hideText) { c.fillStyle = fg; c.font = `500 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(el.text || '', b.x + 28, b.y + b.h / 2); }
  } else if (el.type === 'wf-radio') {
    const rows = (el.text || 'Option A\nOption B').split('\n').filter(Boolean);
    rows.forEach((lbl, i) => {
      const cy = b.y + 18 + i * 28;
      c.beginPath(); c.arc(b.x + 12, cy, 8, 0, Math.PI * 2); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill();
      c.strokeStyle = i === 0 ? '#4f46e5' : '#94a3b8'; c.lineWidth = 2; c.stroke();
      if (i === 0) { c.beginPath(); c.arc(b.x + 12, cy, 4, 0, Math.PI * 2); c.fillStyle = '#4f46e5'; c.fill(); }
      if (!hideText) { c.fillStyle = fg; c.font = `500 ${fsz(12.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(lbl, b.x + 28, cy, b.w - 32); }
    });
  } else if (el.type === 'wf-slider') {
    if (!hideText) { c.fillStyle = fgMuted; c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(el.text || 'Slider', b.x + 4, b.y + 2); }
    const sy = b.y + b.h - 12;
    roundRectPath(c, b.x + 4, sy - 3, b.w - 8, 6, 3); c.fillStyle = borderSub; c.fill();
    roundRectPath(c, b.x + 4, sy - 3, (b.w - 8) * 0.68, 6, 3); c.fillStyle = '#4f46e5'; c.fill();
    c.beginPath(); c.arc(b.x + 4 + (b.w - 8) * 0.68, sy, 8, 0, Math.PI * 2); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill();
    c.strokeStyle = '#4f46e5'; c.lineWidth = 2.4; c.stroke();
  } else if (el.type === 'wf-image') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(8)); c.fillStyle = hasCustomFill ? fill : trackBg; c.fill();
    c.setLineDash(dash); applyStroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(b.x + 4, b.y + 4); c.lineTo(b.x + b.w - 4, b.y + b.h - 4);
    c.moveTo(b.x + b.w - 4, b.y + 4); c.lineTo(b.x + 4, b.y + b.h - 4);
    c.strokeStyle = 'rgba(71,85,105,0.35)'; c.stroke();
    if (!hideText && el.text) {
      c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`;
      const tw = c.measureText(el.text).width + 14;
      roundRectPath(c, b.x + (b.w - tw) / 2, b.y + b.h / 2 - 11, tw, 22, 6);
      c.fillStyle = isDark ? 'rgba(24,24,29,0.9)' : 'rgba(255,255,255,0.88)'; c.fill();
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(el.text, b.x + b.w / 2, b.y + b.h / 2);
    }
  } else if (el.type === 'wf-video') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = isDark ? '#18181d' : '#1e293b'; c.fill();
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2 - 8;
    c.beginPath(); c.arc(cx, cy, 22, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fill();
    c.beginPath(); c.moveTo(cx - 6, cy - 10); c.lineTo(cx + 12, cy); c.lineTo(cx - 6, cy + 10); c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    roundRectPath(c, b.x + 14, b.y + b.h - 18, b.w - 28, 4, 2); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fill();
    roundRectPath(c, b.x + 14, b.y + b.h - 18, (b.w - 28) * 0.36, 4, 2); c.fillStyle = '#818cf8'; c.fill();
    if (!hideText && el.text) {
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = `500 ${fsz(10)}px ${ACTIVE_FONT}`;
      c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText(el.text, b.x + b.w - 14, b.y + b.h - 24);
    }
  } else if (el.type === 'wf-chart') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = bg; c.fill();
    applyStroke();
    if (!hideText) { c.fillStyle = fg; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(el.text || 'Chart', b.x + 12, b.y + 10); }
    const bars = [0.42, 0.72, 0.54, 0.88, 0.65, 0.94];
    const gx = b.x + 16, gy = b.y + 34, gw = b.w - 32, gh = Math.max(20, b.h - 48);
    const gap = 8, bw = Math.max(6, (gw - gap * (bars.length - 1)) / bars.length);
    bars.forEach((v, i) => {
      const bh = gh * v;
      roundRectPath(c, gx + i * (bw + gap), gy + gh - bh, bw, bh, 4);
      c.fillStyle = i === bars.length - 1 ? '#4f46e5' : '#94a3b8'; c.fill();
    });
  } else if (el.type === 'wf-linechart') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = bg; c.fill();
    applyStroke();
    if (!hideText) { c.fillStyle = fg; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(el.text || 'Trend', b.x + 12, b.y + 10); }
    const pts = [0.22, 0.45, 0.36, 0.68, 0.58, 0.88];
    const gx = b.x + 16, gy = b.y + 34, gw = b.w - 32, gh = Math.max(20, b.h - 48);
    c.strokeStyle = '#4f46e5'; c.lineWidth = 2.6; c.lineJoin = 'round';
    c.beginPath();
    pts.forEach((v, i) => {
      const px = gx + (gw / (pts.length - 1)) * i;
      const py = gy + gh * (1 - v);
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    });
    c.stroke();
    pts.forEach((v, i) => {
      const px = gx + (gw / (pts.length - 1)) * i;
      const py = gy + gh * (1 - v);
      c.beginPath(); c.arc(px, py, 3.5, 0, Math.PI * 2); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill(); c.stroke();
    });
  } else if (el.type === 'wf-card') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12)); c.fillStyle = bg; c.fill();
    applyStroke();
    const imgH = Math.max(30, b.h * 0.45);
    roundRectPath(c, b.x + 10, b.y + 10, Math.max(20, b.w - 20), imgH - 10, 6); c.fillStyle = hasCustomFill ? fill : trackBg; c.fill();
    if (!hideText) {
      const parts = (el.text || 'Title\nDescription').split('\n');
      c.fillStyle = fg; c.font = `700 ${fsz(13.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(parts[0] || '', b.x + 12, b.y + imgH + 10, b.w - 24);
      c.fillStyle = muted; c.font = `500 ${fsz(12)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, parts.slice(1).join(' '), b.x + 12, b.y + imgH + 30, b.w - 24, 16);
    }
  } else if (el.type === 'wf-avatar') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = bg; c.fill();
    applyStroke();
    const rr = Math.min(18, b.h / 2 - 8);
    c.beginPath(); c.arc(b.x + 12 + rr, b.y + b.h / 2, rr, 0, Math.PI * 2); c.fillStyle = borderSub; c.fill();
    if (!hideText) {
      const parts = (el.text || 'User\nRole').split('\n');
      c.fillStyle = fg; c.font = `600 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(parts[0] || '', b.x + 22 + rr * 2, b.y + b.h / 2 - 7, b.w - (34 + rr * 2));
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      c.fillText(parts[1] || '', b.x + 22 + rr * 2, b.y + b.h / 2 + 10, b.w - (34 + rr * 2));
    }
  } else if (el.type === 'wf-kpi') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = bg; c.fill();
    applyStroke();
    if (!hideText) {
      const parts = (el.text || 'Metric\n12,480').split('\n');
      c.fillStyle = muted; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(parts[0] || '', b.x + 12, b.y + 12, b.w - 24);
      c.fillStyle = fg; c.font = `700 ${fsz(19)}px ${ACTIVE_FONT}`;
      c.fillText(parts[1] || '', b.x + 12, b.y + 34, b.w - 24);
    }
  } else if (el.type === 'wf-table') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(8)); c.fillStyle = bg; c.fill();
    applyStroke();
    const rows = (el.text || 'Col 1 | Col 2\nA | B').split('\n').filter(Boolean);
    const rh = b.h / Math.max(1, rows.length);
    rows.forEach((row, ri) => {
      if (ri === 0) { roundRectPath(c, b.x + 1, b.y + 1, b.w - 2, rh, 7); c.fillStyle = hasCustomFill ? fill : soft; c.fill(); }
      else { c.beginPath(); c.moveTo(b.x, b.y + ri * rh); c.lineTo(b.x + b.w, b.y + ri * rh); c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke(); }
      const cols = row.split('|').map(s => s.trim());
      const cw = b.w / Math.max(1, cols.length);
      if (!hideText) {
        cols.forEach((val, ci) => {
          c.fillStyle = ri === 0 ? fg : fgMuted;
          c.font = `${ri === 0 ? 700 : 500} 11.5px ${ACTIVE_FONT}`;
          c.textAlign = 'left'; c.textBaseline = 'middle';
          c.fillText(val, b.x + ci * cw + 10, b.y + ri * rh + rh / 2, cw - 16);
        });
      }
    });
  } else if (el.type === 'wf-textblock') {
    if (!hideText) {
      const parts = (el.text || 'Heading\nBody text').split('\n');
      c.fillStyle = stroke; c.font = `700 ${fsz(17)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(parts[0] || '', b.x + 2, b.y + 2, b.w - 4);
      c.fillStyle = fgMuted; c.font = `400 ${fsz(12.5)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, parts.slice(1).join(' '), b.x + 2, b.y + 28, Math.max(40, b.w - 4), 17);
    }
  } else if (el.type === 'wf-modal') {
    c.shadowColor = 'rgba(15,23,42,0.16)'; c.shadowBlur = c.renderOptions?.fastRender ? 0 : 20; c.shadowOffsetY = 8;
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(14)); c.fillStyle = bg; c.fill(); c.shadowColor = 'transparent';
    applyStroke();
    if (!hideText) {
      const parts = (el.text || 'Modal\nDescription').split('\n');
      c.fillStyle = fg; c.font = `700 ${fsz(14.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(parts[0] || '', b.x + 16, b.y + 16, b.w - 32);
      c.fillStyle = muted; c.font = `400 ${fsz(12)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, parts[1] || '', b.x + 16, b.y + 44, b.w - 32, 17);
      roundRectPath(c, b.x + b.w - 92, b.y + b.h - 42, 76, 30, 7); c.fillStyle = '#4f46e5'; c.fill();
      c.fillStyle = isDark ? '#232329' : '#fff'; c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Confirm', b.x + b.w - 54, b.y + b.h - 27);
    }
  } else if (el.type === 'wf-toast') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = hasCustomFill ? fill : (isDark ? 'rgba(99,102,241,0.22)' : '#e0e7ff'); c.fill();
    c.strokeStyle = isDark ? '#818cf8' : '#4f46e5'; c.lineWidth = 1.4; c.stroke();
    c.beginPath(); c.arc(b.x + 20, b.y + b.h / 2, 6, 0, Math.PI * 2); c.fillStyle = '#4f46e5'; c.fill();
    if (!hideText) { c.fillStyle = isDark ? '#e0e7ff' : '#312e81'; c.font = `600 ${fsz(12.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(el.text || 'Alert', b.x + 34, b.y + b.h / 2, b.w - 46); }
  } else if (el.type === 'wf-stepper') {
    const steps = (el.text || '1. Info | 2. Pay | 3. Done').split('|').map(s => s.trim()).filter(Boolean);
    const n = Math.max(1, steps.length);
    const span = b.w - 48;
    const stepX = n > 1 ? span / (n - 1) : 0;
    const cy = b.y + 18;
    c.beginPath(); c.moveTo(b.x + 24, cy); c.lineTo(b.x + 24 + span, cy);
    c.strokeStyle = borderSub; c.lineWidth = 2.5; c.stroke();
    steps.forEach((lbl, i) => {
      const cx = b.x + 24 + stepX * i;
      c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2);
      c.fillStyle = i === 0 ? '#4f46e5' : '#ffffff'; c.fill();
      c.strokeStyle = i === 0 ? '#4f46e5' : '#94a3b8'; c.lineWidth = 2; c.stroke();
      c.fillStyle = i === 0 ? '#fff' : fgMuted; c.font = `700 ${fsz(10)}px ${ACTIVE_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), cx, cy);
      if (!hideText) {
        c.fillStyle = i === 0 ? fg : muted; c.font = `600 ${fsz(10.5)}px ${ACTIVE_FONT}`;
        c.textBaseline = 'top'; c.fillText(lbl.replace(/^\d+\.\s*/, ''), cx, cy + 16);
      }
    });
  } else if (el.type === 'wf-fab') {
    const r = Math.min(b.w, b.h) / 2;
    c.shadowColor = 'rgba(79,70,229,0.35)'; c.shadowBlur = c.renderOptions?.fastRender ? 0 : 14; c.shadowOffsetY = 5;
    c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, r, 0, Math.PI * 2);
    c.fillStyle = fill && fill !== 'transparent' && fill !== '#ffffff' ? fill : '#4f46e5'; c.fill();
    c.shadowColor = 'transparent';
    if (!hideText) {
      c.fillStyle = isDark ? '#232329' : '#fff'; c.font = `600 ${Math.round(r * 1.15)}px ${ACTIVE_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text || '+', b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
  } else if (el.type === 'wf-accordion') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = bg; c.fill();
    applyStroke();
    c.beginPath(); c.moveTo(b.x, b.y + 38); c.lineTo(b.x + b.w, b.y + 38); c.strokeStyle = borderSub; c.stroke();
    c.strokeStyle = '#475569'; c.lineWidth = 2; c.beginPath();
    c.moveTo(b.x + b.w - 22, b.y + 16); c.lineTo(b.x + b.w - 17, b.y + 21); c.lineTo(b.x + b.w - 12, b.y + 16); c.stroke();
    if (!hideText) {
      const parts = (el.text || 'Accordion Title\nExpanded content').split('\n');
      c.fillStyle = fg; c.font = `600 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(parts[0] || '', b.x + 14, b.y + 19, b.w - 44);
      c.fillStyle = muted; c.font = `400 ${fsz(12)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, parts.slice(1).join(' '), b.x + 14, b.y + 48, b.w - 28, 16);
    }
  } else if (el.type === 'wf-datepicker') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(8)); c.fillStyle = bg; c.fill();
    applyStroke();
    if (!hideText) { c.fillStyle = fgMuted; c.font = `500 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(el.text || 'Select date', b.x + 12, b.y + b.h / 2); }
    const cx = b.x + b.w - 28, cy = b.y + b.h / 2 - 8;
    roundRectPath(c, cx, cy, 16, 16, 3); c.strokeStyle = '#64748b'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.moveTo(cx, cy + 5); c.lineTo(cx + 16, cy + 5); c.stroke();
  } else if (el.type === 'wf-otp') {
    const cells = (el.text || '4 | 2 | 9 | •').split('|').map(s => s.trim()).filter(Boolean);
    const n = Math.max(4, cells.length);
    const gap = 10;
    const cw = (b.w - gap * (n - 1)) / n;
    cells.forEach((ch, i) => {
      const cx = b.x + i * (cw + gap);
      roundRectPath(c, cx, b.y, cw, b.h, 10); c.fillStyle = bg; c.fill();
      c.strokeStyle = i === 0 ? '#4f46e5' : stroke; c.lineWidth = i === 0 ? 2 : 1.4; c.stroke();
      if (!hideText) {
        c.fillStyle = fg; c.font = `700 ${fsz(18)}px ${ACTIVE_FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, cx + cw / 2, b.y + b.h / 2);
      }
    });
  } else if (el.type === 'wf-upload') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12)); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    c.setLineDash([7, 5]); c.strokeStyle = '#64748b'; c.lineWidth = 1.8; c.stroke(); c.setLineDash([]);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2 - 12;
    c.strokeStyle = '#4f46e5'; c.lineWidth = 2.2; c.beginPath();
    c.moveTo(cx, cy + 12); c.lineTo(cx, cy - 8);
    c.moveTo(cx - 7, cy - 1); c.lineTo(cx, cy - 8); c.lineTo(cx + 7, cy - 1); c.stroke();
    if (!hideText) {
      c.fillStyle = fgMuted; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(el.text || 'Drop files here', cx, cy + 20, b.w - 20);
    }
  } else if (el.type === 'wf-rating') {
    const score = 4;
    for (let i = 0; i < 5; i++) {
      const sx = b.x + 14 + i * 24, sy = b.y + b.h / 2;
      c.fillStyle = i < score ? '#f59e0b' : '#cbd5e1';
      c.beginPath();
      for (let k = 0; k < 5; k++) {
        const a1 = -Math.PI / 2 + k * (2 * Math.PI / 5);
        const a2 = a1 + Math.PI / 5;
        c.lineTo(sx + Math.cos(a1) * 9, sy + Math.sin(a1) * 9);
        c.lineTo(sx + Math.cos(a2) * 4, sy + Math.sin(a2) * 4);
      }
      c.closePath(); c.fill();
    }
    if (!hideText && el.text) {
      c.fillStyle = fgMuted; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(el.text, b.x + 132, b.y + b.h / 2);
    }
  } else if (el.type === 'wf-progress') {
    if (!hideText) {
      c.fillStyle = fgMuted; c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(el.text || 'Progress 68%', b.x + 2, b.y + 2);
    }
    roundRectPath(c, b.x, b.y + b.h - 14, b.w, 12, 6); c.fillStyle = hasCustomFill ? fill : trackBg; c.fill();
    roundRectPath(c, b.x, b.y + b.h - 14, b.w * 0.68, 12, 6); c.fillStyle = '#4f46e5'; c.fill();
  } else if (el.type === 'wf-donut') {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const rr = Math.max(20, Math.min(b.w, b.h) / 2 - 14);
    c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.strokeStyle = borderSub; c.lineWidth = 14; c.stroke();
    c.beginPath(); c.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.68);
    c.strokeStyle = '#4f46e5'; c.lineWidth = 14; c.lineCap = 'round'; c.stroke();
    if (!hideText) {
      const parts = (el.text || '68%\nDone').split('\n');
      c.fillStyle = fg; c.font = `700 ${fsz(20)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(parts[0] || '', cx, cy - 8);
      c.fillStyle = muted; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`;
      c.fillText(parts[1] || '', cx, cy + 14);
    }
  } else if (el.type === 'wf-chat') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(14)); c.fillStyle = fill && fill !== 'transparent' ? fill : '#e0e7ff'; c.fill();
    c.strokeStyle = 'rgba(79,70,229,0.22)'; c.lineWidth = 1.2; c.stroke();
    if (!hideText) {
      c.fillStyle = isDark ? '#e0dfff' : '#1e1b4b'; c.font = `500 ${fsz(12.5)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, el.text || 'Message...', b.x + 14, b.y + 14, b.w - 28, 17);
    }
  } else if (el.type === 'wf-timeline') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = bg; c.fill();
    applyStroke();
    const items = (el.text || 'Event 1\nEvent 2').split('\n').filter(Boolean);
    c.beginPath(); c.moveTo(b.x + 22, b.y + 20); c.lineTo(b.x + 22, b.y + b.h - 20); c.strokeStyle = borderSub; c.lineWidth = 2; c.stroke();
    items.forEach((it, i) => {
      const iy = b.y + 24 + i * 32;
      if (iy > b.y + b.h - 14) return;
      c.beginPath(); c.arc(b.x + 22, iy, 5, 0, Math.PI * 2); c.fillStyle = i === 0 ? '#4f46e5' : '#94a3b8'; c.fill();
      if (!hideText) {
        c.fillStyle = i === 0 ? fg : fgMuted; c.font = `500 ${fsz(12)}px ${ACTIVE_FONT}`;
        c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(it, b.x + 36, iy, b.w - 48);
      }
    });
  } else if (el.type === 'wf-calendar') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12)); c.fillStyle = bg; c.fill();
    applyStroke();
    roundRectPath(c, b.x + 1, b.y + 1, b.w - 2, 34, 11); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    if (!hideText) { c.fillStyle = fg; c.font = `700 ${fsz(12.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text || 'December 2026', b.x + b.w / 2, b.y + 18); }
    const cols = 7, rows = 4;
    const gx = b.x + 16, gy = b.y + 46, cw = (b.w - 32) / cols, rh = (b.h - 58) / rows;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const day = r * cols + col + 1;
      const dx = gx + col * cw + cw / 2, dy = gy + r * rh + rh / 2;
      if (day === 18) { c.beginPath(); c.arc(dx, dy, 11, 0, Math.PI * 2); c.fillStyle = '#4f46e5'; c.fill(); c.fillStyle = isDark ? '#232329' : '#fff'; }
      else { c.fillStyle = fgMuted; }
      c.font = `600 ${fsz(10.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(day), dx, dy);
    }
  } else if (el.type === 'wf-map') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(10)); c.fillStyle = hasCustomFill ? fill : trackBg; c.fill();
    applyStroke();
    // stylized map roads
    c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath();
    c.moveTo(b.x, b.y + b.h * 0.35); c.lineTo(b.x + b.w, b.y + b.h * 0.65);
    c.moveTo(b.x + b.w * 0.3, b.y); c.lineTo(b.x + b.w * 0.62, b.y + b.h); c.stroke();
    // pin
    const px = b.x + b.w / 2, py = b.y + b.h / 2 - 6;
    c.beginPath(); c.arc(px, py, 10, 0, Math.PI * 2); c.fillStyle = '#ef4444'; c.fill();
    c.beginPath(); c.arc(px, py, 4, 0, Math.PI * 2); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill();
    if (!hideText && el.text) {
      c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`; const tw = c.measureText(el.text).width + 14;
      roundRectPath(c, px - tw / 2, py + 14, tw, 20, 6); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill();
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text, px, py + 24);
    }
  } else if (el.type === 'wf-tooltip') {
    const bh = Math.max(24, b.h - 10);
    roundRectPath(c, b.x, b.y, b.w, bh, 8); c.fillStyle = fill && fill !== 'transparent' && fill !== '#ffffff' ? fill : '#0f172a'; c.fill();
    c.beginPath(); c.moveTo(b.x + b.w / 2 - 7, b.y + bh); c.lineTo(b.x + b.w / 2 + 7, b.y + bh); c.lineTo(b.x + b.w / 2, b.y + b.h); c.closePath(); c.fill();
    if (!hideText) { c.fillStyle = soft; c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text || 'Tooltip', b.x + b.w / 2, b.y + bh / 2, b.w - 14); }
  } else if (el.type === 'wf-empty') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12)); c.fillStyle = bg; c.fill();
    c.setLineDash([6, 4]); c.strokeStyle = '#94a3b8'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2 - 22;
    c.beginPath(); c.arc(cx, cy, 20, 0, Math.PI * 2); c.fillStyle = hasCustomFill ? fill : soft; c.fill();
    c.strokeStyle = '#94a3b8'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 7, cy); c.lineTo(cx + 7, cy); c.moveTo(cx, cy - 7); c.lineTo(cx, cy + 7); c.stroke();
    if (!hideText) {
      const parts = (el.text || 'No items yet\nCreate your first item').split('\n');
      c.fillStyle = fg; c.font = `700 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'top';
      c.fillText(parts[0] || '', cx, cy + 30);
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      c.fillText(parts[1] || '', cx, cy + 50, b.w - 24);
    }
  } else if (el.type === 'wf-badge') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(b.h / 2)); c.fillStyle = fill !== 'transparent' ? fill : '#e0e7ff'; c.fill();
    applyStroke();
    if (!hideText) { c.fillStyle = '#4f46e5'; c.font = `700 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text || 'BADGE', b.x + b.w / 2, b.y + b.h / 2, b.w - 10); }
  } else if (el.type.startsWith('wf-mf-')) {
    if (c.drawMidFi) {
      c.drawMidFi(c, el, b, stroke, fill, sw, dash, hideText, isDark, ACTIVE_FONT, bg, soft, muted, fg, fgMuted, trackBg, borderSub, rad, fsz, applyStroke, hasCustomFill);
    } else {
      roundRectPath(c, b.x, b.y, b.w, b.h, rad(10));
      c.fillStyle = bg;
      c.fill();
      applyStroke();
    }
  }
}
