import {
  IconArrowUpRight,
  IconArrowWaveRightUp,
  IconCircle,
  IconDiamond,
  IconEraser,
  IconFrame,
  IconHandStop,
  IconHighlight,
  IconMapPin,
  IconMessage,
  IconNote,
  IconPencil,
  IconPhoto,
  IconPointer,
  IconSlash,
  IconSparkles,
  IconSquare,
  IconTriangle,
  IconTypography,
} from '@tabler/icons-react';
import React, { memo, type Ref } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import type { StarterFlow } from '../data/templates';
import type { ToolType } from '../types/canvas';
import { AriaToggle, AriaToolbar } from './EditorUI';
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
  { id: 'sticky', icon: <IconNote size={20} stroke={2} aria-hidden="true" />, label: 'Sticky Note (9)', keyHint: '9' },
  { id: 'pin', icon: <IconMapPin size={20} stroke={2} aria-hidden="true" />, label: 'Annotation Pin (N)', keyHint: 'N', dividerAfter: true },
  // Containers, Media & Presentation
  { id: 'frame', icon: <IconFrame size={20} stroke={2} aria-hidden="true" />, label: 'Frame / Section (F)', keyHint: 'F' },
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
  requestTemplate: (flow: StarterFlow, returnFocus: HTMLElement | null) => void;
  uploadImage: () => void;
}

export const DrawingDock = memo(function DrawingDock({
  isDark, island, activePill, hoverItem, divider, libraryOpen, libraryRef, onLibraryOpenChange, insertWireframe, insertIcon, insertShape, requestTemplate, uploadImage,
}: DrawingDockProps) {
  const tool = useBoardStore((state) => state.tool);
  const setTool = useBoardStore((state) => state.setTool);

  return (
    <AriaToolbar
      aria-label="Drawing tools"
      className={`pointer-events-auto flex min-w-0 max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border p-2 lg:flex-nowrap ${island}`}
    >
      {TOOLS.map((item) => {
        const active = tool === item.id;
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
        requestTemplate={requestTemplate}
      />
    </AriaToolbar>
  );
});
