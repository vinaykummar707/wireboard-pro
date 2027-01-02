import type { Bounds, Point, RenderMode, WireframeTheme } from '../types/canvas';
import type { DrawingContext } from './renderer';

const TAU = 2 * Math.PI;
const xmlEntities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const escapeXml = (value: string) => Array.from(value, (char) => {
  const code = char.codePointAt(0)!;
  if ((code < 32 && code !== 9 && code !== 10 && code !== 13) ||
      (code >= 0xd800 && code <= 0xdfff) || code === 0xfffe || code === 0xffff) return '\uFFFD';
  return xmlEntities[char] ?? char;
}).join('');

export function svgTag(name: string, attributes: Record<string, string | number | undefined>, content?: string) {
  const attrs = Object.entries(attributes)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ` ${key}="${escapeXml(String(value))}"`)
    .join('');
  return content === undefined ? `<${name}${attrs}/>` : `<${name}${attrs}>${content}</${name}>`;
}

export function svgPaint(metrics: CanvasRenderingContext2D, value: unknown, fallback = '#000'): string {
  if (typeof value !== 'string') return fallback;
  if (value === 'transparent') return value;
  metrics.fillStyle = fallback;
  metrics.fillStyle = value;
  return typeof metrics.fillStyle === 'string' ? metrics.fillStyle : fallback;
}

export class SvgDrawingContext implements DrawingContext {
  private state = {
    fillStyle: '#000',
    strokeStyle: '#000',
    font: '10px sans-serif',
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: 'transparent',
    shadowOffsetY: 0,
    lineWidth: 1,
    lineCap: 'butt' as CanvasLineCap,
    lineJoin: 'miter' as CanvasLineJoin,
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    dash: [] as number[],
    transform: '',
    clip: undefined as string | undefined,
  };
  private stack: (typeof this.state)[] = [];
  private path = '';
  private pathTransform = '';
  private current: Point | undefined;
  private start: Point | undefined;
  private output: string[] = [];
  private definitions: string[] = [];
  private shadows = new Map<string, string>();

  readonly renderOptions: NonNullable<DrawingContext['renderOptions']>;

  constructor(private metrics: CanvasRenderingContext2D, sketchMode: boolean, wireframeTheme: WireframeTheme = 'indigo', renderMode?: RenderMode) {
    const resolvedMode: RenderMode = renderMode ?? (sketchMode ? 'sketch' : 'clean');
    this.renderOptions = { sketchMode: resolvedMode === 'sketch', renderMode: resolvedMode, fastRender: false, wireframeTheme };
  }

  get fillStyle(): string { return this.state.fillStyle; }
  set fillStyle(value: DrawingContext['fillStyle']) { this.state.fillStyle = svgPaint(this.metrics, value, this.state.fillStyle); }
  get strokeStyle(): string { return this.state.strokeStyle; }
  set strokeStyle(value: DrawingContext['strokeStyle']) { this.state.strokeStyle = svgPaint(this.metrics, value, this.state.strokeStyle); }
  get font() { return this.state.font; }
  set font(value: string) {
    this.metrics.font = this.state.font;
    this.metrics.font = value;
    this.state.font = this.metrics.font;
  }
  get globalAlpha() { return this.state.globalAlpha; }
  set globalAlpha(value: number) {
    if (value >= 0 && value <= 1) this.state.globalAlpha = value;
  }
  get lineWidth() { return this.state.lineWidth; }
  set lineWidth(value: number) {
    if (Number.isFinite(value) && value > 0) this.state.lineWidth = value;
  }
  get lineCap() { return this.state.lineCap; }
  set lineCap(value: CanvasLineCap) { this.state.lineCap = value; }
  get lineJoin() { return this.state.lineJoin; }
  set lineJoin(value: CanvasLineJoin) { this.state.lineJoin = value; }
  get textAlign() { return this.state.textAlign; }
  set textAlign(value: CanvasTextAlign) { this.state.textAlign = value; }
  get textBaseline() { return this.state.textBaseline; }
  set textBaseline(value: CanvasTextBaseline) { this.state.textBaseline = value; }
  get shadowBlur() { return this.state.shadowBlur; }
  set shadowBlur(value: number) { this.state.shadowBlur = value; }
  get shadowColor(): string { return this.state.shadowColor; }
  set shadowColor(value: string) { this.state.shadowColor = svgPaint(this.metrics, value, this.state.shadowColor); }
  get shadowOffsetY() { return this.state.shadowOffsetY; }
  set shadowOffsetY(value: number) { this.state.shadowOffsetY = value; }

