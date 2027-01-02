import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  IconBold,
  IconItalic,
  IconStrikethrough,
  IconCode,
  IconHighlight,
  IconLink,
  IconList,
  IconListNumbers,
  IconChecklist,
} from '@tabler/icons-react';
import type { CanvasElement, Camera } from '../types/canvas';
import {
  editorDomToRichText,
  getElementTextBoxGeometry,
  richTextToEditorHtml,
  type RichListKind,
} from '../utils/richText';

const BULLET_GLYPHS = ['•', '◦', '▪'] as const;

interface InlineRichTextEditorProps {
  element: CanvasElement;
  initialValue: string;
  selectAllOnMount?: boolean;
  camera: Camera;
  viewportW: number;
  viewportH: number;
  defaultFont: string;
  isDark: boolean;
  accentColor: string;
  onChange: (markdown: string) => void;
  onCommit: (markdown: string) => void;
}

function getLineElement(node: Node | null, root: HTMLElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur instanceof HTMLElement && cur.classList.contains('wb-rt-line')) {
      return cur;
    }
    cur = cur.parentNode;
  }
  return null;
}

function getContentSpan(lineEl: HTMLElement): HTMLElement {
  let content = lineEl.querySelector(':scope > .wb-rt-content') as HTMLElement | null;
  if (!content) {
    content = document.createElement('span');
    content.className = 'wb-rt-content';
    content.innerHTML = '<br>';
    lineEl.appendChild(content);
  }
  return content;
}

function isLineContentEmpty(contentEl: HTMLElement): boolean {
  const txt = (contentEl.textContent ?? '').replace(/\u200B/g, '');
  return txt.length === 0;
}

