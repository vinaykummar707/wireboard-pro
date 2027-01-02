import { makeEl } from '../data/templates';
import {
  HAND_FONTS,
  type BoardPage, type CanvasElement, type GridMode, type HandFontId, type RenderMode, type ThemeMode, type WireframeTheme,
} from '../types/canvas';
import { DEFAULT_AUTO_LAYOUT } from '../utils/autoLayout';
import { detachFromFrame } from '../utils/boardElements';
import { syncBoundConnectors } from '../utils/geometry';
import { RENDER_MODES } from '../utils/renderModeContext';

export interface PersistedBoard {
  title: string;
  theme: ThemeMode;
  wireframeTheme?: WireframeTheme;
  canvasFont: HandFontId;
  gridMode: GridMode;
  snapToGrid: boolean;
  sketchMode: boolean;
  renderMode?: RenderMode;
  pages: BoardPage[];
  activePageId: string;
  mediaAssets?: Record<string, string>;
}

const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

const num = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const text = (value: unknown): value is string => typeof value === 'string';
const option = <T>(value: unknown, choices: readonly T[]): T | undefined =>
  choices.find((choice) => choice === value);

function sanitizeElement(value: unknown, mediaAssets?: Record<string, string>): CanvasElement | undefined {
  const raw = record(value);
  if (!raw || !text(raw.id) || !raw.id || !text(raw.type) || !raw.type ||
      !num(raw.x) || !num(raw.y) || !num(raw.w) || !num(raw.h)) return;

  const el = makeEl(raw.type, { id: raw.id, x: raw.x, y: raw.y, w: raw.w, h: raw.h });
  for (const key of ['stroke', 'fill', 'text', 'textColor', 'fontFamily', 'imageSrc', 'imageAssetId', 'groupId', 'parentFrameId', 'iconName', 'linkUrl', 'codeLang', 'embedDuration'] as const) {
    const value = raw[key];
    if (text(value)) el[key] = value;
  }
  if (!el.imageSrc && el.imageAssetId && mediaAssets && text(mediaAssets[el.imageAssetId])) {
    el.imageSrc = mediaAssets[el.imageAssetId];
  }
  const setOption = <K extends keyof CanvasElement>(key: K, val: CanvasElement[K] | undefined) => {
    if (val !== undefined) el[key] = val;
    else delete el[key];
  };
  if (text(raw.stampKind)) el.stampKind = raw.stampKind as CanvasElement['stampKind'];
  setOption('stickyVariant', option(raw.stickyVariant, ['classic', 'taped', 'pinned', 'lined', 'minimal', 'outline']));
  setOption('swimlaneOrientation', option(raw.swimlaneOrientation, ['horizontal', 'vertical']));
  setOption('imageFit', option(raw.imageFit, ['cover', 'contain', 'fill']));
  setOption('imageMask', option(raw.imageMask, ['none', 'circle', 'browser', 'phone']));
  setOption('imageFilter', option(raw.imageFilter, ['none', 'grayscale', 'muted']));
  setOption('embedProvider', option(raw.embedProvider, ['youtube', 'loom', 'vimeo', 'figma', 'link']));
  const crop = record(raw.imageCrop);
  if (crop && num(crop.x) && num(crop.y) && num(crop.w) && num(crop.h) && crop.w > 0 && crop.h > 0) {
    el.imageCrop = {
      x: Math.max(0, Math.min(0.95, crop.x)),
      y: Math.max(0, Math.min(0.95, crop.y)),
      w: Math.max(0.05, Math.min(1, crop.w)),
      h: Math.max(0.05, Math.min(1, crop.h)),
    };
  }
  for (const key of ['x2', 'y2', 'strokeWidth', 'opacity', 'radius', 'fontSize', 'pinNumber', 'lineHeight', 'letterSpacing', 'paragraphSpacing', 'rotation', 'imageNaturalWidth', 'imageNaturalHeight'] as const) {
    const value = raw[key];
    if (num(value)) el[key] = value;
  }
  for (const key of ['locked', 'hidden', 'containerOnly', 'clipContent', 'flipX', 'flipY', 'imageShadow', 'imageCaption'] as const) {
    if (typeof raw[key] === 'boolean') el[key] = raw[key];
  }
  setOption('strokeStyle', option(raw.strokeStyle, ['solid', 'dashed', 'dotted']));
  setOption('arrowHead', option(raw.arrowHead, ['none', 'arrow', 'double', 'dot', 'diamond']));
  setOption('startArrowHead', option(raw.startArrowHead, ['none', 'arrow', 'double', 'dot', 'diamond']));
  setOption('connectorStyle', option(raw.connectorStyle, ['straight', 'curved', 'elbow']));
  setOption('fontWeight', option(raw.fontWeight, ['normal', 'medium', 'semibold', 'bold']));
  setOption('fontStyle', option(raw.fontStyle, ['normal', 'italic']));
  setOption('textDecoration', option(raw.textDecoration, ['none', 'underline', 'line-through']));
  setOption('textTransform', option(raw.textTransform, ['none', 'uppercase', 'capitalize', 'lowercase']));
  setOption('textOverflow', option(raw.textOverflow, ['visible', 'clip', 'ellipsis']));
  setOption('textAlign', option(raw.textAlign, ['left', 'center', 'right']));
  setOption('verticalAlign', option(raw.verticalAlign, ['top', 'middle', 'bottom']));
  setOption('calloutTail', option(raw.calloutTail, ['bl', 'br', 'tl', 'tr']));
  setOption('layoutPosition', option(raw.layoutPosition === 'auto' ? 'flow' : raw.layoutPosition, ['flow', 'absolute']));
  setOption('alignSelf', option(raw.alignSelf, ['auto', 'start', 'center', 'end', 'stretch']));
  setOption('flexGrow', option(raw.flexGrow, [0, 1]));

  if (Array.isArray(raw.points)) {
    el.points = raw.points.flatMap((value: unknown) => {
      const point = record(value);
      return point && num(point.x) && num(point.y) ? [{ x: point.x, y: point.y }] : [];
    });
  }
  for (const key of ['startBind', 'endBind'] as const) {
    const binding = record(raw[key]);
    const anchor = option(binding?.anchor, ['top', 'right', 'bottom', 'left'] as const);
    if (binding && text(binding.id) && anchor) el[key] = { id: binding.id, anchor };
  }

  if (el.type === 'path') {
    const vector = record(raw.vector);
    const bounds = record(vector?.bounds);
    if (!vector || !text(vector.path) || !bounds || !num(bounds.x) || !num(bounds.y) ||
        !num(bounds.w) || !num(bounds.h) || bounds.w <= 0 || bounds.h <= 0) return;
    const shadow = record(vector.shadow);
    el.vector = {
      path: vector.path,
      bounds: { x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h },
      dash: Array.isArray(vector.dash) ? vector.dash.filter((value) => num(value) && value >= 0) : [],
      lineCap: option(vector.lineCap, ['butt', 'round', 'square']) ?? 'butt',
      lineJoin: option(vector.lineJoin, ['miter', 'round', 'bevel']) ?? 'miter',
      shadow: shadow && text(shadow.color) && num(shadow.blur) && num(shadow.offsetY)
        ? { color: shadow.color, blur: Math.max(0, shadow.blur), offsetY: shadow.offsetY }
        : undefined,
    };
  }
  const placement = record(raw.textPlacement);
  if (el.type === 'text' && placement && num(placement.offsetX) && num(placement.offsetY)) {
    el.textPlacement = {
      offsetX: placement.offsetX,
      offsetY: placement.offsetY,
      align: option(placement.align, ['left', 'center', 'right']) ?? 'left',
      weight: option(placement.weight, ['400', '500', '600', '700', 'bold', 'bolder', 'lighter']) ?? '400',
      maxWidth: num(placement.maxWidth) && placement.maxWidth > 0 ? placement.maxWidth : undefined,
    };
  }

  const layout = record(raw.autoLayout);
  if (layout && el.type === 'frame') {
    el.autoLayout = {
      enabled: layout.enabled === true,
      direction: option(layout.direction, ['vertical', 'horizontal', 'wrap']) ?? DEFAULT_AUTO_LAYOUT.direction,
      gap: num(layout.gap) ? Math.max(0, layout.gap) : DEFAULT_AUTO_LAYOUT.gap,
      padding: num(layout.padding) ? Math.max(0, layout.padding) : DEFAULT_AUTO_LAYOUT.padding,
      justify: option(layout.justify, ['start', 'center', 'end', 'space-between']) ?? DEFAULT_AUTO_LAYOUT.justify,
      align: option(layout.align, ['start', 'center', 'end', 'stretch']) ?? DEFAULT_AUTO_LAYOUT.align,
      sizing: option(layout.sizing, ['fixed', 'hug']) ?? DEFAULT_AUTO_LAYOUT.sizing,
    };
  }
  return el;
}

