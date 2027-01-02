import {
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconAppWindow,
  IconArrowDown,
  IconArrowDownLeft,
  IconArrowDownRight,
  IconArrowRight,
  IconArrowsExchange,
  IconArrowsHorizontal,
  IconArrowsLeftRight,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconArrowsVertical,
  IconArrowUp,
  IconArrowUpLeft,
  IconArrowUpRight,
  IconAspectRatio,
  IconBan,
  IconArrowLeft,
  IconBold,
  IconBorderCornerPill,
  IconBorderCornerRounded,
  IconBorderCornerSquare,
  IconBoxAlignTopLeft,
  IconChevronDown,
  IconChevronUp,
  IconCircle,
  IconCrop,
  IconEraser,
  IconCircleHalf2,
  IconColorPicker,
  IconCopy,
  IconCornerUpRight,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDeviceTablet,
  IconDiamond,
  IconDimensions,
  IconDownload,
  IconDropletHalf2,
  IconDropletOff,
  IconEdit,
  IconFlipHorizontal,
  IconFlipVertical,
  IconH1,
  IconH2,
  IconH3,
  IconHexagon,
  IconItalic,
  IconLayersOff,
  IconLayersUnion,
  IconLetterCase,
  IconLetterT,
  IconLayoutAlignBottom,
  IconLayoutAlignCenter,
  IconLayoutAlignLeft,
  IconLayoutAlignMiddle,
  IconLayoutAlignRight,
  IconLayoutAlignTop,
  IconLayoutBoard,
  IconLayoutColumns,
  IconLayoutDistributeHorizontal,
  IconLayoutDistributeVertical,
  IconLayoutGrid,
  IconLayoutNavbar,
  IconLayoutRows,
  IconLineDashed,
  IconLineDotted,
  IconLink,
  IconLinkOff,
  IconLock,
  IconLockOpen,
  IconMaximize,
  IconMessage,
  IconMinimize,
  IconMinus,
  IconNote,
  IconPaperclip,
  IconPhoto,
  IconPilcrow,
  IconPin,
  IconPlayerPlay,
  IconPlus,
  IconPointFilled,
  IconPower,
  IconRectangle,
  IconRectangleVertical,
  IconRotate,
  IconRotateClockwise,
  IconRoute,
  IconShadow,
  IconShape,
  IconCode,
  IconExternalLink,
  IconLayoutList,
  IconSlash,
  IconSpace,
  IconSquare,
  IconSquareDashed,
  IconSquareX,
  IconStar,
  IconSticker,
  IconStrikethrough,
  IconTable,
  IconTableColumn,
  IconTableRow,
  IconTextCaption,
  IconTriangle,
  IconUnderline,
  IconTextDecrease,
  IconTextIncrease,
  IconTrash,
  IconTypography,
  IconUpload,
  IconVectorSpline,
  IconWand,
  IconWriting,
} from '@tabler/icons-react';
import { copyImageToClipboard, createGenericEmbedMeta, downloadImageSrc, parseEmbedUrl } from '../utils/imageProcessing';
import { memo, useState, type RefObject } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CanvasStageHandle } from './CanvasStage';
import { useBoardStore } from '../store/useBoardStore';
import { normalizeHex, SOFT_AUTUMN_COLORS, WIREFRAME_CORE_COLORS } from '../theme/tokens';
import { defaultCornerRadius, makeEl } from '../data/templates';
import { CODE_LANGUAGES, createDefaultTableData, STAMP_PRESETS, STICKY_COLORS, STICKY_VARIANTS, tableDataToText } from '../data/notes';
import { getStickerDataUri, STICKER_CATEGORIES, type StickerCategory } from '../data/stickers';
import { getBounds, isEditableText, LABELED_SHAPE_TYPES, NOTE_ELEMENT_TYPES, SWAPPABLE_SHAPE_TYPES, syncBoundConnectors } from '../utils/geometry';
import { cloneElements, cloneLayoutDraft, detachFromFrame, duplicateIntoBoard, stepElementOrder } from '../utils/boardElements';
import { DEFAULT_AUTO_LAYOUT, adoptFrameChildren, applyAutoLayout, enforceFrameZOrder, fitFrameToChildren, getDescendantIds, reorderChildInFrame, unwrapFrame } from '../utils/autoLayout';
import { getElementTextBoxGeometry, measureRichTextHeight, toggleListOnText, WIREFRAME_COPY_SNIPPETS, wrapOrAppendInlineMarkdown } from '../utils/richText';
import { AriaButton, AriaPopover, AriaSelect, AriaToggle, AriaToolbar } from './EditorUI';
import {
  HAND_FONTS,
  type ArrowHead,
  type AutoLayoutAlign,
  type AutoLayoutDirection,
  type AutoLayoutJustify,
  type CanvasElement,
  type ChildAlignSelf,
  type ChildLayoutPosition,
  type CalloutTail,
  type ConnectorStyle,
  type FontWeight,
  type VerticalAlign,
  type FrameAutoLayout,
  type HandFontId,
  type ImageFilter,
  type ImageFit,
  type ImageMask,
  type StickyVariant,
  type StrokeStyle,
  type SwimlaneOrientation,
  type TableData,
  type TextOverflow,
  type TextTransform,
} from '../types/canvas';

const RECENT_COLORS_KEY = 'wireboard-pro-recent-colors';

function loadRecentColors(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_COLORS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 9) : [];
  } catch {
    return [];
  }
}

