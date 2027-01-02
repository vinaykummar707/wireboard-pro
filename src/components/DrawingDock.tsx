import {
  IconArrowUpRight,
  IconArrowWaveRightUp,
  IconCheck,
  IconCircle,
  IconDiamond,
  IconEraser,
  IconFrame,
  IconHandStop,
  IconHighlight,
  IconLayoutList,
  IconLink,
  IconMapPin,
  IconMessage,
  IconNote,
  IconPencil,
  IconPhoto,
  IconPlayerPlay,
  IconPointer,
  IconSlash,
  IconSparkles,
  IconSquare,
  IconSticker,
  IconTable,
  IconTriangle,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import React, { memo, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Dialog, Popover } from 'react-aria-components';
import { useBoardStore } from '../store/useBoardStore';
import type { StarterFlow } from '../data/templates';
import { NOTE_PRESETS, STAMP_PRESETS, STICKY_VARIANTS } from '../data/notes';
import { getStickerDataUri, STICKER_CATEGORIES, type StickerCategory } from '../data/stickers';
import type { StampKind, StickyVariant, ToolType } from '../types/canvas';
import { AriaPopover, AriaToggle, AriaToolbar } from './EditorUI';
import { WireframeLibrary } from './WireframeLibrary';

interface ToolDef {
  id: ToolType;
  icon: React.ReactNode;
  label: string;
  shortLabel?: string;
  keyHint?: string;
  dividerAfter?: boolean;
}

type DockEntry =
  | { kind: 'single'; tool: ToolDef }
  | { kind: 'group'; id: string; groupLabel: string; tools: ToolDef[]; dividerAfter?: boolean };

const DOCK_ENTRIES: DockEntry[] = [
  // Navigation & Selection
  { kind: 'single', tool: { id: 'select', icon: <IconPointer size={20} stroke={2} aria-hidden="true" />, label: 'Select (1)', keyHint: '1' } },
  { kind: 'single', tool: { id: 'hand', icon: <IconHandStop size={20} stroke={2} aria-hidden="true" />, label: 'Pan (2)', keyHint: '2', dividerAfter: true } },
  // Freehand & Erase
  {
    kind: 'group',
    id: 'ink',
    groupLabel: 'Freehand drawing tools',
    tools: [
      { id: 'pen', icon: <IconPencil size={20} stroke={2} aria-hidden="true" />, label: 'Pen (3)', shortLabel: 'Pen', keyHint: '3' },
      { id: 'pen-arrow', icon: <IconArrowWaveRightUp size={20} stroke={2} aria-hidden="true" />, label: 'Freehand Pen Arrow (Shift+P)', shortLabel: 'Pen Arrow', keyHint: '⇧P' },
      { id: 'highlighter', icon: <IconHighlight size={20} stroke={2} aria-hidden="true" />, label: 'Highlighter (M)', shortLabel: 'Highlighter', keyHint: 'M' },
    ],
  },
  { kind: 'single', tool: { id: 'eraser', icon: <IconEraser size={20} stroke={2} aria-hidden="true" />, label: 'Eraser (E)', keyHint: 'E', dividerAfter: true } },
  // Shapes & Connectors
  {
    kind: 'group',
    id: 'shapes',
    groupLabel: 'Shape tools',
    tools: [
      { id: 'rect', icon: <IconSquare size={20} stroke={2} aria-hidden="true" />, label: 'Rectangle (4)', shortLabel: 'Rectangle', keyHint: '4' },
      { id: 'ellipse', icon: <IconCircle size={20} stroke={2} aria-hidden="true" />, label: 'Ellipse (5)', shortLabel: 'Ellipse', keyHint: '5' },
      { id: 'diamond', icon: <IconDiamond size={20} stroke={2} aria-hidden="true" />, label: 'Diamond (6)', shortLabel: 'Diamond', keyHint: '6' },
      { id: 'triangle', icon: <IconTriangle size={20} stroke={2} aria-hidden="true" />, label: 'Triangle (Y)', shortLabel: 'Triangle', keyHint: 'Y' },
      { id: 'callout', icon: <IconMessage size={20} stroke={2} aria-hidden="true" />, label: 'Callout (C)', shortLabel: 'Callout', keyHint: 'C' },
    ],
  },
  {
    kind: 'group',
    id: 'connectors',
    groupLabel: 'Connector tools',
    dividerAfter: true,
    tools: [
      { id: 'arrow', icon: <IconArrowUpRight size={20} stroke={2} aria-hidden="true" />, label: 'Arrow (7)', shortLabel: 'Arrow', keyHint: '7' },
      { id: 'line', icon: <IconSlash size={20} stroke={2} aria-hidden="true" />, label: 'Line (L)', shortLabel: 'Line', keyHint: 'L' },
    ],
  },
  // Text, Notes & Stickers
  { kind: 'single', tool: { id: 'text', icon: <IconTypography size={20} stroke={2} aria-hidden="true" />, label: 'Text (8)', keyHint: '8' } },
  { kind: 'single', tool: { id: 'sticky', icon: <IconNote size={20} stroke={2} aria-hidden="true" />, label: 'Sticky Notes & Cards (9)', keyHint: '9' } },
  // Containers, Annotations, Media & Presentation
  {
    kind: 'group',
    id: 'containers',
    groupLabel: 'Frames, tables, and pins',
    tools: [
      { id: 'frame', icon: <IconFrame size={20} stroke={2} aria-hidden="true" />, label: 'Frame / Screen (F)', shortLabel: 'Frame / Screen', keyHint: 'F' },
      { id: 'swimlane', icon: <IconLayoutList size={20} stroke={2} aria-hidden="true" />, label: 'Swimlane / Section Backdrop (S)', shortLabel: 'Swimlane', keyHint: 'S' },
      { id: 'table', icon: <IconTable size={20} stroke={2} aria-hidden="true" />, label: 'Interactive Table / Matrix (G)', shortLabel: 'Table / Matrix', keyHint: 'G' },
      { id: 'pin', icon: <IconMapPin size={20} stroke={2} aria-hidden="true" />, label: 'Annotation Pin (N)', shortLabel: 'Annotation Pin', keyHint: 'N' },
    ],
  },
  { kind: 'single', tool: { id: 'image', icon: <IconPhoto size={20} stroke={2} aria-hidden="true" />, label: 'Media: Images & Embeds (I)', keyHint: 'I' } },
  { kind: 'single', tool: { id: 'laser', icon: <IconSparkles size={20} stroke={2} aria-hidden="true" />, label: 'Laser Pointer (K)', keyHint: 'K', dividerAfter: true } },
];

interface ToolGroupButtonProps {
  groupLabel: string;
  tools: ToolDef[];
  currentTool: ToolType;
  setTool: (tool: ToolType) => void;
  isDark: boolean;
  activePill: string;
  hoverItem: string;
}

function ToolGroupButton({
  groupLabel,
  tools,
  currentTool,
  setTool,
  isDark,
  activePill,
  hoverItem,
}: ToolGroupButtonProps) {
  const [lastId, setLastId] = useState<ToolType>(tools[0].id);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const activeInGroup = tools.find((t) => t.id === currentTool);
  const isGroupActive = Boolean(activeInGroup);

  useEffect(() => {
    if (activeInGroup && activeInGroup.id !== lastId) {
      setLastId(activeInGroup.id);
    }
  }, [activeInGroup, lastId]);

  const displayTool = activeInGroup ?? tools.find((t) => t.id === lastId) ?? tools[0];

  return (
    <div
      className="relative inline-flex"
      onContextMenu={(e) => {
        e.preventDefault();
        setOpen((v) => !v);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' && !open) {
          e.preventDefault();
          setOpen(true);
        }
      }}
    >
      <AriaToggle
        buttonRef={triggerRef}
        isSelected={isGroupActive}
        onPress={() => {
          if (isGroupActive) {
            setOpen((v) => !v);
          } else {
            setTool(displayTool.id);
          }
        }}
        title={displayTool.label}
        aria-label={displayTool.label}
        className={`relative h-10 w-10 shrink-0 rounded-xl ${isGroupActive ? activePill : hoverItem}`}
      >
        {displayTool.icon}
        {displayTool.keyHint && (
          <span className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${isGroupActive ? 'text-white' : isDark ? 'text-slate-300/80' : 'text-slate-500/80'}`}>
            {displayTool.keyHint}
          </span>
        )}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 right-1.5 h-0 w-0 border-t-[4px] border-l-[4px] border-l-transparent ${
            isGroupActive ? 'border-t-white/85' : isDark ? 'border-t-slate-400/75' : 'border-t-slate-500/65'
          }`}
        />
      </AriaToggle>

      <Popover
        triggerRef={triggerRef}
        isOpen={open}
        onOpenChange={setOpen}
        isNonModal
        placement="bottom"
        offset={10}
        containerPadding={12}
        className={`z-50 min-w-[186px] select-none rounded-2xl border p-1.5 shadow-xl outline-none ${
          isDark
            ? 'border-[#34343f] bg-[#232329] text-[#e3e3ea]'
            : 'border-[#e6e6ef] bg-white text-[#1b1b1f]'
        }`}
      >
        <Dialog aria-label={groupLabel} className="outline-none">
          <div className="flex flex-col gap-0.5" role="group" aria-label={groupLabel}>
            {tools.map((opt) => {
              const selected = currentTool === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLastId(opt.id);
                    setTool(opt.id);
                    setOpen(false);
                  }}
                  aria-label={opt.label}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-[#6965db] ${
                    selected ? activePill : hoverItem
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center">{opt.icon}</span>
                    <span>{opt.shortLabel ?? opt.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {opt.keyHint && (
                      <kbd
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          selected
                            ? 'bg-white/20 text-white'
                            : isDark
                              ? 'bg-white/10 text-slate-300'
                              : 'bg-black/5 text-slate-600'
                        }`}
                      >
                        {opt.keyHint}
                      </kbd>
                    )}
                    {selected && <IconCheck size={14} stroke={2.4} aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </Dialog>
      </Popover>
    </div>
  );
}

interface DrawingDockProps {
  isDark: boolean;
  island: string;
  activePill: string;
  hoverItem: string;
  divider: string;
  libraryOpen: boolean;
  libraryRef: Ref<HTMLButtonElement>;
  onLibraryOpenChange: (open: boolean) => void;
  insertWireframe: (id: string) => void;
  insertIcon: (iconId: string) => void;
  insertShape: (shapeType: string) => void;
  insertNote: (presetId: string) => void;
  insertBlock: (blockId: string) => void;
  insertStickyVariant: (variant: StickyVariant) => void;
  insertStamp: (kind: StampKind) => void;
  requestTemplate: (flow: StarterFlow, returnFocus: HTMLElement | null) => void;
  uploadImage: () => void;
  insertImageFromUrl: (url: string) => Promise<void> | void;
  insertEmbedFromUrl: (url: string) => void;
  insertMediaAsset: (asset: { src: string; assetId?: string; name?: string; naturalWidth?: number; naturalHeight?: number }) => void;
}

function StickyVariantPreview({ variant, fill, isDark }: { variant: StickyVariant; fill: string; isDark: boolean }) {
  const cardBg = isDark ? '#2a2a33' : '#ffffff';
  const lineInk = variant === 'minimal' || variant === 'outline'
    ? (isDark ? 'rgba(226,232,240,0.45)' : 'rgba(51,65,85,0.35)')
    : 'rgba(30,41,59,0.32)';

  if (variant === 'classic') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-[0_2px_3px_rgba(15,23,42,0.16)]" aria-hidden="true">
        <path d="M10 6h44a3 3 0 0 1 3 3v24l-11 11H10a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z" fill={fill} />
        <path d="M46 44V35a2 2 0 0 1 2-2h9L46 44Z" fill="rgba(15,23,42,0.16)" />
        <rect x="14" y="15" width="28" height="3" rx="1.5" fill={lineInk} />
        <rect x="14" y="22" width="34" height="2.5" rx="1.25" fill={lineInk} opacity="0.7" />
        <rect x="14" y="28" width="22" height="2.5" rx="1.25" fill={lineInk} opacity="0.55" />
      </svg>
    );
  }
  if (variant === 'taped') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-[0_2px_3px_rgba(15,23,42,0.15)]" aria-hidden="true">
        <rect x="8" y="9" width="48" height="35" rx="2" fill={fill} />
        <rect x="21" y="4" width="22" height="9" rx="1.5" fill="rgba(255,255,255,0.72)" stroke="rgba(15,23,42,0.12)" strokeWidth="0.8" transform="rotate(-3 32 8.5)" />
        <rect x="15" y="19" width="28" height="3" rx="1.5" fill={lineInk} />
        <rect x="15" y="26" width="34" height="2.5" rx="1.25" fill={lineInk} opacity="0.7" />
        <rect x="15" y="32" width="20" height="2.5" rx="1.25" fill={lineInk} opacity="0.55" />
      </svg>
    );
  }
  if (variant === 'pinned') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-[0_2px_3px_rgba(15,23,42,0.15)]" aria-hidden="true">
        <rect x="8" y="9" width="48" height="35" rx="2" fill={fill} />
        <circle cx="33" cy="11.5" r="4.5" fill="rgba(15,23,42,0.18)" />
        <circle cx="32" cy="10" r="4.5" fill="#ef4444" />
        <circle cx="30.6" cy="8.6" r="1.4" fill="rgba(255,255,255,0.7)" />
        <rect x="15" y="20" width="28" height="3" rx="1.5" fill={lineInk} />
        <rect x="15" y="27" width="34" height="2.5" rx="1.25" fill={lineInk} opacity="0.7" />
        <rect x="15" y="33" width="22" height="2.5" rx="1.25" fill={lineInk} opacity="0.55" />
      </svg>
    );
  }
  if (variant === 'lined') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-[0_2px_3px_rgba(15,23,42,0.14)]" aria-hidden="true">
        <rect x="8" y="6" width="48" height="38" rx="4" fill={fill} />
        <path d="M8 10a4 4 0 0 1 4-4h40a4 4 0 0 1 4 4v4H8v-4Z" fill="rgba(15,23,42,0.12)" />
        <line x1="13" y1="21" x2="51" y2="21" stroke="rgba(15,23,42,0.2)" strokeWidth="1" />
        <line x1="13" y1="28" x2="51" y2="28" stroke="rgba(15,23,42,0.2)" strokeWidth="1" />
        <line x1="13" y1="35" x2="51" y2="35" stroke="rgba(15,23,42,0.2)" strokeWidth="1" />
        <rect x="14" y="17" width="24" height="2.2" rx="1" fill={lineInk} />
        <rect x="14" y="24" width="30" height="2.2" rx="1" fill={lineInk} opacity="0.75" />
        <rect x="14" y="31" width="20" height="2.2" rx="1" fill={lineInk} opacity="0.6" />
      </svg>
    );
  }
  if (variant === 'minimal') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-[0_2px_3px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="7" y="7" width="50" height="35" rx="5" fill={cardBg} stroke={isDark ? '#3f3f4d' : '#e2e8f0'} strokeWidth="1.2" />
        <path d="M7 12a5 5 0 0 1 5-5h40a5 5 0 0 1 5 5v2H7v-2Z" fill={fill} />
        <rect x="14" y="20" width="26" height="3" rx="1.5" fill={lineInk} />
        <rect x="14" y="27" width="35" height="2.5" rx="1.25" fill={lineInk} opacity="0.7" />
        <rect x="14" y="33" width="22" height="2.5" rx="1.25" fill={lineInk} opacity="0.55" />
      </svg>
    );
  }
  // outline (wireframe)
  return (
    <svg viewBox="0 0 64 48" className="h-11 w-14" aria-hidden="true">
      <rect x="7" y="7" width="50" height="35" rx="4" fill={cardBg} stroke={fill} strokeWidth="1.5" strokeDasharray="3.5 2.5" />
      <rect x="7.5" y="7.5" width="4.5" height="34" rx="2" fill={fill} />
      <rect x="17" y="16" width="24" height="3" rx="1.5" fill={lineInk} />
      <rect x="17" y="23" width="32" height="2.5" rx="1.25" fill={lineInk} opacity="0.7" />
      <rect x="17" y="29" width="20" height="2.5" rx="1.25" fill={lineInk} opacity="0.55" />
    </svg>
  );
}

function NoteCardPreview({ type, fill, isDark }: { type: string; fill: string; isDark: boolean }) {
  const cardBg = isDark ? '#2a2a33' : '#ffffff';
  const border = isDark ? '#3f3f4d' : '#e2e8f0';
  const ink = isDark ? 'rgba(226,232,240,0.62)' : 'rgba(30,41,59,0.5)';
  const subtleInk = isDark ? 'rgba(226,232,240,0.32)' : 'rgba(30,41,59,0.24)';

  if (type === 'note-checklist') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="5" width="58" height="38" rx="5" fill={fill} stroke="rgba(15,23,42,0.12)" strokeWidth="1" />
        <rect x="11" y="11" width="24" height="3" rx="1.5" fill="rgba(30,41,59,0.55)" />
        <rect x="11" y="18" width="6" height="6" rx="1.5" fill="#10b981" />
        <path d="M12.5 21l1.2 1.2 2.2-2.4" stroke="#ffffff" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="20" y="19.5" width="32" height="2.5" rx="1.25" fill="rgba(30,41,59,0.4)" />
        <rect x="11" y="27" width="6" height="6" rx="1.5" fill="none" stroke="rgba(30,41,59,0.45)" strokeWidth="1.2" />
        <rect x="20" y="28.5" width="28" height="2.5" rx="1.25" fill="rgba(30,41,59,0.32)" />
        <rect x="11" y="35.5" width="6" height="4.5" rx="1.2" fill="none" stroke="rgba(30,41,59,0.35)" strokeWidth="1.1" />
        <rect x="20" y="36.5" width="22" height="2.2" rx="1.1" fill="rgba(30,41,59,0.28)" />
      </svg>
    );
  }
  if (type === 'note-card') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="6" width="58" height="36" rx="4" fill="#fffdf7" stroke="rgba(15,23,42,0.14)" strokeWidth="1" />
        <rect x="11" y="11" width="22" height="2.8" rx="1.4" fill="rgba(30,41,59,0.55)" />
        <line x1="6" y1="17.5" x2="62" y2="17.5" stroke="#f87171" strokeWidth="1.2" />
        <line x1="6" y1="24.5" x2="62" y2="24.5" stroke="#93c5fd" strokeWidth="0.9" opacity="0.7" />
        <line x1="6" y1="31.5" x2="62" y2="31.5" stroke="#93c5fd" strokeWidth="0.9" opacity="0.7" />
        <line x1="6" y1="38" x2="62" y2="38" stroke="#93c5fd" strokeWidth="0.9" opacity="0.7" />
        <rect x="11" y="21" width="38" height="2.2" rx="1.1" fill="rgba(30,41,59,0.34)" />
        <rect x="11" y="28" width="30" height="2.2" rx="1.1" fill="rgba(30,41,59,0.28)" />
      </svg>
    );
  }
  if (type === 'note-todo') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="6" width="58" height="36" rx="5" fill={cardBg} stroke={border} strokeWidth="1.2" />
        <rect x="11" y="11" width="20" height="6" rx="3" fill={fill} />
        <rect x="11" y="21" width="40" height="3.2" rx="1.6" fill={ink} />
        <rect x="11" y="27" width="30" height="2.4" rx="1.2" fill={subtleInk} />
        <circle cx="14" cy="36" r="3" fill={fill} opacity="0.35" />
        <rect x="20" y="34.8" width="18" height="2.2" rx="1.1" fill={subtleInk} />
      </svg>
    );
  }
  if (type === 'note-feedback') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="6" width="58" height="36" rx="6" fill={cardBg} stroke={border} strokeWidth="1.2" />
        <circle cx="16" cy="17" r="5" fill={fill} />
        <rect x="24" y="14.5" width="22" height="3" rx="1.5" fill={ink} />
        <rect x="11" y="26" width="44" height="2.6" rx="1.3" fill={subtleInk} />
        <rect x="11" y="32" width="34" height="2.6" rx="1.3" fill={subtleInk} />
      </svg>
    );
  }
  if (type === 'note-decision') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="7" width="58" height="34" rx="5" fill={isDark ? '#14332a' : '#ecfdf5'} stroke={fill} strokeWidth="1.2" />
        <rect x="5.5" y="7.5" width="5" height="33" rx="2" fill={fill} />
        <rect x="15" y="13" width="18" height="5" rx="2.5" fill={fill} />
        <rect x="15" y="22.5" width="40" height="2.8" rx="1.4" fill={ink} />
        <rect x="15" y="28.5" width="30" height="2.5" rx="1.25" fill={subtleInk} />
      </svg>
    );
  }
  if (type === 'note-quote') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="6" width="58" height="36" rx="6" fill={fill} stroke="rgba(124,58,237,0.22)" strokeWidth="1" />
        <text x="11" y="22" fontSize="18" fontWeight="800" fill="#7c3aed" fontFamily="Georgia, serif">“</text>
        <rect x="21" y="16" width="34" height="2.8" rx="1.4" fill="rgba(59,7,100,0.48)" />
        <rect x="21" y="22" width="30" height="2.6" rx="1.3" fill="rgba(59,7,100,0.34)" />
        <rect x="21" y="31" width="18" height="2.2" rx="1.1" fill="#7c3aed" opacity="0.65" />
      </svg>
    );
  }
  if (type === 'link-card') {
    return (
      <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)]" aria-hidden="true">
        <rect x="5" y="9" width="58" height="30" rx="6" fill={cardBg} stroke={border} strokeWidth="1.2" />
        <rect x="10" y="15" width="14" height="18" rx="4" fill={fill} />
        <path d="M14.5 24h5M16.5 21.5h2a2.5 2.5 0 0 1 0 5h-2M17.5 26.5h-2a2.5 2.5 0 0 1 0-5h2" stroke="#ffffff" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        <rect x="28" y="16" width="28" height="3.2" rx="1.6" fill={ink} />
        <rect x="28" y="22.5" width="22" height="2.4" rx="1.2" fill={subtleInk} />
        <rect x="28" y="28.5" width="16" height="4" rx="2" fill={fill} opacity="0.22" />
      </svg>
    );
  }
  // code-block
  return (
    <svg viewBox="0 0 68 48" className="h-10 w-14 drop-shadow-[0_1px_3px_rgba(15,23,42,0.22)]" aria-hidden="true">
      <rect x="5" y="5" width="58" height="38" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1" />
      <circle cx="11.5" cy="10.5" r="1.6" fill="#f87171" />
      <circle cx="16.5" cy="10.5" r="1.6" fill="#fbbf24" />
      <circle cx="21.5" cy="10.5" r="1.6" fill="#34d399" />
      <line x1="6" y1="15" x2="62" y2="15" stroke="#1e293b" strokeWidth="1" />
      <rect x="11" y="19.5" width="14" height="2.4" rx="1.2" fill="#38bdf8" />
      <rect x="27" y="19.5" width="18" height="2.4" rx="1.2" fill="#fbbf24" />
      <rect x="15" y="25.5" width="16" height="2.4" rx="1.2" fill="#34d399" />
      <rect x="33" y="25.5" width="14" height="2.4" rx="1.2" fill="#cbd5e1" opacity="0.7" />
      <rect x="11" y="31.5" width="22" height="2.4" rx="1.2" fill="#a78bfa" />
    </svg>
  );
}

export const DrawingDock = memo(function DrawingDock({
  isDark, island, activePill, hoverItem, divider, libraryOpen, libraryRef, onLibraryOpenChange,
  insertWireframe, insertIcon, insertShape, insertNote, insertBlock, insertStickyVariant, insertStamp, requestTemplate,
  uploadImage, insertImageFromUrl, insertEmbedFromUrl, insertMediaAsset,
}: DrawingDockProps) {
  const tool = useBoardStore((state) => state.tool);
  const setTool = useBoardStore((state) => state.setTool);
  const curStickyVariant = useBoardStore((state) => state.style.stickyVariant ?? 'classic');
  const pages = useBoardStore((state) => state.pages);
  const [stickerCat, setStickerCat] = useState<'all' | StickerCategory>('all');
  const [mediaUrlDraft, setMediaUrlDraft] = useState('');
  const [embedUrlDraft, setEmbedUrlDraft] = useState('');
  const visibleStickers = stickerCat === 'all'
    ? STAMP_PRESETS
    : STAMP_PRESETS.filter((st) => st.category === stickerCat);

  const boardMediaAssets = useMemo(() => {
    const map = new Map<string, { src: string; assetId?: string; name?: string; naturalWidth?: number; naturalHeight?: number }>();
    for (const page of pages) {
      for (const el of page.elements) {
        if (el.type === 'image' && el.imageSrc) {
          const key = el.imageAssetId || el.imageSrc;
          if (!map.has(key)) {
            map.set(key, {
              src: el.imageSrc,
              assetId: el.imageAssetId,
              name: el.text || 'Image',
              naturalWidth: el.imageNaturalWidth,
              naturalHeight: el.imageNaturalHeight,
            });
          }
        }
      }
    }
    return Array.from(map.values());
  }, [pages]);



  return (
    <AriaToolbar
      aria-label="Drawing tools"
      className={`pointer-events-auto flex min-w-0 max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border p-2 md:flex-nowrap ${island}`}
    >
      {DOCK_ENTRIES.map((entry) => {
        if (entry.kind === 'group') {
          return (
            <React.Fragment key={entry.id}>
              <ToolGroupButton
                groupLabel={entry.groupLabel}
                tools={entry.tools}
                currentTool={tool}
                setTool={setTool}
                isDark={isDark}
                activePill={activePill}
                hoverItem={hoverItem}
              />
              {entry.dividerAfter && <div className={`mx-0.5 hidden h-6 w-px shrink-0 sm:block ${divider}`} />}
            </React.Fragment>
          );
        }

        const item = entry.tool;
        const active = tool === item.id;
        if (item.id === 'sticky') {
          return (
            <React.Fragment key={item.id}>
              <AriaPopover
                isDark={isDark}
                placement="bottom"
                title={item.label}
                aria-label="Sticky notes and cards"
                triggerClassName={`relative h-10 w-10 shrink-0 rounded-xl ${active ? activePill : hoverItem}`}
                popoverClassName="w-[296px] p-2.5"
                trigger={
                  <>
                    {item.icon}
                    {item.keyHint && (
                      <span className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${active ? 'text-white' : isDark ? 'text-slate-300/80' : 'text-slate-500/80'}`}>
                        {item.keyHint}
                      </span>
                    )}
                  </>
                }
              >
                {(close) => (
                  <div className="flex flex-col gap-2.5">
                    {/* 6 Sticky Variants — Visual Preview Grid */}
                    <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Sticky note styles">
                      {STICKY_VARIANTS.map((v) => {
                        const isCurrent = curStickyVariant === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('application/x-wireboard-sticky-variant', v.id);
                              e.dataTransfer.effectAllowed = 'copy';
                            }}
                            onClick={() => {
                              insertStickyVariant(v.id);
                              close();
                            }}
                            title={`${v.label} — ${v.desc} (Click or drag)`}
                            aria-label={`${v.label}: ${v.desc}`}
                            className={`flex h-15 cursor-pointer items-center justify-center rounded-xl border transition ${
                              isCurrent
                                ? 'border-[#6965db] bg-[#6965db]/12 ring-1 ring-[#6965db]/30'
                                : isDark
                                  ? 'border-[#34343f] bg-[#1e1e24]/60 hover:border-[#6965db]/70 hover:bg-[#2e2d39]'
                                  : 'border-[#e6e6ef] bg-[#f8f9fc] hover:border-[#6965db]/70 hover:bg-[#f1f0ff]'
                            }`}
                          >
                            <StickyVariantPreview variant={v.id} fill={v.defaultFill} isDark={isDark} />
                          </button>
                        );
                      })}
                    </div>

                    {/* 8 Note & Handoff Cards — Visual Preview Grid */}
                    <div className={`border-t pt-2.5 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
                      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Note and handoff cards">
                        {NOTE_PRESETS.filter((p) => p.kind === 'note-element').map((preset) => (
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
                              close();
                            }}
                            title={`${preset.name} — ${preset.desc} (Click or drag)`}
                            aria-label={`${preset.name}: ${preset.desc}`}
                            className={`flex h-14 cursor-pointer items-center justify-center rounded-xl border transition ${
                              isDark
                                ? 'border-[#34343f] bg-[#1e1e24]/60 hover:border-[#6965db]/70 hover:bg-[#2e2d39]'
                                : 'border-[#e6e6ef] bg-[#f8f9fc] hover:border-[#6965db]/70 hover:bg-[#f1f0ff]'
                            }`}
                          >
                            <NoteCardPreview type={preset.type} fill={preset.fill} isDark={isDark} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </AriaPopover>

              {/* Stickers Popover — Categorized Illustrated Die-Cut Sticker Grid */}
              <AriaPopover
                isDark={isDark}
                placement="bottom"
                title="Stickers & Quick-Review Stamps"
                aria-label="Stickers and quick-review stamps"
                triggerClassName={`relative h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                popoverClassName="w-[280px] p-2.5"
                trigger={<IconSticker size={20} stroke={2} aria-hidden="true" />}
              >
                {(close) => (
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
                    <div className="grid max-h-[252px] grid-cols-4 gap-1.5 overflow-y-auto pr-0.5" role="group" aria-label="Stickers">
                      {visibleStickers.map((st) => (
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
                            close();
                          }}
                          title={`${st.name} (Click or drag)`}
                          aria-label={`Insert ${st.name} sticker`}
                          className={`group flex h-14 cursor-pointer items-center justify-center rounded-xl border p-1 transition ${
                            isDark
                              ? 'border-[#34343f] bg-[#1e1e24]/60 hover:border-[#6965db]/70 hover:bg-[#2e2d39]'
                              : 'border-[#e6e6ef] bg-[#f8f9fc] hover:border-[#6965db]/70 hover:bg-[#f1f0ff]'
                          }`}
                        >
                          <img
                            src={getStickerDataUri(st.id)}
                            alt={st.name}
                            draggable={false}
                            className="h-11 w-11 object-contain transition-transform group-hover:scale-110"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </AriaPopover>
            </React.Fragment>
          );
        }

        if (item.id === 'image') {
          const inputCls = `h-8 min-w-0 flex-1 rounded-lg border px-2 text-[11px] outline-none focus:border-[#6965db] ${isDark ? 'border-[#34343f] bg-[#18181d] text-slate-100 placeholder:text-slate-500' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-900 placeholder:text-slate-400'}`;
          return (
            <React.Fragment key={item.id}>
              <AriaPopover
                isDark={isDark}
                placement="bottom"
                title={item.label}
                aria-label="Media: Images and Embeds"
                triggerClassName={`relative h-10 w-10 shrink-0 rounded-xl ${active ? activePill : hoverItem}`}
                popoverClassName="w-[300px] p-3"
                trigger={
                  <>
                    {item.icon}
                    {item.keyHint && (
                      <span className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${active ? 'text-white' : isDark ? 'text-slate-300/80' : 'text-slate-500/80'}`}>
                        {item.keyHint}
                      </span>
                    )}
                  </>
                }
              >
                {(close) => (
                  <div className="flex flex-col gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        uploadImage();
                        close();
                      }}
                      className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6965db] px-3 text-xs font-semibold text-white transition hover:bg-[#5b57cf]"
                    >
                      <IconUpload size={15} stroke={2} />
                      <span>Upload Image(s)</span>
                    </button>

                    <form
                      className="flex flex-col gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const u = mediaUrlDraft.trim();
                        if (!u) return;
                        void insertImageFromUrl(u);
                        setMediaUrlDraft('');
                        close();
                      }}
                    >
                      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide opacity-65">
                        <IconLink size={12} stroke={2} />
                        <span>Import Image by URL</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="url"
                          value={mediaUrlDraft}
                          onChange={(e) => setMediaUrlDraft(e.target.value)}
                          placeholder="https://.../image.png"
                          aria-label="Image URL"
                          className={inputCls}
                        />
                        <button
                          type="submit"
                          disabled={!mediaUrlDraft.trim()}
                          className="h-8 shrink-0 cursor-pointer rounded-lg bg-[#6965db] px-2.5 text-[11px] font-semibold text-white disabled:opacity-40"
                        >
                          Add
                        </button>
                      </div>
                    </form>

                    <form
                      className={`flex flex-col gap-1.5 border-t pt-2.5 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const u = embedUrlDraft.trim();
                        if (!u) return;
                        insertEmbedFromUrl(u);
                        setEmbedUrlDraft('');
                        close();
                      }}
                    >
                      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide opacity-65">
                        <IconPlayerPlay size={12} stroke={2} />
                        <span>Video / Prototype Embed</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="url"
                          value={embedUrlDraft}
                          onChange={(e) => setEmbedUrlDraft(e.target.value)}
                          placeholder="YouTube, Loom, Vimeo, Figma..."
                          aria-label="Video or prototype URL"
                          className={inputCls}
                        />
                        <button
                          type="submit"
                          disabled={!embedUrlDraft.trim()}
                          className="h-8 shrink-0 cursor-pointer rounded-lg bg-[#6965db] px-2.5 text-[11px] font-semibold text-white disabled:opacity-40"
                        >
                          Embed
                        </button>
                      </div>
                    </form>

                    {boardMediaAssets.length > 0 && (
                      <div className={`flex flex-col gap-1.5 border-t pt-2.5 ${isDark ? 'border-[#34343f]' : 'border-[#e6e6ef]'}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-wide opacity-65">Board Media ({boardMediaAssets.length})</span>
                          <span className="text-[10px] opacity-50">Click or drag</span>
                        </div>
                        <div className="grid max-h-32 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
                          {boardMediaAssets.map((asset, idx) => (
                            <button
                              key={asset.assetId || `${idx}-${asset.src.slice(0, 24)}`}
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData('application/x-wireboard-media-asset', JSON.stringify(asset));
                                e.dataTransfer.effectAllowed = 'copy';
                              }}
                              onClick={() => {
                                insertMediaAsset(asset);
                                close();
                              }}
                              title={`${asset.name || 'Image'} (Click or drag onto canvas/placeholder)`}
                              className={`group relative h-14 overflow-hidden rounded-lg border transition ${isDark ? 'border-[#34343f] bg-[#18181d] hover:border-[#6965db]' : 'border-[#e6e6ef] bg-[#f8f9fc] hover:border-[#6965db]'}`}
                            >
                              <img
                                src={asset.src}
                                alt={asset.name || 'Board asset'}
                                draggable={false}
                                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </AriaPopover>
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={item.id}>
            <AriaToggle
              isSelected={active}
              onChange={() => setTool(item.id)}
              title={item.label}
              aria-label={item.label}
              className={`relative h-10 w-10 shrink-0 rounded-xl ${active ? activePill : hoverItem}`}
            >
              {item.icon}
              {item.keyHint && (
                <span className={`pointer-events-none absolute right-1 bottom-1 text-[8px] font-bold leading-none ${active ? 'text-white' : isDark ? 'text-slate-300/80' : 'text-slate-500/80'}`}>
                  {item.keyHint}
                </span>
              )}
            </AriaToggle>
            {item.dividerAfter && <div className={`mx-0.5 hidden h-6 w-px shrink-0 sm:block ${divider}`} />}
          </React.Fragment>
        );
      })}

      <WireframeLibrary
        open={libraryOpen}
        onOpenChange={onLibraryOpenChange}
        buttonRef={libraryRef}
        isDark={isDark}
        activePill={activePill}
        hoverItem={hoverItem}
        insertWireframe={insertWireframe}
        insertIcon={insertIcon}
        insertShape={insertShape}
        insertNote={insertNote}
        insertBlock={insertBlock}
        insertStamp={insertStamp}
        requestTemplate={requestTemplate}
      />
    </AriaToolbar>
  );
});
