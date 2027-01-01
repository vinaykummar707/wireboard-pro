import {
  IconArrowUpRight,
  IconClock,
  IconLayoutGrid,
  IconPin,
  IconSearch,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { memo, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { ICON_CATEGORIES, WIREFRAME_ICONS, type IconCategory } from '../data/icons';
import {
  createDefaultTableData,
  NOTE_PRESETS,
  STAMP_PRESETS,
  tableDataToText,
  type NotePreset,
} from '../data/notes';
import { getStickerDataUri, STICKER_CATEGORIES, type StickerCategory } from '../data/stickers';
import { buildTemplate, makeEl, STARTER_FLOWS, type StarterFlow } from '../data/templates';
import { WIREFRAME_NAMES } from '../data/wireframeNames';
import { useBoardStore } from '../store/useBoardStore';
import { WIREFRAME_THEME_OPTIONS } from '../theme/wireframeTheme';
import { HAND_FONTS, type CanvasElement, type StampKind, type WireframeDef } from '../types/canvas';
import { AriaButton, AriaSearch, AriaToggle } from './EditorUI';
import { LiveElementPreview } from './LiveElementPreview';

type FilterId =
  | 'all'
  | 'templates'
  | 'blocks'
  | 'frames'
  | 'nav'
  | 'forms'
  | 'cards'
  | 'overlays'
  | 'mid'
  | 'layouts'
  | 'notes'
  | 'stickers'
  | 'shapes'
  | 'icons';

const CANVAS_BLOCKS: { id: string; name: string; desc: string; badge: string }[] = [
  { id: 'table-basic', name: 'Interactive Table', desc: 'Editable 3×3 data grid', badge: '3×3' },
  { id: 'table-matrix', name: 'Feature Matrix', desc: 'Compare plans or specs', badge: 'Matrix' },
  { id: 'table-journey', name: 'User Journey Table', desc: 'Stages, actions & pain points', badge: 'UX' },
  { id: 'swimlane-h', name: 'Horizontal Swimlane', desc: 'Organize flows by role or stage', badge: 'Lanes' },
  { id: 'swimlane-v', name: 'Vertical Swimlane', desc: 'Sprint or phase columns', badge: 'Cols' },
  { id: 'frame-mobile', name: 'Mobile Frame', desc: 'Responsive screen container', badge: '390×844' },
  { id: 'frame-tablet', name: 'Tablet Frame', desc: 'iPad & tablet artboard', badge: '768×1024' },
  { id: 'frame-desktop', name: 'Desktop Frame', desc: 'Web app viewport container', badge: '1440×900' },
  { id: 'frame-slide', name: 'Slide Frame', desc: '16:9 presentation artboard', badge: '1280×720' },
  { id: 'pin', name: 'Annotation Pin', desc: 'Numbered spec callout marker', badge: '#1' },
  { id: 'callout', name: 'Callout Bubble', desc: 'Speech note for design critiques', badge: 'Note' },
];

const EXTRA_SHAPES: { id: string; name: string; desc: string }[] = [
  { id: 'star', name: 'Star', desc: 'Rating or highlight marker' },
  { id: 'hexagon', name: 'Hexagon', desc: 'Process or status node' },
  { id: 'parallelogram', name: 'Flow I/O', desc: 'Parallelogram input/output' },
  { id: 'divider', name: 'Divider Line', desc: 'Clean 1px layout separator' },
  { id: 'placeholder', name: 'X-Placeholder', desc: 'Wireframe media or ad slot' },
];

function buildBlockPreviewElements(blockId: string): CanvasElement[] {
  if (blockId === 'table-basic' || blockId === 'table-matrix' || blockId === 'table-journey') {
    const preset = blockId === 'table-matrix' ? 'matrix' : blockId === 'table-journey' ? 'journey' : 'basic';
    const td = createDefaultTableData(preset);
    const w = preset === 'basic' ? 420 : 540;
    const h = preset === 'basic' ? 180 : 220;
    return [
      makeEl('table', {
        x: 0,
        y: 0,
        w,
        h,
        fill: 'transparent',
        stroke: '#94a3b8',
        radius: 8,
        tableData: td,
        text: tableDataToText(td),
      }),
    ];
  }
  if (blockId === 'swimlane-h' || blockId === 'swimlane-v') {
    const orientation = blockId === 'swimlane-v' ? 'vertical' : 'horizontal';
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 520,
        h: 280,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: orientation,
        text: orientation === 'vertical' ? 'Discovery\nDesign\nBuild' : 'User\nSystem',
      }),
    ];
  }
  if (blockId.startsWith('frame-')) {
    const dims: Record<string, [number, number, string]> = {
      'frame-mobile': [220, 380, 'Mobile 1'],
      'frame-tablet': [300, 380, 'Tablet 1'],
      'frame-desktop': [460, 290, 'Desktop 1'],
      'frame-slide': [440, 250, 'Slide 1'],
    };
    const [w, h, label] = dims[blockId] ?? [320, 240, 'Frame 1'];
    return [makeEl('frame', { x: 0, y: 0, w, h, fill: 'transparent', radius: 12, text: label })];
  }
  if (blockId === 'pin') {
    return [
      makeEl('pin', {
        x: 0,
        y: 0,
        w: 28,
        h: 28,
        stroke: '#ffffff',
        fill: '#4f46e5',
        fontSize: 12,
        pinNumber: 1,
        text: 'Spec note',
      }),
    ];
  }
  return [
    makeEl('callout', {
      x: 0,
      y: 0,
      w: 220,
      h: 96,
      stroke: '#334155',
      fill: '#fef9c3',
      radius: 12,
      text: 'Callout note',
    }),
  ];
}

