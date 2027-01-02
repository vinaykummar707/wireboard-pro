import type { Bounds, CanvasElement, RenderMode, ThemeMode } from '../types/canvas';
import type { DrawingContext } from './renderer';

export interface RenderModeMeta {
  id: RenderMode;
  group: 'fidelity' | 'mood';
  label: string;
  shortLabel: string;
  description: string;
  swatchBg: string;
  swatchStroke: string;
  swatchAccent: string;
  forcedBg?: string;
  forcedTheme?: ThemeMode;
}

export const RENDER_MODES: readonly RenderMode[] = [
  'clean',
  'sketch',
  'blueprint',
  'xray',
  'skeleton',
  'chalkboard',
  'print',
  'paper',
  'risograph',
  'nord',
  'cyber',
] as const;

export const RENDER_MODE_OPTIONS: readonly RenderModeMeta[] = [
  {
    id: 'clean',
    group: 'fidelity',
    label: 'Clean Vector',
    shortLabel: 'Clean',
    description: 'Crisp default rendering with full colors',
    swatchBg: '#f8fafc',
    swatchStroke: '#334155',
    swatchAccent: '#6965db',
  },
  {
    id: 'sketch',
    group: 'fidelity',
    label: 'Low-Fi Sketch',
    shortLabel: 'Sketch',
    description: 'Hand-drawn wobbly strokes for early ideation',
    swatchBg: '#fffbeb',
    swatchStroke: '#1e293b',
    swatchAccent: '#f59e0b',
  },
  {
    id: 'blueprint',
    group: 'fidelity',
    label: 'Blueprint CAD',
    shortLabel: 'Blueprint',
    description: 'Cobalt grid, cyan hairlines & px dimensions',
    swatchBg: '#0b2545',
    swatchStroke: '#bae6fd',
    swatchAccent: '#38bdf8',
    forcedBg: '#0b2545',
    forcedTheme: 'dark',
  },
  {
    id: 'xray',
    group: 'fidelity',
    label: 'X-Ray Outline',
    shortLabel: 'X-Ray',
    description: 'Pure structural outlines to spot misalignment',
    swatchBg: '#111827',
    swatchStroke: '#38bdf8',
    swatchAccent: '#818cf8',
  },
  {
    id: 'skeleton',
    group: 'fidelity',
    label: 'Skeleton Blockout',
    shortLabel: 'Skeleton',
    description: 'Replaces copy & media with neutral blocks',
    swatchBg: '#f1f5f9',
    swatchStroke: '#94a3b8',
    swatchAccent: '#64748b',
  },
  {
    id: 'chalkboard',
    group: 'fidelity',
    label: 'Chalkboard',
    shortLabel: 'Chalk',
    description: 'Matte slate board with soft chalk strokes',
    swatchBg: '#1b2621',
    swatchStroke: '#f1f5f9',
    swatchAccent: '#86efac',
    forcedBg: '#1b2621',
    forcedTheme: 'dark',
  },
  {
    id: 'print',
    group: 'fidelity',
    label: 'Print / Ink-Saver',
    shortLabel: 'Print',
    description: 'High-contrast monochrome ready for handouts',
    swatchBg: '#ffffff',
    swatchStroke: '#0f172a',
    swatchAccent: '#334155',
    forcedBg: '#ffffff',
    forcedTheme: 'light',
  },
  {
    id: 'paper',
    group: 'mood',
    label: 'Warm Paper',
    shortLabel: 'Paper',
    description: 'Cream parchment & sepia espresso ink',
    swatchBg: '#f6efe2',
    swatchStroke: '#3d2c20',
    swatchAccent: '#b45309',
    forcedBg: '#f6efe2',
    forcedTheme: 'light',
  },
  {
    id: 'risograph',
    group: 'mood',
    label: 'Risograph',
    shortLabel: 'Riso',
    description: 'Duotone cobalt & coral screenprint ink',
    swatchBg: '#fbf6ee',
    swatchStroke: '#1d4ed8',
    swatchAccent: '#e11d48',
    forcedBg: '#fbf6ee',
    forcedTheme: 'light',
  },
  {
    id: 'nord',
    group: 'mood',
    label: 'Nordic Frost',
    shortLabel: 'Nord',
    description: 'Calm arctic slate & frost blue tones',
    swatchBg: '#1e2430',
    swatchStroke: '#88c0d0',
    swatchAccent: '#81a1c1',
    forcedBg: '#1e2430',
    forcedTheme: 'dark',
  },
  {
    id: 'cyber',
    group: 'mood',
    label: 'Synthwave Neon',
    shortLabel: 'Neon',
    description: 'Midnight glass with electric cyan & pink glow',
    swatchBg: '#0d0b1a',
    swatchStroke: '#22d3ee',
    swatchAccent: '#f472b6',
    forcedBg: '#0d0b1a',
    forcedTheme: 'dark',
  },
];

