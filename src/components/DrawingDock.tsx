import {
  IconArrowUpRight,
  IconArrowWaveRightUp,
  IconCircle,
  IconDiamond,
  IconEraser,
  IconFrame,
  IconHandStop,
  IconHighlight,
  IconLayoutList,
  IconMapPin,
  IconMessage,
  IconNote,
  IconPencil,
  IconPhoto,
  IconPointer,
  IconSlash,
  IconSparkles,
  IconSquare,
  IconSticker,
  IconTable,
  IconTriangle,
  IconTypography,
} from '@tabler/icons-react';
import React, { memo, type Ref } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import type { StarterFlow } from '../data/templates';
import { NOTE_PRESETS, STAMP_PRESETS, STICKY_VARIANTS } from '../data/notes';
import type { StampKind, StickyVariant, ToolType } from '../types/canvas';
import { AriaButton, AriaPopover, AriaToggle, AriaToolbar } from './EditorUI';
import { WireframeLibrary } from './WireframeLibrary';

interface ToolDef {
  id: ToolType;
  icon: React.ReactNode;
  label: string;
  keyHint?: string;
  dividerAfter?: boolean;
}

const TOOLS: ToolDef[] = [
  // Navigation & Selection
  { id: 'select', icon: <IconPointer size={20} stroke={2} aria-hidden="true" />, label: 'Select (1)', keyHint: '1' },
  { id: 'hand', icon: <IconHandStop size={20} stroke={2} aria-hidden="true" />, label: 'Pan (2)', keyHint: '2', dividerAfter: true },
  // Freehand & Erase
  { id: 'pen', icon: <IconPencil size={20} stroke={2} aria-hidden="true" />, label: 'Pen (3)', keyHint: '3' },
  { id: 'pen-arrow', icon: <IconArrowWaveRightUp size={20} stroke={2} aria-hidden="true" />, label: 'Freehand Pen Arrow (Shift+P)', keyHint: '⇧P' },
  { id: 'highlighter', icon: <IconHighlight size={20} stroke={2} aria-hidden="true" />, label: 'Highlighter (M)', keyHint: 'M' },
  { id: 'eraser', icon: <IconEraser size={20} stroke={2} aria-hidden="true" />, label: 'Eraser (E)', keyHint: 'E', dividerAfter: true },
  // Shapes
  { id: 'rect', icon: <IconSquare size={20} stroke={2} aria-hidden="true" />, label: 'Rectangle (4)', keyHint: '4' },
  { id: 'ellipse', icon: <IconCircle size={20} stroke={2} aria-hidden="true" />, label: 'Ellipse (5)', keyHint: '5' },
  { id: 'diamond', icon: <IconDiamond size={20} stroke={2} aria-hidden="true" />, label: 'Diamond (6)', keyHint: '6' },
  { id: 'triangle', icon: <IconTriangle size={20} stroke={2} aria-hidden="true" />, label: 'Triangle (Y)', keyHint: 'Y' },
  { id: 'callout', icon: <IconMessage size={20} stroke={2} aria-hidden="true" />, label: 'Callout (C)', keyHint: 'C', dividerAfter: true },
  // Connectors & Annotations
  { id: 'line', icon: <IconSlash size={20} stroke={2} aria-hidden="true" />, label: 'Line (L)', keyHint: 'L' },
  { id: 'arrow', icon: <IconArrowUpRight size={20} stroke={2} aria-hidden="true" />, label: 'Arrow (7)', keyHint: '7' },
  { id: 'text', icon: <IconTypography size={20} stroke={2} aria-hidden="true" />, label: 'Text (8)', keyHint: '8' },
  { id: 'sticky', icon: <IconNote size={20} stroke={2} aria-hidden="true" />, label: 'Sticky Notes & Cards (9)', keyHint: '9' },
  { id: 'pin', icon: <IconMapPin size={20} stroke={2} aria-hidden="true" />, label: 'Annotation Pin (N)', keyHint: 'N', dividerAfter: true },
  // Containers, Tables, Media & Presentation
  { id: 'frame', icon: <IconFrame size={20} stroke={2} aria-hidden="true" />, label: 'Frame / Screen (F)', keyHint: 'F' },
  { id: 'swimlane', icon: <IconLayoutList size={20} stroke={2} aria-hidden="true" />, label: 'Swimlane / Section Backdrop (S)', keyHint: 'S' },
  { id: 'table', icon: <IconTable size={20} stroke={2} aria-hidden="true" />, label: 'Interactive Table / Matrix (G)', keyHint: 'G' },
  { id: 'image', icon: <IconPhoto size={20} stroke={2} aria-hidden="true" />, label: 'Upload Image (I)', keyHint: 'I' },
  { id: 'laser', icon: <IconSparkles size={20} stroke={2} aria-hidden="true" />, label: 'Laser Pointer (K)', keyHint: 'K', dividerAfter: true },
];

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
  insertStickyVariant: (variant: StickyVariant) => void;
  insertStamp: (kind: StampKind) => void;
  requestTemplate: (flow: StarterFlow, returnFocus: HTMLElement | null) => void;
  uploadImage: () => void;
}