function buildNotePreviewElements(preset: NotePreset): CanvasElement[] {
  return [
    makeEl(preset.type, {
      x: 0,
      y: 0,
      w: preset.w,
      h: preset.h,
      fill: preset.fill,
      stroke: preset.stroke,
      radius: preset.radius,
      fontSize: preset.fontSize,
      text: preset.text,
      ...(preset.stickyVariant ? { stickyVariant: preset.stickyVariant } : {}),
      ...(preset.linkUrl ? { linkUrl: preset.linkUrl } : {}),
      ...(preset.codeLang ? { codeLang: preset.codeLang } : {}),
    }),
  ];
}

function buildShapePreviewElements(shapeId: string): CanvasElement[] {
  const w = shapeId === 'divider' ? 220 : shapeId === 'placeholder' ? 200 : 120;
  const h = shapeId === 'divider' ? 16 : shapeId === 'placeholder' ? 124 : 96;
  return [
    makeEl(shapeId, {
      x: 0,
      y: 0,
      w,
      h,
      stroke: '#334155',
      fill: shapeId === 'divider' ? 'transparent' : '#e0e7ff',
      strokeWidth: 2,
      ...(shapeId === 'placeholder' ? { text: 'Placeholder' } : {}),
    }),
  ];
}

const BLOCK_PREVIEW_MAP: Record<string, CanvasElement[]> = Object.fromEntries(
  CANVAS_BLOCKS.map((b) => [b.id, buildBlockPreviewElements(b.id)]),
);

const NOTE_PREVIEW_MAP: Record<string, CanvasElement[]> = Object.fromEntries(
  NOTE_PRESETS.map((p) => [p.id, buildNotePreviewElements(p)]),
);

const SHAPE_PREVIEW_MAP: Record<string, CanvasElement[]> = Object.fromEntries(
  EXTRA_SHAPES.map((s) => [s.id, buildShapePreviewElements(s.id)]),
);

const TEMPLATE_PREVIEW_MAP: Record<string, CanvasElement[]> = Object.fromEntries(
  STARTER_FLOWS.map((flow) => [flow.id, buildTemplate(flow.id)]),
);

interface SidebarGroup {
  heading: string;
  items: { id: FilterId; label: string; cats?: string[] }[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    heading: 'Discover',
    items: [
      { id: 'all', label: 'All Components' },
      { id: 'templates', label: 'Starter Flows' },
      { id: 'blocks', label: 'Canvas Blocks' },
    ],
  },
  {
    heading: 'Wireframes',
    items: [
      { id: 'frames', label: 'Device Frames', cats: ['frames'] },
      { id: 'nav', label: 'Navigation', cats: ['nav', 'mf-nav'] },
      { id: 'forms', label: 'Forms & Inputs', cats: ['inputs', 'mf-forms'] },
      { id: 'cards', label: 'Cards & Data', cats: ['content', 'mf-cards', 'mf-data'] },
      { id: 'overlays', label: 'Overlays & Feedback', cats: ['overlays'] },
      { id: 'mid', label: 'Mid-Fi Blocks' },
      { id: 'layouts', label: 'Page Layouts', cats: ['mf-layouts'] },
    ],
  },
  {
    heading: 'Workshop & Assets',
    items: [
      { id: 'notes', label: 'Notes & Cards' },
      { id: 'stickers', label: 'Stickers' },
      { id: 'shapes', label: 'Shapes' },
      { id: 'icons', label: 'Icons' },
    ],
  },
];

const FLAT_FILTERS = SIDEBAR_GROUPS.flatMap((g) => g.items);

const SECTIONS: { id: string; title: string; cats: string[]; mid?: boolean }[] = [
  { id: 'frames', title: 'Device Frames', cats: ['frames'] },
  { id: 'nav', title: 'Navigation', cats: ['nav'] },
  { id: 'inputs', title: 'Forms & Inputs', cats: ['inputs'] },
  { id: 'content', title: 'Cards & Data', cats: ['content'] },
  { id: 'overlays', title: 'Overlays & Feedback', cats: ['overlays'] },
  { id: 'mid', title: 'Mid-Fi Blocks', cats: ['mf-nav', 'mf-forms', 'mf-cards', 'mf-data'], mid: true },
  { id: 'layouts', title: 'Page Layouts', cats: ['mf-layouts'], mid: true },
];

const WIREFRAME_COUNT = Object.keys(WIREFRAME_NAMES).length;
const TOTAL_ASSET_COUNT =
  WIREFRAME_COUNT +
  STARTER_FLOWS.length +
  CANVAS_BLOCKS.length +
  NOTE_PRESETS.length +
  STAMP_PRESETS.length +
  EXTRA_SHAPES.length +
  WIREFRAME_ICONS.length;

interface WireframeLibraryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buttonRef: Ref<HTMLButtonElement>;
  isDark: boolean;
  activePill: string;
  hoverItem: string;
  insertWireframe: (id: string) => void;
  insertIcon: (iconId: string) => void;
  insertShape: (shapeType: string) => void;
  insertNote: (presetId: string) => void;
  insertBlock: (blockId: string) => void;
  insertStamp: (kind: StampKind) => void;
  requestTemplate: (flow: StarterFlow, returnFocus: HTMLElement | null) => void;
}

