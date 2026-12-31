import type { StarterFlow } from '../data/templates';
import { AriaButton, AriaModal } from './EditorUI';

export type BoardAction =
  | { kind: 'template' | 'replace'; pageId: string; pageName: string; flow: StarterFlow }
  | { kind: 'clear' | 'delete'; pageId: string; pageName: string };

interface BoardActionDialogProps {
  action: BoardAction;
  island: string;
  hoverItem: string;
  close: () => void;
  accept: () => void;
  requestReplace: () => void;
}

export function BoardActionDialog({ action, island, hoverItem, close, accept, requestReplace }: BoardActionDialogProps) {
  if (action.kind === 'template') {
    return (
      <AriaModal heading={action.flow.title} isOpen onClose={close} className={island}>
        <p className="mt-1 text-sm opacity-75">Start with this flow on a new page. You can also replace the contents of “{action.pageName}”.</p>
        <div className="mt-4 flex flex-col gap-2">
          <AriaButton autoFocus onPress={accept} className="min-h-10 rounded-xl bg-[#6965db] px-3 text-sm font-semibold text-white hover:bg-[#5b57d1]">
            New page from starter flow
          </AriaButton>
          <AriaButton onPress={requestReplace} className={`min-h-10 rounded-xl border border-current/20 px-3 text-sm font-semibold ${hoverItem}`}>
            Replace current page…
          </AriaButton>
          <AriaButton onPress={close} className={`min-h-9 rounded-xl px-3 text-sm ${hoverItem}`}>Cancel</AriaButton>
        </div>
      </AriaModal>
    );
  }

  const title = { replace: 'Replace page', clear: 'Clear page', delete: 'Delete page' }[action.kind];
  return (
    <AriaModal
      key={action.kind}
      heading={`${title} “${action.pageName}”?`}
      role="alertdialog"
      isOpen
      onClose={close}
      className={island}
      descriptionId="board-action-description"
    >
      <p id="board-action-description" className="mt-1 text-sm opacity-75">
        {action.kind === 'replace' && `The ${action.flow.title} starter flow will replace every element on this page. You can undo the replacement.`}
        {action.kind === 'clear' && 'This will remove every element on this page. You can undo the clear.'}
        {action.kind === 'delete' && 'This will permanently remove the page and its undo history.'}
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <AriaButton autoFocus onPress={close} className={`min-h-10 rounded-xl px-3 text-sm font-semibold ${hoverItem}`}>Cancel</AriaButton>
        <AriaButton onPress={accept} className="min-h-10 rounded-xl bg-rose-700 px-3 text-sm font-semibold text-white hover:bg-rose-800">
          {title}
        </AriaButton>
      </div>
    </AriaModal>
  );
}
