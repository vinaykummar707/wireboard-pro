import type { CanvasElement, WireframeTheme } from '../types/canvas';
import { getContrastTextColor } from './tokens';

export interface WireframeThemeOption {
  id: WireframeTheme;
  label: string;
  swatch: string;
  desc: string;
}

export const WIREFRAME_THEME_OPTIONS: WireframeThemeOption[] = [
  { id: 'indigo', label: 'Indigo', swatch: '#4f46e5', desc: 'Clean SaaS product wireframes' },
  { id: 'mono', label: 'Mono Lo-Fi', swatch: '#334155', desc: 'Classic grayscale low-fi blueprint' },
  { id: 'ocean', label: 'Blueprint', swatch: '#0284c7', desc: 'Technical sky-blue wireframe' },
  { id: 'slate', label: 'Warm Ink', swatch: '#b45309', desc: 'Warm editorial & sketch palette' },
];

export interface ResolvedWireframePalette {
  accent: string;
  accentSoft: string;
  accentText: string;
  onAccent: string;
  surface: string;
  surfaceSoft: string;
  surfaceMuted: string;
  fg: string;
  fgMuted: string;
  border: string;
  borderSubtle: string;
  track: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  isMono: boolean;
}

const SURFACE_FILL_WIREFRAMES = new Set([
  'wf-navbar', 'wf-sidebar', 'wf-tabbar', 'wf-btn-outline', 'wf-input', 'wf-textarea',
  'wf-dropdown', 'wf-search', 'wf-card', 'wf-avatar', 'wf-kpi', 'wf-table', 'wf-modal',
  'wf-toast', 'wf-accordion', 'wf-datepicker', 'wf-upload', 'wf-chat', 'wf-timeline',
  'wf-calendar', 'wf-empty', 'wf-badge', 'wf-alert', 'wf-drawer', 'wf-popover',
  'wf-richtext', 'wf-stepper-input', 'wf-button', 'wf-fab', 'wf-tooltip', 'wf-watch',
]);

export function getWireframeThemeAccent(theme: WireframeTheme = 'indigo', isDark = false): string {
  if (theme === 'mono') return isDark ? '#cbd5e1' : '#334155';
  if (theme === 'ocean') return isDark ? '#38bdf8' : '#0284c7';
  if (theme === 'slate') return isDark ? '#f59e0b' : '#b45309';
  return isDark ? '#818cf8' : '#4f46e5';
}

/**
 * Resolves the active wireframe color palette combining:
 * 1. Board-level `wireframeTheme` ('indigo' | 'mono' | 'ocean' | 'slate')
 * 2. Dark vs Light canvas mode
 * 3. Per-element custom `el.fill` / `el.stroke` / `el.textColor` overrides
 */