export const WireframeLibrary = memo(function WireframeLibrary({
  open, onOpenChange, buttonRef, isDark, activePill, hoverItem,
  insertWireframe, insertIcon, insertShape, insertNote, insertBlock, insertStamp, requestTemplate,
}: WireframeLibraryProps) {
  const wireframeTheme = useBoardStore((s) => s.wireframeTheme);
  const setWireframeTheme = useBoardStore((s) => s.setWireframeTheme);
  const sketchMode = useBoardStore((s) => s.sketchMode);
  const canvasFont = useBoardStore((s) => s.canvasFont);
  const activeFontFamily = useMemo(
    () => HAND_FONTS.find((f) => f.id === canvasFont)?.family,
    [canvasFont],
  );

  const [filter, setFilter] = useState<FilterId>('all');
  const [iconCat, setIconCat] = useState<IconCategory>('all');
  const [stickerCat, setStickerCat] = useState<'all' | StickerCategory>('all');
  const [query, setQuery] = useState('');
  const [pinned, setPinned] = useState(false);
  const [wireframes, setWireframes] = useState<WireframeDef[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem('wireboard-pro-lib-recents') || '[]');
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem('wireboard-pro-lib-favs') || '[]');
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12) : [];
    } catch {
      return [];
    }
  });

  const recordRecent = (id: string) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((item) => item !== id)].slice(0, 6);
      try { window.localStorage.setItem('wireboard-pro-lib-recents', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev].slice(0, 12);
      try { window.localStorage.setItem('wireboard-pro-lib-favs', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!open || wireframes || loadFailed) return;
    let active = true;
    import('../data/wireframes')
      .then((module) => { if (active) setWireframes(module.WIREFRAMES); })
      .catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [open, wireframes, loadFailed]);

  const wireframePreviewMap = useMemo(() => {
    const map = new Map<string, CanvasElement[]>();
    if (!wireframes) return map;
    for (const wf of wireframes) {
      map.set(wf.id, [
        makeEl(wf.id, {
          x: 0,
          y: 0,
          w: wf.w,
          h: wf.h,
          fill: wf.defaultFill || 'transparent',
          text: wf.text,
        }),
      ]);
    }
    return map;
  }, [wireframes]);

  const qNorm = query.trim().toLowerCase();
  const activeFilter = FLAT_FILTERS.find((item) => item.id === filter) || FLAT_FILTERS[0];

  const categoryCounts = useMemo<Record<FilterId, number>>(() => {
    const wfs = wireframes || [];
    const countCats = (cats: string[]) => wfs.filter((wf) => cats.includes(wf.cat)).length;
    return {
      all: WIREFRAME_COUNT,
      templates: STARTER_FLOWS.length,
      blocks: CANVAS_BLOCKS.length,
      frames: wfs.length ? countCats(['frames']) : 0,
      nav: wfs.length ? countCats(['nav', 'mf-nav']) : 0,
      forms: wfs.length ? countCats(['inputs', 'mf-forms']) : 0,
      cards: wfs.length ? countCats(['content', 'mf-cards', 'mf-data']) : 0,
      overlays: wfs.length ? countCats(['overlays']) : 0,
      mid: wfs.length ? wfs.filter((wf) => wf.fidelity === 'mid').length : 0,
      layouts: wfs.length ? countCats(['mf-layouts']) : 0,
      notes: NOTE_PRESETS.length,
      stickers: STAMP_PRESETS.length,
      shapes: EXTRA_SHAPES.length,
      icons: WIREFRAME_ICONS.length,
    };
  }, [wireframes]);

  const filteredIcons = useMemo(() => {
    return WIREFRAME_ICONS.filter((ic) => {
      const catOk = qNorm || iconCat === 'all' || ic.category === iconCat;
      const qOk = !qNorm
        || ic.name.toLowerCase().includes(qNorm)
        || ic.id.toLowerCase().includes(qNorm)
        || ic.category.toLowerCase().includes(qNorm)
        || ic.tags.some((t) => t.toLowerCase().includes(qNorm));
      return catOk && qOk;
    });
  }, [iconCat, qNorm]);

  const filteredBlocks = useMemo(() => {
    if (!qNorm) return CANVAS_BLOCKS;
    return CANVAS_BLOCKS.filter(
      (b) => b.name.toLowerCase().includes(qNorm) || b.desc.toLowerCase().includes(qNorm) || b.badge.toLowerCase().includes(qNorm),
    );
  }, [qNorm]);

  const filteredNotes = useMemo(() => {
    if (!qNorm) return NOTE_PRESETS;
    return NOTE_PRESETS.filter(
      (p) => p.name.toLowerCase().includes(qNorm) || p.desc.toLowerCase().includes(qNorm) || p.type.toLowerCase().includes(qNorm),
    );
  }, [qNorm]);

  const filteredStickers = useMemo(() => {
    return STAMP_PRESETS.filter((s) => {
      const catOk = qNorm || stickerCat === 'all' || s.category === stickerCat;
      const qOk = !qNorm
        || s.name.toLowerCase().includes(qNorm)
        || s.category.toLowerCase().includes(qNorm)
        || s.text.toLowerCase().includes(qNorm);
      return catOk && qOk;
    });
  }, [stickerCat, qNorm]);

  const filteredShapes = useMemo(() => {
    if (!qNorm) return EXTRA_SHAPES;
    return EXTRA_SHAPES.filter(
      (sh) => sh.name.toLowerCase().includes(qNorm) || sh.desc.toLowerCase().includes(qNorm),
    );
  }, [qNorm]);

  const filteredFlows = useMemo(() => {
    if (!qNorm) return STARTER_FLOWS;
    return STARTER_FLOWS.filter(
      (fl) => fl.title.toLowerCase().includes(qNorm) || fl.description.toLowerCase().includes(qNorm),
    );
  }, [qNorm]);

  const filtered = useMemo(() => {
    if (!wireframes) return [];
    if (!qNorm && (filter === 'templates' || filter === 'icons' || filter === 'shapes' || filter === 'notes' || filter === 'blocks' || filter === 'stickers')) {
      return [];
    }
    return wireframes.filter((wf) => {
      const isMid = wf.fidelity === 'mid';
      if (!qNorm && filter === 'mid' && !isMid) return false;
      const matchCat = qNorm || filter === 'all' || filter === 'mid' || !activeFilter.cats
        ? true
        : activeFilter.cats.includes(wf.cat);
      const matchQ = !qNorm
        || wf.name.toLowerCase().includes(qNorm)
        || wf.id.toLowerCase().includes(qNorm)
        || wf.cat.toLowerCase().includes(qNorm)
        || (isMid && 'mid-fi mid fidelity'.includes(qNorm));
      return matchCat && matchQ;
    });
  }, [wireframes, filter, qNorm, activeFilter]);

  const closeLibrary = () => onOpenChange(false);

  const selectCategory = (id: FilterId) => {
    setFilter(id);
    setQuery('');
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  const cardBase = isDark
    ? 'border-white/10 bg-[#27272e] hover:border-[#818cf8]/60 hover:bg-[#2d2d36] hover:shadow-lg hover:shadow-black/30'
    : 'border-slate-200/90 bg-white hover:border-indigo-400/70 hover:shadow-md hover:shadow-slate-900/5';

  const previewStageBase = isDark
    ? 'bg-[#17171d] border border-white/[0.07] group-hover:bg-[#1a1a22]'
    : 'bg-[#f4f6fa] border border-slate-200/75 group-hover:bg-[#eef2ff]/60';

  const renderSectionHeader = (title: string, count: number, subtitle?: string) => (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <div className="flex items-baseline gap-2.5">
        <h3 className="text-sm font-bold tracking-tight text-[var(--wb-ink)]">{title}</h3>
        {subtitle && (
          <span className="hidden text-xs text-[var(--wb-ink-muted)] sm:inline">{subtitle}</span>
        )}
      </div>
      <span className="rounded-full border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--wb-ink-muted)]">
        {count}
      </span>
    </div>
  );

  const renderWireframeCard = (wf: WireframeDef, keyPrefix = '') => {
    const isFav = favoriteIds.includes(wf.id);
    const previewEls = wireframePreviewMap.get(wf.id);
    return (
      <div
        key={`${keyPrefix}${wf.id}`}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-wireboard-wf', wf.id);
          e.dataTransfer.effectAllowed = 'copy';
          recordRecent(wf.id);
        }}
        className="group relative flex flex-col"
      >
        <button
          type="button"
          onClick={() => {
            recordRecent(wf.id);
            insertWireframe(wf.id);
            if (!pinned) closeLibrary();
          }}
          title={`${wf.name} — Click to insert`}
          aria-label={wf.name}
          className={`flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-150 ${cardBase}`}
        >
          <div className={`flex h-36 w-full items-center justify-center overflow-hidden rounded-xl transition-colors ${previewStageBase}`}>
            {previewEls && (
              <LiveElementPreview
                elements={previewEls}
                isDark={isDark}
                wireframeTheme={wireframeTheme}
                sketchMode={sketchMode}
                fontFamily={activeFontFamily}
                padding={12}
                maxScale={1.08}
                className="transition-transform duration-150 group-hover:scale-[1.03]"
              />
            )}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--wb-ink)]">
              {wf.name}
            </span>
            <span className="shrink-0 rounded-md bg-[var(--wb-surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--wb-ink-muted)]">
              {wf.fidelity === 'mid' ? 'Mid-Fi' : `${wf.w}×${wf.h}`}
            </span>
          </div>
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={isFav ? `Unpin ${wf.name}` : `Pin ${wf.name} to favorites`}
          title={isFav ? 'Remove from favorites' : 'Pin to favorites'}
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(wf.id);
          }}
          className={`absolute top-5 right-5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition ${
            isFav
              ? 'border-amber-400/40 bg-amber-500/15 text-amber-500 opacity-100'
              : 'border-transparent bg-[var(--wb-surface)]/80 text-[var(--wb-ink-muted)] opacity-0 hover:text-amber-500 group-hover:opacity-100'
          }`}
        >
          {isFav ? <IconStarFilled size={14} /> : <IconStar size={14} stroke={2} />}
        </button>
      </div>
    );
  };

  const renderTemplateCard = (flow: StarterFlow) => {
    const previewEls = TEMPLATE_PREVIEW_MAP[flow.id];
    return (
      <button
        key={flow.id}
        type="button"
        onClick={() => {
          const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          closeLibrary();
          requestTemplate(flow, opener);
        }}
        className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-150 ${cardBase}`}
      >
        <div className={`flex h-40 w-full items-center justify-center overflow-hidden rounded-xl transition-colors ${previewStageBase}`}>
          {previewEls && (
            <LiveElementPreview
              elements={previewEls}
              isDark={isDark}
              wireframeTheme={wireframeTheme}
              sketchMode={sketchMode}
              fontFamily={activeFontFamily}
              padding={10}
              maxScale={0.55}
              className="transition-transform duration-150 group-hover:scale-[1.03]"
            />
          )}
        </div>
        <div className="mt-3 flex items-start justify-between gap-2 px-0.5">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-[var(--wb-ink)]">{flow.title}</div>
            <div className="mt-0.5 truncate text-[11px] text-[var(--wb-ink-muted)]">{flow.description}</div>
          </div>
          <IconArrowUpRight
            size={16}
            stroke={2}
            className="mt-0.5 shrink-0 text-[var(--wb-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--wb-ink)]"
            aria-hidden="true"
          />
        </div>
      </button>
    );
  };

  const renderBlockCard = (block: typeof CANVAS_BLOCKS[number]) => (
    <button
      key={block.id}
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-wireboard-block', block.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => {
        insertBlock(block.id);
        if (!pinned) closeLibrary();
      }}
      title={`${block.name} — Click to insert`}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-150 ${cardBase}`}
    >
      <div className={`flex h-36 w-full items-center justify-center overflow-hidden rounded-xl transition-colors ${previewStageBase}`}>
        <LiveElementPreview
          elements={BLOCK_PREVIEW_MAP[block.id]}
          isDark={isDark}
          wireframeTheme={wireframeTheme}
          sketchMode={sketchMode}
          fontFamily={activeFontFamily}
          padding={12}
          maxScale={1.05}
          className="transition-transform duration-150 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--wb-ink)]">{block.name}</span>
        <span className="shrink-0 rounded-md bg-[var(--wb-surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--wb-ink-muted)]">
          {block.badge}
        </span>
      </div>
      <span className="mt-0.5 truncate px-0.5 text-[11px] text-[var(--wb-ink-muted)]">{block.desc}</span>
    </button>
  );

  const renderNoteCard = (preset: NotePreset) => (
    <button
      key={preset.id}
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-wireboard-note', preset.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => {
        insertNote(preset.id);
        if (!pinned) closeLibrary();
      }}
      title={`${preset.name} — Click to insert`}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-150 ${cardBase}`}
    >
      <div className={`flex h-36 w-full items-center justify-center overflow-hidden rounded-xl transition-colors ${previewStageBase}`}>
        <LiveElementPreview
          elements={NOTE_PREVIEW_MAP[preset.id]}
          isDark={isDark}
          wireframeTheme={wireframeTheme}
          sketchMode={sketchMode}
          fontFamily={activeFontFamily}
          padding={12}
          maxScale={0.95}
          className="transition-transform duration-150 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-3 px-0.5">
        <div className="truncate text-[13px] font-semibold text-[var(--wb-ink)]">{preset.name}</div>
        <div className="mt-0.5 truncate text-[11px] text-[var(--wb-ink-muted)]">{preset.desc}</div>
      </div>
    </button>
  );

  const renderStickerCard = (st: typeof STAMP_PRESETS[number]) => (
    <button
      key={st.id}
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-wireboard-stamp', st.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => {
        insertStamp(st.id);
        if (!pinned) closeLibrary();
      }}
      title={`${st.name} — Click to insert`}
      className={`group flex h-full w-full cursor-pointer flex-col items-stretch overflow-hidden rounded-2xl border p-3 text-center transition-all duration-150 ${cardBase}`}
    >
      <div className={`flex h-28 w-full items-center justify-center rounded-xl p-3 transition-colors ${previewStageBase}`}>
        <img
          src={getStickerDataUri(st.id)}
          alt={st.name}
          draggable={false}
          className="h-16 w-16 object-contain transition-transform duration-150 group-hover:scale-110"
        />
      </div>
      <span className="mt-2.5 w-full truncate px-1 text-[12px] font-semibold text-[var(--wb-ink)]">
        {st.name}
      </span>
    </button>
  );

  const renderShapeCard = (sh: typeof EXTRA_SHAPES[number]) => (
    <button
      key={sh.id}
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-wireboard-shape', sh.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => {
        insertShape(sh.id);
        if (!pinned) closeLibrary();
      }}
      className={`group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-150 ${cardBase}`}
    >
      <div className={`flex h-36 w-full items-center justify-center overflow-hidden rounded-xl transition-colors ${previewStageBase}`}>
        <LiveElementPreview
          elements={SHAPE_PREVIEW_MAP[sh.id]}
          isDark={isDark}
          wireframeTheme={wireframeTheme}
          sketchMode={sketchMode}
          fontFamily={activeFontFamily}
          padding={14}
          maxScale={1.05}
          className="transition-transform duration-150 group-hover:scale-[1.04]"
        />
      </div>
      <div className="mt-3 px-0.5">
        <div className="truncate text-[13px] font-semibold text-[var(--wb-ink)]">{sh.name}</div>
        <div className="mt-0.5 truncate text-[11px] text-[var(--wb-ink-muted)]">{sh.desc}</div>
      </div>
    </button>
  );

  const renderIconCard = (ic: typeof WIREFRAME_ICONS[number]) => (
    <button
      key={ic.id}
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-wireboard-icon', ic.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => {
        insertIcon(ic.id);
        if (!pinned) closeLibrary();
      }}
      title={`${ic.name} — Click to insert`}
      aria-label={`Insert ${ic.name} icon`}
      className={`group flex h-full w-full cursor-pointer flex-col items-stretch overflow-hidden rounded-2xl border p-2.5 text-center transition-all duration-150 ${cardBase}`}
    >
      <div className={`flex h-16 w-full items-center justify-center rounded-xl transition-colors ${previewStageBase}`}>
        <svg
          viewBox="0 0 24 24"
          className="h-7 w-7 text-[var(--wb-ink)] transition-transform duration-150 group-hover:scale-110"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {ic.paths.map((d, idx) => <path key={idx} d={d} />)}
          {ic.circles?.map(([cx, cy, r], idx) => (
            <circle key={`c${idx}`} cx={cx} cy={cy} r={r} fill={r <= 1.45 ? 'currentColor' : 'none'} />
          ))}
        </svg>
      </div>
      <span className="mt-2 w-full truncate px-0.5 text-[11px] font-medium text-[var(--wb-ink)]">
        {ic.name}
      </span>
    </button>
  );

  const hasAnyGlobalMatch =
    filtered.length > 0 ||
    filteredFlows.length > 0 ||
    filteredBlocks.length > 0 ||
    filteredNotes.length > 0 ||
    filteredStickers.length > 0 ||
    filteredShapes.length > 0 ||
    filteredIcons.length > 0;

  return (
    <>
      <AriaButton
        buttonRef={buttonRef}
        onPress={() => onOpenChange(!open)}
        title={`Wireframe Library (${TOTAL_ASSET_COUNT}) (W)`}
        aria-label="Wireframe Library (W)"
        aria-expanded={open}
        className={`relative h-10 w-10 shrink-0 rounded-xl ${open ? activePill : hoverItem}`}
      >
        <IconLayoutGrid size={20} stroke={2} aria-hidden="true" />
        <span
          className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${
            open ? 'text-white' : isDark ? 'text-slate-300/80' : 'text-slate-500/80'
          }`}
        >
          W
        </span>
      </AriaButton>

      <ModalOverlay
        isOpen={open}
        onOpenChange={onOpenChange}
        isDismissable
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[3px] sm:p-6"
      >
        <Modal
          className={`flex h-[min(85vh,860px)] w-[min(1180px,93vw)] flex-col overflow-hidden rounded-3xl border shadow-2xl outline-none ${
            isDark
              ? 'border-white/12 bg-[#1e1e24] text-[#f1f5f9]'
              : 'border-slate-200/90 bg-[#f8fafc] text-[#0f172a]'
          }`}
        >
          <Dialog aria-labelledby="wireframe-library-title" className="flex h-full min-h-0 flex-col outline-none">
            {({ close }) => (
              <>
                {/* Top Header Bar */}
                <div
                  className={`flex shrink-0 flex-wrap items-center justify-between gap-4 border-b px-6 py-4 sm:px-8 ${
                    isDark ? 'border-white/10 bg-[#23232a]' : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--wb-accent-soft)] text-[#6366f1]">
                      <IconLayoutGrid size={20} stroke={2} aria-hidden="true" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <Heading slot="title" id="wireframe-library-title" className="text-base font-bold tracking-tight">
                          Wireframe & Asset Library
                        </Heading>
                        <span className="rounded-full border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--wb-ink-muted)]">
                          {TOTAL_ASSET_COUNT} items
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--wb-ink-muted)]">
                        Live themed previews — switch Wireframe Style to preview every component before inserting.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <AriaToggle
                      isSelected={pinned}
                      onChange={setPinned}
                      title={pinned ? 'Pinned open after insertion' : 'Keep Library open after inserting'}
                      aria-label="Keep Library open after insertion"
                      className={`h-9 gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                        pinned
                          ? `${activePill} border-transparent`
                          : `border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] ${hoverItem}`
                      }`}
                    >
                      <IconPin size={15} stroke={2} aria-hidden="true" />
                      <span className="hidden sm:inline">{pinned ? 'Pinned Open' : 'Keep Open'}</span>
                    </AriaToggle>
                    <AriaButton
                      onPress={close}
                      title="Close Library (Esc)"
                      aria-label="Close Library"
                      className={`h-9 w-9 rounded-xl border border-[var(--wb-border)] ${hoverItem}`}
                    >
                      <IconX size={18} stroke={2} aria-hidden="true" />
                    </AriaButton>
                  </div>
                </div>

                {/* Search + Wireframe Style Bar */}
                <div
                  className={`flex shrink-0 flex-wrap items-center justify-between gap-4 border-b px-6 py-3.5 sm:px-8 ${
                    isDark ? 'border-white/10 bg-[#202027]' : 'border-slate-200/80 bg-white/80'
                  }`}
                >
                  <div className="w-full min-w-[240px] flex-1 sm:max-w-md [&>*]:!max-w-none">
                    <AriaSearch
                      value={query}
                      onChange={setQuery}
                      isDark={isDark}
                      placeholder="Search wireframes, templates, blocks, notes, stickers, icons…"
                      icon={<IconSearch size={15} stroke={2} className="shrink-0 opacity-55" aria-hidden="true" />}
                      clearIcon={<IconX size={14} stroke={2} aria-hidden="true" />}
                    />
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Wireframe palette theme"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--wb-ink-muted)]">
                      Wireframe Style
                    </span>
                    <div className="flex items-center gap-1 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] p-1">
                      {WIREFRAME_THEME_OPTIONS.map((opt) => {
                        const selected = wireframeTheme === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setWireframeTheme(opt.id)}
                            title={`Wireframe theme: ${opt.label}`}
                            aria-pressed={selected}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                              selected ? activePill : hoverItem
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                              style={{ backgroundColor: opt.swatch }}
                              aria-hidden="true"
                            />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Mobile Horizontal Category Strip */}
                <div
                  className={`flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-5 py-2.5 no-scrollbar md:hidden ${
                    isDark ? 'border-white/10 bg-[#202027]' : 'border-slate-200/80 bg-white'
                  }`}
                  role="group"
                  aria-label="Library categories"
                >
                  {FLAT_FILTERS.map((item) => {
                    const isAct = filter === item.id && !qNorm;
                    return (
                      <AriaButton
                        key={item.id}
                        onPress={() => selectCategory(item.id)}
                        className={`h-8 shrink-0 rounded-full px-3 text-xs font-semibold ${
                          isAct
                            ? activePill
                            : `border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] ${hoverItem}`
                        }`}
                      >
                        {item.label}
                      </AriaButton>
                    );
                  })}
                </div>

                {/* Main Two-Pane Body */}
                <div className="flex min-h-0 flex-1 overflow-hidden">
                  {/* Spacious Left Category Sidebar */}
                  <aside
                    aria-label="Library categories"
                    className={`hidden w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r px-4 py-6 md:flex ${
                      isDark ? 'border-white/10 bg-[#222229]' : 'border-slate-200/80 bg-white/70'
                    }`}
                  >
                    {SIDEBAR_GROUPS.map((group) => (
                      <div key={group.heading} className="flex flex-col gap-1">
                        <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--wb-ink-muted)]">
                          {group.heading}
                        </div>
                        {group.items.map((item) => {
                          const isAct = filter === item.id && !qNorm;
                          const count = categoryCounts[item.id];
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => selectCategory(item.id)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${
                                isAct
                                  ? `${activePill} font-semibold shadow-xs`
                                  : `text-[var(--wb-ink)] ${hoverItem}`
                              }`}
                            >
                              <span className="truncate">{item.label}</span>
                              {count > 0 && (
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                    isAct
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[var(--wb-surface-subtle)] text-[var(--wb-ink-muted)]'
                                  }`}
                                >
                                  {count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </aside>

                  {/* Spacious Right Visual Gallery */}
                  <div
                    ref={listRef}
                    data-library-gallery=""
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-7 sm:px-8"
                  >
                    {qNorm ? (
                      !hasAnyGlobalMatch ? (
                        <div className="flex h-full flex-col items-center justify-center gap-2.5 text-center opacity-65">
                          <IconSearch size={28} stroke={1.8} aria-hidden="true" />
                          <div className="text-sm font-semibold">No matching elements for “{query.trim()}”</div>
                          <p className="text-xs text-[var(--wb-ink-muted)]">
                            Try searching for buttons, forms, tables, sticky notes, stickers, or icons.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-10">
                          {filtered.length > 0 && (
                            <section>
                              {renderSectionHeader('Wireframe Components', filtered.length)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {filtered.map((wf) => renderWireframeCard(wf, 'search-'))}
                              </div>
                            </section>
                          )}

                          {filteredFlows.length > 0 && (
                            <section>
                              {renderSectionHeader('Starter Flows', filteredFlows.length)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredFlows.map((flow) => renderTemplateCard(flow))}
                              </div>
                            </section>
                          )}

                          {filteredBlocks.length > 0 && (
                            <section>
                              {renderSectionHeader('Canvas Blocks', filteredBlocks.length)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredBlocks.map((b) => renderBlockCard(b))}
                              </div>
                            </section>
                          )}

                          {filteredNotes.length > 0 && (
                            <section>
                              {renderSectionHeader('Notes & Workshop Cards', filteredNotes.length)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredNotes.map((preset) => renderNoteCard(preset))}
                              </div>
                            </section>
                          )}

                          {filteredStickers.length > 0 && (
                            <section>
                              {renderSectionHeader('Stickers', filteredStickers.length)}
                              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                                {filteredStickers.map((st) => renderStickerCard(st))}
                              </div>
                            </section>
                          )}

                          {filteredShapes.length > 0 && (
                            <section>
                              {renderSectionHeader('Shapes', filteredShapes.length)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredShapes.map((sh) => renderShapeCard(sh))}
                              </div>
                            </section>
                          )}

                          {filteredIcons.length > 0 && (
                            <section>
                              {renderSectionHeader('Icons', filteredIcons.length)}
                              <div className="grid grid-cols-3 gap-3.5 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                                {filteredIcons.map((ic) => renderIconCard(ic))}
                              </div>
                            </section>
                          )}
                        </div>
                      )
                    ) : filter === 'templates' ? (
                      <section>
                        {renderSectionHeader(
                          'Starter Flow Templates',
                          STARTER_FLOWS.length,
                          'Ready-made multi-screen layouts and workshops',
                        )}
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                          {STARTER_FLOWS.map((flow) => renderTemplateCard(flow))}
                        </div>
                      </section>
                    ) : filter === 'blocks' ? (
                      <section>
                        {renderSectionHeader(
                          'Canvas Blocks',
                          CANVAS_BLOCKS.length,
                          'Tables, swimlanes, device frames & callouts',
                        )}
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                          {CANVAS_BLOCKS.map((b) => renderBlockCard(b))}
                        </div>
                      </section>
                    ) : filter === 'notes' ? (
                      <div className="space-y-10">
                        {([
                          {
                            kind: 'sticky-variant' as const,
                            title: 'Sticky Note Styles',
                            subtitle: 'Tactile notes for quick brainstorming',
                          },
                          {
                            kind: 'note-element' as const,
                            title: 'Workshop & Handoff Cards',
                            subtitle: 'Checklists, stories, reviews, links & code',
                          },
                        ]).map((group) => {
                          const items = NOTE_PRESETS.filter((p) => p.kind === group.kind);
                          return (
                            <section key={group.kind}>
                              {renderSectionHeader(group.title, items.length, group.subtitle)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {items.map((preset) => renderNoteCard(preset))}
                              </div>
                            </section>
                          );
                        })}
                      </div>
                    ) : filter === 'stickers' ? (
                      <section>
                        {renderSectionHeader(
                          'Review & Status Stickers',
                          filteredStickers.length,
                          'Die-cut vinyl stickers for async critiques',
                        )}
                        <div className="mb-6 flex flex-wrap items-center gap-2">
                          {STICKER_CATEGORIES.map((cat) => (
                            <AriaButton
                              key={cat.id}
                              onPress={() => setStickerCat(cat.id)}
                              className={`h-8 rounded-full px-3.5 text-xs font-semibold ${
                                stickerCat === cat.id
                                  ? activePill
                                  : `border border-[var(--wb-border)] bg-[var(--wb-surface)] ${hoverItem}`
                              }`}
                            >
                              {cat.label}
                            </AriaButton>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                          {filteredStickers.map((st) => renderStickerCard(st))}
                        </div>
                      </section>
                    ) : filter === 'shapes' ? (
                      <section>
                        {renderSectionHeader(
                          'Diagram & Wireframe Shapes',
                          EXTRA_SHAPES.length,
                          'Flowchart nodes, dividers & media placeholders',
                        )}
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                          {EXTRA_SHAPES.map((sh) => renderShapeCard(sh))}
                        </div>
                      </section>
                    ) : filter === 'icons' ? (
                      <section>
                        {renderSectionHeader(
                          'Wireframe Icons',
                          filteredIcons.length,
                          'Crisp vector icons for interfaces & flows',
                        )}
                        <div className="mb-6 flex flex-wrap items-center gap-2">
                          {ICON_CATEGORIES.map((cat) => (
                            <AriaButton
                              key={cat.id}
                              onPress={() => setIconCat(cat.id)}
                              className={`h-8 rounded-full px-3.5 text-xs font-semibold ${
                                iconCat === cat.id
                                  ? activePill
                                  : `border border-[var(--wb-border)] bg-[var(--wb-surface)] ${hoverItem}`
                              }`}
                            >
                              {cat.label}
                            </AriaButton>
                          ))}
                        </div>
                        {filteredIcons.length === 0 ? (
                          <div className="py-16 text-center text-sm text-[var(--wb-ink-muted)]">
                            No matching icons in this category
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-3.5 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                            {filteredIcons.map((ic) => renderIconCard(ic))}
                          </div>
                        )}
                      </section>
                    ) : loadFailed ? (
                      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                        <span className="text-sm font-medium opacity-75">Could not load wireframe components.</span>
                        <AriaButton onPress={() => setLoadFailed(false)} className={`h-9 rounded-xl px-4 text-xs font-semibold ${activePill}`}>
                          Retry
                        </AriaButton>
                      </div>
                    ) : !wireframes ? (
                      <div className="flex h-full items-center justify-center text-sm opacity-65">
                        Loading wireframe library…
                      </div>
                    ) : filtered.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-center opacity-60">
                        <IconSearch size={26} stroke={1.8} aria-hidden="true" />
                        <span className="text-sm font-medium">No matching elements</span>
                      </div>
                    ) : filter === 'all' ? (
                      <div className="space-y-10">
                        {/* Pinned & Recently Used */}
                        {(() => {
                          const byId = new Map(wireframes.map((wf) => [wf.id, wf]));
                          const favItems = favoriteIds.map((id) => byId.get(id)).filter((wf): wf is WireframeDef => Boolean(wf));
                          const recItems = recentIds
                            .filter((id) => !favoriteIds.includes(id))
                            .map((id) => byId.get(id))
                            .filter((wf): wf is WireframeDef => Boolean(wf));
                          if (favItems.length === 0 && recItems.length === 0) return null;
                          const combined = [...favItems, ...recItems].slice(0, 6);
                          return (
                            <section aria-label="Pinned and recently used">
                              <div className="mb-4 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  {favItems.length > 0 ? (
                                    <IconStarFilled size={15} className="text-amber-500" aria-hidden="true" />
                                  ) : (
                                    <IconClock size={15} stroke={2} className="text-[var(--wb-ink-muted)]" aria-hidden="true" />
                                  )}
                                  <h3 className="text-sm font-bold tracking-tight text-[var(--wb-ink)]">
                                    {favItems.length > 0 && recItems.length > 0
                                      ? 'Pinned & Recently Used'
                                      : favItems.length > 0
                                      ? 'Pinned Favorites'
                                      : 'Recently Used'}
                                  </h3>
                                </div>
                                <span className="rounded-full border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--wb-ink-muted)]">
                                  {combined.length}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {combined.map((wf) => renderWireframeCard(wf, 'quick-'))}
                              </div>
                            </section>
                          );
                        })()}

                        {/* Featured Starter Flows */}
                        <section aria-label="Featured starter flows">
                          <div className="mb-4 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <IconSparkles size={15} stroke={2} className="text-[#6366f1]" aria-hidden="true" />
                              <h3 className="text-sm font-bold tracking-tight text-[var(--wb-ink)]">
                                Quick Starter Flows
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => selectCategory('templates')}
                              className="cursor-pointer text-xs font-semibold text-[#6366f1] hover:underline"
                            >
                              View all {STARTER_FLOWS.length}
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {STARTER_FLOWS.slice(0, 6).map((flow) => renderTemplateCard(flow))}
                          </div>
                        </section>

                        {/* Wireframe Component Sections */}
                        {SECTIONS.map((sec) => {
                          const items = filtered.filter((wf) =>
                            sec.mid
                              ? wf.fidelity === 'mid' && sec.cats.includes(wf.cat)
                              : wf.fidelity !== 'mid' && sec.cats.includes(wf.cat),
                          );
                          if (!items.length) return null;
                          return (
                            <section key={sec.id}>
                              {renderSectionHeader(sec.title, items.length)}
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {items.map((wf) => renderWireframeCard(wf))}
                              </div>
                            </section>
                          );
                        })}
                      </div>
                    ) : (
                      <section>
                        {renderSectionHeader(activeFilter.label, filtered.length)}
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                          {filtered.map((wf) => renderWireframeCard(wf))}
                        </div>
                      </section>
                    )}
                  </div>
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
});