export const RENDER_MODE_BY_ID: Record<RenderMode, RenderModeMeta> = Object.fromEntries(
  RENDER_MODE_OPTIONS.map((opt) => [opt.id, opt]),
) as Record<RenderMode, RenderModeMeta>;

function isHexDark(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

export interface RenderSurface {
  background: string;
  effectiveTheme: ThemeMode;
  isDarkSurface: boolean;
  gridDotColor: string;
  gridLineColor: string;
  gridCrossColor: string;
}

export function resolveRenderSurface(
  renderMode: RenderMode,
  pageBackground: string | undefined,
  theme: ThemeMode,
): RenderSurface {
  if (renderMode === 'blueprint') {
    return {
      background: '#0b2545',
      effectiveTheme: 'dark',
      isDarkSurface: true,
      gridDotColor: 'rgba(125, 211, 252, 0.34)',
      gridLineColor: 'rgba(56, 189, 248, 0.16)',
      gridCrossColor: 'rgba(125, 211, 252, 0.28)',
    };
  }
  if (renderMode === 'chalkboard') {
    return {
      background: '#1b2621',
      effectiveTheme: 'dark',
      isDarkSurface: true,
      gridDotColor: 'rgba(226, 232, 240, 0.22)',
      gridLineColor: 'rgba(226, 232, 240, 0.08)',
      gridCrossColor: 'rgba(226, 232, 240, 0.18)',
    };
  }
  if (renderMode === 'print') {
    return {
      background: '#ffffff',
      effectiveTheme: 'light',
      isDarkSurface: false,
      gridDotColor: 'rgba(15, 23, 42, 0.18)',
      gridLineColor: 'rgba(15, 23, 42, 0.08)',
      gridCrossColor: 'rgba(15, 23, 42, 0.16)',
    };
  }
  if (renderMode === 'paper') {
    return {
      background: '#f6efe2',
      effectiveTheme: 'light',
      isDarkSurface: false,
      gridDotColor: 'rgba(92, 68, 48, 0.24)',
      gridLineColor: 'rgba(92, 68, 48, 0.10)',
      gridCrossColor: 'rgba(92, 68, 48, 0.20)',
    };
  }
  if (renderMode === 'risograph') {
    return {
      background: '#fbf6ee',
      effectiveTheme: 'light',
      isDarkSurface: false,
      gridDotColor: 'rgba(29, 78, 216, 0.22)',
      gridLineColor: 'rgba(29, 78, 216, 0.09)',
      gridCrossColor: 'rgba(225, 29, 72, 0.18)',
    };
  }
  if (renderMode === 'nord') {
    return {
      background: '#1e2430',
      effectiveTheme: 'dark',
      isDarkSurface: true,
      gridDotColor: 'rgba(136, 192, 208, 0.24)',
      gridLineColor: 'rgba(136, 192, 208, 0.09)',
      gridCrossColor: 'rgba(129, 161, 193, 0.22)',
    };
  }
  if (renderMode === 'cyber') {
    return {
      background: '#0d0b1a',
      effectiveTheme: 'dark',
      isDarkSurface: true,
      gridDotColor: 'rgba(34, 211, 238, 0.28)',
      gridLineColor: 'rgba(244, 114, 182, 0.11)',
      gridCrossColor: 'rgba(34, 211, 238, 0.24)',
    };
  }
  const background = pageBackground || (theme === 'dark' ? '#121215' : '#f8f9fa');
  const isDarkSurface = isHexDark(background);
  const effectiveTheme: ThemeMode = pageBackground ? (isDarkSurface ? 'dark' : 'light') : theme;
  return {
    background,
    effectiveTheme,
    isDarkSurface,
    gridDotColor: isDarkSurface ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.28)',
    gridLineColor: isDarkSurface ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.14)',
    gridCrossColor: isDarkSurface ? 'rgba(148,163,184,0.24)' : 'rgba(100,116,139,0.24)',
  };
}