function setCaretAtStart(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  if (el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) {
    range.setStart(el.firstChild, 0);
  } else {
    range.setStart(el, 0);
  }
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

function setCaretAtEnd(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

function getCaretOffsetIn(container: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!container.contains(range.startContainer)) return null;
  const pre = range.cloneRange();
  pre.selectNodeContents(container);
  pre.setEnd(range.startContainer, range.startOffset);
  return pre.toString().length;
}

function renumberEditorLists(root: HTMLElement) {
  const lines = Array.from(root.children).filter(
    (c): c is HTMLElement => c instanceof HTMLElement && c.classList.contains('wb-rt-line'),
  );
  const counters: Record<number, number> = {};
  for (const line of lines) {
    const kind = (line.getAttribute('data-list') as RichListKind) || 'none';
    const indent = Math.max(0, Math.min(4, parseInt(line.getAttribute('data-indent') || '0', 10) || 0));
    if (kind !== 'number') {
      Object.keys(counters).forEach((k) => delete counters[Number(k)]);
      continue;
    }
    const next = (counters[indent] ?? 0) + 1;
    counters[indent] = next;
    line.setAttribute('data-num', String(next));
    const marker = line.querySelector(':scope > .wb-rt-marker') as HTMLElement | null;
    if (marker) marker.textContent = `${next}.`;
  }
}

function setLineKind(lineEl: HTMLElement, kind: RichListKind, indent: number, checked = false) {
  const safeIndent = Math.max(0, Math.min(4, indent));
  lineEl.setAttribute('data-list', kind);
  lineEl.setAttribute('data-indent', String(safeIndent));
  if (kind === 'check') {
    lineEl.setAttribute('data-checked', checked ? 'true' : 'false');
  } else {
    lineEl.removeAttribute('data-checked');
  }
  if (kind !== 'number') {
    lineEl.removeAttribute('data-num');
  }

  // Remove old marker/checkbox
  const oldMarker = lineEl.querySelector(':scope > .wb-rt-marker, :scope > .wb-rt-cb');
  if (oldMarker) oldMarker.remove();

  const content = getContentSpan(lineEl);

  if (kind === 'bullet') {
    const marker = document.createElement('span');
    marker.className = 'wb-rt-marker';
    marker.contentEditable = 'false';
    marker.textContent = BULLET_GLYPHS[safeIndent % BULLET_GLYPHS.length];
    lineEl.insertBefore(marker, content);
  } else if (kind === 'number') {
    const marker = document.createElement('span');
    marker.className = 'wb-rt-marker';
    marker.contentEditable = 'false';
    marker.textContent = '1.';
    lineEl.insertBefore(marker, content);
  } else if (kind === 'check') {
    const cb = document.createElement('span');
    cb.className = 'wb-rt-cb';
    cb.contentEditable = 'false';
    cb.setAttribute('role', 'checkbox');
    cb.setAttribute('aria-checked', checked ? 'true' : 'false');
    lineEl.insertBefore(cb, content);
  }
}

function createLineElement(kind: RichListKind, indent: number, checked = false, contentNodes?: DocumentFragment): HTMLElement {
  const div = document.createElement('div');
  div.className = 'wb-rt-line';
  const content = document.createElement('span');
  content.className = 'wb-rt-content';
  if (contentNodes && contentNodes.childNodes.length > 0 && (contentNodes.textContent ?? '').length > 0) {
    content.appendChild(contentNodes);
  } else {
    content.innerHTML = '<br>';
  }
  div.appendChild(content);
  setLineKind(div, kind, indent, checked);
  return div;
}

export const InlineRichTextEditor: React.FC<InlineRichTextEditorProps> = ({
  element,
  initialValue,
  selectAllOnMount = false,
  camera,
  viewportW,
  viewportH,
  defaultFont,
  isDark,
  accentColor,
  onChange,
  onCommit,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const committedRef = useRef(false);
  const lastMarkdownRef = useRef(initialValue);

  const geo = getElementTextBoxGeometry(element, defaultFont, isDark);
  const zoom = camera.zoom;
  const screenX = geo.x * zoom + camera.x;
  const screenY = geo.y * zoom + camera.y;
  const screenW = Math.max(48, geo.w * zoom);
  const screenH = Math.max(24, geo.h * zoom);

  const fontSizePx = Math.max(8, geo.fontSize * zoom);
  const paraGapPx = Math.max(0, geo.paragraphSpacing * zoom);
  const indentStepPx = Math.max(12, Math.round(fontSizePx * 1.15));
  const cbSizePx = Math.max(10, Math.min(20, Math.round(fontSizePx * 0.88)));

  const emitChange = useCallback(() => {
    const root = editorRef.current;
    if (!root) return;
    const md = editorDomToRichText(root);
    lastMarkdownRef.current = md;
    onChange(md);
  }, [onChange]);

  const commitNow = useCallback(() => {
    if (committedRef.current) return;
    committedRef.current = true;
    const root = editorRef.current;
    const md = root ? editorDomToRichText(root) : lastMarkdownRef.current;
    onCommit(md);
  }, [onCommit]);

  // Initialize HTML once on mount and focus caret
  useLayoutEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    root.innerHTML = richTextToEditorHtml(initialValue);
    renumberEditorLists(root);
    root.focus();

    const sel = window.getSelection();
    if (!sel) return;
    if (selectAllOnMount && initialValue.trim().length > 0) {
      const range = document.createRange();
      range.selectNodeContents(root);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      const lastLine = root.lastElementChild as HTMLElement | null;
      if (lastLine) {
        setCaretAtEnd(getContentSpan(lastLine));
      } else {
        setCaretAtEnd(root);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.id]);

  // Commit on outside mousedown so clicking anywhere on canvas commits immediately
  useEffect(() => {
    const handleOutsideMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      commitNow();
    };
    window.addEventListener('mousedown', handleOutsideMouseDown, true);
    return () => window.removeEventListener('mousedown', handleOutsideMouseDown, true);
  }, [commitNow]);

  // Wrap or toggle inline tag around current selection
  const toggleInlineFormat = useCallback(
    (kind: 'bold' | 'italic' | 'strike' | 'code' | 'highlight' | 'link') => {
      const root = editorRef.current;
      if (!root) return;
      root.focus();

      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) return;

      const tagMap: Record<typeof kind, string> = {
        bold: 'strong',
        italic: 'em',
        strike: 'del',
        code: 'code',
        highlight: 'mark',
        link: 'a',
      };
      const tagName = tagMap[kind];

      // Check if selection is already inside the target tag -> unwrap
      let ancestor: Node | null = range.commonAncestorContainer;
      let existingEl: HTMLElement | null = null;
      while (ancestor && ancestor !== root) {
        if (ancestor instanceof HTMLElement) {
          const t = ancestor.tagName.toLowerCase();
          if (
            t === tagName ||
            (kind === 'bold' && t === 'b') ||
            (kind === 'italic' && t === 'i') ||
            (kind === 'strike' && (t === 's' || t === 'strike'))
          ) {
            existingEl = ancestor;
            break;
          }
        }
        ancestor = ancestor.parentNode;
      }

      if (existingEl && existingEl.parentNode) {
        const parent = existingEl.parentNode;
        const first = existingEl.firstChild;
        const last = existingEl.lastChild;
        while (existingEl.firstChild) {
          parent.insertBefore(existingEl.firstChild, existingEl);
        }
        parent.removeChild(existingEl);
        if (first && last) {
          const newRange = document.createRange();
          newRange.setStartBefore(first);
          newRange.setEndAfter(last);
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
        emitChange();
        return;
      }

      let linkHref = 'https://example.com';
      if (kind === 'link') {
        const entered = window.prompt('Link URL', 'https://');
        if (!entered) return;
        linkHref = entered.trim();
      }

      const wrapper = document.createElement(tagName);
      if (kind === 'link') {
        wrapper.setAttribute('href', linkHref);
        wrapper.setAttribute('data-href', linkHref);
      }

      if (range.collapsed) {
        const placeholders: Record<typeof kind, string> = {
          bold: 'bold',
          italic: 'italic',
          strike: 'strike',
          code: 'code',
          highlight: 'highlight',
          link: 'Link',
        };
        wrapper.textContent = placeholders[kind];
        range.insertNode(wrapper);
        const newRange = document.createRange();
        newRange.selectNodeContents(wrapper);
        sel.removeAllRanges();
        sel.addRange(newRange);
      } else {
        const frag = range.extractContents();
        wrapper.appendChild(frag);
        range.insertNode(wrapper);
        const newRange = document.createRange();
        newRange.selectNodeContents(wrapper);
        sel.removeAllRanges();
        sel.addRange(newRange);
      }

      emitChange();
    },
    [emitChange],
  );

  // Toggle list mode on the active line (or all lines intersecting selection)
  const toggleListMode = useCallback(
    (mode: 'bullet' | 'number' | 'check') => {
      const root = editorRef.current;
      if (!root) return;
      root.focus();

      const sel = window.getSelection();
      const lines = Array.from(root.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && c.classList.contains('wb-rt-line'),
      );
      if (lines.length === 0) return;

      let targetLines: HTMLElement[] = [];
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        targetLines = lines.filter((ln) => range.intersectsNode(ln));
      }
      if (targetLines.length === 0) {
        const active = sel?.anchorNode ? getLineElement(sel.anchorNode, root) : null;
        targetLines = [active || lines[lines.length - 1]];
      }

      const allMatch = targetLines.every((ln) => ln.getAttribute('data-list') === mode);
      for (const ln of targetLines) {
        const curIndent = parseInt(ln.getAttribute('data-indent') || '0', 10) || 0;
        if (allMatch) {
          setLineKind(ln, 'none', 0, false);
        } else {
          setLineKind(ln, mode, curIndent, false);
        }
      }

      renumberEditorLists(root);
      const lastTarget = targetLines[targetLines.length - 1];
      if (lastTarget) setCaretAtEnd(getContentSpan(lastTarget));
      emitChange();
    },
    [emitChange],
  );

  // Handle checkbox click directly inside the editor
  const handleEditorMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const cb = target.closest('.wb-rt-cb') as HTMLElement | null;
      if (cb) {
        e.preventDefault();
        const lineEl = cb.closest('.wb-rt-line') as HTMLElement | null;
        if (lineEl) {
          const nextChecked = lineEl.getAttribute('data-checked') !== 'true';
          lineEl.setAttribute('data-checked', nextChecked ? 'true' : 'false');
          cb.setAttribute('aria-checked', nextChecked ? 'true' : 'false');
          emitChange();
        }
      }
    },
    [emitChange],
  );

  // Handle live Markdown auto-triggers on input (e.g. "- ", "* ", "1. ", "[] ", "[ ] ", "[x] ")
  const handleInput = useCallback(() => {
    const root = editorRef.current;
    if (!root) return;

    // Ensure root always has at least one .wb-rt-line
    if (root.children.length === 0) {
      const line = createLineElement('none', 0);
      root.appendChild(line);
      setCaretAtStart(getContentSpan(line));
      emitChange();
      return;
    }

    // Check if the current plain line starts with a Markdown list shortcut
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
      const lineEl = getLineElement(sel.anchorNode, root);
      if (lineEl && lineEl.getAttribute('data-list') === 'none') {
        const content = getContentSpan(lineEl);
        const text = (content.textContent ?? '').replace(/\u00A0/g, ' ');
        const offset = getCaretOffsetIn(content);

        let matchedKind: RichListKind | null = null;
        let matchedChecked = false;
        let stripLen = 0;

        if (/^([-*•])\s/.test(text) && offset !== null && offset >= 2) {
          matchedKind = 'bullet';
          stripLen = 2;
        } else if (/^1[.)]\s/.test(text) && offset !== null && offset >= 3) {
          matchedKind = 'number';
          stripLen = 3;
        } else {
          const cbMatch = /^(\[\s?\]|\[[xX]\])\s/.exec(text);
          if (cbMatch && offset !== null && offset >= cbMatch[0].length) {
            matchedKind = 'check';
            matchedChecked = /^\[[xX]\]/.test(cbMatch[1]);
            stripLen = cbMatch[0].length;
          }
        }

        if (matchedKind) {
          const rest = text.slice(stripLen);
          content.textContent = rest;
          if (!rest) content.innerHTML = '<br>';
          setLineKind(lineEl, matchedKind, 0, matchedChecked);
          renumberEditorLists(root);
          setCaretAtStart(content);
        }
      }
    }

    emitChange();
  }, [emitChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const root = editorRef.current;
      if (!root) return;
      const meta = e.metaKey || e.ctrlKey;

      // Escape or Cmd/Ctrl+Enter commits
      if (e.key === 'Escape' || (e.key === 'Enter' && meta)) {
        e.preventDefault();
        commitNow();
        return;
      }

      // Inline formatting keyboard shortcuts
      if (meta && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'b' && !e.shiftKey) { e.preventDefault(); toggleInlineFormat('bold'); return; }
        if (k === 'i' && !e.shiftKey) { e.preventDefault(); toggleInlineFormat('italic'); return; }
        if (k === 'e' && !e.shiftKey) { e.preventDefault(); toggleInlineFormat('code'); return; }
        if (k === 'k' && !e.shiftKey) { e.preventDefault(); toggleInlineFormat('link'); return; }
        if (k === 'x' && e.shiftKey) { e.preventDefault(); toggleInlineFormat('strike'); return; }
        if (k === 'h' && e.shiftKey) { e.preventDefault(); toggleInlineFormat('highlight'); return; }
      }

      // Tab / Shift+Tab: indent / outdent current line
      if (e.key === 'Tab' && !meta && !e.altKey) {
        e.preventDefault();
        const sel = window.getSelection();
        const lineEl = sel?.anchorNode ? getLineElement(sel.anchorNode, root) : null;
        if (lineEl) {
          const kind = (lineEl.getAttribute('data-list') as RichListKind) || 'none';
          const curIndent = parseInt(lineEl.getAttribute('data-indent') || '0', 10) || 0;
          const nextIndent = e.shiftKey ? Math.max(0, curIndent - 1) : Math.min(4, curIndent + 1);
          if (kind !== 'none') {
            const checked = lineEl.getAttribute('data-checked') === 'true';
            setLineKind(lineEl, kind, nextIndent, checked);
            renumberEditorLists(root);
            emitChange();
          }
        }
        return;
      }

      // Enter: smart list continuation & double-Enter exit
      if (e.key === 'Enter' && !meta && !e.altKey) {
        e.preventDefault();
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        const lineEl = getLineElement(range.startContainer, root);
        if (!lineEl) return;

        const content = getContentSpan(lineEl);
        const kind = (lineEl.getAttribute('data-list') as RichListKind) || 'none';
        const indent = parseInt(lineEl.getAttribute('data-indent') || '0', 10) || 0;

        // If on an empty list item -> exit list mode cleanly
        if (kind !== 'none' && isLineContentEmpty(content) && !e.shiftKey) {
          setLineKind(lineEl, 'none', 0, false);
          renumberEditorLists(root);
          setCaretAtStart(content);
          emitChange();
          return;
        }

        // Delete any active selection first
        if (!range.collapsed) {
          range.deleteContents();
        }

        // Extract trailing content after caret to move into the new line
        const afterRange = document.createRange();
        afterRange.setStart(range.startContainer, range.startOffset);
        afterRange.setEnd(content, content.childNodes.length);
        const trailingFrag = afterRange.extractContents();

        if (isLineContentEmpty(content)) {
          content.innerHTML = '<br>';
        }

        const nextKind: RichListKind = e.shiftKey ? 'none' : kind;
        const nextIndent = e.shiftKey ? 0 : indent;
        const newLine = createLineElement(nextKind, nextIndent, false, trailingFrag);
        lineEl.after(newLine);
        renumberEditorLists(root);
        setCaretAtStart(getContentSpan(newLine));
        emitChange();
        return;
      }

      // Backspace at start of a list item -> outdent or remove list marker
      if (e.key === 'Backspace' && !meta && !e.altKey) {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return;
        const lineEl = getLineElement(sel.anchorNode, root);
        if (!lineEl) return;
        const content = getContentSpan(lineEl);
        const offset = getCaretOffsetIn(content);
        const kind = (lineEl.getAttribute('data-list') as RichListKind) || 'none';
        const indent = parseInt(lineEl.getAttribute('data-indent') || '0', 10) || 0;

        if (offset === 0) {
          if (kind !== 'none') {
            e.preventDefault();
            if (indent > 0) {
              const checked = lineEl.getAttribute('data-checked') === 'true';
              setLineKind(lineEl, kind, indent - 1, checked);
            } else {
              setLineKind(lineEl, 'none', 0, false);
            }
            renumberEditorLists(root);
            setCaretAtStart(content);
            emitChange();
            return;
          }

          // Merge with previous line cleanly
          const prevLine = lineEl.previousElementSibling as HTMLElement | null;
          if (prevLine && prevLine.classList.contains('wb-rt-line')) {
            e.preventDefault();
            const prevContent = getContentSpan(prevLine);
            const prevWasEmpty = isLineContentEmpty(prevContent);
            if (prevWasEmpty) prevContent.innerHTML = '';

            // Marker node to restore caret at exact join point
            const caretAnchor = document.createTextNode('\u200B');
            prevContent.appendChild(caretAnchor);

            if (!isLineContentEmpty(content)) {
              while (content.firstChild) {
                prevContent.appendChild(content.firstChild);
              }
            }
            if (isLineContentEmpty(prevContent)) {
              prevContent.innerHTML = '<br>';
              setCaretAtStart(prevContent);
            } else {
              const r = document.createRange();
              r.setStartAfter(caretAnchor);
              r.collapse(true);
              sel.removeAllRanges();
              sel.addRange(r);
            }
            lineEl.remove();
            renumberEditorLists(root);
            emitChange();
          }
        }
      }
    },
    [commitNow, emitChange, toggleInlineFormat],
  );

  // Paste as plain text (preserves clean line breaks / Markdown)
  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const text = e.clipboardData.getData('text/plain');
      if (!text) return;
      document.execCommand('insertText', false, text);
      emitChange();
    },
    [emitChange],
  );

  // Position the compact floating mini toolbar directly above the active element
  const toolbarWidth = 286;
  const toolbarLeft = Math.max(12, Math.min(viewportW - toolbarWidth - 12, screenX + (screenW - toolbarWidth) / 2));
  const toolbarTop = Math.max(10, Math.min(viewportH - 52, screenY - 44));

  const justifyContent =
    geo.verticalAlign === 'middle' ? 'center' : geo.verticalAlign === 'bottom' ? 'flex-end' : 'flex-start';

  const toolbarBtnCls = isDark
    ? 'flex h-7 w-7 items-center justify-center rounded-md text-slate-300 transition hover:bg-[#2e2d39] hover:text-white active:scale-95'
    : 'flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition hover:bg-[#f1f0ff] hover:text-slate-950 active:scale-95';

  return (
    <div ref={containerRef} className="pointer-events-none fixed inset-0 z-50">
      {/* Scoped WYSIWYG styles matching canvas rendering */}
      <style>{`
        .wb-rt-editor {
          outline: none;
          word-break: break-word;
          white-space: pre-wrap;
          caret-color: ${accentColor};
        }
        .wb-rt-editor .wb-rt-line {
          display: flex;
          align-items: flex-start;
          min-height: 1.15em;
        }
        .wb-rt-editor .wb-rt-line + .wb-rt-line {
          margin-top: ${paraGapPx}px;
        }
        .wb-rt-editor .wb-rt-line[data-indent="1"] { padding-left: ${indentStepPx}px; }
        .wb-rt-editor .wb-rt-line[data-indent="2"] { padding-left: ${indentStepPx * 2}px; }
        .wb-rt-editor .wb-rt-line[data-indent="3"] { padding-left: ${indentStepPx * 3}px; }
        .wb-rt-editor .wb-rt-line[data-indent="4"] { padding-left: ${indentStepPx * 4}px; }
        .wb-rt-editor .wb-rt-line[data-list="bullet"],
        .wb-rt-editor .wb-rt-line[data-list="number"],
        .wb-rt-editor .wb-rt-line[data-list="check"] {
          text-align: left;
        }
        .wb-rt-editor .wb-rt-marker {
          flex: 0 0 auto;
          min-width: ${Math.max(14, Math.round(fontSizePx * 1.15))}px;
          padding-right: ${Math.max(4, Math.round(fontSizePx * 0.28))}px;
          opacity: 0.85;
          user-select: none;
        }
        .wb-rt-editor .wb-rt-cb {
          flex: 0 0 auto;
          width: ${cbSizePx}px;
          height: ${cbSizePx}px;
          margin-right: ${Math.max(5, Math.round(fontSizePx * 0.42))}px;
          margin-top: ${Math.max(1, Math.round((fontSizePx * geo.lineHeight - cbSizePx) / 2))}px;
          border-radius: ${Math.max(2, Math.round(3 * zoom))}px;
          border: ${Math.max(1.2, 1.4 * zoom)}px solid currentColor;
          opacity: 0.65;
          cursor: pointer;
          position: relative;
          box-sizing: border-box;
          transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease;
        }
        .wb-rt-editor .wb-rt-line[data-checked="true"] > .wb-rt-cb {
          background-color: ${accentColor};
          border-color: ${accentColor};
          opacity: 1;
        }
        .wb-rt-editor .wb-rt-line[data-checked="true"] > .wb-rt-cb::after {
          content: '';
          position: absolute;
          left: 26%;
          top: 12%;
          width: 44%;
          height: 68%;
          border: solid #ffffff;
          border-width: 0 ${Math.max(1.4, cbSizePx * 0.14)}px ${Math.max(1.4, cbSizePx * 0.14)}px 0;
          transform: rotate(42deg);
        }
        .wb-rt-editor .wb-rt-content {
          flex: 1 1 auto;
          min-width: 0;
        }
        .wb-rt-editor .wb-rt-line[data-checked="true"] > .wb-rt-content {
          text-decoration: line-through;
          opacity: 0.52;
        }
        .wb-rt-editor code {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 0.88em;
          padding: 0 ${Math.max(2, Math.round(fontSizePx * 0.24))}px;
          border-radius: 4px;
          background: ${isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.08)'};
        }
        .wb-rt-editor mark {
          background: ${isDark ? 'rgba(250, 204, 21, 0.30)' : 'rgba(250, 204, 21, 0.48)'};
          color: inherit;
          padding: 0 2px;
          border-radius: 3px;
        }
        .wb-rt-editor a {
          color: ${accentColor};
          text-decoration: underline;
        }
      `}</style>

      {/* Compact floating rich-text mini toolbar */}
      <div
        className={`pointer-events-auto fixed flex items-center gap-0.5 rounded-xl border px-1.5 py-1 shadow-lg backdrop-blur-md ${
          isDark
            ? 'border-[#34343f] bg-[#232329]/95 text-[#e3e3ea]'
            : 'border-[#e6e6ef] bg-white/95 text-[#1b1b1f]'
        }`}
        style={{ left: toolbarLeft, top: toolbarTop }}
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <button type="button" className={toolbarBtnCls} title="Bold (⌘B)" onClick={() => toggleInlineFormat('bold')}>
          <IconBold size={14} stroke={2.1} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Italic (⌘I)" onClick={() => toggleInlineFormat('italic')}>
          <IconItalic size={14} stroke={2} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Strikethrough (⌘⇧X)" onClick={() => toggleInlineFormat('strike')}>
          <IconStrikethrough size={14} stroke={2} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Inline code (⌘E)" onClick={() => toggleInlineFormat('code')}>
          <IconCode size={14} stroke={2} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Highlight (⌘⇧H)" onClick={() => toggleInlineFormat('highlight')}>
          <IconHighlight size={14} stroke={2} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Link (⌘K)" onClick={() => toggleInlineFormat('link')}>
          <IconLink size={14} stroke={2} />
        </button>
        <div className={`mx-0.5 h-4 w-px ${isDark ? 'bg-[#34343f]' : 'bg-[#e6e6ef]'}`} />
        <button type="button" className={toolbarBtnCls} title="Bullet list (- )" onClick={() => toggleListMode('bullet')}>
          <IconList size={14} stroke={2} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Numbered list (1. )" onClick={() => toggleListMode('number')}>
          <IconListNumbers size={14} stroke={2} />
        </button>
        <button type="button" className={toolbarBtnCls} title="Checklist ([ ] )" onClick={() => toggleListMode('check')}>
          <IconChecklist size={14} stroke={2} />
        </button>
      </div>

      {/* Transparent in-place WYSIWYG editor overlaid directly inside the element */}
      <div
        className="pointer-events-auto fixed flex flex-col"
        style={{
          left: screenX,
          top: screenY,
          width: screenW,
          minHeight: screenH,
          maxHeight: geo.textOverflow !== 'visible' ? screenH : undefined,
          overflow: geo.textOverflow !== 'visible' ? 'hidden' : 'visible',
          justifyContent,
          transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
          transformOrigin: 'center center',
          borderRadius: element.type === 'text' ? 4 : 2,
          outline: element.type === 'text' ? `1.5px solid ${accentColor}` : 'none',
          outlineOffset: element.type === 'text' ? 4 : 0,
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <div
          ref={editorRef}
          className="wb-rt-editor w-full"
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          style={{
            fontFamily: geo.fontFamily,
            fontSize: `${fontSizePx}px`,
            fontWeight: geo.fontWeight,
            fontStyle: geo.fontStyle,
            lineHeight: geo.lineHeight,
            letterSpacing: geo.letterSpacing ? `${geo.letterSpacing}em` : undefined,
            textAlign: geo.textAlign,
            textTransform: geo.textTransform,
            textDecoration: geo.textDecoration !== 'none' ? geo.textDecoration : undefined,
            color: geo.color,
          }}
          onMouseDown={handleEditorMouseDown}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
        />
      </div>
    </div>
  );
};
