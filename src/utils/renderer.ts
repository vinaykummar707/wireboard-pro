import type { ArrowHead, Bounds, CanvasElement, Point, StrokeStyle, ThemeMode } from '../types/canvas';
import { getBounds } from './geometry';
import type { CanvasImageCache } from './canvasImageCache';
import { vectorPath, vectorTransform } from './vectorPath';

export type DrawingContext = Pick<CanvasRenderingContext2D,
  'arc' | 'arcTo' | 'beginPath' | 'bezierCurveTo' | 'clip' | 'closePath' |
  'ellipse' | 'fill' | 'fillStyle' | 'fillText' | 'font' | 'globalAlpha' |
  'lineCap' | 'lineJoin' | 'lineTo' | 'lineWidth' | 'measureText' | 'moveTo' |
  'quadraticCurveTo' | 'restore' | 'rotate' | 'save' | 'setLineDash' |
  'shadowBlur' | 'shadowColor' | 'shadowOffsetY' | 'stroke' | 'strokeStyle' |
  'textAlign' | 'textBaseline' | 'translate'
> & Partial<Pick<CanvasRenderingContext2D, 'drawImage'>> & {
  renderOptions?: { sketchMode: boolean; fastRender: boolean };
  paintVector?: (path: string, matrix: ReturnType<typeof vectorTransform>, fill: boolean, stroke: boolean) => void;
};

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