export function readPersistedBoard(value: unknown): { board: PersistedBoard | null; recovered: boolean } {
  const raw = record(value);
  if (!raw) return { board: null, recovered: true };
  const rawAssets = record(raw.mediaAssets);
  const mediaAssets: Record<string, string> = {};
  if (rawAssets) {
    for (const [k, v] of Object.entries(rawAssets)) {
      if (text(v) && (isEmbeddedImage(v) || isSafeImageUrl(v))) mediaAssets[k] = v;
    }
  }
  // Older single-page saves contain elements at the top level.
  const source = Array.isArray(raw.pages) ? raw.pages : Array.isArray(raw.elements)
    ? [{ id: 'page_1', name: 'Page 1', elements: raw.elements, camera: raw.camera }]
    : [];
  const pageIds = new Set<string>();
  let recovered = false;
  const pages: BoardPage[] = [];
  for (const item of source) {
    const page = record(item);
    if (!page) {
      recovered = true;
      continue;
    }
    let id = text(page.id) && page.id ? page.id : `restored_${pages.length + 1}`;
    if (pageIds.has(id)) recovered = true;
    while (pageIds.has(id)) id += '_';
    pageIds.add(id);

    const elements: CanvasElement[] = [];
    const byId = new Map<string, CanvasElement>();
    const pageElements = Array.isArray(page.elements) ? page.elements : [];
    recovered ||= !Array.isArray(page.elements);
    for (const value of pageElements) {
      const el = sanitizeElement(value, mediaAssets);
      if (!el || byId.has(el.id)) {
        recovered = true;
        continue;
      }
      byId.set(el.id, el);
      elements.push(el);
    }
    for (const el of elements) {
      if (!el.parentFrameId) continue;
      const visited = new Set([el.id]);
      let parentId: string | undefined = el.parentFrameId;
      while (parentId) {
        const parent = byId.get(parentId);
        if (parent?.type !== 'frame' || visited.has(parentId)) {
          detachFromFrame(el);
          recovered = true;
          break;
        }
        visited.add(parentId);
        parentId = parent.parentFrameId;
      }
    }
    syncBoundConnectors(elements);
    const camera = record(page.camera);
    const background = text(page.background) && /^#[0-9a-f]{3,8}$/i.test(page.background)
      ? page.background
      : undefined;
    pages.push({
      id,
      name: text(page.name) ? page.name : `Page ${pages.length + 1}`,
      elements,
      camera: {
        x: num(camera?.x) ? camera.x : 0,
        y: num(camera?.y) ? camera.y : 0,
        zoom: num(camera?.zoom) && camera.zoom > 0 ? Math.min(4, Math.max(0.15, camera.zoom)) : 1,
      },
      ...(background ? { background } : {}),
    });
  }
  if (!pages.length) return { board: null, recovered: true };
  const renderMode = option<RenderMode>(raw.renderMode, RENDER_MODES);
  return {
    recovered,
    board: {
      title: text(raw.title) ? raw.title : 'Mobile App Pro',
      theme: option(raw.theme, ['light', 'dark']) ?? 'light',
      wireframeTheme: option<WireframeTheme>(raw.wireframeTheme, ['slate', 'sage', 'terracotta', 'rose', 'cobalt', 'graphite', 'indigo', 'mono', 'ocean']) ?? 'slate',
      canvasFont: option<HandFontId>(raw.canvasFont, HAND_FONTS.map((font) => font.id)) ?? 'patrick',
      gridMode: option<GridMode>(raw.gridMode, ['dots', 'lines', 'cross', 'none']) ?? 'dots',
      snapToGrid: raw.snapToGrid === true,
      sketchMode: renderMode ? renderMode === 'sketch' : raw.sketchMode === true,
      ...(renderMode ? { renderMode } : {}),
      pages,
      activePageId: pages.find((page) => page.id === raw.activePageId)?.id ?? pages[0].id,
      ...(Object.keys(mediaAssets).length ? { mediaAssets } : {}),
    },
  };
}

