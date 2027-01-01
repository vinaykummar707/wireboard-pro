import { memo, useLayoutEffect, useRef, type Ref } from 'react';
import { IconArrowBackUp, IconArrowForwardUp } from '@tabler/icons-react';
import { useBoardStore } from '../store/useBoardStore';
import { AriaButton, AriaToolbar } from './EditorUI';

export const HistoryControls = memo(function HistoryControls({ island, hoverItem }: { island: string; hoverItem: string }) {
  const canUndo = useBoardStore((state) => state.historyIdx > 0);
  const canRedo = useBoardStore((state) => state.historyIdx < state.history.length - 1);
  const { undo, redo } = useBoardStore.getState();
  return (
    <AriaToolbar aria-label="History controls" className={`pointer-events-auto flex items-center gap-1 rounded-2xl border p-1.5 ${island}`}>
      <AriaButton onPress={undo} isDisabled={!canUndo} title="Undo (Ctrl+Z)" className={`h-9 w-9 rounded-xl ${hoverItem}`}>
        <IconArrowBackUp size={19} stroke={2} />
      </AriaButton>
      <AriaButton onPress={redo} isDisabled={!canRedo} title="Redo (Ctrl+Shift+Z)" className={`h-9 w-9 rounded-xl ${hoverItem}`}>
        <IconArrowForwardUp size={19} stroke={2} />
      </AriaButton>
    </AriaToolbar>
  );
});

export const CanvasZoomReadout = memo(function CanvasZoomReadout({
  buttonRef, fitContent, hoverItem,
}: { buttonRef: Ref<HTMLSpanElement>; fitContent: () => void; hoverItem: string }) {
  const percent = useBoardStore((state) => Math.round(state.camera.zoom * 100));
  const localSpanRef = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    if (localSpanRef.current) localSpanRef.current.textContent = `${percent}%`;
  }, [percent]);
  const assignRef = (node: HTMLSpanElement | null) => {
    localSpanRef.current = node;
    if (typeof buttonRef === 'function') buttonRef(node);
    else if (buttonRef && 'current' in buttonRef) {
      (buttonRef as { current: HTMLSpanElement | null }).current = node;
    }
  };
  return (
    <AriaButton
      onPress={fitContent}
      title="Reset / Fit content (0)"
      aria-label={`Fit content, canvas zoom ${percent} percent`}
      className={`h-9 min-w-[52px] rounded-xl px-2 text-xs font-semibold ${hoverItem}`}
    >
      <span ref={assignRef}>{`${percent}%`}</span>
    </AriaButton>
  );
});