function drawWrappedText(
  c: DrawingContext,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  align: CanvasTextAlign = 'left'
) {
  const paras = String(text || '').split('\n');
  const lines: string[] = [];
  for (const para of paras) {
    const words = para.split(' ');
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (c.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    lines.push(cur);
  }
  c.textAlign = align;
  c.textBaseline = 'top';
  lines.forEach((ln, i) => c.fillText(ln, x, y + i * lineH));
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
  prepared?: { bounds: Bounds; strokes?: WeakMap<Point[], Path2D>; images?: CanvasImageCache },
) {
  if (el.hidden || el.containerOnly) return;
  c.save();
  c.globalAlpha = el.opacity ?? 1;
  const isDark = theme === 'dark';
  const ACTIVE_FONT = el.fontFamily || defaultFont || CANVAS_FONT;
  const noStroke = el.stroke === 'transparent';
  let stroke = noStroke ? 'transparent' : (el.stroke || (isDark ? '#e3e3ea' : '#0f172a'));
  if (isDark && (stroke === '#0f172a' || stroke === '#334155')) {
    stroke = el.type.startsWith('wf-') ? '#484857' : '#e3e3ea';
  }
  const fill = el.fill || 'transparent';
  const sw = el.strokeWidth || 2;
  const r = el.radius !== undefined ? el.radius : 10;
  const dash = getDashPattern(el.strokeStyle, sw);
  const b = prepared?.bounds ?? getBounds(el);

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
          if (head === 'double') {
            const p0 = pts[0], p1 = pts[Math.min(pts.length - 1, 3)];
            drawHead(c, p0.x, p0.y, Math.atan2(p0.y - p1.y, p0.x - p1.x), 'arrow', sw, stroke);
          }
        }
      }
    }
  } else if (el.type === 'rect') {
    roundRectPath(c, b.x, b.y, b.w, b.h, r);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
  } else if (el.type === 'ellipse') {
    c.beginPath();
    c.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(1, b.w / 2), Math.max(1, b.h / 2), 0, 0, Math.PI * 2);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
  } else if (el.type === 'diamond') {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    c.beginPath();
    c.moveTo(cx, b.y);
    c.lineTo(b.x + b.w, cy);
    c.lineTo(cx, b.y + b.h);
    c.lineTo(b.x, cy);
    c.closePath();
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
  } else if (el.type === 'triangle') {
    c.beginPath();
    c.moveTo(b.x + b.w / 2, b.y);
    c.lineTo(b.x + b.w, b.y + b.h);
    c.lineTo(b.x, b.y + b.h);
    c.closePath();
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
  } else if (el.type === 'callout') {
    const tail = 14;
    const bh = Math.max(24, b.h - tail);
    const cr = el.radius !== undefined ? el.radius : 12;
    roundRectPath(c, b.x, b.y, b.w, bh, cr);
    if (fill !== 'transparent') { c.fillStyle = fill; c.fill(); } else { c.fillStyle = isDark ? '#232329' : '#ffffff'; c.fill(); }
    if (!noStroke) { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = sw; strokeWithSketch(c); }
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(b.x + 22, b.y + bh - 1);
    c.lineTo(b.x + 12, b.y + b.h);
    c.lineTo(b.x + 38, b.y + bh - 1);
    c.closePath();
    c.fillStyle = fill !== 'transparent' ? fill : (isDark ? '#232329' : '#ffffff');
    c.fill();
    if (editingId !== el.id && el.text) {
      const cf = el.fontSize || 13;
      c.fillStyle = isDark && fill === 'transparent' ? '#f1f5f9' : '#0f172a';
      c.font = `600 ${cf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, el.text, b.x + 12, b.y + 12, Math.max(40, b.w - 24), cf * 1.32);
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
    c.setLineDash([]);
    drawHead(c, x2, y2, endAngle, head, sw, stroke);
    if (head === 'double') {
      drawHead(c, el.x, el.y, startAngle, 'arrow', sw, stroke);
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
      c.fillStyle = isDark ? '#c7c5ff' : '#4f46e5';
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
      c.fillStyle = el.textPlacement ? el.stroke : stroke;
      if (el.textPlacement) {
        const { align, offsetX, offsetY, weight, maxWidth } = el.textPlacement;
        c.font = `${weight} ${fsize}px ${ACTIVE_FONT}`;
        c.textAlign = align;
        c.textBaseline = 'alphabetic';
        (el.text ?? '').split('\n').forEach((line, i) => {
          c.fillText(line, b.x + offsetX, b.y + offsetY + i * fsize * 1.28, maxWidth);
        });
      } else {
        c.font = `600 ${fsize}px ${ACTIVE_FONT}`;
        drawWrappedText(c, el.text || 'Text', b.x + 2, b.y + 2, Math.max(60, b.w), fsize * 1.28);
      }
    }
  } else if (el.type === 'sticky') {
    c.shadowColor = 'rgba(15, 23, 42, 0.14)';
    c.shadowBlur = c.renderOptions?.fastRender ? 0 : 12;
    c.shadowOffsetY = 5;
    const sr = el.radius !== undefined ? el.radius : 8;
    roundRectPath(c, b.x, b.y, b.w, b.h, sr);
    c.fillStyle = fill !== 'transparent' ? fill : '#fef08a';
    c.fill();
    c.shadowColor = 'transparent';
    if (!noStroke) {
      c.setLineDash(dash);
      c.strokeStyle = el.stroke ? stroke : 'rgba(15,23,42,0.18)';
      c.lineWidth = el.strokeWidth || 1.5;
      c.stroke();
      c.setLineDash([]);
    }
    if (sr <= 14) {
      c.beginPath();
      c.moveTo(b.x + b.w - 18, b.y + b.h);
      c.lineTo(b.x + b.w, b.y + b.h - 18);
      c.lineTo(b.x + b.w, b.y + b.h);
      c.closePath();
      c.fillStyle = 'rgba(15,23,42,0.08)';
      c.fill();
    }
    if (editingId !== el.id) {
      const sf = el.fontSize || 14;
      c.fillStyle = isDark && fill === '#1e293b' ? '#f8fafc' : '#1e293b';
      c.font = `500 ${sf}px ${ACTIVE_FONT}`;
      drawWrappedText(c, el.text || 'Sticky note', b.x + 14, b.y + 14, Math.max(40, b.w - 28), sf * 1.35);
    }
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
      c.fillStyle = isDark ? '#0e0e12' : '#020617'; c.fill();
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
    drawMidFiWireframe(c, el, b, stroke, fill, sw, dash, hideText, isDark, ACTIVE_FONT, bg, soft, muted, fg, fgMuted, trackBg, borderSub, rad, fsz, applyStroke, hasCustomFill);
  }
}

function drawMidFiWireframe(
  c: DrawingContext,
  el: CanvasElement,
  b: { x: number; y: number; w: number; h: number },
  stroke: string,
  fill: string,
  sw: number,
  dash: number[],
  hideText: boolean,
  isDark: boolean,
  ACTIVE_FONT: string,
  bg: string,
  soft: string,
  muted: string,
  fg: string,
  fgMuted: string,
  trackBg: string,
  borderSub: string,
  rad: (def: number) => number,
  fsz: (def: number) => number,
  applyStroke: () => void,
  hasCustomFill: boolean
) {
  const accent = stroke && stroke !== 'transparent' && stroke !== '#0f172a' && stroke !== '#484857' && stroke !== '#e3e3ea' ? stroke : '#6965db';
  const accentSoft = isDark ? '#403e6a' : '#e0dfff';
  const cardShadow = () => {
    if (c.renderOptions?.fastRender) return;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.09)';
    c.shadowBlur = 14;
    c.shadowOffsetY = 4;
  };
  const noShadow = () => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; };
  const surfaceCard = (r = 12) => {
    cardShadow();
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(r));
    c.fillStyle = bg; c.fill();
    noShadow();
    applyStroke();
  };
  const drawInputBox = (x: number, y: number, w: number, h: number, label: string) => {
    roundRectPath(c, x, y, w, h, Math.min(8, rad(8)));
    c.fillStyle = soft; c.fill();
    c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke();
    if (!hideText && label) {
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(label, x + 10, y + h / 2, w - 20);
    }
  };
  const drawBtn = (x: number, y: number, w: number, h: number, label: string, col = accent, textCol = '#ffffff') => {
    roundRectPath(c, x, y, w, h, Math.min(8, rad(8)));
    c.fillStyle = col; c.fill();
    if (!hideText && label) {
      c.fillStyle = textCol; c.font = `700 ${fsz(12)}px ${ACTIVE_FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, x + w / 2, y + h / 2, w - 12);
    }
  };
  const lines = (el.text || '').split('\n');
  const pipes = (s: string) => s.split('|').map((p) => p.trim()).filter(Boolean);

  if (el.type === 'wf-mf-appheader') {
    surfaceCard(12);
    const items = pipes(el.text || 'Brand | Dashboard | Projects | Billing | New');
    roundRectPath(c, b.x + 16, b.y + (b.h - 28) / 2, 28, 28, 8);
    c.fillStyle = accent; c.fill();
    c.fillStyle = '#fff'; c.font = `700 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText((items[0] || 'A')[0].toUpperCase(), b.x + 30, b.y + b.h / 2);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(14)}px ${ACTIVE_FONT}`; c.textAlign = 'left';
      c.fillText(items[0] || 'Acme Studio', b.x + 54, b.y + b.h / 2, 140);
      const navs = items.slice(1, Math.max(1, items.length - 1));
      navs.forEach((n, i) => {
        c.fillStyle = i === 0 ? accent : fgMuted;
        c.font = `${i === 0 ? 700 : 500} ${fsz(12)}px ${ACTIVE_FONT}`;
        c.fillText(n, b.x + 190 + i * 78, b.y + b.h / 2, 70);
      });
    }
    const cta = items.length > 2 ? items[items.length - 1] : 'New';
    drawBtn(b.x + b.w - 102, b.y + (b.h - 32) / 2, 86, 32, `+ ${cta}`);
  } else if (el.type === 'wf-mf-meganav') {
    const headerH = 40;
    cardShadow();
    roundRectPath(c, b.x, b.y, b.w, headerH, rad(10)); c.fillStyle = bg; c.fill(); noShadow(); applyStroke();
    const topItems = pipes(lines[0] || 'Product | Solutions | Pricing');
    if (!hideText) {
      topItems.forEach((it, i) => {
        c.fillStyle = i === 0 ? accent : fgMuted;
        c.font = `${i === 0 ? 700 : 500} ${fsz(12)}px ${ACTIVE_FONT}`;
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(it, b.x + 20 + i * 86, b.y + headerH / 2);
      });
    }
    cardShadow();
    roundRectPath(c, b.x, b.y + headerH + 8, b.w, b.h - headerH - 8, rad(12)); c.fillStyle = bg; c.fill(); noShadow(); applyStroke();
    const menuItems = lines.slice(1).length ? lines.slice(1) : ['Analytics', 'Automations', 'Integrations', 'Security'];
    menuItems.slice(0, 4).forEach((m, i) => {
      const my = b.y + headerH + 26 + i * 32;
      if (my > b.y + b.h - 20) return;
      roundRectPath(c, b.x + 16, my - 9, 20, 20, 6); c.fillStyle = i === 0 ? accentSoft : soft; c.fill();
      if (!hideText) {
        c.fillStyle = fg; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(m, b.x + 44, my + 1, b.w * 0.48);
      }
    });
    roundRectPath(c, b.x + b.w * 0.56, b.y + headerH + 22, b.w * 0.4, b.h - headerH - 44, 10);
    c.fillStyle = hasCustomFill ? fill : accentSoft; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText('Featured Guide', b.x + b.w * 0.56 + 14, b.y + headerH + 38);
      c.fillStyle = muted; c.font = `500 ${fsz(10.5)}px ${ACTIVE_FONT}`;
      c.fillText('Mid-fi patterns ready to drop', b.x + b.w * 0.56 + 14, b.y + headerH + 58, b.w * 0.34);
    }
  } else if (el.type === 'wf-mf-cmdbar') {
    surfaceCard(14);
    c.beginPath(); c.moveTo(b.x, b.y + 46); c.lineTo(b.x + b.w, b.y + 46); c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke();
    c.beginPath(); c.arc(b.x + 24, b.y + 23, 6, 0, Math.PI * 2); c.strokeStyle = muted; c.lineWidth = 1.6; c.stroke();
    c.beginPath(); c.moveTo(b.x + 28, b.y + 27); c.lineTo(b.x + 32, b.y + 31); c.stroke();
    if (!hideText) {
      c.fillStyle = muted; c.font = `500 ${fsz(12.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[0] || 'Search commands...', b.x + 42, b.y + 23, b.w - 88);
    }
    roundRectPath(c, b.x + b.w - 44, b.y + 13, 30, 20, 5); c.fillStyle = soft; c.fill();
    c.fillStyle = muted; c.font = `700 ${fsz(9.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.fillText('ESC', b.x + b.w - 29, b.y + 23);
    const cmds = lines.slice(1).length ? lines.slice(1) : ['Create new board', 'Open Wireframe Kit', 'Export SVG', 'Toggle Dark Mode'];
    cmds.slice(0, 5).forEach((cmd, i) => {
      const cy = b.y + 56 + i * 34;
      if (cy + 28 > b.y + b.h - 6) return;
      if (i === 0) { roundRectPath(c, b.x + 10, cy, b.w - 20, 30, 8); c.fillStyle = accentSoft; c.fill(); }
      if (!hideText) {
        c.fillStyle = i === 0 ? accent : fg; c.font = `${i === 0 ? 700 : 500} ${fsz(12)}px ${ACTIVE_FONT}`;
        c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(cmd, b.x + 22, cy + 15, b.w - 76);
      }
      c.fillStyle = muted; c.font = `600 ${fsz(10)}px ${ACTIVE_FONT}`; c.textAlign = 'right';
      c.fillText(i === 0 ? '↵' : `⌘${i}`, b.x + b.w - 22, cy + 15);
    });
  } else if (el.type === 'wf-mf-bottomsheet') {
    surfaceCard(18);
    roundRectPath(c, b.x + b.w / 2 - 22, b.y + 10, 44, 5, 2.5); c.fillStyle = borderSub; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(14)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Share Board', b.x + 18, b.y + 26, b.w - 36);
    }
    const opts = lines.slice(1).length ? lines.slice(1) : ['Copy link', 'Export SVG', 'Invite team', 'Cancel'];
    opts.slice(0, 4).forEach((o, i) => {
      const oy = b.y + 56 + i * 34;
      if (oy + 26 > b.y + b.h - 8) return;
      roundRectPath(c, b.x + 14, oy, b.w - 28, 28, 8); c.fillStyle = i === opts.length - 1 ? 'transparent' : soft; c.fill();
      if (!hideText) {
        c.fillStyle = i === opts.length - 1 ? muted : fg;
        c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = i === opts.length - 1 ? 'center' : 'left'; c.textBaseline = 'middle';
        c.fillText(o, i === opts.length - 1 ? b.x + b.w / 2 : b.x + 26, oy + 14, b.w - 52);
      }
    });
  } else if (el.type === 'wf-mf-login') {
    surfaceCard(14);
    const pad = 22;
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(18)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Welcome Back', b.x + pad, b.y + 22, b.w - pad * 2);
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || 'Sign in to your workspace', b.x + pad, b.y + 48, b.w - pad * 2);
    }
    drawInputBox(b.x + pad, b.y + 82, b.w - pad * 2, 38, lines[2] || 'Work email');
    drawInputBox(b.x + pad, b.y + 132, b.w - pad * 2, 38, lines[3] || '••••••••');
    drawBtn(b.x + pad, b.y + 188, b.w - pad * 2, 40, lines[4] || 'Sign In');
    if (!hideText) {
      c.fillStyle = accent; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'top';
      c.fillText('Forgot password?', b.x + b.w / 2, b.y + 244);
    }
  } else if (el.type === 'wf-mf-signup') {
    surfaceCard(14);
    const pad = 22;
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(17)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Create Account', b.x + pad, b.y + 20, b.w - pad * 2);
    }
    const half = (b.w - pad * 2 - 10) / 2;
    drawInputBox(b.x + pad, b.y + 56, half, 36, 'First name');
    drawInputBox(b.x + pad + half + 10, b.y + 56, half, 36, 'Last name');
    drawInputBox(b.x + pad, b.y + 104, b.w - pad * 2, 36, lines[2] || 'Email address');
    drawInputBox(b.x + pad, b.y + 152, b.w - pad * 2, 36, lines[3] || 'Create password');
    roundRectPath(c, b.x + pad, b.y + 202, 16, 16, 4); c.fillStyle = accent; c.fill();
    if (!hideText) {
      c.fillStyle = fgMuted; c.font = `500 ${fsz(10.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText('I agree to Terms & Privacy', b.x + pad + 24, b.y + 210);
    }
    drawBtn(b.x + pad, b.y + 236, b.w - pad * 2, 40, lines[4] || 'Create Free Account');
    roundRectPath(c, b.x + pad, b.y + 286, b.w - pad * 2, 28, 8); c.fillStyle = soft; c.fill();
    if (!hideText) {
      c.fillStyle = fgMuted; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Continue with Google', b.x + b.w / 2, b.y + 300);
    }
  } else if (el.type === 'wf-mf-checkout') {
    surfaceCard(14);
    const pad = 22;
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(16)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Payment Details', b.x + pad, b.y + 20);
    }
    drawInputBox(b.x + pad, b.y + 56, b.w - pad * 2, 38, lines[1] || 'Card number •••• 4242');
    const half = (b.w - pad * 2 - 10) / 2;
    drawInputBox(b.x + pad, b.y + 106, half, 38, 'MM / YY');
    drawInputBox(b.x + pad + half + 10, b.y + 106, half, 38, 'CVC');
    drawInputBox(b.x + pad, b.y + 156, b.w - pad * 2, 38, 'Name on card');
    drawBtn(b.x + pad, b.y + 212, b.w - pad * 2, 42, lines[3] || 'Pay $49.00', '#059669');
  } else if (el.type === 'wf-mf-settings') {
    surfaceCard(14);
    const pad = 20;
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(15)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Profile Settings', b.x + pad, b.y + 16);
    }
    c.beginPath(); c.arc(b.x + pad + 22, b.y + 68, 22, 0, Math.PI * 2); c.fillStyle = trackBg; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[1] || 'Sradhanjali Sahu', b.x + pad + 56, b.y + 60);
      c.fillStyle = muted; c.font = `500 ${fsz(11)}px ${ACTIVE_FONT}`;
      c.fillText(lines[2] || 'user@company.com', b.x + pad + 56, b.y + 78);
    }
    drawInputBox(b.x + pad, b.y + 108, b.w - pad * 2, 34, lines[2] || 'user@company.com');
    roundRectPath(c, b.x + b.w - pad - 42, b.y + 156, 42, 22, 11); c.fillStyle = accent; c.fill();
    c.beginPath(); c.arc(b.x + b.w - pad - 11, b.y + 167, 8, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[3] || 'Email notifications', b.x + pad, b.y + 167);
    }
    drawBtn(b.x + b.w - pad - 116, b.y + b.h - 48, 116, 34, lines[4] || 'Save Changes');
  } else if (el.type === 'wf-mf-filterbar') {
    surfaceCard(12);
    const items = pipes(el.text || 'Search... | Status: Active | Sort: Latest | Reset');
    drawInputBox(b.x + 12, b.y + (b.h - 34) / 2, Math.min(200, b.w * 0.36), 34, items[0] || 'Search...');
    let cx = b.x + Math.min(200, b.w * 0.36) + 22;
    items.slice(1, -1).forEach((chip, i) => {
      const cw = Math.min(118, Math.max(76, chip.length * 7.2 + 22));
      if (cx + cw > b.x + b.w - 64) return;
      roundRectPath(c, cx, b.y + (b.h - 30) / 2, cw, 30, 15);
      c.fillStyle = i === 0 ? accentSoft : soft; c.fill();
      if (!hideText) {
        c.fillStyle = i === 0 ? accent : fg; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(chip, cx + cw / 2, b.y + b.h / 2, cw - 12);
      }
      cx += cw + 8;
    });
    if (!hideText) {
      c.fillStyle = muted; c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle';
      c.fillText(items[items.length - 1] || 'Reset', b.x + b.w - 16, b.y + b.h / 2);
    }
  } else if (el.type === 'wf-mf-product') {
    surfaceCard(14);
    const ih = Math.max(96, b.h * 0.44);
    roundRectPath(c, b.x + 10, b.y + 10, b.w - 20, ih, 10); c.fillStyle = trackBg; c.fill();
    c.strokeStyle = borderSub; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(b.x + 16, b.y + 16); c.lineTo(b.x + b.w - 16, b.y + 4 + ih);
    c.moveTo(b.x + b.w - 16, b.y + 16); c.lineTo(b.x + 16, b.y + 4 + ih); c.stroke();
    roundRectPath(c, b.x + 18, b.y + 18, 42, 18, 9); c.fillStyle = '#fef08a'; c.fill();
    c.fillStyle = '#854d0e'; c.font = `700 ${fsz(9.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SALE', b.x + 39, b.y + 27);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(14.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Wireless Headset', b.x + 14, b.y + ih + 22, b.w - 28);
      c.fillStyle = accent; c.font = `700 ${fsz(17)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || '$129.00', b.x + 14, b.y + ih + 46);
      c.fillStyle = muted; c.font = `500 ${fsz(11)}px ${ACTIVE_FONT}`;
      c.fillText(`★ ${lines[2] || '4.8 (240)'}`, b.x + 14, b.y + ih + 72, b.w - 28);
    }
    drawBtn(b.x + 14, b.y + b.h - 48, b.w - 28, 36, lines[3] || 'Add to Cart');
  } else if (el.type === 'wf-mf-pricing') {
    surfaceCard(16);
    roundRectPath(c, b.x + b.w - 86, b.y + 16, 70, 20, 10); c.fillStyle = accentSoft; c.fill();
    c.fillStyle = accent; c.font = `700 ${fsz(9.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POPULAR', b.x + b.w - 51, b.y + 26);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(16)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Pro Plan', b.x + 20, b.y + 18);
      c.fillStyle = fg; c.font = `700 ${fsz(24)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || '$29 / month', b.x + 20, b.y + 48, b.w - 40);
    }
    c.beginPath(); c.moveTo(b.x + 20, b.y + 92); c.lineTo(b.x + b.w - 20, b.y + 92); c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke();
    const feats = lines.slice(2, -1).length ? lines.slice(2, -1) : ['Unlimited boards', 'Priority export', 'Team collaboration'];
    feats.slice(0, 4).forEach((ft, i) => {
      const fy = b.y + 114 + i * 28;
      if (fy > b.y + b.h - 62) return;
      c.beginPath(); c.arc(b.x + 27, fy, 7, 0, Math.PI * 2); c.fillStyle = accentSoft; c.fill();
      c.fillStyle = accent; c.font = `700 ${fsz(9)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✓', b.x + 27, fy);
      if (!hideText) {
        c.fillStyle = fgMuted; c.font = `500 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left';
        c.fillText(ft, b.x + 42, fy, b.w - 60);
      }
    });
    drawBtn(b.x + 18, b.y + b.h - 52, b.w - 36, 38, lines[lines.length - 1] || 'Start Free Trial');
  } else if (el.type === 'wf-mf-article') {
    surfaceCard(14);
    const ih = Math.max(82, b.h * 0.42);
    roundRectPath(c, b.x + 1, b.y + 1, b.w - 2, ih, rad(13)); c.fillStyle = trackBg; c.fill();
    if (!hideText) {
      c.fillStyle = accent; c.font = `700 ${fsz(10)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText((lines[0] || 'CATEGORY').toUpperCase(), b.x + 16, b.y + ih + 14);
      c.fillStyle = fg; c.font = `700 ${fsz(15)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || 'Article Headline', b.x + 16, b.y + ih + 34, b.w - 32);
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, lines[2] || 'Summary excerpt goes here.', b.x + 16, b.y + ih + 60, b.w - 32, 16);
    }
    c.beginPath(); c.arc(b.x + 26, b.y + b.h - 24, 11, 0, Math.PI * 2); c.fillStyle = trackBg; c.fill();
    if (!hideText) {
      c.fillStyle = fgMuted; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[3] || 'Author • 5 min read', b.x + 44, b.y + b.h - 24, b.w - 60);
    }
  } else if (el.type === 'wf-mf-testimonial') {
    surfaceCard(14);
    c.fillStyle = '#f59e0b'; c.font = `700 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText('★★★★★', b.x + 18, b.y + 14);
    if (!hideText) {
      c.fillStyle = fg; c.font = `500 ${fsz(13)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, lines[0] || '"Loved using this product."', b.x + 18, b.y + 38, b.w - 36, 18);
    }
    c.beginPath(); c.arc(b.x + 32, b.y + b.h - 30, 15, 0, Math.PI * 2); c.fillStyle = trackBg; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[1] || 'Alex Rivera', b.x + 56, b.y + b.h - 36);
      c.fillStyle = muted; c.font = `500 ${fsz(10.5)}px ${ACTIVE_FONT}`;
      c.fillText(lines[2] || 'VP Product', b.x + 56, b.y + b.h - 20);
    }
  } else if (el.type === 'wf-mf-team') {
    surfaceCard(14);
    const cx = b.x + b.w / 2;
    c.beginPath(); c.arc(cx, b.y + 52, 28, 0, Math.PI * 2); c.fillStyle = trackBg; c.fill();
    c.beginPath(); c.arc(cx + 20, b.y + 72, 7, 0, Math.PI * 2); c.fillStyle = '#10b981'; c.fill();
    c.strokeStyle = bg; c.lineWidth = 2; c.stroke();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(14.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Team Member', cx, b.y + 92, b.w - 24);
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || 'Role', cx, b.y + 114, b.w - 24);
    }
    roundRectPath(c, cx - 32, b.y + 136, 64, 20, 10); c.fillStyle = isDark ? 'rgba(16,185,129,0.2)' : '#dcfce7'; c.fill();
    c.fillStyle = isDark ? '#6ee7b7' : '#166534'; c.font = `700 ${fsz(10)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(lines[2] || 'Online', cx, b.y + 146);
    drawBtn(b.x + 22, b.y + b.h - 46, b.w - 44, 32, lines[3] || 'Message', accentSoft, accent);
  } else if (el.type === 'wf-mf-notif') {
    surfaceCard(12);
    c.beginPath(); c.arc(b.x + 28, b.y + b.h / 2, 16, 0, Math.PI * 2); c.fillStyle = accentSoft; c.fill();
    c.beginPath(); c.arc(b.x + 28, b.y + b.h / 2, 5, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[0] || 'New Notification', b.x + 56, b.y + b.h / 2 - 10, b.w - 72);
      c.fillStyle = muted; c.font = `500 ${fsz(11.5)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || 'Just now', b.x + 56, b.y + b.h / 2 + 10, b.w - 72);
    }
  } else if (el.type === 'wf-mf-dashboard') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(15)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Product Analytics', b.x + 18, b.y + 16);
    }
    const labels = pipes(lines[1] || 'Active Users | Conversion | Revenue');
    const vals = pipes(lines[2] || '24,810 | 4.8% | $48.2k');
    const kw = (b.w - 52) / 3;
    for (let i = 0; i < 3; i++) {
      const kx = b.x + 18 + i * (kw + 8);
      roundRectPath(c, kx, b.y + 46, kw, 64, 10); c.fillStyle = soft; c.fill();
      if (!hideText) {
        c.fillStyle = muted; c.font = `600 ${fsz(10.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(labels[i] || `Metric ${i + 1}`, kx + 12, b.y + 58, kw - 20);
        c.fillStyle = fg; c.font = `700 ${fsz(17)}px ${ACTIVE_FONT}`;
        c.fillText(vals[i] || '—', kx + 12, b.y + 78, kw - 20);
      }
    }
    const cw = (b.w - 44) * 0.66;
    const ch = b.h - 140;
    roundRectPath(c, b.x + 18, b.y + 124, cw, ch, 10); c.fillStyle = soft; c.fill();
    const bars = [0.35, 0.55, 0.45, 0.72, 0.62, 0.88, 0.76];
    const bw = (cw - 36) / bars.length - 6;
    bars.forEach((h, i) => {
      const bh = Math.max(12, (ch - 32) * h);
      roundRectPath(c, b.x + 36 + i * (bw + 6), b.y + 124 + ch - 14 - bh, bw, bh, 4);
      c.fillStyle = i === bars.length - 2 ? accent : borderSub; c.fill();
    });
    const rx = b.x + 26 + cw, rw = b.w - 44 - cw;
    roundRectPath(c, rx, b.y + 124, rw, ch, 10); c.fillStyle = soft; c.fill();
    const rcx = rx + rw / 2, rcy = b.y + 124 + ch / 2;
    const rr = Math.max(18, Math.min(rw, ch) * 0.3);
    c.beginPath(); c.arc(rcx, rcy, rr, 0, Math.PI * 2); c.strokeStyle = trackBg; c.lineWidth = 10; c.stroke();
    c.beginPath(); c.arc(rcx, rcy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.4); c.strokeStyle = accent; c.lineWidth = 10; c.lineCap = 'round'; c.stroke();
  } else if (el.type === 'wf-mf-kpigrid') {
    const rows = lines.length ? lines : ['MRR | $42,400 | +18%', 'Users | 18,920 | +12%', 'Churn | 1.4% | -0.3%'];
    const cw = (b.w - 16 * (rows.length - 1)) / Math.max(1, rows.length);
    rows.slice(0, 4).forEach((r, i) => {
      const parts = pipes(r);
      const kx = b.x + i * (cw + 16);
      cardShadow();
      roundRectPath(c, kx, b.y, cw, b.h, rad(12)); c.fillStyle = bg; c.fill(); noShadow();
      if (stroke !== 'transparent') { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = Math.max(1, sw); c.stroke(); c.setLineDash([]); }
      if (!hideText) {
        c.fillStyle = muted; c.font = `600 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(parts[0] || 'Metric', kx + 14, b.y + 14, cw - 28);
        c.fillStyle = fg; c.font = `700 ${fsz(20)}px ${ACTIVE_FONT}`;
        c.fillText(parts[1] || '0', kx + 14, b.y + 36, cw - 28);
        if (parts[2]) {
          c.fillStyle = parts[2].startsWith('-') ? '#ef4444' : '#059669';
          c.font = `700 ${fsz(11)}px ${ACTIVE_FONT}`;
          c.fillText(parts[2], kx + 14, b.y + b.h - 24);
        }
      }
    });
  } else if (el.type === 'wf-mf-revenue') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = muted; c.font = `600 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Monthly Revenue', b.x + 18, b.y + 16);
      c.fillStyle = fg; c.font = `700 ${fsz(20)}px ${ACTIVE_FONT}`;
      c.fillText(lines[1] || '$84,250  +22.4%', b.x + 18, b.y + 36, b.w - 140);
    }
    roundRectPath(c, b.x + b.w - 118, b.y + 16, 100, 26, 8); c.fillStyle = soft; c.fill();
    pipes(lines[2] || '7D | 30D | 12M').slice(0, 3).forEach((t, i) => {
      if (i === 1) { roundRectPath(c, b.x + b.w - 115 + i * 32, b.y + 19, 30, 20, 6); c.fillStyle = bg; c.fill(); }
      c.fillStyle = i === 1 ? fg : muted; c.font = `700 ${fsz(9.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(t, b.x + b.w - 100 + i * 32, b.y + 29);
    });
    const gx = b.x + 18, gy = b.y + 82, gw = b.w - 36, gh = b.h - 102;
    [0, 0.5, 1].forEach((t) => {
      c.beginPath(); c.moveTo(gx, gy + gh * t); c.lineTo(gx + gw, gy + gh * t);
      c.strokeStyle = borderSub; c.lineWidth = 0.8; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
    });
    const pts = [0.76, 0.58, 0.64, 0.38, 0.46, 0.22, 0.3];
    c.beginPath();
    pts.forEach((p, i) => {
      const px = gx + (gw / (pts.length - 1)) * i, py = gy + gh * p;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    });
    c.strokeStyle = accent; c.lineWidth = 2.6; c.stroke();
    c.lineTo(gx + gw, gy + gh); c.lineTo(gx, gy + gh); c.closePath();
    c.fillStyle = isDark ? 'rgba(99,102,241,0.16)' : 'rgba(79,70,229,0.09)'; c.fill();
  } else if (el.type === 'wf-mf-kanban') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12)); c.fillStyle = hasCustomFill ? fill : soft; c.fill(); applyStroke();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'In Progress (3)', b.x + 14, b.y + 14, b.w - 28);
    }
    const cards = lines.slice(1).length ? lines.slice(1) : ['Task A', 'Task B', 'Task C'];
    cards.slice(0, 4).forEach((ct, i) => {
      const cy = b.y + 44 + i * 74;
      if (cy + 62 > b.y + b.h - 10) return;
      cardShadow();
      roundRectPath(c, b.x + 10, cy, b.w - 20, 64, 10); c.fillStyle = isDark ? '#232329' : '#fff'; c.fill(); noShadow();
      c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke();
      roundRectPath(c, b.x + 20, cy + 10, 44, 14, 7); c.fillStyle = i === 0 ? accentSoft : (isDark ? 'rgba(245,158,11,0.2)' : '#fef3c7'); c.fill();
      c.fillStyle = i === 0 ? accent : '#b45309'; c.font = `700 ${fsz(8.5)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(i === 0 ? 'UI KIT' : 'HIGH', b.x + 42, cy + 17);
      if (!hideText) {
        c.fillStyle = fg; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(ct, b.x + 20, cy + 32, b.w - 40);
      }
    });
  } else if (el.type === 'wf-mf-leaderboard') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(14.5)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Top Contributors', b.x + 18, b.y + 16);
    }
    const items = lines.slice(1).length ? lines.slice(1) : ['Maya | 142 pts', 'Alex | 128 pts', 'Sam | 114 pts'];
    const medals = ['#f59e0b', '#94a3b8', '#d97706'];
    items.slice(0, 4).forEach((row, i) => {
      const parts = pipes(row);
      const ry = b.y + 52 + i * 44;
      if (ry + 32 > b.y + b.h - 10) return;
      roundRectPath(c, b.x + 14, ry, b.w - 28, 36, 9); c.fillStyle = soft; c.fill();
      c.beginPath(); c.arc(b.x + 34, ry + 18, 10, 0, Math.PI * 2); c.fillStyle = medals[i] || borderSub; c.fill();
      c.fillStyle = '#fff'; c.font = `700 ${fsz(10)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(i + 1), b.x + 34, ry + 18);
      if (!hideText) {
        c.fillStyle = fg; c.font = `600 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'left';
        c.fillText(parts[0] || 'User', b.x + 54, ry + 18, b.w - 138);
        c.fillStyle = accent; c.font = `700 ${fsz(11.5)}px ${ACTIVE_FONT}`; c.textAlign = 'right';
        c.fillText(parts[1] || '', b.x + b.w - 24, ry + 18);
      }
    });
  } else if (el.type === 'wf-mf-ordersummary') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(15)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Order Summary', b.x + 18, b.y + 16);
    }
    const items = lines.slice(1).length ? lines.slice(1) : ['Subtotal | $288.00', 'Total | $288.00'];
    items.forEach((row, i) => {
      const isLast = i === items.length - 1;
      const parts = pipes(row);
      const ry = b.y + (isLast ? b.h - 32 : 58 + i * 32);
      if (isLast) { c.beginPath(); c.moveTo(b.x + 18, ry - 18); c.lineTo(b.x + b.w - 18, ry - 18); c.strokeStyle = borderSub; c.lineWidth = 1; c.stroke(); }
      if (!hideText) {
        c.fillStyle = isLast ? fg : fgMuted; c.font = `${isLast ? 700 : 500} ${fsz(isLast ? 14 : 12)}px ${ACTIVE_FONT}`;
        c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(parts[0] || '', b.x + 18, ry, b.w * 0.6);
        c.fillStyle = isLast ? accent : fg; c.textAlign = 'right'; c.fillText(parts[1] || '', b.x + b.w - 18, ry);
      }
    });
  } else if (el.type === 'wf-mf-hero') {
    surfaceCard(16);
    const pad = 28;
    const lw = b.w * 0.5;
    roundRectPath(c, b.x + pad, b.y + 30, 88, 22, 11); c.fillStyle = accentSoft; c.fill();
    c.fillStyle = accent; c.font = `700 ${fsz(10)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NEW RELEASE', b.x + pad + 44, b.y + 41);
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(24)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
      drawWrappedText(c, lines[0] || 'Design faster together', b.x + pad, b.y + 66, lw, 30);
      c.fillStyle = muted; c.font = `500 ${fsz(12.5)}px ${ACTIVE_FONT}`;
      drawWrappedText(c, lines[1] || 'Sketch, wireframe, and collaborate on one infinite canvas.', b.x + pad, b.y + 132, lw, 18);
    }
    const ctas = pipes(lines[2] || 'Get Started | Watch Demo');
    drawBtn(b.x + pad, b.y + b.h - 62, 116, 38, ctas[0] || 'Get Started');
    roundRectPath(c, b.x + pad + 128, b.y + b.h - 62, 112, 38, 8); c.fillStyle = soft; c.fill();
    if (!hideText) {
      c.fillStyle = fg; c.font = `700 ${fsz(12)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(ctas[1] || 'Watch Demo', b.x + pad + 184, b.y + b.h - 43);
    }
    roundRectPath(c, b.x + lw + 44, b.y + 28, b.w - lw - 72, b.h - 56, 14); c.fillStyle = trackBg; c.fill();
    c.strokeStyle = borderSub; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(b.x + lw + 52, b.y + 36); c.lineTo(b.x + b.w - 36, b.y + b.h - 36);
    c.moveTo(b.x + b.w - 36, b.y + 36); c.lineTo(b.x + lw + 52, b.y + b.h - 36); c.stroke();
  } else if (el.type === 'wf-mf-features') {
    const items = pipes(el.text || 'Fast Canvas | Wireframe Kit | Dark Mode');
    const cw = (b.w - 16 * (items.length - 1)) / Math.max(1, items.length);
    items.slice(0, 4).forEach((ft, i) => {
      const fx = b.x + i * (cw + 16);
      cardShadow();
      roundRectPath(c, fx, b.y, cw, b.h, rad(14)); c.fillStyle = bg; c.fill(); noShadow();
      if (stroke !== 'transparent') { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = Math.max(1, sw); c.stroke(); c.setLineDash([]); }
      roundRectPath(c, fx + 18, b.y + 20, 34, 34, 10); c.fillStyle = accentSoft; c.fill();
      c.beginPath(); c.arc(fx + 35, b.y + 37, 7, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
      if (!hideText) {
        c.fillStyle = fg; c.font = `700 ${fsz(14)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(ft, fx + 18, b.y + 70, cw - 36);
        c.fillStyle = muted; c.font = `500 ${fsz(11)}px ${ACTIVE_FONT}`;
        drawWrappedText(c, 'Crisp mid-fi component ready to customize.', fx + 18, b.y + 96, cw - 36, 16);
      }
    });
  } else if (el.type === 'wf-mf-pricingrow') {
    const tiers = lines.length >= 2 ? lines : ['Starter | $0', 'Pro | $29', 'Enterprise | Custom'];
    const cw = (b.w - 16 * (tiers.length - 1)) / Math.max(1, tiers.length);
    tiers.slice(0, 4).forEach((tr, i) => {
      const parts = pipes(tr);
      const isMid = i === 1;
      const tx = b.x + i * (cw + 16);
      const ty = b.y + (isMid ? 0 : 12);
      const th = b.h - (isMid ? 0 : 24);
      cardShadow();
      roundRectPath(c, tx, ty, cw, th, rad(14)); c.fillStyle = bg; c.fill(); noShadow();
      c.strokeStyle = isMid ? accent : (stroke !== 'transparent' ? stroke : borderSub);
      c.lineWidth = isMid ? 2.2 : Math.max(1, sw); c.stroke();
      if (!hideText) {
        c.fillStyle = isMid ? accent : muted; c.font = `700 ${fsz(13)}px ${ACTIVE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'top';
        c.fillText(parts[0] || 'Plan', tx + cw / 2, ty + 20);
        c.fillStyle = fg; c.font = `700 ${fsz(24)}px ${ACTIVE_FONT}`;
        c.fillText(parts[1] || '$0', tx + cw / 2, ty + 48);
        c.fillStyle = muted; c.font = `500 ${fsz(11)}px ${ACTIVE_FONT}`;
        c.fillText('All core features included', tx + cw / 2, ty + 92, cw - 20);
      }
      drawBtn(tx + 18, ty + th - 48, cw - 36, 34, isMid ? 'Start Trial' : 'Choose', isMid ? accent : soft, isMid ? '#fff' : fg);
    });
  } else if (el.type === 'wf-mf-footer') {
    cardShadow();
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(14)); c.fillStyle = hasCustomFill ? fill : (isDark ? '#18181d' : '#0f172a'); c.fill(); noShadow();
    const cols = pipes(lines[0] || 'WireBoard Pro | Product | Company | Support');
    const cw = (b.w - 40) / Math.max(1, cols.length);
    cols.forEach((col, i) => {
      if (!hideText) {
        c.fillStyle = '#f8fafc'; c.font = `700 ${fsz(i === 0 ? 15 : 12)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(col, b.x + 22 + i * cw, b.y + 24, cw - 12);
        if (i > 0) {
          c.fillStyle = '#94a3b8'; c.font = `500 ${fsz(10.5)}px ${ACTIVE_FONT}`;
          c.fillText('Overview', b.x + 22 + i * cw, b.y + 48);
          c.fillText('Changelog', b.x + 22 + i * cw, b.y + 66);
        }
      }
    });
    c.beginPath(); c.moveTo(b.x + 22, b.y + b.h - 38); c.lineTo(b.x + b.w - 22, b.y + b.h - 38);
    c.strokeStyle = isDark ? '#34343f' : '#334155'; c.lineWidth = 1; c.stroke();
    if (!hideText) {
      c.fillStyle = '#94a3b8'; c.font = `500 ${fsz(11)}px ${ACTIVE_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[1] || '© 2026 WireBoard Inc.', b.x + 22, b.y + b.h - 19);
    }
  }
}