/** Deduplicate identical embedded image data URIs into board.mediaAssets before saving or exporting JSON. */
export function compactBoardMedia(board: PersistedBoard): PersistedBoard {
  const mediaAssets: Record<string, string> = {};
  const bySource = new Map<string, string>();
  let seq = 1;
  let anyChanged = false;
  const pages = board.pages.map((page) => {
    let pageChanged = false;
    const elements = page.elements.map((el) => {
      if (!el.imageSrc) return el;
      pageChanged = true;
      let assetId = el.imageAssetId || bySource.get(el.imageSrc);
      if (!assetId) {
        assetId = `asset_${seq++}`;
        while (mediaAssets[assetId]) assetId = `asset_${seq++}`;
      }
      if (!mediaAssets[assetId]) mediaAssets[assetId] = el.imageSrc;
      bySource.set(el.imageSrc, assetId);
      const { imageSrc: _omitted, ...rest } = el;
      return { ...rest, imageAssetId: assetId };
    });
    if (!pageChanged) return page;
    anyChanged = true;
    return { ...page, elements };
  });
  if (!anyChanged && !board.mediaAssets) return board;
  const { mediaAssets: _dropped, ...boardRest } = board;
  return {
    ...boardRest,
    pages,
    ...(Object.keys(mediaAssets).length ? { mediaAssets } : {}),
  };
}

