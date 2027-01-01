import {
  IconArrowUpRight,
  IconLayoutGrid,
  IconPin,
  IconClock,
  IconSearch,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { memo, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { STARTER_FLOWS, type StarterFlow } from '../data/templates';
import { WIREFRAME_NAMES } from '../data/wireframeNames';
import { ICON_CATEGORIES, WIREFRAME_ICONS, type IconCategory } from '../data/icons';
import { NOTE_PRESETS } from '../data/notes';
import type { WireframeDef } from '../types/canvas';
import { AriaButton, AriaPopover, AriaSearch, AriaToggle } from './EditorUI';

type FilterId = 'all' | 'notes' | 'icons' | 'shapes' | 'templates' | 'frames' | 'nav' | 'forms' | 'cards' | 'overlays' | 'mid';

const EXTRA_SHAPES: { id: string; name: string; desc: string; svg: string }[] = [
  {
    id: 'star', name: 'Star', desc: 'Rating or highlight',
    svg: '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2"><polygon points="32,5 38,19 53,20 41,30 45,44 32,36 19,44 23,30 11,20 26,19"/></svg>',
  },
  {
    id: 'hexagon', name: 'Hexagon', desc: 'Process or status node',
    svg: '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2"><polygon points="18,8 46,8 56,24 46,40 18,40 8,24"/></svg>',
  },
  {
    id: 'parallelogram', name: 'Flow I/O', desc: 'Parallelogram input/output',
    svg: '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2"><polygon points="18,10 56,10 46,38 8,38"/></svg>',
  },
  {
    id: 'divider', name: 'Divider Line', desc: 'Clean 1px separator',
    svg: '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2"><line x1="6" y1="24" x2="58" y2="24" stroke-linecap="round"/></svg>',
  },
  {
    id: 'placeholder', name: 'X-Placeholder', desc: 'Wireframe media/ad slot',
    svg: '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="8" y="8" width="48" height="32" rx="4"/><line x1="9" y1="9" x2="55" y2="39" opacity="0.45"/><line x1="55" y1="9" x2="9" y2="39" opacity="0.45"/></svg>',
  },
];

const FILTERS: { id: FilterId; label: string; cats?: string[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes' },
  { id: 'icons', label: 'Icons' },
  { id: 'shapes', label: 'Shapes' },
  { id: 'templates', label: 'Starter Flows' },
  { id: 'frames', label: 'Frames', cats: ['frames'] },
  { id: 'nav', label: 'Nav', cats: ['nav', 'mf-nav'] },
  { id: 'forms', label: 'Forms', cats: ['inputs', 'mf-forms'] },
  { id: 'cards', label: 'Cards', cats: ['content', 'mf-cards', 'mf-data'] },
  { id: 'overlays', label: 'Overlays', cats: ['overlays', 'mf-layouts'] },
  { id: 'mid', label: 'Mid-Fi' },
];

const SECTIONS: { id: string; title: string; cats: string[]; mid?: boolean }[] = [
  { id: 'frames', title: 'Device Frames', cats: ['frames'] },
  { id: 'nav', title: 'Navigation', cats: ['nav'] },
  { id: 'inputs', title: 'Forms & Inputs', cats: ['inputs'] },
  { id: 'content', title: 'Cards & Data', cats: ['content'] },
  { id: 'overlays', title: 'Overlays & Feedback', cats: ['overlays'] },
  { id: 'mid', title: 'Mid-Fi Blocks', cats: ['mf-nav', 'mf-forms', 'mf-cards', 'mf-data', 'mf-layouts'], mid: true },
];

const WIREFRAME_COUNT = Object.keys(WIREFRAME_NAMES).length;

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
  requestTemplate: (flow: StarterFlow, returnFocus: HTMLElement | null) => void;
}

export const WireframeLibrary = memo(function WireframeLibrary({
  open, onOpenChange, buttonRef, isDark, activePill, hoverItem, insertWireframe, insertIcon, insertShape, insertNote, requestTemplate,
}: WireframeLibraryProps) {
  const [filter, setFilter] = useState<FilterId>('all');
  const [iconCat, setIconCat] = useState<IconCategory>('all');
  const [query, setQuery] = useState('');
  const [pinned, setPinned] = useState(false);
  const [wireframes, setWireframes] = useState<WireframeDef[] | null>(null);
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
  const [loadFailed, setLoadFailed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || wireframes || loadFailed) return;
    let active = true;
    import('../data/wireframes')
      .then((module) => { if (active) setWireframes(module.WIREFRAMES); })
      .catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [open, wireframes, loadFailed]);

  const qNorm = query.trim().toLowerCase();
  const activeFilter = FILTERS.find((item) => item.id === filter) || FILTERS[0];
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

  const filtered = useMemo(() => {
    if (!wireframes || ((filter === 'templates' || filter === 'icons' || filter === 'shapes' || filter === 'notes') && !qNorm)) return [];
    return wireframes.filter((wf) => {
      const isMid = wf.fidelity === 'mid';
      if (filter === 'mid' && !isMid) return false;
      const matchCat = qNorm || filter === 'all' || filter === 'mid' || !activeFilter.cats
        ? true
        : activeFilter.cats.includes(wf.cat);
      const matchQ = !qNorm
        || wf.name.toLowerCase().includes(qNorm)
        || wf.cat.toLowerCase().includes(qNorm)
        || (isMid && 'mid-fi mid fidelity'.includes(qNorm));
      return matchCat && matchQ;
    });
  }, [wireframes, filter, qNorm, activeFilter]);

  const renderCard = (wf: WireframeDef, keyPrefix = '') => {
    const isFav = favoriteIds.includes(wf.id);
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
        <AriaButton
          onPress={() => {
            recordRecent(wf.id);
            insertWireframe(wf.id);
            if (!pinned) closeLibrary();
          }}
          title={`${wf.name} — Click to insert or drag onto canvas`}
          aria-label={wf.name}
          className="h-auto w-full flex-col items-stretch gap-1.5 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface)] p-2 text-left text-[var(--wb-ink)] transition hover:border-[var(--wb-border-strong)] hover:shadow-[var(--wb-shadow-pill)]"
        >
          <div className={`flex h-14 w-full items-center justify-center rounded-lg bg-[var(--wb-surface-subtle)] px-2.5 py-1.5 transition group-hover:bg-[var(--wb-accent-soft)] ${isDark ? 'wb-dark-thumb' : ''}`}>
            <svg
              viewBox="0 0 60 44"
              className="h-full w-full"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              dangerouslySetInnerHTML={{ __html: wf.svg }}
              aria-hidden="true"
            />
          </div>
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <span className="min-w-0 flex-1 truncate text-[11px] font-semibold leading-tight">{wf.name}</span>
            <span className="shrink-0 rounded-md bg-[var(--wb-surface-subtle)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--wb-ink-muted)]">
              {wf.fidelity === 'mid' ? 'Mid-Fi' : `${wf.w}×${wf.h}`}
            </span>
          </div>
        </AriaButton>
        <button
          type="button"
          tabIndex={-1}
          aria-label={isFav ? `Unpin ${wf.name}` : `Pin ${wf.name} to favorites`}
          title={isFav ? 'Remove from favorites' : 'Pin to favorites'}
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(wf.id);
          }}
          className={`absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-md transition ${
            isFav
              ? 'text-amber-500 opacity-100'
              : 'opacity-0 text-[var(--wb-ink-muted)] hover:text-amber-500 group-hover:opacity-100'
          }`}
        >
          {isFav ? <IconStarFilled size={13} /> : <IconStar size={13} stroke={2} />}
        </button>
      </div>
    );
  };

  const closeLibrary = () => onOpenChange(false);

  return (
    <AriaPopover
      isDark={isDark}
      isOpen={open}
      onOpenChange={onOpenChange}
      buttonRef={buttonRef}
      placement="bottom end"
      offset={14}
      headingId="wireframe-library-title"
      title={`Wireframe Library (${WIREFRAME_COUNT}) (W)`}
      aria-label="Wireframe Library (W)"
      triggerClassName={`relative h-10 w-10 shrink-0 rounded-xl ${open ? activePill : hoverItem}`}
      popoverClassName="overflow-hidden !p-0"
      trigger={
        <>
          <IconLayoutGrid size={20} stroke={2} aria-hidden="true" />
          <span className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${open ? 'text-white' : isDark ? 'text-slate-300/80' : 'text-slate-500/80'}`}>W</span>
        </>
      }
    >
      {(close) => (
        <div className="flex h-[min(560px,calc(100vh-140px))] w-[min(460px,calc(100vw-32px))] min-h-0 flex-col overflow-hidden">
          {/* Top Header + Search + Filter Chips */}
          <div className="flex shrink-0 flex-col gap-2 border-b border-[var(--wb-border)] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 id="wireframe-library-title" className="text-sm font-bold tracking-tight">Library</h2>
                <span className="rounded-full border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--wb-ink-muted)]">
                  {WIREFRAME_COUNT}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <AriaToggle
                  isSelected={pinned}
                  onChange={setPinned}
                  title={pinned ? 'Pinned open after insertion' : 'Keep Library open after insertion'}
                  aria-label="Keep Library open after insertion"
                  className={`h-8 w-8 rounded-lg ${pinned ? activePill : hoverItem}`}
                >
                  <IconPin size={15} stroke={2} aria-hidden="true" />
                </AriaToggle>
                <AriaButton
                  onPress={close}
                  title="Close Library"
                  aria-label="Close Library"
                  className={`h-8 w-8 rounded-lg ${hoverItem}`}
                >
                  <IconX size={16} stroke={2} aria-hidden="true" />
                </AriaButton>
              </div>
            </div>

            <div className="flex w-full [&>*]:!max-w-none">
              <AriaSearch
                value={query}
                onChange={setQuery}
                isDark={isDark}
                placeholder="Search components, icons, shapes…"
                icon={<IconSearch size={14} stroke={2} className="shrink-0 opacity-50" aria-hidden="true" />}
                clearIcon={<IconX size={13} stroke={2} aria-hidden="true" />}
              />
            </div>

            <div className="relative">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pr-6 pt-0.5" role="group" aria-label="Library filters">
              {FILTERS.map((item) => {
                const isAct = filter === item.id && !qNorm;
                return (
                  <AriaButton
                    key={item.id}
                    onPress={() => {
                      setFilter(item.id);
                      setQuery('');
                      if (listRef.current) listRef.current.scrollTop = 0;
                    }}
                    className={`h-7 shrink-0 rounded-full px-2.5 text-[11px] font-semibold ${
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
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 right-0 bottom-0 w-8 bg-gradient-to-l ${
                  isDark ? 'from-[#232329] to-transparent' : 'from-white to-transparent'
                }`}
              />
            </div>
          </div>

          {/* Scrollable Visual Gallery */}
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5">
            {filter === 'notes' && !qNorm ? (
              <div className="flex flex-col gap-4">
                {([
                  { kind: 'sticky-variant' as const, title: 'Sticky Note Styles' },
                  { kind: 'note-element' as const, title: 'Sticky & Workshop Cards' },
                ]).map((group) => {
                  const items = NOTE_PRESETS.filter((p) => p.kind === group.kind);
                  return (
                    <section key={group.kind} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wb-ink-muted)]">{group.title}</span>
                        <span className="font-mono text-[10px] font-semibold text-[var(--wb-ink-muted)]">{items.length}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {items.map((preset) => (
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
                              if (!pinned) close();
                            }}
                            title={`${preset.name} — Click to insert or drag onto canvas`}
                            className={`flex flex-col items-stretch gap-1.5 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] p-2.5 text-left transition hover:border-[#6965db]/60 ${hoverItem}`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="h-6 w-6 shrink-0 rounded-md border border-black/15 shadow-xs"
                                style={{ backgroundColor: preset.fill }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[11px] font-semibold leading-tight">{preset.name}</div>
                                <div className="truncate text-[10px] text-[var(--wb-ink-muted)]">{preset.desc}</div>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : filter === 'icons' ? (
              <div className="flex flex-col gap-3">
                {!qNorm && (
                  <div className="flex flex-wrap items-center gap-1">
                    {ICON_CATEGORIES.map((cat) => (
                      <AriaButton
                        key={cat.id}
                        onPress={() => setIconCat(cat.id)}
                        className={`h-6 rounded-full px-2 text-[10px] font-semibold ${
                          iconCat === cat.id
                            ? activePill
                            : `border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] ${hoverItem}`
                        }`}
                      >
                        {cat.label}
                      </AriaButton>
                    ))}
                  </div>
                )}
                {filteredIcons.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--wb-ink-muted)]">No matching icons</div>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5">
                    {filteredIcons.map((ic) => (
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
                          if (!pinned) close();
                        }}
                        title={`${ic.name} (click or drag)`}
                        aria-label={`Insert ${ic.name} icon`}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] p-2 transition hover:border-[#6965db]/60 ${hoverItem}`}
                      >
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          {ic.paths.map((d, idx) => <path key={idx} d={d} />)}
                          {ic.circles?.map(([cx, cy, r], idx) => (
                            <circle key={`c${idx}`} cx={cx} cy={cy} r={r} fill={r <= 1.45 ? 'currentColor' : 'none'} />
                          ))}
                        </svg>
                        <span className="w-full truncate text-center text-[9px] font-medium opacity-75">{ic.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : filter === 'shapes' && !qNorm ? (
              <div className="grid grid-cols-2 gap-2.5">
                {EXTRA_SHAPES.map((sh) => (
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
                      if (!pinned) close();
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] p-3 text-center transition hover:border-[#6965db]/60 ${hoverItem}`}
                  >
                    <div className="h-11 w-16 opacity-85" dangerouslySetInnerHTML={{ __html: sh.svg }} />
                    <div className="text-[11px] font-semibold">{sh.name}</div>
                    <div className="text-[10px] text-[var(--wb-ink-muted)]">{sh.desc}</div>
                  </button>
                ))}
              </div>
            ) : filter === 'templates' && !qNorm ? (
              <div className="grid grid-cols-1 gap-2">
                {STARTER_FLOWS.map((flow) => (
                  <AriaButton
                    key={flow.id}
                    onPress={() => {
                      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                      close();
                      requestTemplate(flow, opener);
                    }}
                    className="h-auto w-full items-center justify-between gap-3 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] p-3 text-left text-[var(--wb-ink)] hover:border-[var(--wb-border-strong)] hover:bg-[var(--wb-surface-hover)] hover:shadow-[var(--wb-shadow-pill)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">{flow.title}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--wb-ink-muted)]">{flow.description}</div>
                    </div>
                    <IconArrowUpRight size={16} stroke={2} className="shrink-0 opacity-65" aria-hidden="true" />
                  </AriaButton>
                ))}
              </div>
            ) : loadFailed ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <span className="text-xs font-medium opacity-75">Could not load wireframe components.</span>
                <AriaButton onPress={() => setLoadFailed(false)} className={`h-8 rounded-xl px-3 text-xs font-semibold ${activePill}`}>
                  Retry
                </AriaButton>
              </div>
            ) : !wireframes ? (
              <div className="flex h-full items-center justify-center text-xs opacity-65">Loading components…</div>
            ) : filtered.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center opacity-60">
                <IconSearch size={20} stroke={2} aria-hidden="true" />
                <span className="text-xs font-medium">No matching elements</span>
              </div>
            ) : filter === 'all' && !qNorm ? (
              <div className="flex flex-col gap-4">
                {/* Pinned & Recently Used Strip */}
                {(() => {
                  const byId = new Map(wireframes.map((wf) => [wf.id, wf]));
                  const favItems = favoriteIds.map((id) => byId.get(id)).filter((wf): wf is WireframeDef => Boolean(wf));
                  const recItems = recentIds
                    .filter((id) => !favoriteIds.includes(id))
                    .map((id) => byId.get(id))
                    .filter((wf): wf is WireframeDef => Boolean(wf));
                  if (favItems.length === 0 && recItems.length === 0) return null;
                  return (
                    <section aria-label="Pinned and recently used" className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--wb-ink-muted)]">
                          {favItems.length > 0 ? <IconStarFilled size={11} className="text-amber-500" aria-hidden="true" /> : <IconClock size={12} stroke={2} aria-hidden="true" />}
                          {favItems.length > 0 && recItems.length > 0 ? 'Pinned & Recent' : favItems.length > 0 ? 'Pinned Favorites' : 'Recently Used'}
                        </span>
                        <span className="text-[10px] text-[var(--wb-ink-muted)]">Drag onto canvas</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {[...favItems, ...recItems].slice(0, 6).map((wf) => renderCard(wf, 'quick-'))}
                      </div>
                    </section>
                  );
                })()}
                {/* Featured Starter Flows Strip */}
                <section aria-label="Featured starter flows" className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--wb-ink-muted)]">
                      <IconSparkles size={12} stroke={2} aria-hidden="true" />
                      Quick Starter Flows
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {STARTER_FLOWS.map((flow) => (
                      <AriaButton
                        key={flow.id}
                        onPress={() => {
                          const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                          close();
                          requestTemplate(flow, opener);
                        }}
                        className="h-auto w-full items-center justify-between gap-2 rounded-xl border border-[var(--wb-border)] bg-[var(--wb-surface-subtle)] px-2.5 py-2 text-left text-[var(--wb-ink)] hover:border-[var(--wb-border-strong)] hover:bg-[var(--wb-surface-hover)]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-bold">{flow.title}</div>
                          <div className="truncate text-[10px] text-[var(--wb-ink-muted)]">{flow.description}</div>
                        </div>
                        <IconArrowUpRight size={14} stroke={2} className="shrink-0 opacity-60" aria-hidden="true" />
                      </AriaButton>
                    ))}
                  </div>
                </section>

                {/* Component Sections */}
                {SECTIONS.map((sec) => {
                  const items = filtered.filter((wf) => sec.mid ? wf.fidelity === 'mid' : wf.fidelity !== 'mid' && sec.cats.includes(wf.cat));
                  if (!items.length) return null;
                  return (
                    <section key={sec.id} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wb-ink-muted)]">{sec.title}</span>
                        <span className="font-mono text-[10px] font-semibold text-[var(--wb-ink-muted)]">{items.length}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {items.map((wf) => renderCard(wf))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {filtered.map((wf) => renderCard(wf))}
              </div>
            )}
          </div>
        </div>
      )}
    </AriaPopover>
  );
});
