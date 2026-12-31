import { IconChevronDown, IconChevronUp, IconCopy, IconFileText, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { memo, useRef, useState, type Ref } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import type { BoardPage } from '../types/canvas';
import { AriaButton, AriaPopover } from './EditorUI';

const EMPTY_PAGES: BoardPage[] = [];

interface PageMenuProps {
  isDark: boolean;
  hoverItem: string;
  activePill: string;
  notify: (message: string) => void;
  requestDelete: (page: BoardPage) => void;
  buttonRef: Ref<HTMLButtonElement>;
  onOpen?: () => void;
}

export const PageMenu = memo(function PageMenu({
  isDark, hoverItem, activePill, notify, requestDelete, buttonRef, onOpen,
}: PageMenuProps) {
  const [open, setOpen] = useState(false);
  const [rename, setRename] = useState<{ id: string; draft: string } | null>(null);
  const renameButtons = useRef(new Map<string, HTMLButtonElement>());
  const pageCount = useBoardStore((state) => state.pages.length);
  const activePageId = useBoardStore((state) => state.activePageId);
  const currentPageName = useBoardStore((state) => state.pages.find((page) => page.id === state.activePageId)?.name ?? 'Pages');
  const pages = useBoardStore((state) => open ? state.pages : EMPTY_PAGES);

  const finishRename = (id: string) => {
    setRename(null);
    requestAnimationFrame(() => renameButtons.current.get(id)?.focus());
  };

  return (
    <AriaPopover
      isOpen={open}
      onOpenChange={(next) => { setOpen(next); if (next) onOpen?.(); else setRename(null); }}
      buttonRef={buttonRef}
      isDark={isDark}
      placement="right"
      title={`Pages (${pageCount}) · ${currentPageName}`}
      aria-label="Board pages"
      triggerClassName={`h-10 w-10 shrink-0 rounded-xl ${hoverItem}`}
      popoverClassName="w-[min(20rem,calc(100vw-2rem))] p-2.5"
      trigger={<IconFileText size={20} stroke={2} aria-hidden="true" />}
    >
      {(close) => (
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between px-1">
            <span className="font-bold">Pages ({pageCount})</span>
            <AriaButton
              onPress={() => { useBoardStore.getState().addPage(); notify('New page created'); close(); }}
              title="Add page"
              className="h-8 gap-1.5 rounded-lg bg-[#6965db] px-2.5 text-white hover:bg-[#5b57d1]"
            >
              <IconPlus size={16} stroke={2} aria-hidden="true" />
              <span>Add page</span>
            </AriaButton>
          </div>
          {rename && (
            <form
              className="flex flex-wrap items-end gap-1.5 rounded-lg border border-current/20 p-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!rename.draft.trim()) return;
                useBoardStore.getState().renamePage(rename.id, rename.draft);
                notify('Page renamed');
                finishRename(rename.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  event.stopPropagation();
                  finishRename(rename.id);
                }
              }}
            >
              <label className="min-w-0 flex-1 font-semibold">
                Page name
                <input
                  autoFocus
                  value={rename.draft}
                  onChange={(event) => setRename({ ...rename, draft: event.target.value })}
                  className="mt-1 w-full rounded-md border border-current/25 bg-transparent px-2 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[#6965db]"
                  required
                />
              </label>
              <AriaButton type="submit" isDisabled={!rename.draft.trim()} className="h-8 rounded-md bg-[#6965db] px-2 text-white">Save name</AriaButton>
              <AriaButton onPress={() => finishRename(rename.id)} className={`h-8 rounded-md px-2 ${hoverItem}`}>Cancel</AriaButton>
            </form>
          )}
          <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
            {pages.map((page, index) => {
              const active = page.id === activePageId;
              return (
                <div key={page.id} className={`flex min-w-0 items-center gap-0.5 rounded-lg px-1 py-0.5 ${active ? activePill : hoverItem}`}>
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => { useBoardStore.getState().switchPage(page.id); close(); }}
                    className="min-h-9 min-w-0 flex-1 truncate rounded-md px-1 text-left font-medium focus-visible:outline-2 focus-visible:-outline-offset-2"
                  >
                    {page.name}
                  </button>
                  {pageCount > 1 && (
                    <>
                      <AriaButton
                        isDisabled={index === 0}
                        title={`Move ${page.name} up`}
                        aria-label={`Move ${page.name} up`}
                        onPress={() => useBoardStore.getState().reorderPage(page.id, -1)}
                        className="h-7 w-7 shrink-0 rounded-md hover:bg-black/10"
                      >
                        <IconChevronUp size={14} stroke={2} aria-hidden="true" />
                      </AriaButton>
                      <AriaButton
                        isDisabled={index === pageCount - 1}
                        title={`Move ${page.name} down`}
                        aria-label={`Move ${page.name} down`}
                        onPress={() => useBoardStore.getState().reorderPage(page.id, 1)}
                        className="h-7 w-7 shrink-0 rounded-md hover:bg-black/10"
                      >
                        <IconChevronDown size={14} stroke={2} aria-hidden="true" />
                      </AriaButton>
                    </>
                  )}
                  <AriaButton
                    title={`Duplicate ${page.name}`}
                    aria-label={`Duplicate ${page.name}`}
                    onPress={() => { useBoardStore.getState().duplicatePage(page.id); notify('Page duplicated'); close(); }}
                    className="h-7 w-7 shrink-0 rounded-md hover:bg-black/10"
                  >
                    <IconCopy size={14} stroke={2} aria-hidden="true" />
                  </AriaButton>
                  <AriaButton
                    buttonRef={(button) => {
                      if (button) renameButtons.current.set(page.id, button);
                      else renameButtons.current.delete(page.id);
                    }}
                    title={`Rename ${page.name}`}
                    aria-label={`Rename ${page.name}`}
                    onPress={() => setRename({ id: page.id, draft: page.name })}
                    className="h-7 w-7 shrink-0 rounded-md hover:bg-black/10"
                  >
                    <IconPencil size={14} stroke={2} aria-hidden="true" />
                  </AriaButton>
                  {pageCount > 1 && (
                    <AriaButton
                      title={`Delete ${page.name}`}
                      aria-label={`Delete ${page.name}`}
                      onPress={() => { close(); requestDelete(page); }}
                      className="h-7 w-7 shrink-0 rounded-md hover:bg-black/10"
                    >
                      <IconTrash size={14} stroke={2} aria-hidden="true" />
                    </AriaButton>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AriaPopover>
  );
});