export const DrawingDock = memo(function DrawingDock({
  isDark, island, activePill, hoverItem, divider, libraryOpen, libraryRef, onLibraryOpenChange,
  insertWireframe, insertIcon, insertShape, insertNote, insertStickyVariant, insertStamp, requestTemplate, uploadImage,
}: DrawingDockProps) {
  const tool = useBoardStore((state) => state.tool);
  const setTool = useBoardStore((state) => state.setTool);
  const curStickyVariant = useBoardStore((state) => state.style.stickyVariant ?? 'classic');

  return (
    <AriaToolbar
      aria-label="Drawing tools"
      className={`pointer-events-auto flex min-w-0 max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border p-2 lg:flex-nowrap ${island}`}
    >
      {TOOLS.map((item) => {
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
                popoverClassName="w-[330px] p-3"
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
                  <div className="flex flex-col gap-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold tracking-tight">Sticky Notes & Cards</span>
                      <AriaButton
                        onPress={() => {
                          setTool('sticky');
                          close();
                        }}
                        title="Activate Click-to-Place Sticky tool (9)"
                        className={`h-7 rounded-lg px-2 text-[10px] font-semibold ${active ? activePill : 'bg-[#6965db]/15 text-[#6965db] hover:bg-[#6965db]/25'}`}
                      >
                        Click-to-Place (9)
                      </AriaButton>
                    </div>

                    {/* 6 Sticky Variants */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Sticky Styles</span>
                      <div className="grid grid-cols-3 gap-1.5">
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
                              className={`flex cursor-pointer flex-col items-start gap-0.5 rounded-xl border px-2 py-1.5 text-left transition ${
                                isCurrent
                                  ? 'border-[#6965db] bg-[#6965db]/12'
                                  : isDark
                                    ? 'border-[#34343f] hover:border-[#6965db]/60 hover:bg-[#2e2d39]'
                                    : 'border-[#e6e6ef] hover:border-[#6965db]/60 hover:bg-[#f1f0ff]'
                              }`}
                            >
                              <span className="text-[11px] font-semibold leading-tight">{v.label}</span>
                              <span className="line-clamp-1 text-[9px] opacity-65">{v.desc}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* All Note & Handoff Cards */}
                    <div className="flex flex-col gap-1.5 border-t border-current/10 pt-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Note & Handoff Cards</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {NOTE_PRESETS.map((preset) => (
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
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition ${
                              isDark
                                ? 'border-[#34343f] hover:border-[#6965db]/60 hover:bg-[#2e2d39]'
                                : 'border-[#e6e6ef] hover:border-[#6965db]/60 hover:bg-[#f1f0ff]'
                            }`}
                          >
                            <span
                              className="h-5 w-5 shrink-0 rounded-md border border-black/15 shadow-xs"
                              style={{ backgroundColor: preset.fill }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[11px] font-semibold leading-tight">{preset.name}</div>
                              <div className="truncate text-[9px] opacity-60">{preset.desc}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </AriaPopover>

              {/* Quick-Review Stamps Popover right beside Sticky Notes */}
              <AriaPopover
                isDark={isDark}
                placement="bottom"
                title="Stamps & Quick-Review Stickers"
                aria-label="Stamps and quick-review stickers"
                triggerClassName={`relative h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
                popoverClassName="w-[272px] p-3"
                trigger={<IconSticker size={20} stroke={2} aria-hidden="true" />}
              >
                {(close) => (
                  <div className="flex flex-col gap-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-tight">Quick-Review Stamps</span>
                      <span className="text-[10px] opacity-60">Click or drag</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {STAMP_PRESETS.map((st) => (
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
                          title={`Insert ${st.name} stamp`}
                          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition ${
                            isDark
                              ? 'border-[#34343f] hover:border-[#6965db]/60 hover:bg-[#2e2d39]'
                              : 'border-[#e6e6ef] hover:border-[#6965db]/60 hover:bg-[#f1f0ff]'
                          }`}
                        >
                          <span
                            className={`flex shrink-0 items-center justify-center border font-bold ${st.shape === 'circle' ? 'h-6 w-6 rounded-full text-[11px]' : 'h-6 rounded-full px-1.5 text-[9px]'}`}
                            style={{ backgroundColor: st.fill, borderColor: st.stroke, color: st.textColor }}
                          >
                            {st.shape === 'circle' ? st.label : st.label.slice(0, 3)}
                          </span>
                          <span className="truncate text-[11px] font-semibold">{st.name}</span>
                        </button>
                      ))}
                    </div>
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
              onChange={() => {
                if (item.id === 'image') uploadImage();
                else setTool(item.id);
              }}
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
            {item.dividerAfter && <div className={`mx-1 hidden h-6 w-px shrink-0 lg:block ${divider}`} />}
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
        requestTemplate={requestTemplate}
      />
    </AriaToolbar>
  );
});