function saveRecentColor(hex: string): string[] {
  const norm = normalizeHex(hex);
  if (!norm) return loadRecentColors();
  const next = [norm, ...loadRecentColors().filter((c) => c !== norm)].slice(0, 9);
  try { window.localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

interface ColorPickerContentProps {
  value: string;
  noneLabel?: string;
  noneIcon: React.ReactNode;
  ariaPrefix: string;
  isDark: boolean;
  pageColors: string[];
  recentColors: string[];
  onPick: (color: string, closeAfter?: boolean) => void;
  onSwap?: () => void;
  close: () => void;
}

function ColorPickerContent({
  value, noneLabel = 'None', noneIcon, ariaPrefix, isDark, pageColors, recentColors, onPick, onSwap, close,
}: ColorPickerContentProps) {
  const isNone = !value || value === 'transparent';
  const [hexDraft, setHexDraft] = useState(isNone ? '' : value);
  const [showExtended, setShowExtended] = useState(false);
  const hasEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;
  const normalizedCurrent = normalizeHex(value) ?? '#4f46e5';

  const quickColors = Array.from(new Set([...recentColors, ...pageColors])).slice(0, 9);

  const commitHex = () => {
    const norm = normalizeHex(hexDraft);
    if (!norm) return;
    onPick(norm, true);
  };

  const openEyeDropper = async () => {
    try {
      const EyeDropperCtor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
      if (!EyeDropperCtor) return;
      const result = await new EyeDropperCtor().open();
      const norm = normalizeHex(result.sRGBHex);
      if (norm) onPick(norm, true);
    } catch {
      // User canceled eyedropper
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Top Row: None/Auto + Native Color Wheel + Hex Input + Eyedropper + Swap */}
      <div className="flex items-center gap-1.5">
        <AriaButton
          onPress={() => { onPick('transparent', true); }}
          title={noneLabel}
          className={`h-7 shrink-0 gap-1 rounded-lg border px-2 text-[11px] font-medium ${isNone ? 'border-[#6965db] bg-[#6965db] text-white' : isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
        >
          {noneIcon}
          <span>{noneLabel}</span>
        </AriaButton>
        <label
          title="Open color wheel"
          className={`relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
          style={{ backgroundColor: normalizedCurrent }}
        >
          <input
            type="color"
            aria-label={`${ariaPrefix} color wheel`}
            value={normalizedCurrent}
            onChange={(e) => {
              const next = e.target.value.toLowerCase();
              setHexDraft(next);
              onPick(next, false);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        <input
          type="text"
          aria-label={`${ariaPrefix} hex code`}
          placeholder="#4f46e5"
          value={hexDraft}
          onChange={(e) => setHexDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitHex();
            }
          }}
          onBlur={() => {
            const norm = normalizeHex(hexDraft);
            if (norm && norm !== normalizeHex(value)) onPick(norm, false);
          }}
          className={`h-7 min-w-0 flex-1 rounded-lg border px-2 font-mono text-[11px] outline-none focus:border-[#6965db] ${
            isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900'
          }`}
        />
        {hasEyeDropper && (
          <AriaButton
            onPress={() => void openEyeDropper()}
            title="Pick color from screen (Eyedropper)"
            aria-label="Pick color from screen"
            className={`h-7 w-7 shrink-0 rounded-lg border ${isDark ? 'border-[#34343f] hover:bg-[#2e2d39]' : 'border-[#e6e6ef] hover:bg-[#f1f0ff]'}`}
          >
            <IconColorPicker size={14} stroke={2} />
          </AriaButton>
        )}
        {onSwap && (
          <AriaButton
            onPress={() => { onSwap(); close(); }}
            title="Swap Stroke & Fill"
            aria-label="Swap stroke and fill"
            className={`h-7 w-7 shrink-0 rounded-lg border ${isDark ? 'border-[#34343f] hover:bg-[#2e2d39]' : 'border-[#e6e6ef] hover:bg-[#f1f0ff]'}`}
          >
            <IconArrowsExchange size={14} stroke={2} />
          </AriaButton>
        )}
      </div>

      {/* Used on Page & Recent Colors */}
      {quickColors.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide opacity-60">Recent & On Page</span>
          <div className="grid grid-cols-9 gap-1">
            {quickColors.map((c) => (
              <AriaButton
                key={`q-${c}`}
                onPress={() => onPick(c, true)}
                title={c}
                aria-label={`${ariaPrefix} ${c}`}
                className={`h-6.5 w-6.5 rounded-md border-2 ${normalizeHex(value) === c ? 'scale-110 border-[#6965db] shadow-xs' : 'border-transparent hover:border-current/25'}`}
              >
                <span className={`h-5 w-5 rounded-[4px] border ${isDark ? 'border-white/25' : 'border-black/15'}`} style={{ backgroundColor: c }} />
              </AriaButton>
            ))}
          </div>
        </div>
      )}

      {/* Wireframe Core & Semantic Colors */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wide opacity-60">Wireframe & UI</span>
        <div className="grid grid-cols-9 gap-1">
          {WIREFRAME_CORE_COLORS.map(({ hex, name }) => (
            <AriaButton
              key={hex}
              onPress={() => onPick(hex, true)}
              title={`${name} (${hex})`}
              aria-label={`${ariaPrefix} ${name}`}
              className={`h-6.5 w-6.5 rounded-md border-2 ${normalizeHex(value) === hex ? 'scale-110 border-[#6965db] shadow-xs' : 'border-transparent hover:border-current/25'}`}
            >
              <span className={`h-5 w-5 rounded-[4px] border ${isDark ? 'border-white/25' : 'border-black/15'}`} style={{ backgroundColor: hex }} />
            </AriaButton>
          ))}
        </div>
      </div>

      {/* Extended Soft Autumn Palette (toggleable so popover stays clean & compact) */}
      <div className="border-t border-current/10 pt-1.5">
        <button
          type="button"
          onClick={() => setShowExtended((v) => !v)}
          className="flex w-full items-center justify-between py-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70 hover:opacity-100"
        >
          <span>Soft Autumn Palette (88)</span>
          <span>{showExtended ? 'Hide' : 'Show'}</span>
        </button>
        {showExtended && (
          <div role="group" aria-label="Soft Autumn Palette" className="mt-1.5 grid max-h-36 grid-cols-9 gap-1 overflow-y-auto pr-0.5">
            {SOFT_AUTUMN_COLORS.map((c) => (
              <AriaButton
                key={c}
                onPress={() => onPick(c, true)}
                title={c}
                aria-label={`${ariaPrefix} ${c}`}
                className={`h-6.5 w-6.5 rounded-md border-2 ${normalizeHex(value) === c ? 'scale-110 border-[#6965db] shadow-xs' : 'border-transparent hover:border-current/25'}`}
              >
                <span className="h-5 w-5 rounded-[4px] border border-black/15" style={{ backgroundColor: c }} />
              </AriaButton>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface ElementInspectorProps {
  stageRef: RefObject<CanvasStageHandle | null>;
  isDark: boolean;
  island: string;
  activePill: string;
  hoverItem: string;
  divider: string;
  removeElements: (ids: Set<string>) => number;
  notify: (message: string) => void;
  onReplaceImage?: (elementId: string) => void;
}

export const ElementInspector = memo(function ElementInspector({
  stageRef, isDark, island, activePill, hoverItem, divider, removeElements, notify, onReplaceImage,
}: ElementInspectorProps) {
  const store = useBoardStore(useShallow((state) => ({
    selectedIds: state.selectedIds,
    style: state.style,
    tool: state.tool,
    canvasFont: state.canvasFont,
    commitHistory: state.commitHistory,
    setCanvasFont: state.setCanvasFont,
    setElements: state.setElements,
    setSelectedIds: state.setSelectedIds,
    updateStyle: state.updateStyle,
  })));
  const selectedElsForGrp = useBoardStore(useShallow((state) => {
    const { elements, selectedIds } = state;
    if (selectedIds.length === 0) return [];
    if (selectedIds.length === 1) {
      const selected = elements.find((element) => element.id === selectedIds[0]);
      return selected ? [selected] : [];
    }
    const ids = new Set(selectedIds);
    return elements.filter((element) => ids.has(element.id));
  }));
  const [aspectLock, setAspectLock] = useState(false);
  const [recentColors, setRecentColors] = useState<string[]>(() => loadRecentColors());
  const [stickerCat, setStickerCat] = useState<'all' | StickerCategory>('all');
  const pageColors = useBoardStore(useShallow((state) => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (let i = state.elements.length - 1; i >= 0 && out.length < 9; i--) {
      const el = state.elements[i];
      for (const raw of [el.fill, el.stroke, el.textColor]) {
        if (!raw || raw === 'transparent') continue;
        const norm = normalizeHex(raw);
        if (norm && !seen.has(norm)) {
          seen.add(norm);
          out.push(norm);
          if (out.length >= 9) break;
        }
      }
    }
    return out;
  }));
  const { selectedIds } = store;
  const parentId = selectedElsForGrp.length === 1 ? selectedElsForGrp[0].parentFrameId : undefined;
  const parentAutoFrame = useBoardStore((state) => parentId
    ? state.elements.find((el) => el.id === parentId && el.type === 'frame' && el.autoLayout?.enabled)
    : undefined);
  const activeFontFamily = HAND_FONTS.find((font) => font.id === store.canvasFont)?.family ?? HAND_FONTS[0].family;

  const handleGroup = () => {
    const current = useBoardStore.getState();
    if (current.selectedIds.length < 2) return;
    const ids = new Set(current.selectedIds);
    const gid = 'grp_' + Date.now();
    current.setElements(
      current.elements.map((el) => (ids.has(el.id) ? { ...el, groupId: gid } : el)),
      true
    );
    notify(`Grouped ${current.selectedIds.length} elements`);
  };

  const handleUngroup = async () => {
    const source = useBoardStore.getState();
    const ids = new Set(source.selectedIds);
    if (ids.size === 0) return;
    const selectedEls = source.elements.filter((el) => ids.has(el.id));
    if (selectedEls.length === 1 && selectedEls[0].type.startsWith('wf-')) {
      const target = selectedEls[0];
      const pageId = source.activePageId;
      try {
        const { ungroupWireframe } = await import('../utils/ungroup');
        const current = useBoardStore.getState();
        const idx = current.elements.indexOf(target);
        if (current.activePageId !== pageId || idx === -1) return;
        const font = HAND_FONTS.find((item) => item.id === current.canvasFont)?.family ?? HAND_FONTS[0].family;
        const children = ungroupWireframe(target, current.theme, font, current.sketchMode, current.wireframeTheme);
        if (!children.length) return;
        const next = [...current.elements.slice(0, idx), ...children, ...current.elements.slice(idx + 1)];
        current.setElements(next, true);
        current.setSelectedIds(children.slice(1).map((child) => child.id));
        notify(`Ungrouped into ${children.length - 1} editable elements`);
      } catch {
        notify('The wireframe could not be ungrouped.');
      }
      return;
    }
    const gids = new Set(selectedEls.map((el) => el.groupId).filter(Boolean));
    if (gids.size > 0) {
      store.setElements(
        source.elements.map((el) => (el.groupId && gids.has(el.groupId) ? { ...el, groupId: undefined } : el)),
        true
      );
      notify('Ungrouped elements');
    }
  };

  const canUngroup =
    (selectedElsForGrp.length === 1 && selectedElsForGrp[0].type.startsWith('wf-') && !selectedElsForGrp[0].locked) ||
    selectedElsForGrp.some((el) => Boolean(el.groupId));
  const canGroup = !canUngroup && selectedElsForGrp.length >= 2;
  const showGrpToggle = canUngroup || canGroup;
  const selectedEl = selectedElsForGrp.length === 1 ? selectedElsForGrp[0] : undefined;

  const updateFrameAutoLayout = (frameId: string, patch: Partial<FrameAutoLayout>, commit = true) => {
    const next = cloneElements(useBoardStore.getState().elements);
    const frame = next.find((e) => e.id === frameId);
    if (!frame || frame.type !== 'frame') return;
    const wasEnabled = Boolean(frame.autoLayout?.enabled);
    const merged: FrameAutoLayout = { ...DEFAULT_AUTO_LAYOUT, ...(frame.autoLayout || {}), ...patch };
    frame.autoLayout = merged;
    if (!wasEnabled && merged.enabled) {
      adoptFrameChildren(next, frameId);
    }
    if (merged.enabled) {
      applyAutoLayout(next);
    }
    store.setElements(next, commit);
  };

  const updateChildLayout = (
    childId: string,
    patch: { layoutPosition?: ChildLayoutPosition; alignSelf?: ChildAlignSelf; flexGrow?: CanvasElement['flexGrow']; detach?: boolean },
    commit = true
  ) => {
    const next = cloneElements(useBoardStore.getState().elements);
    const child = next.find((e) => e.id === childId);
    if (!child) return;
    if (patch.detach) {
      detachFromFrame(child);
    } else {
      if (patch.layoutPosition !== undefined) child.layoutPosition = patch.layoutPosition;
      if (patch.alignSelf !== undefined) child.alignSelf = patch.alignSelf;
      if (patch.flexGrow !== undefined) child.flexGrow = patch.flexGrow;
    }
    applyAutoLayout(next);
    store.setElements(next, commit);
  };

  const reorderSelectedChild = (childId: string, delta: -1 | 1) => {
    const { elements } = useBoardStore.getState();
    const next = reorderChildInFrame(elements, childId, delta);
    if (next !== elements) store.setElements(next, true);
  };

  const isHighlighterTool = !selectedEl && store.tool === 'highlighter';
  const curStroke = selectedEl
    ? selectedEl.stroke
    : (isHighlighterTool && store.style.stroke === '#0f172a' ? '#facc15' : store.style.stroke);
  const curFill = selectedEl ? selectedEl.fill : store.style.fill;
  const curWidth = selectedEl ? (selectedEl.strokeWidth || 2) : store.style.strokeWidth;
  const curDash = selectedEl ? (selectedEl.strokeStyle || 'solid') : store.style.strokeStyle;
  const curArrow = selectedEl ? (selectedEl.arrowHead ?? (selectedEl.type === 'arrow' ? 'arrow' : 'none')) : store.style.arrowHead;
  const curStartArrow: ArrowHead = selectedEl
    ? (selectedEl.startArrowHead ?? (curArrow === 'double' ? 'arrow' : 'none'))
    : (store.style.startArrowHead ?? 'none');
  const curConn: ConnectorStyle = selectedEl ? (selectedEl.connectorStyle || 'straight') : store.style.connectorStyle;
  const curRadius = selectedEl ? (selectedEl.radius !== undefined ? selectedEl.radius : defaultCornerRadius(selectedEl.type)) : store.style.radius;
  const curFontSize = selectedEl ? (selectedEl.fontSize || 14) : store.style.fontSize;
  const curFontWeight = selectedEl?.fontWeight ?? store.style.fontWeight ?? 'normal';
  const curFontStyle = selectedEl?.fontStyle ?? store.style.fontStyle ?? 'normal';
  const curTextDecoration = selectedEl?.textDecoration ?? store.style.textDecoration ?? 'none';
  const curTextAlign = selectedEl?.textAlign ?? store.style.textAlign ?? 'left';
  const curVerticalAlign: VerticalAlign = selectedEl?.verticalAlign ?? store.style.verticalAlign ?? ((LABELED_SHAPE_TYPES as readonly string[]).includes(selectedEl?.type || '') ? 'middle' : 'top');
  const curLineHeight = selectedEl?.lineHeight ?? store.style.lineHeight ?? 1.3;
  const curTextTransform: TextTransform = selectedEl?.textTransform ?? store.style.textTransform ?? 'none';
  const curLetterSpacing = selectedEl?.letterSpacing ?? store.style.letterSpacing ?? 0;
  const curParagraphSpacing = selectedEl?.paragraphSpacing ?? store.style.paragraphSpacing ?? 0;
  const curTextOverflow: TextOverflow = selectedEl?.textOverflow ?? store.style.textOverflow ?? 'visible';

  const applyTextTransformOp = (fn: (t: string) => string) => {
    const current = useBoardStore.getState();
    if (current.selectedIds.length === 0) {
      notify('Select a text, note, or wireframe element first');
      return;
    }
    const selSet = new Set(current.selectedIds);
    let changed = false;
    const next = current.elements.map((el) => {
      if (!selSet.has(el.id) || el.locked || !isEditableText(el)) return el;
      const updated = fn(el.text || '');
      if (updated !== (el.text || '')) changed = true;
      return { ...el, text: updated };
    });
    if (changed) store.setElements(next, true);
    else notify('Select a text, note, or wireframe element first');
  };

  const fitHeightToText = () => {
    const current = useBoardStore.getState();
    if (current.selectedIds.length === 0) {
      notify('Select a text, note, or shape element first');
      return;
    }
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (!mCtx) return;
    const selSet = new Set(current.selectedIds);
    let changed = false;
    const next = current.elements.map((el) => {
      if (!selSet.has(el.id) || el.locked || !isEditableText(el)) return el;
      const geo = getElementTextBoxGeometry(el, activeFontFamily, isDark);
      const lineH = geo.fontSize * geo.lineHeight;
      const measured = measureRichTextHeight(mCtx, el.text || '', geo.w, lineH, {
        fontSize: geo.fontSize,
        fontFamily: geo.fontFamily,
        fontWeight: geo.fontWeight,
        fontStyle: geo.fontStyle,
        letterSpacing: geo.letterSpacing,
        textTransform: geo.textTransform,
        paragraphSpacing: geo.paragraphSpacing,
      });
      const topPad = Math.max(4, geo.y - el.y);
      const bottomPad = el.type === 'sticky' ? 22 : el.type === 'text' ? 8 : 16;
      const minH = el.type === 'sticky' ? 120 : el.type === 'text' ? 32 : 44;
      const targetH = Math.max(minH, Math.ceil(measured + topPad + bottomPad));
      if (Math.abs(targetH - el.h) >= 2) {
        changed = true;
        return { ...el, h: targetH };
      }
      return el;
    });
    if (changed) {
      applyAutoLayout(next);
      syncBoundConnectors(next);
      store.setElements(next, true);
      notify('Fitted height to text');
    } else {
      notify('Height already fits text');
    }
  };
  const curRotation = selectedEl?.rotation ?? 0;
  const curCalloutTail: CalloutTail = selectedEl?.calloutTail ?? store.style.calloutTail ?? 'bl';
  const curStickyVariant: StickyVariant = selectedEl?.stickyVariant ?? store.style.stickyVariant ?? 'classic';
  const curTextColor = selectedEl?.textColor ?? '';

  const swapStrokeAndFill = () => {
    const current = useBoardStore.getState();
    if (current.selectedIds.length > 0) {
      const selSet = new Set(current.selectedIds);
      const next = current.elements.map((el) =>
        selSet.has(el.id) && !el.locked ? { ...el, stroke: el.fill, fill: el.stroke } : el,
      );
      store.setElements(next, true);
      notify('Swapped stroke & fill');
    } else {
      store.updateStyle({ stroke: current.style.fill, fill: current.style.stroke });
    }
  };
  const curOpacity = selectedEl ? (selectedEl.opacity ?? 1) : store.style.opacity;

  const alignSelected = (mode: 'left' | 'center-h' | 'right' | 'top' | 'middle-v' | 'bottom' | 'dist-h' | 'dist-v') => {
    const { elements, selectedIds: idsNow } = useBoardStore.getState();
    const selSet = new Set(idsNow);
    const list = elements.filter((e) => selSet.has(e.id) && !e.locked);
    if (list.length < 2) return;
    const boxes = list.map((el) => ({ el, b: getBounds(el) }));
    const minX = Math.min(...boxes.map((x) => x.b.x));
    const maxX = Math.max(...boxes.map((x) => x.b.x + x.b.w));
    const minY = Math.min(...boxes.map((x) => x.b.y));
    const maxY = Math.max(...boxes.map((x) => x.b.y + x.b.h));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const deltas = new Map<string, { dx: number; dy: number }>();

    if (mode === 'dist-h' && boxes.length >= 3) {
      const sorted = [...boxes].sort((a, b) => a.b.x - b.b.x);
      const totalW = sorted.reduce((s, x) => s + x.b.w, 0);
      const gap = (maxX - minX - totalW) / (sorted.length - 1);
      let cursor = minX;
      sorted.forEach(({ el, b }) => {
        deltas.set(el.id, { dx: cursor - b.x, dy: 0 });
        cursor += b.w + gap;
      });
    } else if (mode === 'dist-v' && boxes.length >= 3) {
      const sorted = [...boxes].sort((a, b) => a.b.y - b.b.y);
      const totalH = sorted.reduce((s, x) => s + x.b.h, 0);
      const gap = (maxY - minY - totalH) / (sorted.length - 1);
      let cursor = minY;
      sorted.forEach(({ el, b }) => {
        deltas.set(el.id, { dx: 0, dy: cursor - b.y });
        cursor += b.h + gap;
      });
    } else {
      boxes.forEach(({ el, b }) => {
        let dx = 0, dy = 0;
        if (mode === 'left') dx = minX - b.x;
        else if (mode === 'center-h') dx = midX - (b.x + b.w / 2);
        else if (mode === 'right') dx = maxX - (b.x + b.w);
        else if (mode === 'top') dy = minY - b.y;
        else if (mode === 'middle-v') dy = midY - (b.y + b.h / 2);
        else if (mode === 'bottom') dy = maxY - (b.y + b.h);
        deltas.set(el.id, { dx, dy });
      });
    }
    const next = elements.map((el) => {
      const d = deltas.get(el.id);
      if (!d) return el;
      return {
        ...el,
        x: el.x + d.dx,
        y: el.y + d.dy,
        ...(el.x2 !== undefined ? { x2: el.x2 + d.dx } : {}),
        ...(el.y2 !== undefined ? { y2: el.y2 + d.dy } : {}),
        ...(el.points ? { points: el.points.map((p) => ({ x: p.x + d.dx, y: p.y + d.dy })) } : {}),
      };
    });
    syncBoundConnectors(next);
    store.setElements(next, true);
  };

  // When nothing is selected under Select/Hand, show default Excalidraw style controls;
  // when a specific element or drawing tool is active, filter to applicable style controls.
  const isToolOnlyUtility = selectedElsForGrp.length === 0 && (store.tool === 'eraser' || store.tool === 'laser');
  const isDefaultIdle = selectedElsForGrp.length === 0 && ['select', 'hand', 'image'].includes(store.tool);
  const types = selectedElsForGrp.length ? selectedElsForGrp.map((item) => item.type) : [store.tool];
  const allTypes = (test: (type: string) => boolean) => types.every(test);
  const canStyle = !isToolOnlyUtility;
  const canFill = isDefaultIdle || (canStyle && allTypes((type) => !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter', 'text', 'image'].includes(type)));
  const canRoute = isDefaultIdle || allTypes((type) => type === 'line' || type === 'arrow');
  const canArrow = isDefaultIdle || canRoute || allTypes((type) => type === 'pen' || type === 'pen-arrow');
  const canRound = isDefaultIdle || allTypes((type) => ['rect', 'diamond', 'triangle', 'hexagon', 'parallelogram', 'placeholder', 'callout', 'frame', 'sticky', 'icon', 'swimlane', 'table', 'stamp', 'image', 'embed', ...(NOTE_ELEMENT_TYPES as readonly string[])].includes(type) || type.startsWith('wf-'));
  const canText = isDefaultIdle || allTypes((type) => ['text', 'sticky', 'callout', 'frame', 'arrow', 'line', 'pin', 'swimlane', 'table', 'stamp', ...(NOTE_ELEMENT_TYPES as readonly string[]), ...(LABELED_SHAPE_TYPES as readonly string[])].includes(type) || type.startsWith('wf-'));
  const canOpacity = !isToolOnlyUtility && (isDefaultIdle || canStyle || selectedIds.length > 0);
  const canMeasure = Boolean(selectedEl && !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter', 'pin'].includes(selectedEl.type));
  const isTextOnlySelection = types.length > 0 && allTypes((type) => type === 'text');
  const isStickySelection = (selectedElsForGrp.length === 0 && store.tool === 'sticky') || (selectedElsForGrp.length > 0 && allTypes((type) => type === 'sticky'));
  const canIndependentTextColor = selectedElsForGrp.length > 0 && allTypes((type) => ['sticky', 'callout', 'frame', 'arrow', 'line', 'pin', 'swimlane', 'table', 'stamp', ...(NOTE_ELEMENT_TYPES as readonly string[]), ...(LABELED_SHAPE_TYPES as readonly string[])].includes(type) || type.startsWith('wf-'));
  const canTransform = selectedElsForGrp.length > 0 && allTypes((type) => !['line', 'arrow', 'pen', 'pen-arrow', 'highlighter', 'frame', 'swimlane', 'table'].includes(type));
  const canSwapShape = selectedElsForGrp.length > 0 && allTypes((type) => (SWAPPABLE_SHAPE_TYPES as readonly string[]).includes(type));
  const isCalloutSelection = selectedElsForGrp.length > 0 && allTypes((type) => type === 'callout');
  const isIconSelection = selectedElsForGrp.length > 0 && allTypes((type) => type === 'icon');
  const iconBtn = `h-10 w-10 shrink-0 rounded-xl ${hoverItem}`;

  return (
    <AriaToolbar
      aria-label="Element options"
      style={{ WebkitOverflowScrolling: 'touch' }}
      className={`pointer-events-auto flex max-w-full min-w-0 items-center gap-1 overflow-x-auto touch-pan-x no-scrollbar rounded-2xl border p-2 ${island}`}
    >
      {isToolOnlyUtility && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium opacity-80">
          {store.tool === 'eraser' ? (
            <>
              <IconEraser size={16} stroke={2} className="shrink-0" />
              <span>Object Eraser · Drag over strokes or shapes to erase</span>
            </>
          ) : (
            <>
              <IconPointFilled size={16} className="shrink-0 text-rose-500" />
              <span>Laser Pointer · Ephemeral presentation trail</span>
            </>
          )}
        </div>
      )}

      {/* Stroke Color (or Text Color when only Text is active) */}
      {canStyle && (
        <AriaPopover
          isDark={isDark}
          title={isTextOnlySelection ? 'Text color' : 'Stroke color'}
          aria-label={isTextOnlySelection ? 'Text color' : 'Stroke color'}
          triggerClassName={iconBtn}
          popoverClassName="w-[292px] p-2.5"
          trigger={
            curStroke === 'transparent' ? (
              <IconBan size={20} stroke={2} className="opacity-65" />
            ) : (
              <span
                className={`h-5 w-5 rounded-md border shadow-xs ${isDark ? 'border-white/30' : 'border-black/15'}`}
                style={{ backgroundColor: curStroke, opacity: isHighlighterTool ? 0.65 : 1 }}
              />
            )
          }
        >
          {(close) => (
            <ColorPickerContent
              value={curStroke}
              noneLabel="None"
              noneIcon={<IconBan size={13} stroke={2} />}
              ariaPrefix={isTextOnlySelection ? 'Text' : 'Stroke'}
              isDark={isDark}
              pageColors={pageColors}
              recentColors={recentColors}
              onSwap={canFill ? swapStrokeAndFill : undefined}
              close={close}
              onPick={(c, closeAfter) => {
                if (c !== 'transparent') setRecentColors(saveRecentColor(c));
                store.updateStyle(isTextOnlySelection ? { stroke: c, textColor: undefined } : { stroke: c });
                if (closeAfter) close();
              }}
            />
          )}
        </AriaPopover>
      )}

      {/* Background Fill */}
      {canFill && (
        <AriaPopover
          isDark={isDark}
          title="Background fill"
          aria-label="Background fill"
          triggerClassName={iconBtn}
          popoverClassName="w-[292px] p-2.5"
          trigger={
            curFill === 'transparent' ? (
              <IconDropletOff size={20} stroke={2} className="opacity-65" />
            ) : (
              <span className={`h-5 w-5 rounded-md border shadow-xs ${isDark ? 'border-white/30' : 'border-black/15'}`} style={{ backgroundColor: curFill }} />
            )
          }
        >
          {(close) => (
            <ColorPickerContent
              value={curFill}
              noneLabel="None"
              noneIcon={<IconDropletOff size={13} stroke={2} />}
              ariaPrefix="Fill"
              isDark={isDark}
              pageColors={pageColors}
              recentColors={recentColors}
              onSwap={canStyle ? swapStrokeAndFill : undefined}
              close={close}
              onPick={(c, closeAfter) => {
                if (c !== 'transparent') setRecentColors(saveRecentColor(c));
                store.updateStyle({ fill: c });
                if (closeAfter) close();
              }}
            />
          )}
        </AriaPopover>
      )}

      {/* Independent Text Color for Sticky Notes, Callouts, Frames, Connectors & Pins */}
      {canIndependentTextColor && (
        <AriaPopover
          isDark={isDark}
          title={curTextColor ? `Text color: ${curTextColor}` : 'Text color (Auto contrast)'}
          aria-label="Text color"
          triggerClassName={iconBtn}
          popoverClassName="w-[292px] p-2.5"
          trigger={
            <span className="flex flex-col items-center justify-center">
              <IconLetterT size={15} stroke={2.4} />
              <span
                className="mt-0.5 h-1 w-4 rounded-full"
                style={{ backgroundColor: curTextColor && curTextColor !== 'transparent' ? curTextColor : (isDark ? '#e3e3ea' : '#0f172a') }}
              />
            </span>
          }
        >
          {(close) => (
            <ColorPickerContent
              value={curTextColor || 'transparent'}
              noneLabel="Auto"
              noneIcon={<IconWand size={13} stroke={2} />}
              ariaPrefix="Text"
              isDark={isDark}
              pageColors={pageColors}
              recentColors={recentColors}
              close={close}
              onPick={(c, closeAfter) => {
                if (c !== 'transparent') setRecentColors(saveRecentColor(c));
                store.updateStyle({ textColor: c === 'transparent' ? undefined : c });
                if (closeAfter) close();
              }}
            />
          )}
        </AriaPopover>
      )}

      {/* Stroke Width & Style */}
      {canStyle && (
        <AriaPopover
          isDark={isDark}
          title={`Stroke: ${curWidth}px ${curDash}`}
          aria-label="Stroke width and style"
          triggerClassName={iconBtn}
          popoverClassName="w-56 p-3"
          trigger={
            curDash === 'dashed' ? <IconLineDashed size={20} stroke={2} />
              : curDash === 'dotted' ? <IconLineDotted size={20} stroke={2} />
              : <IconMinus size={20} stroke={Math.min(3, Math.max(1.8, curWidth * 0.45))} />
          }
        >
          {(close) => (
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold opacity-70">
                <span>Stroke width</span>
                <span className="font-mono">{curWidth}px</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 4, 6, 9].map((w) => (
                  <AriaToggle
                    key={w}
                    isSelected={curWidth === w}
                    onChange={() => store.updateStyle({ strokeWidth: w })}
                    title={`${w}px`}
                    aria-label={`Stroke ${w}px`}
                    className={`h-9 rounded-xl ${curWidth === w ? activePill : hoverItem}`}
                  >
                    <span className="block w-5 rounded-full bg-current" style={{ height: `${Math.min(6, Math.max(1.5, w * 0.72))}px` }} />
                  </AriaToggle>
                ))}
              </div>
              <span className="font-semibold opacity-70">Stroke style</span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'solid' as StrokeStyle, label: 'Solid', icon: <IconMinus size={18} stroke={2.2} /> },
                  { id: 'dashed' as StrokeStyle, label: 'Dashed', icon: <IconLineDashed size={18} stroke={2.2} /> },
                  { id: 'dotted' as StrokeStyle, label: 'Dotted', icon: <IconLineDotted size={18} stroke={2.2} /> },
                ]).map((st) => (
                  <AriaToggle
                    key={st.id}
                    isSelected={curDash === st.id}
                    onChange={() => { store.updateStyle({ strokeStyle: st.id }); close(); }}
                    title={st.label}
                    aria-label={st.label}
                    className={`h-9 rounded-xl ${curDash === st.id ? activePill : hoverItem}`}
                  >
                    {st.icon}
                  </AriaToggle>
                ))}
              </div>
            </div>
          )}
        </AriaPopover>
      )}

      {/* Arrowhead */}
      {canArrow && (
        <AriaPopover
          isDark={isDark}
          title={`Arrowhead: ${curArrow}`}
          aria-label="Arrowhead style"
          triggerClassName={iconBtn}
          popoverClassName="p-2.5"
          trigger={
            curArrow === 'arrow' ? <IconArrowRight size={20} stroke={2} />
              : curArrow === 'double' ? <IconArrowsLeftRight size={20} stroke={2} />
              : curArrow === 'dot' ? <IconPointFilled size={20} />
              : curArrow === 'diamond' ? <IconDiamond size={20} stroke={2} />
              : <IconMinus size={20} stroke={2} />
          }
        >
          {() => (
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex flex-col gap-1.5">
                <span className="font-semibold opacity-70">End Arrowhead</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {([
                    { id: 'none' as ArrowHead, label: 'End: None', icon: <IconMinus size={18} stroke={2} /> },
                    { id: 'arrow' as ArrowHead, label: 'End: Arrow', icon: <IconArrowRight size={18} stroke={2} /> },
                    { id: 'double' as ArrowHead, label: 'Both: Double Arrow', icon: <IconArrowsLeftRight size={18} stroke={2} /> },
                    { id: 'dot' as ArrowHead, label: 'End: Dot', icon: <IconPointFilled size={18} /> },
                    { id: 'diamond' as ArrowHead, label: 'End: Diamond', icon: <IconDiamond size={18} stroke={2} /> },
                  ]).map((opt) => (
                    <AriaToggle
                      key={opt.id}
                      isSelected={curArrow === opt.id}
                      onChange={() => store.updateStyle({ arrowHead: opt.id, ...(opt.id === 'double' ? { startArrowHead: 'arrow' } : {}) })}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`h-9 w-9 rounded-xl ${curArrow === opt.id ? activePill : hoverItem}`}
                    >
                      {opt.icon}
                    </AriaToggle>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
                <span className="font-semibold opacity-70">Start Cap</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { id: 'none' as ArrowHead, label: 'Start: None', icon: <IconMinus size={16} stroke={2} /> },
                    { id: 'arrow' as ArrowHead, label: 'Start: Arrow', icon: <IconArrowLeft size={16} stroke={2} /> },
                    { id: 'dot' as ArrowHead, label: 'Start: Dot', icon: <IconPointFilled size={16} /> },
                    { id: 'diamond' as ArrowHead, label: 'Start: Diamond', icon: <IconDiamond size={16} stroke={2} /> },
                  ]).map((opt) => (
                    <AriaToggle
                      key={opt.id}
                      isSelected={curStartArrow === opt.id}
                      onChange={() => store.updateStyle({ startArrowHead: opt.id, ...(curArrow === 'double' && opt.id === 'none' ? { arrowHead: 'arrow' } : {}) })}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`h-8 rounded-lg ${curStartArrow === opt.id ? activePill : hoverItem}`}
                    >
                      {opt.icon}
                    </AriaToggle>
                  ))}
                </div>
              </div>
            </div>
          )}
        </AriaPopover>
      )}

      {/* Connector Routing */}
      {canRoute && (
        <AriaPopover
          isDark={isDark}
          title={`Connector: ${curConn}`}
          aria-label="Connector routing"
          triggerClassName={iconBtn}
          popoverClassName="p-2.5"
          trigger={
            curConn === 'curved' ? <IconVectorSpline size={20} stroke={2} />
              : curConn === 'elbow' ? <IconCornerUpRight size={20} stroke={2} />
              : <IconSlash size={20} stroke={2} />
          }
        >
          {(close) => (
            <div className="flex flex-col gap-2 text-[11px]">
              <span className="font-semibold opacity-70">Connector</span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'straight' as ConnectorStyle, label: 'Straight', icon: <IconSlash size={18} stroke={2} /> },
                  { id: 'curved' as ConnectorStyle, label: 'Curved', icon: <IconVectorSpline size={18} stroke={2} /> },
                  { id: 'elbow' as ConnectorStyle, label: 'Elbow', icon: <IconCornerUpRight size={18} stroke={2} /> },
                ]).map((opt) => (
                  <AriaToggle
                    key={opt.id}
                    isSelected={curConn === opt.id}
                    onChange={() => { store.updateStyle({ connectorStyle: opt.id }); close(); }}
                    title={opt.label}
                    aria-label={opt.label}
                    className={`h-9 w-9 rounded-xl ${curConn === opt.id ? activePill : hoverItem}`}
                  >
                    {opt.icon}
                  </AriaToggle>
                ))}
              </div>
            </div>
          )}
        </AriaPopover>
      )}

      {/* Corner Radius */}
      {canRound && (
        <AriaPopover
          isDark={isDark}
          title={`Corners: ${curRadius}px`}
          aria-label="Corner radius"
          triggerClassName={iconBtn}
          popoverClassName="w-56 p-3"
          trigger={<IconBorderCornerRounded size={20} stroke={2} />}
        >
          <div className="flex flex-col gap-2.5 text-[11px]">
            <div className="flex items-center justify-between font-semibold opacity-70">
              <span>Corners</span>
              <div className="flex items-center gap-1">
                <AriaButton
                  onPress={() => store.updateStyle({ radius: Math.max(0, curRadius - 2) })}
                  title="Decrease radius"
                  aria-label="Decrease radius"
                  className={`h-7 w-7 rounded-lg ${hoverItem}`}
                >
                  <IconMinus size={14} stroke={2} />
                </AriaButton>
                <span className="min-w-[38px] text-center font-mono">{curRadius >= 999 ? 'Pill' : `${curRadius}px`}</span>
                <AriaButton
                  onPress={() => store.updateStyle({ radius: Math.min(999, curRadius + 4) })}
                  title="Increase radius"
                  aria-label="Increase radius"
                  className={`h-7 w-7 rounded-lg ${hoverItem}`}
                >
                  <IconPlus size={14} stroke={2} />
                </AriaButton>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([
                { v: 0, l: 'Sharp', icon: <IconBorderCornerSquare size={18} stroke={2} /> },
                { v: 8, l: 'Soft', icon: <IconBorderCornerRounded size={18} stroke={2} /> },
                { v: 18, l: 'Round', icon: <IconBorderCornerPill size={18} stroke={2} /> },
                { v: 999, l: 'Full Pill', icon: <IconCircle size={18} stroke={2} /> },
              ]).map((c) => (
                <AriaToggle
                  key={c.v}
                  isSelected={curRadius === c.v}
                  onChange={() => store.updateStyle({ radius: c.v })}
                  title={`${c.l} (${c.v}px)`}
                  aria-label={`${c.l} ${c.v}px`}
                  className={`h-9 rounded-xl ${curRadius === c.v ? activePill : hoverItem}`}
                >
                  {c.icon}
                </AriaToggle>
              ))}
            </div>
          </div>
        </AriaPopover>
      )}

      {/* Typography: Hierarchy Presets, Weights, Lists, Case, Tracking & Inline Markdown */}
      {canText && (
        <AriaPopover
          isDark={isDark}
          title={`Typography: ${curFontSize}px`}
          aria-label="Typography"
          triggerClassName={iconBtn}
          popoverClassName="w-72 max-h-[75vh] overflow-y-auto p-3"
          trigger={<IconTypography size={20} stroke={2} />}
        >
          <div className="flex flex-col gap-2.5 text-[11px]">
            <div className="flex items-center justify-between font-semibold opacity-70">
              <span>Font size</span>
              <div className="flex items-center gap-1">
                <AriaButton
                  onPress={() => store.updateStyle({ fontSize: Math.max(8, curFontSize - 2) })}
                  title="Decrease font size"
                  aria-label="Decrease font size"
                  className={`h-7 w-7 rounded-lg ${hoverItem}`}
                >
                  <IconTextDecrease size={15} stroke={2} />
                </AriaButton>
                <input
                  type="number"
                  min={8}
                  max={96}
                  aria-label="Custom font size"
                  value={curFontSize}
                  onChange={(e) => {
                    const n = Math.max(8, Math.min(96, parseInt(e.target.value || '14', 10)));
                    if (Number.isFinite(n)) store.updateStyle({ fontSize: n });
                  }}
                  className={`h-7 w-12 rounded-lg border text-center font-mono text-[11px] font-semibold outline-none ${isDark ? 'border-white/15 bg-black/25 text-slate-100' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
                />
                <AriaButton
                  onPress={() => store.updateStyle({ fontSize: Math.min(96, curFontSize + 2) })}
                  title="Increase font size"
                  aria-label="Increase font size"
                  className={`h-7 w-7 rounded-lg ${hoverItem}`}
                >
                  <IconTextIncrease size={15} stroke={2} />
                </AriaButton>
              </div>
            </div>
            {/* Hierarchy Style Presets (H1, H2, H3, Body, Caption, Eyebrow) */}
            <div className="grid grid-cols-6 gap-1">
              {([
                { label: 'Heading 1', sz: 36, wt: 'bold' as FontWeight, tt: 'none' as TextTransform, ls: 0, icon: <IconH1 size={15} stroke={2} /> },
                { label: 'Heading 2', sz: 24, wt: 'bold' as FontWeight, tt: 'none' as TextTransform, ls: 0, icon: <IconH2 size={15} stroke={2} /> },
                { label: 'Heading 3', sz: 18, wt: 'bold' as FontWeight, tt: 'none' as TextTransform, ls: 0, icon: <IconH3 size={15} stroke={2} /> },
                { label: 'Body', sz: 14, wt: 'normal' as FontWeight, tt: 'none' as TextTransform, ls: 0, icon: <IconPilcrow size={14} stroke={2} /> },
                { label: 'Caption', sz: 12, wt: 'normal' as FontWeight, tt: 'none' as TextTransform, ls: 0, icon: <IconLetterCase size={14} stroke={2} /> },
                { label: 'Eyebrow', sz: 11, wt: 'semibold' as FontWeight, tt: 'uppercase' as TextTransform, ls: 0.12, icon: <span className="text-[9.5px] font-bold tracking-widest">EY</span> },
              ]).map((p) => {
                const active = curFontSize === p.sz && curFontWeight === p.wt && curTextTransform === p.tt && Math.abs(curLetterSpacing - p.ls) < 0.01;
                return (
                  <AriaToggle
                    key={p.label}
                    isSelected={active}
                    onChange={() => store.updateStyle({ fontSize: p.sz, fontWeight: p.wt, textTransform: p.tt, letterSpacing: p.ls })}
                    title={`${p.label} (${p.sz}px)`}
                    aria-label={`${p.label} ${p.sz}px`}
                    className={`h-8 rounded-lg ${active ? activePill : hoverItem}`}
                  >
                    {p.icon}
                  </AriaToggle>
                );
              })}
            </div>
            {/* Font Weight (400 / 500 / 600 / 700) */}
            <div className="grid grid-cols-4 gap-1">
              {([
                { id: 'normal' as FontWeight, label: 'Regular', cls: 'font-normal' },
                { id: 'medium' as FontWeight, label: 'Medium', cls: 'font-medium' },
                { id: 'semibold' as FontWeight, label: 'Semi', cls: 'font-semibold' },
                { id: 'bold' as FontWeight, label: 'Bold', cls: 'font-bold' },
              ]).map((w) => (
                <AriaToggle
                  key={w.id}
                  isSelected={curFontWeight === w.id}
                  onChange={() => store.updateStyle({ fontWeight: w.id })}
                  title={`Weight: ${w.label}`}
                  aria-label={`Font weight ${w.label}`}
                  className={`h-7 rounded-lg text-[10.5px] ${w.cls} ${curFontWeight === w.id ? activePill : hoverItem}`}
                >
                  {w.label}
                </AriaToggle>
              ))}
            </div>
            {/* Format (B/I/U/S) & Horizontal Alignment */}
            <div className="flex items-center justify-between border-t border-current/10 pt-2">
              <div className="flex items-center gap-1">
                <AriaToggle
                  isSelected={curFontWeight === 'bold'}
                  onChange={(isSel) => store.updateStyle({ fontWeight: isSel ? 'bold' : 'normal' })}
                  title="Bold"
                  aria-label="Bold text"
                  className={`h-8 w-8 rounded-lg ${curFontWeight === 'bold' ? activePill : hoverItem}`}
                >
                  <IconBold size={15} stroke={2.2} />
                </AriaToggle>
                <AriaToggle
                  isSelected={curFontStyle === 'italic'}
                  onChange={(isSel) => store.updateStyle({ fontStyle: isSel ? 'italic' : 'normal' })}
                  title="Italic"
                  aria-label="Italic text"
                  className={`h-8 w-8 rounded-lg ${curFontStyle === 'italic' ? activePill : hoverItem}`}
                >
                  <IconItalic size={15} stroke={2} />
                </AriaToggle>
                <AriaToggle
                  isSelected={curTextDecoration === 'underline'}
                  onChange={(isSel) => store.updateStyle({ textDecoration: isSel ? 'underline' : 'none' })}
                  title="Underline"
                  aria-label="Underline text"
                  className={`h-8 w-8 rounded-lg ${curTextDecoration === 'underline' ? activePill : hoverItem}`}
                >
                  <IconUnderline size={15} stroke={2} />
                </AriaToggle>
                <AriaToggle
                  isSelected={curTextDecoration === 'line-through'}
                  onChange={(isSel) => store.updateStyle({ textDecoration: isSel ? 'line-through' : 'none' })}
                  title="Strikethrough"
                  aria-label="Strikethrough text"
                  className={`h-8 w-8 rounded-lg ${curTextDecoration === 'line-through' ? activePill : hoverItem}`}
                >
                  <IconStrikethrough size={15} stroke={2} />
                </AriaToggle>
              </div>
              <div className="flex items-center gap-1">
                {([
                  { id: 'left' as const, label: 'Align left', icon: <IconAlignLeft size={15} stroke={2} /> },
                  { id: 'center' as const, label: 'Align center', icon: <IconAlignCenter size={15} stroke={2} /> },
                  { id: 'right' as const, label: 'Align right', icon: <IconAlignRight size={15} stroke={2} /> },
                ]).map((a) => (
                  <AriaToggle
                    key={a.id}
                    isSelected={curTextAlign === a.id}
                    onChange={() => store.updateStyle({ textAlign: a.id })}
                    title={a.label}
                    aria-label={a.label}
                    className={`h-8 w-7 rounded-lg ${curTextAlign === a.id ? activePill : hoverItem}`}
                  >
                    {a.icon}
                  </AriaToggle>
                ))}
              </div>
            </div>
            {/* Vertical Align & Line Height */}
            <div className="flex items-center justify-between border-t border-current/10 pt-2">
              <div className="flex items-center gap-1">
                {([
                  { id: 'top' as VerticalAlign, label: 'Vertical top', icon: <IconLayoutAlignTop size={15} stroke={2} /> },
                  { id: 'middle' as VerticalAlign, label: 'Vertical middle', icon: <IconLayoutAlignMiddle size={15} stroke={2} /> },
                  { id: 'bottom' as VerticalAlign, label: 'Vertical bottom', icon: <IconLayoutAlignBottom size={15} stroke={2} /> },
                ]).map((va) => (
                  <AriaToggle
                    key={va.id}
                    isSelected={curVerticalAlign === va.id}
                    onChange={() => store.updateStyle({ verticalAlign: va.id })}
                    title={va.label}
                    aria-label={va.label}
                    className={`h-7 w-7 rounded-lg ${curVerticalAlign === va.id ? activePill : hoverItem}`}
                  >
                    {va.icon}
                  </AriaToggle>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {([
                  { v: 1.15, l: 'Tight', ys: [4.5, 8, 11.5] },
                  { v: 1.35, l: 'Normal', ys: [3.2, 8, 12.8] },
                  { v: 1.6, l: 'Loose', ys: [2, 8, 14] },
                ]).map((lh) => (
                  <AriaToggle
                    key={lh.l}
                    isSelected={Math.abs(curLineHeight - lh.v) < 0.08}
                    onChange={() => store.updateStyle({ lineHeight: lh.v })}
                    title={`Line height: ${lh.l} (${lh.v})`}
                    aria-label={`Line height ${lh.l}`}
                    className={`h-7 w-7 rounded-lg ${Math.abs(curLineHeight - lh.v) < 0.08 ? activePill : hoverItem}`}
                  >
                    <svg width={15} height={15} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
                      {lh.ys.map((y) => <line key={y} x1={2.5} y1={y} x2={13.5} y2={y} />)}
                    </svg>
                  </AriaToggle>
                ))}
              </div>
            </div>
            {/* Lists & Outlining */}
            <div className="flex flex-col gap-1 border-t border-current/10 pt-2">
              <span className="font-semibold opacity-70">Lists & Outlining</span>
              <div className="grid grid-cols-3 gap-1">
                <AriaButton
                  onPress={() => applyTextTransformOp((t) => toggleListOnText(t, 'bullet'))}
                  title="Toggle bullet list (- )"
                  aria-label="Toggle bullet list"
                  className={`h-8 gap-1.5 rounded-lg text-[10.5px] font-semibold ${hoverItem}`}
                >
                  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" aria-hidden="true">
                    <circle cx={3} cy={4} r={1.2} fill="currentColor" stroke="none" />
                    <circle cx={3} cy={8} r={1.2} fill="currentColor" stroke="none" />
                    <circle cx={3} cy={12} r={1.2} fill="currentColor" stroke="none" />
                    <line x1={6.5} y1={4} x2={14} y2={4} />
                    <line x1={6.5} y1={8} x2={14} y2={8} />
                    <line x1={6.5} y1={12} x2={14} y2={12} />
                  </svg>
                  <span>Bullet</span>
                </AriaButton>
                <AriaButton
                  onPress={() => applyTextTransformOp((t) => toggleListOnText(t, 'number'))}
                  title="Toggle numbered list (1. )"
                  aria-label="Toggle numbered list"
                  className={`h-8 gap-1.5 rounded-lg text-[10.5px] font-semibold ${hoverItem}`}
                >
                  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden="true">
                    <text x={1} y={5.5} fontSize={5.5} fontWeight={700} fill="currentColor" stroke="none">1</text>
                    <text x={1} y={10} fontSize={5.5} fontWeight={700} fill="currentColor" stroke="none">2</text>
                    <text x={1} y={14.5} fontSize={5.5} fontWeight={700} fill="currentColor" stroke="none">3</text>
                    <line x1={6.5} y1={4} x2={14} y2={4} />
                    <line x1={6.5} y1={8.5} x2={14} y2={8.5} />
                    <line x1={6.5} y1={13} x2={14} y2={13} />
                  </svg>
                  <span>Number</span>
                </AriaButton>
                <AriaButton
                  onPress={() => applyTextTransformOp((t) => toggleListOnText(t, 'check'))}
                  title="Toggle inline checklist ([ ] )"
                  aria-label="Toggle checklist"
                  className={`h-8 gap-1.5 rounded-lg text-[10.5px] font-semibold ${hoverItem}`}
                >
                  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x={1.5} y={2} width={4.5} height={4.5} rx={1} />
                    <path d="M2.6 4.2l1 1 1.6-1.8" />
                    <rect x={1.5} y={9.5} width={4.5} height={4.5} rx={1} />
                    <line x1={8} y1={4.2} x2={14.5} y2={4.2} />
                    <line x1={8} y1={11.8} x2={14.5} y2={11.8} />
                  </svg>
                  <span>Check</span>
                </AriaButton>
              </div>
            </div>
            {/* Text Case & Letter Spacing */}
            <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold opacity-70">Case</span>
                <div className="flex items-center gap-1">
                  {([
                    { id: 'none' as TextTransform, lbl: 'Aa', title: 'Normal case' },
                    { id: 'uppercase' as TextTransform, lbl: 'AA', title: 'UPPERCASE' },
                    { id: 'capitalize' as TextTransform, lbl: 'Ab', title: 'Title Case' },
                    { id: 'lowercase' as TextTransform, lbl: 'aa', title: 'lowercase' },
                  ]).map((tc) => (
                    <AriaToggle
                      key={tc.id}
                      isSelected={curTextTransform === tc.id}
                      onChange={() => store.updateStyle({ textTransform: tc.id })}
                      title={tc.title}
                      aria-label={tc.title}
                      className={`h-7 w-8 rounded-lg font-mono text-[10.5px] font-semibold ${curTextTransform === tc.id ? activePill : hoverItem}`}
                    >
                      {tc.lbl}
                    </AriaToggle>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold opacity-70">Tracking</span>
                <div className="flex items-center gap-1">
                  {([
                    { v: -0.02, lbl: 'Tight' },
                    { v: 0, lbl: 'Normal' },
                    { v: 0.06, lbl: 'Wide' },
                    { v: 0.12, lbl: 'Wider' },
                  ]).map((tr) => (
                    <AriaToggle
                      key={tr.lbl}
                      isSelected={Math.abs(curLetterSpacing - tr.v) < 0.01}
                      onChange={() => store.updateStyle({ letterSpacing: tr.v })}
                      title={`Letter spacing: ${tr.lbl} (${tr.v}em)`}
                      aria-label={`Letter spacing ${tr.lbl}`}
                      className={`h-7 rounded-lg px-1.5 text-[10px] font-semibold ${Math.abs(curLetterSpacing - tr.v) < 0.01 ? activePill : hoverItem}`}
                    >
                      {tr.lbl}
                    </AriaToggle>
                  ))}
                </div>
              </div>
            </div>
            {/* Inline Markdown Quick-Insert */}
            <div className="flex flex-col gap-1 border-t border-current/10 pt-2">
              <span className="font-semibold opacity-70">Inline Markdown</span>
              <div className="grid grid-cols-6 gap-1">
                {([
                  { k: 'bold' as const, lbl: 'B', cls: 'font-bold', title: 'Insert **bold** (Cmd+B)' },
                  { k: 'italic' as const, lbl: 'I', cls: 'italic font-serif', title: 'Insert *italic* (Cmd+I)' },
                  { k: 'strike' as const, lbl: 'S', cls: 'line-through', title: 'Insert ~~strike~~ (Cmd+Shift+X)' },
                  { k: 'code' as const, lbl: '</>', cls: 'font-mono text-[9.5px]', title: 'Insert `code` (Cmd+E)' },
                  { k: 'highlight' as const, lbl: 'Hi', cls: 'bg-amber-300/40 px-1 rounded', title: 'Insert ==highlight== (Cmd+Shift+H)' },
                  { k: 'link' as const, lbl: 'Link', cls: 'underline text-[#6965db] text-[9.5px]', title: 'Insert [label](url) (Cmd+K)' },
                ]).map((md) => (
                  <AriaButton
                    key={md.k}
                    onPress={() => applyTextTransformOp((t) => wrapOrAppendInlineMarkdown(t, md.k))}
                    title={md.title}
                    aria-label={md.title}
                    className={`h-7 rounded-lg text-[10.5px] ${hoverItem}`}
                  >
                    <span className={md.cls}>{md.lbl}</span>
                  </AriaButton>
                ))}
              </div>
              <span className="text-[9.5px] opacity-55">Tab/Shift+Tab indents · Cmd+click links</span>
            </div>
            {/* Layout, Overflow & Fit Height */}
            <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold opacity-70">Para Gap</span>
                <div className="flex items-center gap-1">
                  {[0, 4, 8, 14].map((gap) => (
                    <AriaToggle
                      key={gap}
                      isSelected={curParagraphSpacing === gap}
                      onChange={() => store.updateStyle({ paragraphSpacing: gap })}
                      title={`Paragraph spacing: ${gap}px`}
                      aria-label={`Paragraph spacing ${gap}px`}
                      className={`h-7 rounded-lg px-2 font-mono text-[10px] font-semibold ${curParagraphSpacing === gap ? activePill : hoverItem}`}
                    >
                      {gap}
                    </AriaToggle>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold opacity-70">Overflow</span>
                <div className="flex items-center gap-1">
                  {([
                    { id: 'visible' as TextOverflow, lbl: 'Show' },
                    { id: 'clip' as TextOverflow, lbl: 'Clip' },
                    { id: 'ellipsis' as TextOverflow, lbl: '…' },
                  ]).map((ov) => (
                    <AriaToggle
                      key={ov.id}
                      isSelected={curTextOverflow === ov.id}
                      onChange={() => store.updateStyle({ textOverflow: ov.id })}
                      title={`Text overflow: ${ov.id}`}
                      aria-label={`Text overflow ${ov.id}`}
                      className={`h-7 rounded-lg px-2 text-[10px] font-semibold ${curTextOverflow === ov.id ? activePill : hoverItem}`}
                    >
                      {ov.lbl}
                    </AriaToggle>
                  ))}
                  <AriaButton
                    onPress={fitHeightToText}
                    title="Resize box height to fit text"
                    aria-label="Fit height to text"
                    className={`h-7 rounded-lg px-2 text-[10px] font-semibold ${hoverItem}`}
                  >
                    Fit H
                  </AriaButton>
                </div>
              </div>
            </div>
            {/* Quick UX Copy Snippets */}
            <div className="flex flex-col gap-1 border-t border-current/10 pt-2">
              <span className="font-semibold opacity-70">Quick UX Copy</span>
              <div className="flex flex-wrap gap-1">
                {WIREFRAME_COPY_SNIPPETS.map((sn) => (
                  <AriaButton
                    key={sn.id}
                    onPress={() => applyTextTransformOp(() => sn.text)}
                    title={`Insert ${sn.label} copy`}
                    aria-label={`Insert ${sn.label} copy`}
                    className={`h-7 rounded-lg border px-2 text-[10px] font-medium ${isDark ? 'border-white/10 hover:bg-[#2e2d39]' : 'border-slate-200 hover:bg-[#f1f0ff]'}`}
                  >
                    {sn.label}
                  </AriaButton>
                ))}
              </div>
            </div>
          </div>
        </AriaPopover>
      )}

      {/* Opacity */}
      {canOpacity && (
        <AriaPopover
          isDark={isDark}
          title={`Opacity: ${Math.round(curOpacity * 100)}%`}
          aria-label="Opacity"
          triggerClassName={iconBtn}
          popoverClassName="w-56 p-3"
          trigger={<IconDropletHalf2 size={20} stroke={2} />}
        >
          <div className="flex flex-col gap-2.5 text-[11px]">
            <div className="flex items-center justify-between font-semibold opacity-70">
              <span>Opacity</span>
              <div className="flex items-center gap-1">
                <AriaButton
                  onPress={() => store.updateStyle({ opacity: Math.max(0.2, Math.round((curOpacity - 0.1) * 100) / 100) })}
                  title="Decrease opacity"
                  aria-label="Decrease opacity"
                  className={`h-7 w-7 rounded-lg ${hoverItem}`}
                >
                  <IconMinus size={14} stroke={2} />
                </AriaButton>
                <span className="min-w-[36px] text-center font-mono">{Math.round(curOpacity * 100)}%</span>
                <AriaButton
                  onPress={() => store.updateStyle({ opacity: Math.min(1, Math.round((curOpacity + 0.1) * 100) / 100) })}
                  title="Increase opacity"
                  aria-label="Increase opacity"
                  className={`h-7 w-7 rounded-lg ${hoverItem}`}
                >
                  <IconPlus size={14} stroke={2} />
                </AriaButton>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[25, 50, 75, 100].map((pct) => (
                <AriaToggle
                  key={pct}
                  isSelected={Math.round(curOpacity * 100) === pct}
                  onChange={() => store.updateStyle({ opacity: pct / 100 })}
                  title={`${pct}% opacity`}
                  aria-label={`${pct}% opacity`}
                  className={`h-9 rounded-xl ${Math.round(curOpacity * 100) === pct ? activePill : hoverItem}`}
                >
                  <IconCircleHalf2 size={18} stroke={2} style={{ opacity: Math.max(0.3, pct / 100) }} />
                </AriaToggle>
              ))}
            </div>
          </div>
        </AriaPopover>
      )}

      {/* Handwritten Font */}
      {canText && (
        <AriaSelect
          isDark={isDark}
          title={`Font: ${HAND_FONTS.find((f) => f.id === (selectedEl ? (HAND_FONTS.find((hf) => hf.family === selectedEl.fontFamily)?.id || store.canvasFont) : store.canvasFont))?.label || 'Font'}`}
          aria-label="Font family"
          selectedKey={selectedEl ? (HAND_FONTS.find((f) => f.family === selectedEl.fontFamily)?.id || store.canvasFont) : store.canvasFont}
          onSelectionChange={(key) => {
            const id = key as HandFontId;
            const current = useBoardStore.getState();
            if (current.selectedIds.length > 0) {
              const fam = HAND_FONTS.find((f) => f.id === id)?.family || HAND_FONTS[0].family;
              const selSet = new Set(current.selectedIds);
              store.setElements(current.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, fontFamily: fam } : el)), true);
            } else {
              store.setCanvasFont(id);
            }
          }}
          triggerClassName={iconBtn}
          trigger={<IconWriting size={20} stroke={2} />}
          items={HAND_FONTS.map((f) => ({
            id: f.id,
            label: f.label,
            style: { fontFamily: f.family, fontSize: '13px' },
          }))}
        />
      )}

      {/* Transform: Rotate, Flip, Swap Shape, Callout Tail & Icon Size */}
      {canTransform && (
        <AriaPopover
          isDark={isDark}
          title={curRotation ? `Transform (${curRotation}°)` : 'Rotate, Flip & Shape'}
          aria-label="Transform and shape options"
          triggerClassName={iconBtn}
          popoverClassName="w-64 p-3"
          trigger={canSwapShape ? <IconShape size={20} stroke={2} /> : <IconRotateClockwise size={20} stroke={2} />}
        >
          <div className="flex flex-col gap-2.5 text-[11px]">
            {/* Rotate & Flip */}
            <div className="flex items-center justify-between font-semibold opacity-70">
              <span>Rotate & Flip</span>
              <span className="font-mono">{((curRotation % 360) + 360) % 360}°</span>
            </div>
            <div className="flex items-center gap-1">
              <AriaButton
                onPress={() => {
                  const cur = useBoardStore.getState();
                  const selSet = new Set(cur.selectedIds);
                  store.setElements(cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, rotation: ((el.rotation || 0) - 90 + 360) % 360 } : el)), true);
                }}
                title="Rotate -90°"
                aria-label="Rotate counter-clockwise 90 degrees"
                className={`h-8 flex-1 rounded-lg ${hoverItem}`}
              >
                <IconRotate size={15} stroke={2} />
              </AriaButton>
              <AriaButton
                onPress={() => {
                  const cur = useBoardStore.getState();
                  const selSet = new Set(cur.selectedIds);
                  store.setElements(cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, rotation: ((el.rotation || 0) + 90) % 360 } : el)), true);
                }}
                title="Rotate +90°"
                aria-label="Rotate clockwise 90 degrees"
                className={`h-8 flex-1 rounded-lg ${hoverItem}`}
              >
                <IconRotateClockwise size={15} stroke={2} />
              </AriaButton>
              <input
                type="number"
                min={0}
                max={359}
                aria-label="Rotation angle"
                value={((curRotation % 360) + 360) % 360}
                onChange={(e) => {
                  const deg = ((parseInt(e.target.value || '0', 10) % 360) + 360) % 360;
                  const cur = useBoardStore.getState();
                  const selSet = new Set(cur.selectedIds);
                  store.setElements(cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, rotation: deg } : el)), true);
                }}
                className={`h-8 w-14 rounded-lg border text-center font-mono text-[11px] font-semibold outline-none ${isDark ? 'border-white/15 bg-black/25 text-slate-100' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
              />
              <AriaToggle
                isSelected={Boolean(selectedEl?.flipX)}
                onChange={() => {
                  const cur = useBoardStore.getState();
                  const selSet = new Set(cur.selectedIds);
                  store.setElements(cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, flipX: !el.flipX } : el)), true);
                }}
                title="Flip Horizontal"
                aria-label="Flip Horizontal"
                className={`h-8 w-8 rounded-lg ${selectedEl?.flipX ? activePill : hoverItem}`}
              >
                <IconFlipHorizontal size={15} stroke={2} />
              </AriaToggle>
              <AriaToggle
                isSelected={Boolean(selectedEl?.flipY)}
                onChange={() => {
                  const cur = useBoardStore.getState();
                  const selSet = new Set(cur.selectedIds);
                  store.setElements(cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, flipY: !el.flipY } : el)), true);
                }}
                title="Flip Vertical"
                aria-label="Flip Vertical"
                className={`h-8 w-8 rounded-lg ${selectedEl?.flipY ? activePill : hoverItem}`}
              >
                <IconFlipVertical size={15} stroke={2} />
              </AriaToggle>
            </div>

            {/* Icon Size Presets */}
            {isIconSelection && (
              <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
                <span className="font-semibold opacity-70">Icon Size</span>
                <div className="grid grid-cols-5 gap-1">
                  {[16, 20, 24, 32, 48].map((sz) => (
                    <AriaButton
                      key={sz}
                      onPress={() => {
                        const cur = useBoardStore.getState();
                        const selSet = new Set(cur.selectedIds);
                        store.setElements(cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, w: sz, h: sz } : el)), true);
                      }}
                      title={`${sz}×${sz}px`}
                      className={`h-7 rounded-lg font-mono text-[10px] font-semibold ${selectedEl?.w === sz && selectedEl?.h === sz ? activePill : hoverItem}`}
                    >
                      {sz}
                    </AriaButton>
                  ))}
                </div>
              </div>
            )}

            {/* Callout Tail Direction */}
            {isCalloutSelection && (
              <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
                <span className="font-semibold opacity-70">Callout Tail</span>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: 'bl' as CalloutTail, label: 'Bottom Left', icon: <IconArrowDownLeft size={16} stroke={2} /> },
                    { id: 'br' as CalloutTail, label: 'Bottom Right', icon: <IconArrowDownRight size={16} stroke={2} /> },
                    { id: 'tl' as CalloutTail, label: 'Top Left', icon: <IconArrowUpLeft size={16} stroke={2} /> },
                    { id: 'tr' as CalloutTail, label: 'Top Right', icon: <IconArrowUpRight size={16} stroke={2} /> },
                  ]).map((t) => (
                    <AriaToggle
                      key={t.id}
                      isSelected={curCalloutTail === t.id}
                      onChange={() => store.updateStyle({ calloutTail: t.id })}
                      title={t.label}
                      aria-label={t.label}
                      className={`h-8 rounded-lg ${curCalloutTail === t.id ? activePill : hoverItem}`}
                    >
                      {t.icon}
                    </AriaToggle>
                  ))}
                </div>
              </div>
            )}

            {/* Swap Shape In-Place */}
            {canSwapShape && (
              <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
                <span className="font-semibold opacity-70">Swap Shape</span>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'rect', label: 'Rect', icon: <IconSquare size={15} stroke={2} /> },
                    { id: 'ellipse', label: 'Ellipse', icon: <IconCircle size={15} stroke={2} /> },
                    { id: 'diamond', label: 'Diamond', icon: <IconDiamond size={15} stroke={2} /> },
                    { id: 'triangle', label: 'Triangle', icon: <IconTriangle size={15} stroke={2} /> },
                    { id: 'star', label: 'Star', icon: <IconStar size={15} stroke={2} /> },
                    { id: 'hexagon', label: 'Hexagon', icon: <IconHexagon size={15} stroke={2} /> },
                    {
                      id: 'parallelogram',
                      label: 'Flow I/O',
                      icon: (
                        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polygon points="6 6 21 6 18 18 3 18" />
                        </svg>
                      ),
                    },
                    { id: 'callout', label: 'Callout', icon: <IconMessage size={15} stroke={2} /> },
                    { id: 'placeholder', label: 'X-Box', icon: <IconSquareX size={15} stroke={2} /> },
                  ]).map((sh) => (
                    <AriaToggle
                      key={sh.id}
                      isSelected={selectedEl?.type === sh.id}
                      onChange={() => {
                        const cur = useBoardStore.getState();
                        const selSet = new Set(cur.selectedIds);
                        const next = cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, type: sh.id } : el));
                        syncBoundConnectors(next);
                        store.setElements(next, true);
                      }}
                      title={`Convert to ${sh.label}`}
                      aria-label={`Convert to ${sh.label}`}
                      className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${selectedEl?.type === sh.id ? activePill : hoverItem}`}
                    >
                      {sh.icon}
                      <span>{sh.label}</span>
                    </AriaToggle>
                  ))}
                </div>
              </div>
            )}
          </div>
        </AriaPopover>
      )}

      {/* Sticky Note Style Variants, Curated Colors & Size Presets */}
      {isStickySelection && (
        <AriaPopover
          isDark={isDark}
          title={`Sticky style: ${STICKY_VARIANTS.find((v) => v.id === curStickyVariant)?.label ?? 'Paper Peel'}`}
          aria-label="Sticky note style"
          triggerClassName={iconBtn}
          popoverClassName="w-64 p-3"
          trigger={<IconNote size={20} stroke={2} />}
        >
          <div className="flex flex-col gap-2.5 text-[11px]">
            <div className="flex flex-col gap-1.5">
              <span className="font-semibold opacity-70">Sticky Style</span>
              <div className="grid grid-cols-3 gap-1.5">
                {STICKY_VARIANTS.map((v) => {
                  const iconMap: Record<StickyVariant, React.ReactNode> = {
                    classic: <IconNote size={15} stroke={2} />,
                    taped: <IconPaperclip size={15} stroke={2} />,
                    pinned: <IconPin size={15} stroke={2} />,
                    lined: <IconLayoutList size={15} stroke={2} />,
                    minimal: <IconLayoutNavbar size={15} stroke={2} />,
                    outline: <IconSquareDashed size={15} stroke={2} />,
                  };
                  return (
                    <AriaToggle
                      key={v.id}
                      isSelected={curStickyVariant === v.id}
                      onChange={() => store.updateStyle({
                        stickyVariant: v.id,
                        radius: v.id === 'taped' || v.id === 'pinned' ? 4 : v.id === 'minimal' ? 12 : 10,
                      })}
                      title={`${v.label} — ${v.desc}`}
                      aria-label={v.label}
                      className={`h-11 flex-col gap-0.5 rounded-xl px-1 text-[10px] font-semibold ${curStickyVariant === v.id ? activePill : hoverItem}`}
                    >
                      {iconMap[v.id]}
                      <span className="truncate max-w-full">{v.label}</span>
                    </AriaToggle>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
              <span className="font-semibold opacity-70">Sticky Palette</span>
              <div className="grid grid-cols-8 gap-1">
                {STICKY_COLORS.map((c) => (
                  <AriaButton
                    key={c.hex}
                    onPress={() => {
                      setRecentColors(saveRecentColor(c.hex));
                      store.updateStyle({ fill: c.hex });
                    }}
                    title={c.name}
                    aria-label={`Sticky color ${c.name}`}
                    className={`h-6.5 w-6.5 rounded-md border-2 ${normalizeHex(curFill) === c.hex ? 'scale-110 border-[#6965db] shadow-xs' : 'border-transparent hover:border-current/25'}`}
                  >
                    <span className="h-5 w-5 rounded-[4px] border border-black/15" style={{ backgroundColor: c.hex }} />
                  </AriaButton>
                ))}
              </div>
            </div>

            {selectedElsForGrp.length > 0 && (
              <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
                <span className="font-semibold opacity-70">Shape Size</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { l: 'Square', w: 184, h: 184, icon: <IconSquare size={15} stroke={2} /> },
                    { l: 'Wide', w: 248, h: 148, icon: <IconRectangle size={15} stroke={2} /> },
                    { l: 'Tall', w: 164, h: 224, icon: <IconRectangleVertical size={15} stroke={2} /> },
                  ]).map((sz) => (
                    <AriaButton
                      key={sz.l}
                      onPress={() => {
                        const cur = useBoardStore.getState();
                        const selSet = new Set(cur.selectedIds);
                        const next = cur.elements.map((el) => (selSet.has(el.id) && !el.locked ? { ...el, w: sz.w, h: sz.h } : el));
                        applyAutoLayout(next);
                        syncBoundConnectors(next);
                        store.setElements(next, true);
                      }}
                      title={`${sz.l} (${sz.w}×${sz.h})`}
                      className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${selectedEl?.w === sz.w && selectedEl?.h === sz.h ? activePill : hoverItem}`}
                    >
                      {sz.icon}
                      <span>{sz.l}</span>
                    </AriaButton>
                  ))}
                </div>
              </div>
            )}
          </div>
        </AriaPopover>
      )}

      {/* Frame Size Presets (when Frame tool active or Frame selected) */}
      {((selectedElsForGrp.length === 0 && store.tool === 'frame') || selectedEl?.type === 'frame') && (
        <AriaPopover
          isDark={isDark}
          title="Screen size presets"
          aria-label="Screen size presets"
          triggerClassName={iconBtn}
          popoverClassName="w-56 p-2.5"
          trigger={<IconDeviceMobile size={20} stroke={2} />}
        >
          {(close) => {
            const presets = [
              { label: 'Mobile', sub: '390 × 844', w: 390, h: 844, icon: <IconDeviceMobile size={16} stroke={2} /> },
              { label: 'Tablet', sub: '768 × 1024', w: 768, h: 1024, icon: <IconDeviceTablet size={16} stroke={2} /> },
              { label: 'Desktop', sub: '1440 × 900', w: 1440, h: 900, icon: <IconDeviceDesktop size={16} stroke={2} /> },
              { label: 'Desktop HD', sub: '1280 × 720', w: 1280, h: 720, icon: <IconDeviceDesktop size={16} stroke={2} /> },
            ];
            return (
              <div className="flex flex-col gap-1 text-xs">
                <span className="px-1.5 py-0.5 text-[11px] font-semibold opacity-65">
                  {selectedEl?.type === 'frame' ? 'Resize Frame to Screen' : 'Insert Screen Frame'}
                </span>
                {presets.map((preset) => (
                  <AriaButton
                    key={preset.label}
                    onPress={() => {
                      const current = useBoardStore.getState();
                      if (selectedEl?.type === 'frame') {
                        const next = cloneElements(current.elements);
                        const target = next.find((el) => el.id === selectedEl.id);
                        if (target && !target.locked) {
                          target.w = preset.w;
                          target.h = preset.h;
                          applyAutoLayout(next);
                          syncBoundConnectors(next);
                          store.setElements(next, true);
                          notify(`Resized Frame to ${preset.label} (${preset.sub})`);
                        }
                      } else {
                        const center = stageRef.current?.center() ?? { x: 400, y: 300 };
                        const frameCount = current.elements.filter((x) => x.type === 'frame').length + 1;
                        const frame = makeEl('frame', {
                          x: Math.round(center.x - preset.w / 2),
                          y: Math.round(center.y - preset.h / 2),
                          w: preset.w,
                          h: preset.h,
                          stroke: current.style.stroke,
                          fill: 'transparent',
                          strokeWidth: current.style.strokeWidth,
                          radius: 12,
                          text: `${preset.label} ${frameCount}`,
                        });
                        store.setElements([...current.elements, frame], true);
                        store.setSelectedIds([frame.id]);
                        useBoardStore.getState().setTool('select');
                        notify(`Added ${preset.label} Frame (${preset.sub})`);
                      }
                      close();
                    }}
                    className={`h-9 w-full justify-between rounded-xl px-2.5 ${hoverItem}`}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      {preset.icon}
                      {preset.label}
                    </span>
                    <span className="font-mono text-[10px] opacity-60">{preset.sub}</span>
                  </AriaButton>
                ))}
                {selectedEl?.type === 'frame' && (
                  <div className="mt-1 flex items-center gap-1 border-t border-current/10 pt-2">
                    <AriaButton
                      onPress={() => {
                        const cur = useBoardStore.getState();
                        const draft = cloneLayoutDraft(cur.elements, new Set([selectedEl.id]));
                        if (fitFrameToChildren(draft, selectedEl.id)) {
                          store.setElements(draft, true);
                        }
                        close();
                      }}
                      title="Resize frame tightly around its contents"
                      className={`h-8 flex-1 gap-1.5 rounded-lg px-2 text-[11px] font-semibold ${hoverItem}`}
                    >
                      <IconArrowsMinimize size={14} stroke={2} />
                      <span>Fit Content</span>
                    </AriaButton>
                    <AriaButton
                      onPress={() => {
                        const res = unwrapFrame(useBoardStore.getState().elements, selectedEl.id);
                        if (res) {
                          store.setElements(res.elements, true);
                          store.setSelectedIds(res.childIds);
                        }
                        close();
                      }}
                      title="Remove frame shell and keep children on canvas"
                      className={`h-8 gap-1.5 rounded-lg px-2 text-[11px] font-semibold text-rose-500 ${hoverItem}`}
                    >
                      <IconLayersOff size={14} stroke={2} />
                      <span>Unwrap</span>
                    </AriaButton>
                  </div>
                )}
              </div>
            );
          }}
        </AriaPopover>
      )}

      {/* Annotation Pin Number Stepper */}
      {selectedEl?.type === 'pin' && (
        <div className="flex items-center gap-0.5 px-1">
          <AriaButton
            onPress={() => {
              const cur = selectedEl.pinNumber ?? 1;
              if (cur <= 1) return;
              store.setElements(
                useBoardStore.getState().elements.map((el) => (el.id === selectedEl.id ? { ...el, pinNumber: cur - 1 } : el)),
                true,
              );
            }}
            title="Decrease pin number"
            aria-label="Decrease pin number"
            className={`h-7 w-7 rounded-lg ${hoverItem}`}
          >
            <IconMinus size={14} stroke={2} />
          </AriaButton>
          <span className="min-w-[26px] text-center font-mono text-xs font-bold">#{selectedEl.pinNumber ?? 1}</span>
          <AriaButton
            onPress={() => {
              const cur = selectedEl.pinNumber ?? 1;
              store.setElements(
                useBoardStore.getState().elements.map((el) => (el.id === selectedEl.id ? { ...el, pinNumber: cur + 1 } : el)),
                true,
              );
            }}
            title="Increase pin number"
            aria-label="Increase pin number"
            className={`h-7 w-7 rounded-lg ${hoverItem}`}
          >
            <IconPlus size={14} stroke={2} />
          </AriaButton>
        </div>
      )}

      {/* Interactive Table / Matrix Controls */}
      {selectedEl?.type === 'table' && (() => {
        const rawRows = selectedEl.tableData?.rows?.length
          ? selectedEl.tableData.rows
          : (selectedEl.text || 'Col 1 | Col 2 | Col 3\nItem A | Value | Notes\nItem B | Value | Notes')
              .split('\n')
              .map((line) => line.split('|').map((cell) => cell.trim()));
        const nRows = Math.max(1, rawRows.length);
        const nCols = Math.max(1, ...rawRows.map((r) => r.length));
        const normalizedRows = rawRows.map((r) => Array.from({ length: nCols }, (_, i) => r[i] ?? ''));
        const headerRow = selectedEl.tableData?.headerRow ?? true;
        const headerCol = selectedEl.tableData?.headerCol ?? false;

        const commitTable = (nextData: TableData, minW?: number, minH?: number) => {
          const cur = useBoardStore.getState();
          const next = cur.elements.map((el) => {
            if (el.id !== selectedEl.id || el.locked) return el;
            return {
              ...el,
              w: minW !== undefined ? Math.max(el.w, minW) : el.w,
              h: minH !== undefined ? Math.max(el.h, minH) : el.h,
              tableData: nextData,
              text: tableDataToText(nextData),
            };
          });
          syncBoundConnectors(next);
          store.setElements(next, true);
        };

        return (
          <AriaPopover
            isDark={isDark}
            title={`Table (${nRows}×${nCols})`}
            aria-label="Table options"
            triggerClassName={iconBtn}
            popoverClassName="w-64 p-3"
            trigger={<IconTable size={20} stroke={2} />}
          >
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold opacity-70">
                <span>Rows</span>
                <div className="flex items-center gap-1">
                  <AriaButton
                    onPress={() => {
                      if (nRows <= 1) return;
                      commitTable({ rows: normalizedRows.slice(0, -1), headerRow, headerCol });
                    }}
                    isDisabled={nRows <= 1}
                    title="Remove row"
                    aria-label="Remove row"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconMinus size={14} stroke={2} />
                  </AriaButton>
                  <span className="min-w-[24px] text-center font-mono font-bold">{nRows}</span>
                  <AriaButton
                    onPress={() => {
                      if (nRows >= 12) return;
                      const nextRows = [...normalizedRows, Array.from({ length: nCols }, () => '')];
                      commitTable({ rows: nextRows, headerRow, headerCol }, undefined, nextRows.length * 36);
                    }}
                    isDisabled={nRows >= 12}
                    title="Add row"
                    aria-label="Add row"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconPlus size={14} stroke={2} />
                  </AriaButton>
                </div>
              </div>

              <div className="flex items-center justify-between font-semibold opacity-70">
                <span>Columns</span>
                <div className="flex items-center gap-1">
                  <AriaButton
                    onPress={() => {
                      if (nCols <= 1) return;
                      commitTable({ rows: normalizedRows.map((r) => r.slice(0, -1)), headerRow, headerCol });
                    }}
                    isDisabled={nCols <= 1}
                    title="Remove column"
                    aria-label="Remove column"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconMinus size={14} stroke={2} />
                  </AriaButton>
                  <span className="min-w-[24px] text-center font-mono font-bold">{nCols}</span>
                  <AriaButton
                    onPress={() => {
                      if (nCols >= 8) return;
                      const nextRows = normalizedRows.map((r, idx) => [...r, idx === 0 && headerRow ? `Col ${nCols + 1}` : '']);
                      commitTable({ rows: nextRows, headerRow, headerCol }, (nCols + 1) * 96, undefined);
                    }}
                    isDisabled={nCols >= 8}
                    title="Add column"
                    aria-label="Add column"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconPlus size={14} stroke={2} />
                  </AriaButton>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 border-t border-current/10 pt-2">
                <AriaToggle
                  isSelected={headerRow}
                  onChange={() => commitTable({ rows: normalizedRows, headerRow: !headerRow, headerCol })}
                  title="Toggle header row shading"
                  aria-label="Header row"
                  className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${headerRow ? activePill : hoverItem}`}
                >
                  <IconTableRow size={14} stroke={2} />
                  <span>Header Row</span>
                </AriaToggle>
                <AriaToggle
                  isSelected={headerCol}
                  onChange={() => commitTable({ rows: normalizedRows, headerRow, headerCol: !headerCol })}
                  title="Toggle header column shading"
                  aria-label="Header column"
                  className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${headerCol ? activePill : hoverItem}`}
                >
                  <IconTableColumn size={14} stroke={2} />
                  <span>Header Col</span>
                </AriaToggle>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2">
                <span className="font-semibold opacity-70">Presets</span>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'basic' as const, label: '3×3 Grid', icon: <IconTable size={15} stroke={2} /> },
                    { id: 'matrix' as const, label: 'Matrix', icon: <IconLayoutGrid size={15} stroke={2} /> },
                    { id: 'journey' as const, label: 'Journey', icon: <IconRoute size={15} stroke={2} /> },
                  ]).map((p) => (
                    <AriaButton
                      key={p.id}
                      onPress={() => {
                        const presetData = createDefaultTableData(p.id);
                        commitTable(presetData, presetData.rows[0].length * 105, presetData.rows.length * 42);
                      }}
                      title={`Apply ${p.label} preset`}
                      className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${hoverItem}`}
                    >
                      {p.icon}
                      <span>{p.label}</span>
                    </AriaButton>
                  ))}
                </div>
              </div>
            </div>
          </AriaPopover>
        );
      })()}

      {/* Swimlane / Section Backdrop Controls */}
      {selectedEl?.type === 'swimlane' && (() => {
        const orient: SwimlaneOrientation = selectedEl.swimlaneOrientation || 'horizontal';
        const lanes = (selectedEl.text || 'Phase 1\nPhase 2').split('\n').filter((s) => s.trim().length > 0);
        const safeLanes = lanes.length > 0 ? lanes : ['Section 1'];

        const updateSwimlane = (patch: Partial<CanvasElement>) => {
          const cur = useBoardStore.getState();
          const next = cur.elements.map((el) => (el.id === selectedEl.id && !el.locked ? { ...el, ...patch } : el));
          store.setElements(next, true);
        };

        return (
          <AriaPopover
            isDark={isDark}
            title={`Swimlane (${safeLanes.length} lanes · ${orient})`}
            aria-label="Swimlane options"
            triggerClassName={iconBtn}
            popoverClassName="w-56 p-3"
            trigger={<IconLayoutList size={20} stroke={2} />}
          >
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex flex-col gap-1.5">
                <span className="font-semibold opacity-70">Orientation</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <AriaToggle
                    isSelected={orient === 'horizontal'}
                    onChange={() => updateSwimlane({ swimlaneOrientation: 'horizontal' })}
                    title="Horizontal lanes"
                    aria-label="Horizontal lanes"
                    className={`h-8 gap-1 rounded-lg text-[10px] font-semibold ${orient === 'horizontal' ? activePill : hoverItem}`}
                  >
                    <IconLayoutRows size={14} stroke={2} />
                    <span>Horizontal</span>
                  </AriaToggle>
                  <AriaToggle
                    isSelected={orient === 'vertical'}
                    onChange={() => updateSwimlane({ swimlaneOrientation: 'vertical' })}
                    title="Vertical lanes"
                    aria-label="Vertical lanes"
                    className={`h-8 gap-1 rounded-lg text-[10px] font-semibold ${orient === 'vertical' ? activePill : hoverItem}`}
                  >
                    <IconLayoutColumns size={14} stroke={2} />
                    <span>Vertical</span>
                  </AriaToggle>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-current/10 pt-2 font-semibold opacity-70">
                <span>Lanes</span>
                <div className="flex items-center gap-1">
                  <AriaButton
                    onPress={() => {
                      if (safeLanes.length <= 1) return;
                      updateSwimlane({ text: safeLanes.slice(0, -1).join('\n') });
                    }}
                    isDisabled={safeLanes.length <= 1}
                    title="Remove lane"
                    aria-label="Remove lane"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconMinus size={14} stroke={2} />
                  </AriaButton>
                  <span className="min-w-[24px] text-center font-mono font-bold">{safeLanes.length}</span>
                  <AriaButton
                    onPress={() => {
                      if (safeLanes.length >= 8) return;
                      updateSwimlane({ text: [...safeLanes, `Lane ${safeLanes.length + 1}`].join('\n') });
                    }}
                    isDisabled={safeLanes.length >= 8}
                    title="Add lane"
                    aria-label="Add lane"
                    className={`h-7 w-7 rounded-lg ${hoverItem}`}
                  >
                    <IconPlus size={14} stroke={2} />
                  </AriaButton>
                </div>
              </div>
            </div>
          </AriaPopover>
        );
      })()}

      {/* Link / Spec Reference Card Controls */}
      {selectedEl?.type === 'link-card' && (() => {
        const rawUrl = (selectedEl.linkUrl || '').trim();
        const openSafeLink = () => {
          if (!rawUrl) {
            notify('Add a URL first');
            return;
          }
          const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
          try {
            const parsed = new URL(normalized);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
            }
          } catch {
            notify('Invalid URL');
          }
        };
        return (
          <>
            <AriaPopover
              isDark={isDark}
              title={rawUrl ? `Link URL: ${rawUrl}` : 'Edit Link URL'}
              aria-label="Edit link URL"
              triggerClassName={iconBtn}
              popoverClassName="w-72 p-3"
              trigger={<IconLink size={20} stroke={2} />}
            >
              {(close) => (
                <div className="flex flex-col gap-2 text-[11px]">
                  <span className="font-semibold opacity-70">Spec / Reference URL</span>
                  <input
                    type="url"
                    placeholder="https://example.com/spec"
                    aria-label="Reference URL"
                    value={selectedEl.linkUrl || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      store.setElements(
                        useBoardStore.getState().elements.map((el) => (el.id === selectedEl.id ? { ...el, linkUrl: val } : el)),
                        false,
                      );
                    }}
                    onBlur={() => store.commitHistory()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        store.commitHistory();
                        close();
                      }
                    }}
                    className={`h-8 w-full rounded-lg border px-2.5 font-mono text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900'}`}
                  />
                  <AriaButton
                    onPress={() => { openSafeLink(); close(); }}
                    className={`h-8 w-full gap-1.5 rounded-lg text-[11px] font-semibold ${activePill}`}
                  >
                    <IconExternalLink size={14} stroke={2} />
                    <span>Open Link</span>
                  </AriaButton>
                </div>
              )}
            </AriaPopover>
            <AriaButton
              onPress={openSafeLink}
              title={rawUrl ? `Open ${rawUrl}` : 'Open Link'}
              aria-label="Open link in new tab"
              className={iconBtn}
            >
              <IconExternalLink size={20} stroke={2} />
            </AriaButton>
          </>
        );
      })()}

      {/* Code / JSON Handoff Block Controls */}
      {selectedEl?.type === 'code-block' && (() => {
        const curLang = (selectedEl.codeLang || 'JSON').toUpperCase();
        return (
          <>
            <AriaPopover
              isDark={isDark}
              title={`Code Language: ${curLang}`}
              aria-label="Code language"
              triggerClassName={iconBtn}
              popoverClassName="w-56 p-3"
              trigger={<IconCode size={20} stroke={2} />}
            >
              {(close) => (
                <div className="flex flex-col gap-2 text-[11px]">
                  <span className="font-semibold opacity-70">Language Badge</span>
                  <div className="grid grid-cols-4 gap-1">
                    {CODE_LANGUAGES.map((lang) => (
                      <AriaToggle
                        key={lang}
                        isSelected={curLang === lang}
                        onChange={() => {
                          store.setElements(
                            useBoardStore.getState().elements.map((el) => (el.id === selectedEl.id ? { ...el, codeLang: lang } : el)),
                            true,
                          );
                          close();
                        }}
                        title={lang}
                        aria-label={`Language ${lang}`}
                        className={`h-8 rounded-lg font-mono text-[10px] font-bold ${curLang === lang ? activePill : hoverItem}`}
                      >
                        {lang}
                      </AriaToggle>
                    ))}
                  </div>
                </div>
              )}
            </AriaPopover>
            <AriaButton
              onPress={() => {
                void navigator.clipboard?.writeText(selectedEl.text || '').then(
                  () => notify('Copied code snippet'),
                  () => notify('Could not copy snippet'),
                );
              }}
              title="Copy code snippet"
              aria-label="Copy code snippet"
              className={iconBtn}
            >
              <IconCopy size={19} stroke={2} />
            </AriaButton>
          </>
        );
      })()}

      {/* Illustrated Sticker Switcher */}
      {selectedEl?.type === 'stamp' && (
        <AriaPopover
          isDark={isDark}
          title="Change Sticker"
          aria-label="Change sticker"
          triggerClassName={iconBtn}
          popoverClassName="w-[272px] p-2.5"
          trigger={<IconSticker size={20} stroke={2} />}
        >
          {(close) => {
            const visibleStickers = stickerCat === 'all'
              ? STAMP_PRESETS
              : STAMP_PRESETS.filter((st) => st.category === stickerCat);
            return (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5" role="tablist" aria-label="Sticker categories">
                  {STICKER_CATEGORIES.map((cat) => {
                    const selected = stickerCat === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setStickerCat(cat.id)}
                        className={`shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                          selected
                            ? activePill
                            : isDark
                              ? 'text-slate-300 hover:bg-[#2e2d39]'
                              : 'text-slate-600 hover:bg-[#f1f0ff]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid max-h-[240px] grid-cols-4 gap-1.5 overflow-y-auto pr-0.5" role="group" aria-label="Stickers">
                  {visibleStickers.map((st) => (
                    <AriaButton
                      key={st.id}
                      onPress={() => {
                        store.setElements(
                          useBoardStore.getState().elements.map((el) =>
                            el.id === selectedEl.id && !el.locked
                              ? { ...el, stampKind: st.id, text: st.text, fill: st.fill, w: st.w, h: st.h }
                              : el,
                          ),
                          true,
                        );
                        close();
                      }}
                      title={st.name}
                      aria-label={st.name}
                      className={`h-13 rounded-xl border p-1 ${selectedEl.stampKind === st.id ? 'border-[#6965db] bg-[#6965db]/15 ring-1 ring-[#6965db]/40' : isDark ? 'border-[#34343f] hover:bg-[#2e2d39]' : 'border-[#e6e6ef] hover:bg-[#f1f0ff]'}`}
                    >
                      <img src={getStickerDataUri(st.id)} alt={st.name} draggable={false} className="h-10 w-10 object-contain" />
                    </AriaButton>
                  ))}
                </div>
              </div>
            );
          }}
        </AriaPopover>
      )}

      {/* Image Inspector Controls */}
      {selectedEl?.type === 'image' && (() => {
        const imgFit: ImageFit = selectedEl.imageFit || 'cover';
        const imgMask: ImageMask = selectedEl.imageMask || 'none';
        const imgFilter: ImageFilter = selectedEl.imageFilter || 'none';
        const updateImg = (patch: Partial<CanvasElement>, commit = true) => {
          const cur = useBoardStore.getState();
          const next = cur.elements.map((el) => (el.id === selectedEl.id && !el.locked ? { ...el, ...patch } : el));
          syncBoundConnectors(next);
          store.setElements(next, commit);
        };
        return (
          <>
            <AriaButton
              onPress={() => onReplaceImage?.(selectedEl.id)}
              isDisabled={Boolean(selectedEl.locked)}
              title="Replace Image"
              aria-label="Replace image"
              className={iconBtn}
            >
              <IconUpload size={19} stroke={2} />
            </AriaButton>
            <AriaButton
              onPress={() => useBoardStore.getState().setCroppingElementId(selectedEl.id)}
              isDisabled={Boolean(selectedEl.locked)}
              title="Crop Image (Double-click)"
              aria-label="Crop image"
              className={iconBtn}
            >
              <IconCrop size={19} stroke={2} />
            </AriaButton>
            <AriaPopover
              isDark={isDark}
              title="Image Style, Frame & Export"
              aria-label="Image options"
              triggerClassName={iconBtn}
              popoverClassName="w-68 p-3"
              trigger={<IconPhoto size={20} stroke={2} />}
            >
              <div className="flex flex-col gap-2.5 text-[11px]">
                <div className="flex flex-col gap-1">
                  <span className="font-semibold opacity-70">Fit Mode</span>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'cover' as ImageFit, label: 'Cover', icon: <IconMaximize size={15} stroke={2} /> },
                      { id: 'contain' as ImageFit, label: 'Contain', icon: <IconMinimize size={15} stroke={2} /> },
                      { id: 'fill' as ImageFit, label: 'Stretch', icon: <IconArrowsMaximize size={15} stroke={2} /> },
                    ]).map((opt) => (
                      <AriaToggle
                        key={opt.id}
                        isSelected={imgFit === opt.id}
                        onChange={() => updateImg({ imageFit: opt.id })}
                        title={`Fit: ${opt.label}`}
                        aria-label={`Fit ${opt.label}`}
                        className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${imgFit === opt.id ? activePill : hoverItem}`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </AriaToggle>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1 border-t border-current/10 pt-2">
                  <span className="font-semibold opacity-70">Frame / Mask</span>
                  <div className="grid grid-cols-4 gap-1">
                    {([
                      { id: 'none' as ImageMask, label: 'None', icon: <IconSquare size={15} stroke={2} /> },
                      { id: 'circle' as ImageMask, label: 'Circle', icon: <IconCircle size={15} stroke={2} /> },
                      { id: 'browser' as ImageMask, label: 'Browser', icon: <IconAppWindow size={15} stroke={2} /> },
                      { id: 'phone' as ImageMask, label: 'Phone', icon: <IconDeviceMobile size={15} stroke={2} /> },
                    ]).map((opt) => (
                      <AriaToggle
                        key={opt.id}
                        isSelected={imgMask === opt.id}
                        onChange={() => updateImg({ imageMask: opt.id })}
                        title={`Mask: ${opt.label}`}
                        aria-label={`Mask ${opt.label}`}
                        className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${imgMask === opt.id ? activePill : hoverItem}`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </AriaToggle>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1 border-t border-current/10 pt-2">
                  <span className="font-semibold opacity-70">Wireframe Tone</span>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'none' as ImageFilter, label: 'Original', icon: <IconPhoto size={15} stroke={2} /> },
                      { id: 'grayscale' as ImageFilter, label: 'Grayscale', icon: <IconCircleHalf2 size={15} stroke={2} /> },
                      { id: 'muted' as ImageFilter, label: 'Muted', icon: <IconDropletHalf2 size={15} stroke={2} /> },
                    ]).map((opt) => (
                      <AriaToggle
                        key={opt.id}
                        isSelected={imgFilter === opt.id}
                        onChange={() => updateImg({ imageFilter: opt.id })}
                        title={opt.label}
                        aria-label={opt.label}
                        className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${imgFilter === opt.id ? activePill : hoverItem}`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </AriaToggle>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 border-t border-current/10 pt-2">
                  <AriaToggle
                    isSelected={Boolean(selectedEl.imageShadow)}
                    onChange={() => updateImg({ imageShadow: !selectedEl.imageShadow })}
                    title="Toggle drop shadow"
                    aria-label="Drop shadow"
                    className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${selectedEl.imageShadow ? activePill : hoverItem}`}
                  >
                    <IconShadow size={14} stroke={2} />
                    <span>Shadow</span>
                  </AriaToggle>
                  <AriaToggle
                    isSelected={Boolean(selectedEl.imageCaption)}
                    onChange={() => updateImg({ imageCaption: !selectedEl.imageCaption })}
                    title="Toggle caption below image"
                    aria-label="Image caption"
                    className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${selectedEl.imageCaption ? activePill : hoverItem}`}
                  >
                    <IconTextCaption size={14} stroke={2} />
                    <span>Caption</span>
                  </AriaToggle>
                </div>

                {selectedEl.imageCaption && (
                  <input
                    type="text"
                    placeholder="Image caption..."
                    aria-label="Image caption text"
                    value={selectedEl.text || ''}
                    onChange={(e) => updateImg({ text: e.target.value }, false)}
                    onBlur={() => store.commitHistory()}
                    className={`h-8 w-full rounded-lg border px-2.5 text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900'}`}
                  />
                )}

                {selectedEl.imageNaturalWidth && selectedEl.imageNaturalHeight && (
                  <div className="grid grid-cols-2 gap-1.5 border-t border-current/10 pt-2">
                    <AriaButton
                      onPress={() => {
                        const ratio = selectedEl.imageNaturalWidth! / Math.max(1, selectedEl.imageNaturalHeight!);
                        updateImg({ h: Math.max(24, Math.round(selectedEl.w / ratio)), imageCrop: undefined });
                      }}
                      title="Reset to natural aspect ratio"
                      className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${hoverItem}`}
                    >
                      <IconAspectRatio size={14} stroke={2} />
                      <span>Reset Ratio</span>
                    </AriaButton>
                    <AriaButton
                      onPress={() => updateImg({ w: selectedEl.imageNaturalWidth!, h: selectedEl.imageNaturalHeight!, imageCrop: undefined })}
                      title={`Original size (${selectedEl.imageNaturalWidth}×${selectedEl.imageNaturalHeight})`}
                      className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${hoverItem}`}
                    >
                      <IconDimensions size={14} stroke={2} />
                      <span>1:1</span>
                    </AriaButton>
                  </div>
                )}

                {selectedEl.imageSrc && (
                  <div className="grid grid-cols-2 gap-1.5 border-t border-current/10 pt-2">
                    <AriaButton
                      onPress={async () => {
                        const ok = await copyImageToClipboard(selectedEl.imageSrc!);
                        notify(ok ? 'Image copied to clipboard' : 'Could not copy image');
                      }}
                      title="Copy image to clipboard"
                      className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${hoverItem}`}
                    >
                      <IconCopy size={14} stroke={2} />
                      <span>Copy</span>
                    </AriaButton>
                    <AriaButton
                      onPress={() => downloadImageSrc(selectedEl.imageSrc!, selectedEl.text || 'image')}
                      title="Download image file"
                      className={`h-8 gap-1.5 rounded-lg text-[10px] font-semibold ${hoverItem}`}
                    >
                      <IconDownload size={14} stroke={2} />
                      <span>Download</span>
                    </AriaButton>
                  </div>
                )}
              </div>
            </AriaPopover>
          </>
        );
      })()}

      {/* Video / Prototype Embed Card Controls */}
      {selectedEl?.type === 'embed' && (() => {
        const rawUrl = (selectedEl.linkUrl || '').trim();
        const openEmbedLink = () => {
          if (!rawUrl) { notify('Add an embed URL first'); return; }
          const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
          try {
            const parsed = new URL(normalized);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
            }
          } catch {
            notify('Invalid URL');
          }
        };
        const updateEmbed = (patch: Partial<CanvasElement>, commit = false) => {
          store.setElements(
            useBoardStore.getState().elements.map((el) => (el.id === selectedEl.id && !el.locked ? { ...el, ...patch } : el)),
            commit,
          );
        };
        return (
          <>
            <AriaPopover
              isDark={isDark}
              title="Edit Embed Card"
              aria-label="Edit embed card"
              triggerClassName={iconBtn}
              popoverClassName="w-72 p-3"
              trigger={<IconPlayerPlay size={20} stroke={2} />}
            >
              {(close) => (
                <div className="flex flex-col gap-2 text-[11px]">
                  <span className="font-semibold opacity-70">Embed URL (YouTube, Loom, Vimeo, Figma)</span>
                  <input
                    type="url"
                    placeholder="https://youtu.be/..."
                    aria-label="Embed URL"
                    value={selectedEl.linkUrl || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const meta = parseEmbedUrl(val) ?? createGenericEmbedMeta(val);
                      updateEmbed({
                        linkUrl: val,
                        ...(meta ? { embedProvider: meta.provider, imageSrc: meta.thumbnailUrl ?? selectedEl.imageSrc } : {}),
                      }, false);
                    }}
                    onBlur={() => store.commitHistory()}
                    className={`h-8 w-full rounded-lg border px-2.5 font-mono text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900'}`}
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      placeholder="Title"
                      aria-label="Embed title"
                      value={selectedEl.text || ''}
                      onChange={(e) => updateEmbed({ text: e.target.value }, false)}
                      onBlur={() => store.commitHistory()}
                      className={`col-span-2 h-8 rounded-lg border px-2.5 text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900'}`}
                    />
                    <input
                      type="text"
                      placeholder="2:45"
                      aria-label="Duration badge"
                      value={selectedEl.embedDuration || ''}
                      onChange={(e) => updateEmbed({ embedDuration: e.target.value }, false)}
                      onBlur={() => store.commitHistory()}
                      className={`h-8 rounded-lg border px-2 font-mono text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900'}`}
                    />
                  </div>
                  <AriaButton
                    onPress={() => { openEmbedLink(); close(); }}
                    className={`h-8 w-full gap-1.5 rounded-lg text-[11px] font-semibold ${activePill}`}
                  >
                    <IconExternalLink size={14} stroke={2} />
                    <span>Open Embed Link</span>
                  </AriaButton>
                </div>
              )}
            </AriaPopover>
            <AriaButton
              onPress={openEmbedLink}
              title={rawUrl ? `Open ${rawUrl}` : 'Open Embed Link'}
              aria-label="Open embed link in new tab"
              className={iconBtn}
            >
              <IconExternalLink size={20} stroke={2} />
            </AriaButton>
          </>
        );
      })()}

      {selectedIds.length > 0 && <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />}

      {/* Group / Ungroup + Align */}
      {showGrpToggle && (
        <>
          <AriaToggle
            isSelected={canUngroup}
            onPress={canUngroup ? handleUngroup : handleGroup}
            title={canUngroup ? 'Ungroup to edit inner elements' : 'Group selected elements'}
            aria-label={canUngroup ? 'Ungroup elements' : 'Group elements'}
            className={`h-10 w-10 shrink-0 rounded-xl ${canUngroup ? activePill : hoverItem}`}
          >
            {canUngroup ? <IconLayersOff size={20} stroke={2} /> : <IconLayersUnion size={20} stroke={2} />}
          </AriaToggle>
          {selectedIds.length >= 2 && (
            <AriaPopover
              isDark={isDark}
              title="Align & Distribute"
              aria-label="Align and distribute"
              triggerClassName={iconBtn}
              popoverClassName="w-48 p-2.5"
              trigger={<IconLayoutAlignCenter size={20} stroke={2} />}
            >
              <div className="flex flex-col gap-2 text-[11px]">
                <span className="px-1 font-semibold opacity-65">Align</span>
                <div className="grid grid-cols-3 gap-1.5">
                  <AriaButton onPress={() => alignSelected('left')} title="Align Left" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignLeft size={18} stroke={2} /></AriaButton>
                  <AriaButton onPress={() => alignSelected('center-h')} title="Align Center" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignCenter size={18} stroke={2} /></AriaButton>
                  <AriaButton onPress={() => alignSelected('right')} title="Align Right" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignRight size={18} stroke={2} /></AriaButton>
                  <AriaButton onPress={() => alignSelected('top')} title="Align Top" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignTop size={18} stroke={2} /></AriaButton>
                  <AriaButton onPress={() => alignSelected('middle-v')} title="Align Middle" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignMiddle size={18} stroke={2} /></AriaButton>
                  <AriaButton onPress={() => alignSelected('bottom')} title="Align Bottom" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutAlignBottom size={18} stroke={2} /></AriaButton>
                </div>
                {selectedIds.length >= 3 && (
                  <>
                    <span className="px-1 font-semibold opacity-65">Distribute</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <AriaButton onPress={() => alignSelected('dist-h')} title="Distribute Horizontally" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutDistributeHorizontal size={18} stroke={2} /></AriaButton>
                      <AriaButton onPress={() => alignSelected('dist-v')} title="Distribute Vertically" className={`h-9 rounded-xl ${hoverItem}`}><IconLayoutDistributeVertical size={18} stroke={2} /></AriaButton>
                    </div>
                  </>
                )}
              </div>
            </AriaPopover>
          )}
        </>
      )}

      {/* Contextual Selection Options */}
      {selectedIds.length > 0 && (
        <>
          {selectedEl && isEditableText(selectedEl) && (
            <AriaButton
              onPress={() => stageRef.current?.editText(selectedEl, document.activeElement instanceof HTMLElement ? document.activeElement : null)}
              title="Edit Text"
              aria-label="Edit text"
              className={iconBtn}
            >
              <IconEdit size={20} stroke={2} />
            </AriaButton>
          )}

          {/* Frame Auto Layout */}
          {selectedEl && selectedEl.type === 'frame' && (() => {
            const al: FrameAutoLayout = { ...DEFAULT_AUTO_LAYOUT, ...(selectedEl.autoLayout || {}) };
            const alOn = Boolean(selectedEl.autoLayout?.enabled);
            const justifyOpts: AutoLayoutJustify[] = ['start', 'center', 'end'];
            const alignOpts: AutoLayoutAlign[] = ['start', 'center', 'end'];
            return (
              <AriaPopover
                isDark={isDark}
                title={alOn ? 'Auto Layout (Active)' : 'Frame Auto Layout'}
                aria-label="Frame auto layout"
                triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${alOn ? activePill : hoverItem}`}
                popoverClassName="w-64 p-3"
                trigger={<IconLayoutBoard size={20} stroke={2} />}
              >
                <div className="flex flex-col gap-3 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Auto Layout</span>
                    <AriaToggle
                      isSelected={alOn}
                      onChange={() => updateFrameAutoLayout(selectedEl.id, { enabled: !alOn })}
                      title={alOn ? 'Disable Auto Layout' : 'Enable Auto Layout'}
                      aria-label={alOn ? 'Disable Auto Layout' : 'Enable Auto Layout'}
                      className={`h-8 w-8 rounded-lg ${alOn ? activePill : hoverItem}`}
                    >
                      <IconPower size={16} stroke={2} />
                    </AriaToggle>
                  </div>

                  {alOn && (
                    <>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Direction</span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([
                            ['vertical', 'Vertical Stack', 'Stack', <IconLayoutRows size={16} stroke={2} />],
                            ['horizontal', 'Horizontal Row', 'Row', <IconLayoutColumns size={16} stroke={2} />],
                            ['wrap', 'Wrap Grid', 'Wrap', <IconLayoutGrid size={16} stroke={2} />],
                          ] as [AutoLayoutDirection, string, string, React.ReactNode][]).map(([dir, lbl, shortLbl, ic]) => (
                            <AriaToggle
                              key={dir}
                              isSelected={al.direction === dir}
                              onChange={() => updateFrameAutoLayout(selectedEl.id, { direction: dir })}
                              title={lbl}
                              aria-label={lbl}
                              className={`h-11 flex-col gap-0.5 rounded-xl text-[10px] font-semibold ${al.direction === dir ? activePill : hoverItem}`}
                            >
                              {ic}
                              <span>{shortLbl}</span>
                            </AriaToggle>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Alignment</span>
                          <div className={`grid grid-cols-3 gap-1 rounded-xl border p-1.5 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                            {[0, 1, 2].map((row) =>
                              [0, 1, 2].map((col) => {
                                const j: AutoLayoutJustify = al.direction === 'vertical' ? justifyOpts[row] : justifyOpts[col];
                                const a: AutoLayoutAlign = al.direction === 'vertical' ? alignOpts[col] : alignOpts[row];
                                const justifyMatch = al.justify === j || (al.justify === 'space-between' && (j === 'start' || j === 'end'));
                                const alignMatch = al.align === a || al.align === 'stretch';
                                const active = justifyMatch && alignMatch;
                                return (
                                  <AriaButton
                                    key={`${row}-${col}`}
                                    title={`Justify ${j}, Align ${a}`}
                                    aria-label={`Justify ${j}, Align ${a}`}
                                    onPress={() => updateFrameAutoLayout(selectedEl.id, { justify: j, align: a })}
                                    className={`h-7 w-7 rounded-md ${active ? 'bg-[#6965db] text-white' : (isDark ? 'hover:bg-[#2b2b34]' : 'hover:bg-[#e6e6ef]')}`}
                                  >
                                    <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : 'bg-current opacity-50'}`} />
                                  </AriaButton>
                                );
                              })
                            )}
                          </div>
                        </div>
                        <div className="flex flex-1 flex-col gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Flow</span>
                          <div className="grid grid-cols-3 gap-1">
                            <AriaToggle
                              isSelected={al.justify === 'space-between'}
                              onChange={() => updateFrameAutoLayout(selectedEl.id, { justify: al.justify === 'space-between' ? 'start' : 'space-between' })}
                              title="Space Between"
                              aria-label="Space Between"
                              className={`h-11 flex-col gap-0.5 rounded-xl text-[9px] font-semibold ${al.justify === 'space-between' ? activePill : hoverItem}`}
                            >
                              <IconSpace size={15} stroke={2} />
                              <span>Space</span>
                            </AriaToggle>
                            <AriaToggle
                              isSelected={al.align === 'stretch'}
                              onChange={() => updateFrameAutoLayout(selectedEl.id, { align: al.align === 'stretch' ? 'start' : 'stretch' })}
                              title="Stretch Cross Axis"
                              aria-label="Stretch Cross Axis"
                              className={`h-11 flex-col gap-0.5 rounded-xl text-[9px] font-semibold ${al.align === 'stretch' ? activePill : hoverItem}`}
                            >
                              <IconArrowsMaximize size={15} stroke={2} />
                              <span>Stretch</span>
                            </AriaToggle>
                            <AriaToggle
                              isSelected={al.sizing === 'hug'}
                              onChange={() => updateFrameAutoLayout(selectedEl.id, { sizing: al.sizing === 'hug' ? 'fixed' : 'hug' })}
                              title={al.sizing === 'hug' ? 'Sizing: Hug Contents' : 'Sizing: Fixed'}
                              aria-label={al.sizing === 'hug' ? 'Hug Contents' : 'Fixed Size'}
                              className={`h-11 flex-col gap-0.5 rounded-xl text-[9px] font-semibold ${al.sizing === 'hug' ? activePill : hoverItem}`}
                            >
                              <IconArrowsMinimize size={15} stroke={2} />
                              <span>{al.sizing === 'hug' ? 'Hug' : 'Fixed'}</span>
                            </AriaToggle>
                          </div>
                        </div>
                      </div>

                      {([
                        { label: 'Gap', val: al.gap, key: 'gap' as const },
                        { label: 'Padding', val: al.padding, key: 'padding' as const },
                      ]).map((sp) => (
                        <div key={sp.key} className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between font-semibold opacity-70">
                            <span>{sp.label}</span>
                            <div className="flex items-center gap-1">
                              <AriaButton
                                onPress={() => updateFrameAutoLayout(selectedEl.id, { [sp.key]: Math.max(0, sp.val - 4) })}
                                title={`Decrease ${sp.label.toLowerCase()}`}
                                aria-label={`Decrease ${sp.label.toLowerCase()}`}
                                className={`h-7 w-7 rounded-lg ${hoverItem}`}
                              >
                                <IconMinus size={14} stroke={2} />
                              </AriaButton>
                              <input
                                type="number"
                                min={0}
                                max={128}
                                aria-label={`${sp.label} in pixels`}
                                value={sp.val}
                                onChange={(e) => {
                                  const num = Math.max(0, Math.min(128, Number(e.target.value) || 0));
                                  updateFrameAutoLayout(selectedEl.id, { [sp.key]: num }, false);
                                }}
                                onBlur={() => store.commitHistory()}
                                className={`h-7 w-12 rounded-md border px-1 text-center font-mono text-[11px] font-semibold outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}
                              />
                              <AriaButton
                                onPress={() => updateFrameAutoLayout(selectedEl.id, { [sp.key]: Math.min(128, sp.val + 4) })}
                                title={`Increase ${sp.label.toLowerCase()}`}
                                aria-label={`Increase ${sp.label.toLowerCase()}`}
                                className={`h-7 w-7 rounded-lg ${hoverItem}`}
                              >
                                <IconPlus size={14} stroke={2} />
                              </AriaButton>
                            </div>
                          </div>
                          <div className="grid grid-cols-5 gap-1">
                            {[0, 8, 12, 16, 24].map((v) => (
                              <AriaToggle
                                key={v}
                                isSelected={sp.val === v}
                                onChange={() => updateFrameAutoLayout(selectedEl.id, { [sp.key]: v })}
                                title={`${sp.label} ${v}px`}
                                aria-label={`${sp.label} ${v}px`}
                                className={`h-7 rounded-lg font-mono text-[10px] font-semibold ${sp.val === v ? activePill : hoverItem}`}
                              >
                                {v}
                              </AriaToggle>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  <div className={`flex items-center justify-between border-t pt-2 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
                    <span className="flex items-center gap-1.5 font-semibold opacity-75">
                      <IconCrop size={14} stroke={2} />
                      <span>Clip content</span>
                    </span>
                    <AriaToggle
                      isSelected={selectedEl.clipContent ?? alOn}
                      onChange={() => {
                        const nextClip = !(selectedEl.clipContent ?? alOn);
                        store.setElements(
                          useBoardStore.getState().elements.map((el) => (el.id === selectedEl.id ? { ...el, clipContent: nextClip } : el)),
                          true,
                        );
                      }}
                      title={(selectedEl.clipContent ?? alOn) ? 'Clip content: On' : 'Clip content: Off'}
                      aria-label="Clip overflowing children"
                      className={`h-8 w-8 rounded-lg ${(selectedEl.clipContent ?? alOn) ? activePill : hoverItem}`}
                    >
                      <IconPower size={16} stroke={2} />
                    </AriaToggle>
                  </div>
                </div>
              </AriaPopover>
            );
          })()}

          {/* Child Layout */}
          {selectedEl && parentAutoFrame && (() => {
            const pos: ChildLayoutPosition = selectedEl.layoutPosition ?? 'flow';
            const alignSelf: ChildAlignSelf = selectedEl.alignSelf || 'auto';
            const fillGrow = Boolean(selectedEl.flexGrow && selectedEl.flexGrow > 0);
            return (
              <AriaPopover
                isDark={isDark}
                title="Child Layout & Position"
                aria-label="Child layout and position"
                triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${pos === 'absolute' ? activePill : hoverItem}`}
                popoverClassName="w-60 p-3"
                trigger={<IconBoxAlignTopLeft size={20} stroke={2} />}
              >
                <div className="flex flex-col gap-3 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Child Layout</span>
                    <span className="truncate text-[10px] opacity-60">{parentAutoFrame.text || 'Frame'}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Position</span>
                      <div className="grid grid-cols-2 gap-1">
                        {([
                          ['flow', 'Auto Flow', <IconLayoutRows size={17} stroke={2} />],
                          ['absolute', 'Absolute', <IconPin size={17} stroke={2} />],
                        ] as [ChildLayoutPosition, string, React.ReactNode][]).map(([m, lbl, ic]) => (
                          <AriaToggle
                            key={m}
                            isSelected={pos === m}
                            onChange={() => updateChildLayout(selectedEl.id, { layoutPosition: m })}
                            title={lbl}
                            aria-label={lbl}
                            className={`h-9 rounded-xl ${pos === m ? activePill : hoverItem}`}
                          >
                            {ic}
                          </AriaToggle>
                        ))}
                      </div>
                    </div>
                    {pos === 'flow' && (
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Sizing</span>
                        <div className="grid grid-cols-2 gap-1">
                          <AriaToggle
                            isSelected={!fillGrow}
                            onChange={() => updateChildLayout(selectedEl.id, { flexGrow: 0 })}
                            title="Fixed Size"
                            aria-label="Fixed Size"
                            className={`h-9 rounded-xl ${!fillGrow ? activePill : hoverItem}`}
                          >
                            <IconDimensions size={17} stroke={2} />
                          </AriaToggle>
                          <AriaToggle
                            isSelected={fillGrow}
                            onChange={() => updateChildLayout(selectedEl.id, { flexGrow: 1 })}
                            title="Fill Container"
                            aria-label="Fill Container"
                            className={`h-9 rounded-xl ${fillGrow ? activePill : hoverItem}`}
                          >
                            <IconArrowsMaximize size={17} stroke={2} />
                          </AriaToggle>
                        </div>
                      </div>
                    )}
                  </div>

                  {pos === 'flow' && (
                    <>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Align Self</span>
                        <div className="grid grid-cols-5 gap-1">
                          {([
                            ['auto', 'Auto', <IconWand size={16} stroke={2} />],
                            ['start', 'Start', <IconLayoutAlignTop size={16} stroke={2} />],
                            ['center', 'Middle', <IconLayoutAlignMiddle size={16} stroke={2} />],
                            ['end', 'End', <IconLayoutAlignBottom size={16} stroke={2} />],
                            ['stretch', 'Stretch', <IconArrowsVertical size={16} stroke={2} />],
                          ] as [ChildAlignSelf, string, React.ReactNode][]).map(([a, lbl, ic]) => (
                            <AriaToggle
                              key={a}
                              isSelected={alignSelf === a}
                              onChange={() => updateChildLayout(selectedEl.id, { alignSelf: a })}
                              title={lbl}
                              aria-label={lbl}
                              className={`h-9 rounded-xl ${alignSelf === a ? activePill : hoverItem}`}
                            >
                              {ic}
                            </AriaToggle>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Order & Detach</span>
                        <div className="grid grid-cols-3 gap-1.5">
                          <AriaButton
                            onPress={() => reorderSelectedChild(selectedEl.id, -1)}
                            title="Move Earlier"
                            aria-label="Move Earlier"
                            className={`h-9 rounded-xl ${hoverItem}`}
                          >
                            <IconArrowUp size={17} stroke={2} />
                          </AriaButton>
                          <AriaButton
                            onPress={() => reorderSelectedChild(selectedEl.id, 1)}
                            title="Move Later"
                            aria-label="Move Later"
                            className={`h-9 rounded-xl ${hoverItem}`}
                          >
                            <IconArrowDown size={17} stroke={2} />
                          </AriaButton>
                          <AriaButton
                            onPress={() => updateChildLayout(selectedEl.id, { detach: true })}
                            title="Detach from Frame"
                            aria-label="Detach from Frame"
                            className="h-9 rounded-xl text-rose-500 hover:bg-rose-500/10"
                          >
                            <IconLinkOff size={17} stroke={2} />
                          </AriaButton>
                        </div>
                      </div>
                    </>
                  )}

                  {pos === 'absolute' && (
                    <AriaButton
                      onPress={() => updateChildLayout(selectedEl.id, { detach: true })}
                      title="Detach from Frame"
                      aria-label="Detach from Frame"
                      className="h-9 w-full gap-1.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                    >
                      <IconLinkOff size={16} stroke={2} />
                    </AriaButton>
                  )}
                </div>
              </AriaPopover>
            );
          })()}

          {/* Dimensions & Label */}
          {canMeasure && (
            <AriaPopover
              isDark={isDark}
              title="Dimensions & Label"
              aria-label="Dimensions and label"
              triggerClassName={iconBtn}
              popoverClassName="w-64 p-3"
              trigger={<IconDimensions size={20} stroke={2} />}
            >
              <div className="flex flex-col gap-2.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold opacity-70">Dimensions</span>
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${isDark ? 'bg-[#34343f] text-slate-200' : 'bg-[#f1f1f6] text-slate-700'}`}>{selectedEl!.type.replace('wf-', '')}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                    <span className="shrink-0 font-mono text-[10px] font-bold opacity-55">X</span>
                    <input
                      aria-label="X position"
                      type="number"
                      value={Math.round(selectedEl!.x)}
                      onChange={(e) => {
                        const next = cloneElements(useBoardStore.getState().elements);
                        const el = next.find((item) => item.id === selectedEl!.id);
                        if (!el || el.locked) return;
                        el.x = Number(e.target.value) || 0;
                        syncBoundConnectors(next);
                        store.setElements(next, false);
                      }}
                      onBlur={() => store.commitHistory()}
                      className="w-full bg-transparent font-mono font-semibold outline-none"
                    />
                  </label>
                  <label className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                    <span className="shrink-0 font-mono text-[10px] font-bold opacity-55">Y</span>
                    <input
                      aria-label="Y position"
                      type="number"
                      value={Math.round(selectedEl!.y)}
                      onChange={(e) => {
                        const next = cloneElements(useBoardStore.getState().elements);
                        const el = next.find((item) => item.id === selectedEl!.id);
                        if (!el || el.locked) return;
                        el.y = Number(e.target.value) || 0;
                        syncBoundConnectors(next);
                        store.setElements(next, false);
                      }}
                      onBlur={() => store.commitHistory()}
                      className="w-full bg-transparent font-mono font-semibold outline-none"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  <label className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border px-2 py-1 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                    <IconArrowsHorizontal size={14} stroke={2} className="shrink-0 opacity-55" />
                    <input
                      aria-label="Width"
                      type="number"
                      value={Math.round(selectedEl!.w)}
                      onChange={(e) => {
                        const next = cloneElements(useBoardStore.getState().elements);
                        const el = next.find((item) => item.id === selectedEl!.id);
                        if (!el || el.locked) return;
                        const prevW = Math.max(1, el.w);
                        const newW = Math.max(20, Number(e.target.value) || 20);
                        el.w = newW;
                        if (aspectLock) el.h = Math.max(20, Math.round((el.h * newW) / prevW));
                        applyAutoLayout(next);
                        syncBoundConnectors(next);
                        store.setElements(next, false);
                      }}
                      onBlur={() => store.commitHistory()}
                      className="w-full min-w-0 bg-transparent font-mono font-semibold outline-none"
                    />
                  </label>
                  <AriaToggle
                    isSelected={aspectLock}
                    onChange={() => setAspectLock((v) => !v)}
                    title={aspectLock ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                    aria-label={aspectLock ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                    className={`h-7 w-7 shrink-0 rounded-lg ${aspectLock ? activePill : hoverItem}`}
                  >
                    {aspectLock ? <IconLink size={14} stroke={2} /> : <IconLinkOff size={14} stroke={2} />}
                  </AriaToggle>
                  <label className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border px-2 py-1 ${isDark ? 'border-[#34343f] bg-[#18181d]' : 'border-[#e6e6ef] bg-[#f7f7fb]'}`}>
                    <IconArrowsVertical size={14} stroke={2} className="shrink-0 opacity-55" />
                    <input
                      aria-label="Height"
                      type="number"
                      value={Math.round(selectedEl!.h)}
                      onChange={(e) => {
                        const next = cloneElements(useBoardStore.getState().elements);
                        const el = next.find((item) => item.id === selectedEl!.id);
                        if (!el || el.locked) return;
                        const prevH = Math.max(1, el.h);
                        const newH = Math.max(20, Number(e.target.value) || 20);
                        el.h = newH;
                        if (aspectLock) el.w = Math.max(20, Math.round((el.w * newH) / prevH));
                        applyAutoLayout(next);
                        syncBoundConnectors(next);
                        store.setElements(next, false);
                      }}
                      onBlur={() => store.commitHistory()}
                      className="w-full min-w-0 bg-transparent font-mono font-semibold outline-none"
                    />
                  </label>
                </div>
                {isEditableText(selectedEl!) && (
                  <textarea
                    rows={2}
                    placeholder="Label (use | for tabs/cols)"
                    value={selectedEl!.text || ''}
                    onChange={(e) => store.setElements(useBoardStore.getState().elements.map((el) => (el.id === selectedEl!.id ? { ...el, text: e.target.value } : el)), false)}
                    onBlur={() => store.commitHistory()}
                    style={{ fontFamily: selectedEl!.fontFamily || activeFontFamily }}
                    className={`rounded-lg border px-2.5 py-1.5 text-sm outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-white text-slate-900'}`}
                  />
                )}
              </div>
            </AriaPopover>
          )}

          <div className={`mx-1 h-6 w-px shrink-0 ${divider}`} />

          {/* Direct Element Actions: Lock, Duplicate, Bring to Front, Send to Back, Delete */}
          {(() => {
            const selSet = new Set(selectedIds);
            const selList = selectedElsForGrp;
            const allLocked = selList.length > 0 && selList.every((e) => e.locked);
            return (
              <>
                <AriaToggle
                  isSelected={allLocked}
                  onChange={() => {
                    const all = useBoardStore.getState().elements;
                    const cascade = new Set<string>(selSet);
                    for (const el of selList) {
                      if (el.type === 'frame') {
                        for (const d of getDescendantIds(all, el.id)) cascade.add(d);
                      }
                    }
                    store.setElements(all.map((e) => (cascade.has(e.id) ? { ...e, locked: !allLocked } : e)), true);
                  }}
                  title={allLocked ? 'Unlock' : 'Lock'}
                  aria-label={allLocked ? 'Unlock selected' : 'Lock selected'}
                  className={`h-10 w-10 shrink-0 rounded-xl ${allLocked ? activePill : hoverItem}`}
                >
                  {allLocked ? <IconLock size={20} stroke={2} /> : <IconLockOpen size={20} stroke={2} />}
                </AriaToggle>
                <AriaButton
                  onPress={() => {
                    const all = useBoardStore.getState().elements;
                    const res = duplicateIntoBoard(all, selList, 24);
                    store.setElements(res.elements, true);
                    store.setSelectedIds(res.topIds);
                  }}
                  title={selectedIds.length > 1 ? `Duplicate (${selectedIds.length})` : 'Duplicate (Ctrl+D)'}
                  aria-label={selectedIds.length > 1 ? `Duplicate ${selectedIds.length} selected elements` : 'Duplicate element'}
                  className={iconBtn}
                >
                  <IconCopy size={20} stroke={2} />
                </AriaButton>
                <AriaButton
                  onPress={() => {
                    const next = stepElementOrder(useBoardStore.getState().elements, selSet, 'forward');
                    store.setElements(next, true);
                  }}
                  title="Bring forward"
                  aria-label="Bring forward"
                  className={iconBtn}
                >
                  <IconChevronUp size={20} stroke={2} />
                </AriaButton>
                <AriaButton
                  onPress={() => {
                    const next = stepElementOrder(useBoardStore.getState().elements, selSet, 'backward');
                    store.setElements(next, true);
                  }}
                  title="Send backward"
                  aria-label="Send backward"
                  className={iconBtn}
                >
                  <IconChevronDown size={20} stroke={2} />
                </AriaButton>
                <AriaButton
                  onPress={() => {
                    const next = [...useBoardStore.getState().elements.filter((e) => !selSet.has(e.id)), ...selList];
                    enforceFrameZOrder(next);
                    store.setElements(next, true);
                  }}
                  title="Bring to front"
                  aria-label="Bring to front"
                  className={iconBtn}
                >
                  <IconArrowUp size={20} stroke={2} />
                </AriaButton>
                <AriaButton
                  onPress={() => {
                    const next = [...selList, ...useBoardStore.getState().elements.filter((e) => !selSet.has(e.id))];
                    enforceFrameZOrder(next);
                    store.setElements(next, true);
                  }}
                  title="Send to back"
                  aria-label="Send to back"
                  className={iconBtn}
                >
                  <IconArrowDown size={20} stroke={2} />
                </AriaButton>
              </>
            );
          })()}

          <AriaButton
            onPress={() => {
              const count = removeElements(new Set(selectedIds));
              if (count > 1) notify(`Deleted ${count} elements`);
            }}
            isDisabled={selectedElsForGrp.every((el) => el.locked)}
            title={selectedIds.length > 1 ? `Delete ${selectedIds.length} selected elements` : 'Delete element'}
            aria-label={selectedIds.length > 1 ? `Delete ${selectedIds.length} selected elements` : 'Delete element'}
            className="h-10 w-10 shrink-0 rounded-xl text-rose-500 hover:bg-rose-500/10"
          >
            <IconTrash size={20} stroke={2} />
          </AriaButton>
        </>
      )}
    </AriaToolbar>
  );
});