export function resolveWireframePalette(
  el: CanvasElement,
  isDark: boolean,
  theme: WireframeTheme = 'indigo',
): ResolvedWireframePalette {
  const isMono = theme === 'mono';

  let baseAccent = isDark ? '#818cf8' : '#4f46e5';
  let baseAccentSoft = isDark ? '#272452' : '#eef2ff';
  let baseAccentText = isDark ? '#a5b4fc' : '#4338ca';
  let surface = isDark ? '#1e293b' : '#ffffff';
  let surfaceSoft = isDark ? '#273449' : '#f8fafc';
  let surfaceMuted = isDark ? '#334155' : '#f1f5f9';
  let borderSubtle = isDark ? '#334155' : '#e2e8f0';
  let track = isDark ? '#334155' : '#e2e8f0';

  if (theme === 'mono') {
    baseAccent = isDark ? '#cbd5e1' : '#334155';
    baseAccentSoft = isDark ? '#334155' : '#e2e8f0';
    baseAccentText = isDark ? '#f1f5f9' : '#0f172a';
    surface = isDark ? '#18181b' : '#ffffff';
    surfaceSoft = isDark ? '#27272a' : '#fafafa';
    surfaceMuted = isDark ? '#3f3f46' : '#f4f4f5';
    borderSubtle = isDark ? '#3f3f46' : '#d4d4d8';
    track = isDark ? '#3f3f46' : '#e4e4e7';
  } else if (theme === 'ocean') {
    baseAccent = isDark ? '#38bdf8' : '#0284c7';
    baseAccentSoft = isDark ? '#0c2d48' : '#e0f2fe';
    baseAccentText = isDark ? '#7dd3fc' : '#0369a1';
    surface = isDark ? '#0f1e30' : '#ffffff';
    surfaceSoft = isDark ? '#162940' : '#f0f9ff';
    surfaceMuted = isDark ? '#1e3a5f' : '#e0f2fe';
    borderSubtle = isDark ? '#1e3a5f' : '#bae6fd';
    track = isDark ? '#1e3a5f' : '#dbeafe';
  } else if (theme === 'slate') {
    baseAccent = isDark ? '#f59e0b' : '#b45309';
    baseAccentSoft = isDark ? '#3b2912' : '#fef3c7';
    baseAccentText = isDark ? '#fcd34d' : '#92400e';
    surface = isDark ? '#1c1917' : '#fffdf9';
    surfaceSoft = isDark ? '#292524' : '#faf7f2';
    surfaceMuted = isDark ? '#44403c' : '#f5f0e6';
    borderSubtle = isDark ? '#44403c' : '#e7e0d4';
    track = isDark ? '#44403c' : '#e7e5e4';
  }

  // Keep border stroke independent from theme accent so changing border color never hijacks buttons/badges
  const accent = baseAccent;
  const onAccent = getContrastTextColor(accent);

  const hasSurfaceFill = Boolean(
    el.fill && el.fill !== 'transparent' && (el.type.startsWith('wf-mf-') || SURFACE_FILL_WIREFRAMES.has(el.type)),
  );
  const autoFg = hasSurfaceFill
    ? getContrastTextColor(el.fill, '#f8fafc', '#0f172a')
    : (isDark ? '#f1f5f9' : '#0f172a');
  const fg = el.textColor && el.textColor !== 'transparent' ? el.textColor : autoFg;
  const fgMuted = hasSurfaceFill
    ? (autoFg === '#f8fafc' ? '#cbd5e1' : '#475569')
    : (isDark ? '#94a3b8' : '#64748b');
  const border = el.stroke || (isDark ? '#475569' : '#334155');

  return {
    accent,
    accentSoft: baseAccentSoft,
    accentText: baseAccentText,
    onAccent,
    surface,
    surfaceSoft,
    surfaceMuted,
    fg,
    fgMuted,
    border,
    borderSubtle,
    track,
    success: isMono ? (isDark ? '#cbd5e1' : '#334155') : (isDark ? '#34d399' : '#059669'),
    successSoft: isMono ? surfaceMuted : (isDark ? '#064e3b' : '#dcfce7'),
    warning: isMono ? (isDark ? '#cbd5e1' : '#475569') : (isDark ? '#fbbf24' : '#d97706'),
    warningSoft: isMono ? surfaceMuted : (isDark ? '#451a03' : '#fef3c7'),
    danger: isMono ? (isDark ? '#e2e8f0' : '#1e293b') : (isDark ? '#f87171' : '#dc2626'),
    dangerSoft: isMono ? surfaceMuted : (isDark ? '#450a0a' : '#fee2e2'),
    info: isMono ? (isDark ? '#cbd5e1' : '#334155') : (isDark ? '#60a5fa' : '#2563eb'),
    infoSoft: isMono ? surfaceMuted : (isDark ? '#172554' : '#dbeafe'),
    isMono,
  };
}

/**
 * Builds a canvas font string honoring element fontWeight and fontStyle overrides.
 */
export function buildWfFont(
  el: CanvasElement,
  sizePx: number,
  defaultWeight: number | string,
  fontFamily: string,
): string {
  const style = el.fontStyle === 'italic' ? 'italic ' : '';
  const weight = el.fontWeight === 'bold' ? '700' : defaultWeight;
  return `${style}${weight} ${sizePx}px ${fontFamily}`;
}

/**
 * Parses a percentage (0..1) from element text like "68%" or "Progress 40%".
 */
export function parsePercentFromText(text: string | undefined, fallback: number): number {
  if (!text) return fallback;
  const match = text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (match) {
    const val = parseFloat(match[1]);
    if (Number.isFinite(val)) return Math.max(0, Math.min(1, val / 100));
  }
  return fallback;
}

/**
 * Parses a rating value (e.g. "4.5 / 5" or "3.5") into { value, max }.
 */
export function parseRatingFromText(text: string | undefined, fallbackVal = 4, fallbackMax = 5): { value: number; max: number } {
  if (!text) return { value: fallbackVal, max: fallbackMax };
  const slash = text.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+)/);
  if (slash) {
    const value = parseFloat(slash[1]);
    const max = Math.max(1, Math.min(10, parseInt(slash[2], 10)));
    if (Number.isFinite(value)) return { value: Math.max(0, Math.min(max, value)), max };
  }
  const single = text.match(/(\d+(?:\.\d+)?)/);
  if (single) {
    const value = parseFloat(single[1]);
    if (Number.isFinite(value)) return { value: Math.max(0, Math.min(fallbackMax, value)), max: fallbackMax };
  }
  return { value: fallbackVal, max: fallbackMax };
}

/**
 * Detects explicit "off" / unchecked state prefix on interactive low-fi controls:
 * e.g. "[ ] Notifications", "off: Dark mode"
 */
export function parseControlState(text: string | undefined, defaultOn = true): { active: boolean; label: string } {
  const raw = (text ?? '').trim();
  if (/^\[\s\]\s*/.test(raw)) return { active: false, label: raw.replace(/^\[\s\]\s*/, '') };
  if (/^\[[xX✓✔]\]\s*/.test(raw)) return { active: true, label: raw.replace(/^\[[xX✓✔]\]\s*/, '') };
  if (/^off:\s*/i.test(raw)) return { active: false, label: raw.replace(/^off:\s*/i, '') };
  if (/^on:\s*/i.test(raw)) return { active: true, label: raw.replace(/^on:\s*/i, '') };
  return { active: defaultOn, label: raw };
}