function isTransparentPaint(paint: unknown): boolean {
  if (typeof paint !== 'string') return false;
  const s = paint.trim().toLowerCase();
  return !s || s === 'transparent' || s === 'none' || s === 'rgba(0, 0, 0, 0)' || s === 'rgba(0,0,0,0)';
}

function parseRgb(paint: string): [number, number, number] | null {
  const s = paint.trim();
  const hex6 = /^#([0-9a-f]{6})$/i.exec(s);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const hex3 = /^#([0-9a-f]{3})$/i.exec(s);
  if (hex3) {
    const h = hex3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  if (rgb) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  }
  return null;
}

function luminance(paint: string): number {
  const rgb = parseRgb(paint);
  if (!rgb) return 128;
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

function isVibrantColor(paint: string): boolean {
  const rgb = parseRgb(paint);
  if (!rgb) return false;
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const min = Math.min(rgb[0], rgb[1], rgb[2]);
  return max - min > 38;
}

function softenToChalk(paint: string): string {
  const rgb = parseRgb(paint);
  if (!rgb) return '#f1f5f9';
  const [r, g, b] = rgb;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  if (sat < 35) {
    return lum < 160 ? '#f1f5f9' : '#cbd5e1';
  }
  // Lift colorful strokes into pastel chalk tones readable on dark slate
  const nr = Math.min(255, Math.round(r * 0.55 + 245 * 0.45));
  const ng = Math.min(255, Math.round(g * 0.55 + 245 * 0.45));
  const nb = Math.min(255, Math.round(b * 0.55 + 245 * 0.45));
  return `rgb(${nr}, ${ng}, ${nb})`;
}

function mapFillForMode(orig: unknown, mode: RenderMode, isDark: boolean): string | null {
  if (isTransparentPaint(orig)) return null;
  const paint = typeof orig === 'string' ? orig : '#64748b';
  switch (mode) {
    case 'blueprint':
      return isVibrantColor(paint) ? 'rgba(56, 189, 248, 0.24)' : 'rgba(15, 48, 92, 0.52)';
    case 'xray':
      return isDark ? 'rgba(56, 189, 248, 0.04)' : 'rgba(79, 70, 229, 0.04)';
    case 'skeleton': {
      const lum = luminance(paint);
      if (isDark) {
        return lum > 150 ? '#2b2d3a' : '#222430';
      }
      return lum < 90 ? '#cbd5e1' : '#f1f5f9';
    }
    case 'chalkboard':
      return isVibrantColor(paint) ? 'rgba(241, 245, 249, 0.13)' : 'rgba(241, 245, 249, 0.06)';
    case 'print': {
      const lum = luminance(paint);
      if (lum > 238) return '#ffffff';
      if (lum > 165) return '#f8fafc';
      return '#f1f5f9';
    }
    case 'paper': {
      if (isVibrantColor(paint)) return 'rgba(180, 83, 9, 0.16)';
      const lum = luminance(paint);
      return lum > 220 ? '#fbf7ef' : '#efe5d2';
    }
    case 'risograph':
      return isVibrantColor(paint) ? 'rgba(225, 29, 72, 0.16)' : 'rgba(29, 78, 216, 0.09)';
    case 'nord':
      return isVibrantColor(paint) ? 'rgba(136, 192, 208, 0.22)' : '#2e3440';
    case 'cyber':
      return isVibrantColor(paint) ? 'rgba(244, 114, 182, 0.18)' : 'rgba(34, 211, 238, 0.09)';
    default:
      return paint;
  }
}

function mapStrokeForMode(orig: unknown, mode: RenderMode, isDark: boolean): string | null {
  if (isTransparentPaint(orig)) return null;
  const paint = typeof orig === 'string' ? orig : '#334155';
  switch (mode) {
    case 'blueprint':
      return isVibrantColor(paint) ? '#7dd3fc' : '#bae6fd';
    case 'xray':
      return isDark ? '#38bdf8' : '#4f46e5';
    case 'skeleton':
      return isDark ? '#52566b' : '#94a3b8';
    case 'chalkboard':
      return softenToChalk(paint);
    case 'print':
      return '#0f172a';
    case 'paper':
      return isVibrantColor(paint) ? '#b45309' : '#3d2c20';
    case 'risograph':
      return isVibrantColor(paint) ? '#e11d48' : '#1d4ed8';
    case 'nord':
      return isVibrantColor(paint) ? '#88c0d0' : '#81a1c1';
    case 'cyber':
      return isVibrantColor(paint) ? '#f472b6' : '#22d3ee';
    default:
      return paint;
  }
}

function mapTextFillForMode(orig: unknown, mode: RenderMode, isDark: boolean): string {
  const paint = typeof orig === 'string' ? orig : '#0f172a';
  switch (mode) {
    case 'blueprint':
      return '#e0f2fe';
    case 'xray':
      return isDark ? 'rgba(125, 211, 252, 0.72)' : 'rgba(79, 70, 229, 0.72)';
    case 'chalkboard':
      return softenToChalk(paint);
    case 'print':
      return '#0f172a';
    case 'paper':
      return isVibrantColor(paint) ? '#92400e' : '#3d2c20';
    case 'risograph':
      return isVibrantColor(paint) ? '#be123c' : '#1e3a8a';
    case 'nord':
      return isVibrantColor(paint) ? '#88c0d0' : '#eceff4';
    case 'cyber':
      return isVibrantColor(paint) ? '#f9a8d4' : '#f8fafc';
    default:
      return paint;
  }
}

function toMonospaceFont(font: string): string {
  const m = /^(.*?)(\d+(?:\.\d+)?px)\s+(.+)$/.exec(font);
  if (!m) return '12px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  return `${m[1]}${m[2]} "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
}

function parseFontPx(font: string): number {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? Math.max(8, Number(m[1])) : 12;
}

function drawPlaceholderBox(
  target: DrawingContext,
  x: number,
  y: number,
  w: number,
  h: number,
  mode: RenderMode,
  isDark: boolean,
) {
  target.save();
  target.beginPath();
  target.moveTo(x, y);
  target.lineTo(x + w, y);
  target.lineTo(x + w, y + h);
  target.lineTo(x, y + h);
  target.closePath();
  if (mode === 'skeleton') {
    target.fillStyle = isDark ? '#2a2c38' : '#e2e8f0';
    target.fill();
  } else if (mode === 'blueprint') {
    target.fillStyle = 'rgba(56, 189, 248, 0.14)';
    target.fill();
  }
  target.strokeStyle =
    mode === 'blueprint'
      ? '#7dd3fc'
      : mode === 'xray'
        ? (isDark ? '#38bdf8' : '#4f46e5')
        : mode === 'print'
          ? '#0f172a'
          : (isDark ? '#52566b' : '#94a3b8');
  target.lineWidth = mode === 'xray' ? 1 : 1.25;
  target.stroke();
  target.beginPath();
  target.moveTo(x, y);
  target.lineTo(x + w, y + h);
  target.moveTo(x + w, y);
  target.lineTo(x, y + h);
  target.stroke();
  target.restore();
}

export function wrapContextForRenderMode(
  rawCtx: DrawingContext,
  renderMode: RenderMode,
  isDark: boolean,
): DrawingContext {
  if (renderMode === 'clean' || renderMode === 'sketch') return rawCtx;

  const handler: ProxyHandler<DrawingContext> = {
    set(target, prop, value) {
      if (prop === 'shadowBlur') {
        target.shadowBlur = 0;
        return true;
      }
      if (prop === 'shadowColor') {
        target.shadowColor = 'transparent';
        return true;
      }
      if (prop === 'shadowOffsetY') {
        target.shadowOffsetY = 0;
        return true;
      }
      return Reflect.set(target, prop, value, target);
    },
    get(target, prop) {
      if (prop === 'fill') {
        return (...args: unknown[]) => {
          const origFill = target.fillStyle;
          const mapped = mapFillForMode(origFill, renderMode, isDark);
          if (!mapped) return;
          target.fillStyle = mapped;
          try {
            (target.fill as (...a: unknown[]) => void).apply(target, args);
          } finally {
            target.fillStyle = origFill;
          }
        };
      }
      if (prop === 'stroke') {
        return (...args: unknown[]) => {
          const origStroke = target.strokeStyle;
          const origWidth = target.lineWidth;
          const mapped = mapStrokeForMode(origStroke, renderMode, isDark);
          if (!mapped) return;
          target.strokeStyle = mapped;
          if (renderMode === 'xray') {
            target.lineWidth = Math.min(origWidth || 1, 1.15);
          } else if (renderMode === 'blueprint') {
            target.lineWidth = Math.max(0.85, Math.min(origWidth || 1.2, 1.6));
          } else if (renderMode === 'chalkboard') {
            target.lineWidth = Math.max(1.5, (origWidth || 1.5) * 1.18);
          }
          try {
            (target.stroke as (...a: unknown[]) => void).apply(target, args);
            if (renderMode === 'chalkboard') {
              const origAlpha = target.globalAlpha;
              target.globalAlpha = Math.max(0.12, origAlpha * 0.28);
              target.lineWidth = target.lineWidth + 1.4;
              (target.stroke as (...a: unknown[]) => void).apply(target, args);
              target.globalAlpha = origAlpha;
            } else if (renderMode === 'cyber') {
              const origAlpha = target.globalAlpha;
              target.globalAlpha = Math.max(0.14, origAlpha * 0.32);
              target.lineWidth = target.lineWidth + 2.6;
              (target.stroke as (...a: unknown[]) => void).apply(target, args);
              target.globalAlpha = origAlpha;
            }
          } finally {
            target.strokeStyle = origStroke;
            target.lineWidth = origWidth;
          }
        };
      }
      if (prop === 'fillRect') {
        return (x: number, y: number, w: number, h: number) => {
          const origFill = target.fillStyle;
          const mapped = mapFillForMode(origFill, renderMode, isDark);
          if (!mapped) return;
          target.fillStyle = mapped;
          try {
            (target as unknown as CanvasRenderingContext2D).fillRect(x, y, w, h);
          } finally {
            target.fillStyle = origFill;
          }
        };
      }
      if (prop === 'strokeRect') {
        return (x: number, y: number, w: number, h: number) => {
          const origStroke = target.strokeStyle;
          const origWidth = target.lineWidth;
          const mapped = mapStrokeForMode(origStroke, renderMode, isDark);
          if (!mapped) return;
          target.strokeStyle = mapped;
          if (renderMode === 'xray') target.lineWidth = Math.min(origWidth || 1, 1.15);
          else if (renderMode === 'chalkboard') target.lineWidth = Math.max(1.5, (origWidth || 1.5) * 1.18);
          try {
            (target as unknown as CanvasRenderingContext2D).strokeRect(x, y, w, h);
          } finally {
            target.strokeStyle = origStroke;
            target.lineWidth = origWidth;
          }
        };
      }
      if (prop === 'fillText') {
        return (text: string, x: number, y: number, maxWidth?: number) => {
          if (!text || !text.trim()) return;
          if (renderMode === 'skeleton') {
            const measured = target.measureText(text).width;
            const barW = Math.max(14, maxWidth !== undefined ? Math.min(measured, maxWidth) : measured);
            const fontPx = parseFontPx(target.font);
            const barH = Math.max(6, Math.round(fontPx * 0.62));
            let bx = x;
            const align = target.textAlign;
            if (align === 'center') bx = x - barW / 2;
            else if (align === 'right' || align === 'end') bx = x - barW;
            let by = y - barH * 0.8;
            const base = target.textBaseline;
            if (base === 'top' || base === 'hanging') by = y + (fontPx - barH) * 0.35;
            else if (base === 'middle') by = y - barH / 2;
            else if (base === 'bottom' || base === 'ideographic') by = y - barH;
            const r = Math.min(barH / 2, 4);
            target.save();
            target.fillStyle = isDark ? '#434658' : '#cbd5e1';
            target.beginPath();
            target.moveTo(bx + r, by);
            target.lineTo(bx + barW - r, by);
            target.arcTo(bx + barW, by, bx + barW, by + r, r);
            target.lineTo(bx + barW, by + barH - r);
            target.arcTo(bx + barW, by + barH, bx + barW - r, by + barH, r);
            target.lineTo(bx + r, by + barH);
            target.arcTo(bx, by + barH, bx, by + barH - r, r);
            target.lineTo(bx, by + r);
            target.arcTo(bx, by, bx + r, by, r);
            target.closePath();
            target.fill();
            target.restore();
            return;
          }
          const origFill = target.fillStyle;
          const origFont = target.font;
          target.fillStyle = mapTextFillForMode(origFill, renderMode, isDark);
          if (renderMode === 'blueprint') {
            target.font = toMonospaceFont(origFont);
          }
          try {
            target.fillText(text, x, y, maxWidth);
          } finally {
            target.fillStyle = origFill;
            target.font = origFont;
          }
        };
      }
      if (prop === 'paintVector' && typeof target.paintVector === 'function') {
        return (
          path: string,
          matrix: [number, number, number, number, number, number],
          fill: boolean,
          stroke: boolean,
        ) => {
          const origFill = target.fillStyle;
          const origStroke = target.strokeStyle;
          const origWidth = target.lineWidth;
          const mappedFill = fill ? mapFillForMode(origFill, renderMode, isDark) : null;
          const mappedStroke = stroke ? mapStrokeForMode(origStroke, renderMode, isDark) : null;
          if (mappedFill) target.fillStyle = mappedFill;
          if (mappedStroke) target.strokeStyle = mappedStroke;
          if (renderMode === 'xray') target.lineWidth = Math.min(origWidth || 1, 1.15);
          else if (renderMode === 'chalkboard') target.lineWidth = Math.max(1.5, (origWidth || 1.5) * 1.18);
          try {
            target.paintVector!(
              path,
              matrix,
              renderMode === 'xray' ? false : Boolean(mappedFill),
              renderMode === 'xray' ? true : Boolean(mappedStroke),
            );
          } finally {
            target.fillStyle = origFill;
            target.strokeStyle = origStroke;
            target.lineWidth = origWidth;
          }
        };
      }
      if (prop === 'drawImage') {
        return (...args: unknown[]) => {
          if (renderMode === 'xray' || renderMode === 'skeleton' || renderMode === 'blueprint') {
            let dx = 0;
            let dy = 0;
            let dw = 0;
            let dh = 0;
            if (args.length === 9) {
              dx = Number(args[5]);
              dy = Number(args[6]);
              dw = Number(args[7]);
              dh = Number(args[8]);
            } else if (args.length === 5) {
              dx = Number(args[1]);
              dy = Number(args[2]);
              dw = Number(args[3]);
              dh = Number(args[4]);
            } else if (args.length === 3) {
              dx = Number(args[1]);
              dy = Number(args[2]);
              dw = 120;
              dh = 80;
            }
            if (dw > 0 && dh > 0) {
              drawPlaceholderBox(target, dx, dy, dw, dh, renderMode, isDark);
            }
            return;
          }
          const fn = (target as unknown as CanvasRenderingContext2D).drawImage;
          if (typeof fn === 'function') {
            (fn as (...a: unknown[]) => void).apply(target, args);
          }
        };
      }
      if (prop === 'image' && typeof (target as unknown as { image?: unknown }).image === 'function') {
        return (source: string, bounds: Bounds, preserveAspectRatio?: string) => {
          if (renderMode === 'xray' || renderMode === 'skeleton' || renderMode === 'blueprint') {
            drawPlaceholderBox(target, bounds.x, bounds.y, bounds.w, bounds.h, renderMode, isDark);
            return;
          }
          (target as unknown as { image: (s: string, b: Bounds, p?: string) => void }).image(source, bounds, preserveAspectRatio);
        };
      }
      const val = Reflect.get(target, prop, target);
      return typeof val === 'function' ? val.bind(target) : val;
    },
  };

  return new Proxy(rawCtx, handler);
}

const SKIP_DIMENSION_TYPES = new Set([
  'pen',
  'pen-arrow',
  'highlighter',
  'line',
  'arrow',
  'pin',
  'icon',
  'divider',
]);

/** Renders subtle CAD-style W×H px callout badges and corner ticks in Blueprint mode. */
export function drawBlueprintDimensions(c: DrawingContext, el: CanvasElement, b: Bounds) {
  if (SKIP_DIMENSION_TYPES.has(el.type) || b.w < 56 || b.h < 28) return;
  const label = `${Math.round(b.w)}×${Math.round(b.h)}`;
  c.save();
  c.globalAlpha = 0.78;
  c.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  c.lineWidth = 0.85;
  c.setLineDash([]);
  // Subtle corner extension ticks
  const tick = 5;
  c.beginPath();
  c.moveTo(b.x, b.y + b.h + 2);
  c.lineTo(b.x, b.y + b.h + 2 + tick);
  c.moveTo(b.x + b.w, b.y + b.h + 2);
  c.lineTo(b.x + b.w, b.y + b.h + 2 + tick);
  c.stroke();

  c.font = '500 9px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = c.measureText(label).width;
  const pillW = tw + 8;
  const pillH = 13;
  const px = b.x + b.w - pillW;
  const py = b.y + b.h + 4;
  c.fillStyle = 'rgba(11, 37, 69, 0.92)';
  c.beginPath();
  c.moveTo(px, py);
  c.lineTo(px + pillW, py);
  c.lineTo(px + pillW, py + pillH);
  c.lineTo(px, py + pillH);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  c.stroke();
  c.fillStyle = '#7dd3fc';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, px + pillW / 2, py + pillH / 2 + 0.5);
  c.restore();
}