  save() { this.stack.push({ ...this.state }); }
  restore() { this.state = this.stack.pop() ?? this.state; }
  translate(x: number, y: number) { this.state.transform += ` translate(${x} ${y})`; }
  rotate(angle: number) { this.state.transform += ` rotate(${angle * 180 / Math.PI})`; }
  scale(x: number, y: number) { this.state.transform += ` scale(${x} ${y})`; }
  setLineDash(dash: number[]) { this.state.dash = dash; }

  beginPath() {
    this.path = '';
    this.pathTransform = this.state.transform;
    this.current = undefined;
    this.start = undefined;
  }
  moveTo(x: number, y: number) {
    this.path += `M${x} ${y} `;
    this.start = this.current = { x, y };
  }
  lineTo(x: number, y: number) {
    if (!this.current) return this.moveTo(x, y);
    this.path += `L${x} ${y} `;
    this.current = { x, y };
  }
  closePath() {
    if (!this.start) return;
    this.path += 'Z ';
    this.current = this.start;
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    if (!this.current) this.moveTo(cx, cy);
    this.path += `Q${cx} ${cy} ${x} ${y} `;
    this.current = { x, y };
  }
  bezierCurveTo(cx: number, cy: number, dx: number, dy: number, x: number, y: number) {
    if (!this.current) this.moveTo(cx, cy);
    this.path += `C${cx} ${cy} ${dx} ${dy} ${x} ${y} `;
    this.current = { x, y };
  }
  arc(x: number, y: number, radius: number, start: number, end: number, reverse = false) {
    this.ellipse(x, y, radius, radius, 0, start, end, reverse);
  }
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, start: number, end: number, reverse = false) {
    const direction = reverse ? -1 : 1;
    const delta = (end - start) * direction;
    const span = delta >= TAU ? TAU : ((delta % TAU) + TAU) % TAU;
    const pointAt = (angle: number): Point => {
      const px = rx * Math.cos(angle), py = ry * Math.sin(angle);
      return { x: x + px * Math.cos(rotation) - py * Math.sin(rotation), y: y + px * Math.sin(rotation) + py * Math.cos(rotation) };
    };
    const first = pointAt(start);
    this.lineTo(first.x, first.y);
    // SVG treats an arc whose start and end coincide as empty.
    const count = Math.ceil(span / Math.PI);
    for (let i = 1; i <= count; i++) {
      const p = pointAt(start + direction * span * i / count);
      this.path += `A${rx} ${ry} ${rotation * 180 / Math.PI} 0 ${reverse ? 0 : 1} ${p.x} ${p.y} `;
      this.current = p;
    }
  }
  arcTo(x: number, y: number, x2: number, y2: number, radius: number) {
    if (!this.current) return this.moveTo(x, y);
    const a = { x: this.current.x - x, y: this.current.y - y };
    const b = { x: x2 - x, y: y2 - y };
    const al = Math.hypot(a.x, a.y), bl = Math.hypot(b.x, b.y);
    const cross = a.x * b.y - a.y * b.x;
    if (!radius || !al || !bl || !cross) return this.lineTo(x, y);
    const angle = Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (al * bl))));
    const offset = radius / Math.tan(angle / 2);
    this.lineTo(x + a.x / al * offset, y + a.y / al * offset);
    this.current = { x: x + b.x / bl * offset, y: y + b.y / bl * offset };
    this.path += `A${radius} ${radius} 0 0 ${cross < 0 ? 1 : 0} ${this.current.x} ${this.current.y} `;
  }

  private emit(name: string, attributes: Record<string, string | number | undefined>, content?: string) {
    const { globalAlpha, clip, shadowColor, shadowBlur, shadowOffsetY } = this.state;
    let filter: string | undefined;
    if (shadowColor !== 'transparent' && (shadowBlur || shadowOffsetY)) {
      const key = `${shadowColor}:${shadowBlur}:${shadowOffsetY}`;
      let id = this.shadows.get(key);
      if (!id) {
        id = `shadow-${this.definitions.length}`;
        this.shadows.set(key, id);
        this.definitions.push(svgTag('filter', { id, x: '-100%', y: '-100%', width: '300%', height: '300%' },
          svgTag('feDropShadow', { dx: 0, dy: shadowOffsetY, stdDeviation: shadowBlur / 2, 'flood-color': shadowColor })));
      }
      filter = `url(#${id})`;
    }
    this.output.push(svgTag(name, {
      opacity: globalAlpha === 1 ? undefined : globalAlpha,
      'clip-path': clip,
      filter,
      ...attributes,
    }, content));
  }

  fill() {
    if (this.path) this.emit('path', { d: this.path, transform: this.pathTransform || undefined, fill: this.fillStyle });
  }
  stroke() {
    const { dash, lineCap, lineJoin } = this.state;
    if (this.path) this.emit('path', {
      d: this.path, transform: this.pathTransform || undefined, fill: 'none', stroke: this.strokeStyle,
      'stroke-width': this.lineWidth, 'stroke-dasharray': dash.length ? dash.join(' ') : undefined,
      'stroke-linecap': lineCap, 'stroke-linejoin': lineJoin, 'stroke-miterlimit': 10,
    });
  }
  paintVector(path: string, matrix: [number, number, number, number, number, number], fill: boolean, stroke: boolean) {
    const { dash, lineCap, lineJoin } = this.state;
    this.emit('path', {
      d: path,
      transform: `matrix(${matrix.join(' ')})`,
      fill: fill ? this.fillStyle : 'none',
      stroke: stroke ? this.strokeStyle : undefined,
      'stroke-width': stroke ? this.lineWidth : undefined,
      'stroke-dasharray': stroke && dash.length ? dash.join(' ') : undefined,
      'stroke-linecap': stroke ? lineCap : undefined,
      'stroke-linejoin': stroke ? lineJoin : undefined,
      'stroke-miterlimit': stroke ? 10 : undefined,
      'vector-effect': stroke ? 'non-scaling-stroke' : undefined,
    });
  }
  clip() {
    const id = `clip-${this.definitions.length}`;
    this.definitions.push(svgTag('clipPath', { id },
      svgTag('path', { d: this.path, transform: this.pathTransform || undefined })));
    this.state.clip = `url(#${id})`;
  }
  image(source: string, { x, y, w, h }: Bounds, preserveAspectRatio = 'none') {
    this.emit('image', {
      href: source,
      x,
      y,
      width: w,
      height: h,
      transform: this.state.transform || undefined,
      preserveAspectRatio,
    });
  }

  measureText(text: string) {
    this.metrics.font = this.font;
    return this.metrics.measureText(text);
  }
  fillText(text: string, x: number, y: number, maxWidth?: number) {
    if (!text || (maxWidth !== undefined && maxWidth <= 0)) return;
    // Canvas lays out each line before drawing it. Use its measurements to place editable SVG text.
    const [, attributes, fontSize, fontFamily] = /^(.*?)\b(\d+(?:\.\d+)?px) (.+)$/.exec(this.font) ?? [];
    const weight = attributes?.match(/\b(?:bold|bolder|lighter|[1-9]00)\b/)?.[0];
    const style = attributes?.match(/\b(?:italic|oblique)\b/)?.[0];
    this.metrics.textBaseline = this.textBaseline;
    const top = this.measureText(text).actualBoundingBoxAscent;
    this.metrics.textBaseline = 'alphabetic';
    const metrics = this.measureText(text);
    const align = this.textAlign;
    const anchor = align === 'center' ? 'middle' : align === 'right' || align === 'end' ? 'end' : 'start';
    this.emit('text', {
      x, y: y + metrics.actualBoundingBoxAscent - top, fill: this.fillStyle,
      'font-family': fontFamily, 'font-size': fontSize, 'font-weight': weight, 'font-style': style,
      'text-anchor': anchor, 'xml:space': 'preserve',
      textLength: maxWidth !== undefined && metrics.width > maxWidth ? maxWidth : undefined,
      lengthAdjust: maxWidth !== undefined && metrics.width > maxWidth ? 'spacingAndGlyphs' : undefined,
    }, escapeXml(text));
  }

  finish() {
    return {
      definitions: this.definitions.length ? svgTag('defs', {}, this.definitions.join('\n')) : '',
      body: this.output.join('\n'),
    };
  }
}