const BACKUP_FORMAT = 'wireboard-pro';

export function writeBoardBackup(board: PersistedBoard): string {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, board: compactBoardMedia(board) }, null, 2);
}

export function readBoardBackup(source: string): PersistedBoard {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const raw = record(value);
  if (!raw) throw new Error('This file does not contain a WireBoard Pro board.');
  const versioned = 'format' in raw || 'version' in raw;
  if (versioned && (raw.format !== BACKUP_FORMAT || raw.version !== 1)) {
    throw new Error('This WireBoard Pro backup format or version is unsupported.');
  }
  const data = versioned ? raw.board : raw;
  const document = record(data);
  if (versioned && (!Array.isArray(document?.pages) ||
      !document.pages.some((page: unknown) => record(page)?.id === document.activePageId))) {
    throw new Error('The backup is missing its active page.');
  }
  const { board, recovered } = readPersistedBoard(data);
  if (!board || recovered) throw new Error('The backup contains missing or invalid board data.');
  if (board.pages.some((page) => page.elements.some((el) => el.imageSrc && !isEmbeddedImage(el.imageSrc) && !isSafeImageUrl(el.imageSrc)))) {
    throw new Error('The backup contains an image that is not embedded or a valid URL.');
  }
  return board;
}

export function isEmbeddedImage(source: string): boolean {
  return /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(source);
}

export function isSafeImageUrl(source: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(source);
}
