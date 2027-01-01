import type { CanvasElement } from '../types/canvas';
import { getBounds } from './geometry';

export interface TextSlot {
  key: string;
  label: string;
  /** World-space bounding box of the text slot */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Current plain text value (without internal delimiters or prefixes) */
  value: string;
  /** Base world-space font size */
  fontSize: number;
  fontWeight?: 'normal' | 'bold';
  align?: 'left' | 'center' | 'right';
  multiline?: boolean;
  /** Visual surface hint for the inline editor */
  tone?: 'surface' | 'accent' | 'dark';
  /** Safely serializes the edited value back into `el.text` without breaking sibling slots */
  apply: (nextValue: string) => string;
}

const cleanSingleLine = (val: string) => val.replace(/\r?\n/g, ' ').trim();
const cleanPipeSegment = (val: string) => val.replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
const cleanSlashSegment = (val: string) => val.replace(/\//g, ' ').replace(/\r?\n/g, ' ').trim();

function splitLinesWithDefaults(raw: string | undefined, defaults: string[]): string[] {
  const actual = (raw ?? '').split('\n');
  const len = Math.max(actual.length, defaults.length);
  const out: string[] = [];
  for (let i = 0; i < len; i++) {
    const v = actual[i];
    out.push(v !== undefined && v.length > 0 ? v : (defaults[i] ?? ''));
  }
  return out;
}

function splitPipesWithDefaults(raw: string | undefined, defaults: string[]): string[] {
  const actual = (raw ?? '').split('|').map((s) => s.trim()).filter(Boolean);
  return actual.length > 0 ? actual : [...defaults];
}

function replaceLine(lines: string[], idx: number, nextVal: string, sanitize = cleanSingleLine): string {
  const copy = [...lines];
  while (copy.length <= idx) copy.push('');
  copy[idx] = sanitize(nextVal);
  return copy.join('\n');
}

function replacePipe(items: string[], idx: number, nextVal: string): string {
  const copy = [...items];
  while (copy.length <= idx) copy.push('');
  copy[idx] = cleanPipeSegment(nextVal) || 'Item';
  return copy.join(' | ');
}

function replaceLinePipe(lines: string[], lineIdx: number, itemIdx: number, defaultLine: string, nextVal: string): string {
  const copy = [...lines];
  while (copy.length <= lineIdx) copy.push(defaultLine);
  const parts = (copy[lineIdx] || defaultLine).split('|').map((p) => p.trim());
  while (parts.length <= itemIdx) parts.push('');
  parts[itemIdx] = cleanPipeSegment(nextVal);
  copy[lineIdx] = parts.join(' | ');
  return copy.join('\n');
}

function replaceSlash(items: string[], idx: number, nextVal: string): string {
  const copy = [...items];
  while (copy.length <= idx) copy.push('');
  copy[idx] = cleanSlashSegment(nextVal) || 'Item';
  return copy.join(' / ');
}

export function getElementTextSlots(el: CanvasElement): TextSlot[] {
  const b = getBounds(el);
  const fsz = (def: number) => Math.max(9, Math.round(el.fontSize ? def * (el.fontSize / 14) : def));
  const raw = el.text || '';
  const lines = raw.split('\n');
  const slots: TextSlot[] = [];

  // ── Structured Non-Wireframe Elements ────────────────────────────────────
  if (el.type === 'frame') {
    slots.push({
      key: 'title',
      label: 'Frame title',
      x: b.x,
      y: b.y - 26,
      w: Math.max(120, Math.min(b.w, 220)),
      h: 24,
      value: raw || 'Frame',
      fontSize: 12,
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'swimlane') {
    const laneNames = raw.split('\n').map((s) => s.trim()).filter(Boolean);
    const lanes = laneNames.length > 0 ? laneNames : ['Lane 1', 'Lane 2'];
    const vertical = el.swimlaneOrientation === 'vertical';
    const headerSize = vertical ? 38 : 112;
    lanes.forEach((name, i) => {
      if (vertical) {
        const colW = b.w / lanes.length;
        slots.push({
          key: `lane-${i}`,
          label: `Lane ${i + 1}`,
          x: b.x + i * colW + 6,
          y: b.y + 6,
          w: Math.max(60, colW - 12),
          h: headerSize - 12,
          value: name,
          fontSize: fsz(13),
          fontWeight: 'bold',
          align: 'center',
          apply: (v) => replaceLine(lanes, i, v),
        });
      } else {
        const rowH = b.h / lanes.length;
        slots.push({
          key: `lane-${i}`,
          label: `Lane ${i + 1}`,
          x: b.x + 6,
          y: b.y + i * rowH + Math.max(6, (rowH - 28) / 2),
          w: headerSize - 12,
          h: 28,
          value: name,
          fontSize: fsz(13),
          fontWeight: 'bold',
          align: 'center',
          apply: (v) => replaceLine(lanes, i, v),
        });
      }
    });
    return slots;
  }

  if (el.type === 'note-todo') {
    const norm = splitLinesWithDefaults(raw, ['TODO', 'Review onboarding copy', '@owner • Today']);
    slots.push(
      {
        key: 'status',
        label: 'Status',
        x: b.x + 12,
        y: b.y + 10,
        w: 84,
        h: 22,
        value: norm[0],
        fontSize: 10.5,
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'title',
        label: 'Task title',
        x: b.x + 12,
        y: b.y + 40,
        w: Math.max(80, b.w - 24),
        h: Math.max(36, b.h - 74),
        value: norm[1],
        fontSize: fsz(13.5),
        fontWeight: 'bold',
        align: 'left',
        multiline: true,
        apply: (v) => replaceLine(norm, 1, v),
      },
      {
        key: 'meta',
        label: 'Assignee & due',
        x: b.x + 12,
        y: b.y + b.h - 28,
        w: Math.max(80, b.w - 24),
        h: 22,
        value: norm[2],
        fontSize: 11,
        align: 'left',
        apply: (v) => replaceLine(norm, 2, v),
      },
    );
    return slots;
  }

  if (el.type === 'note-feedback') {
    const norm = splitLinesWithDefaults(raw, ['Reviewer', 'Add feedback comment here']);
    slots.push(
      {
        key: 'author',
        label: 'Author',
        x: b.x + 42,
        y: b.y + 12,
        w: Math.max(80, b.w - 54),
        h: 24,
        value: norm[0],
        fontSize: fsz(12.5),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'body',
        label: 'Comment',
        x: b.x + 14,
        y: b.y + 42,
        w: Math.max(80, b.w - 28),
        h: Math.max(40, b.h - 54),
        value: norm.slice(1).join('\n'),
        fontSize: fsz(12.5),
        align: 'left',
        multiline: true,
        apply: (v) => `${norm[0]}\n${v.trim()}`,
      },
    );
    return slots;
  }

  if (el.type === 'note-decision') {
    const norm = splitLinesWithDefaults(raw, ['Decision', 'Summarize agreed outcome']);
    slots.push(
      {
        key: 'title',
        label: 'Decision heading',
        x: b.x + 16,
        y: b.y + 12,
        w: Math.max(80, b.w - 32),
        h: 26,
        value: norm[0],
        fontSize: fsz(13.5),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'body',
        label: 'Decision details',
        x: b.x + 16,
        y: b.y + 42,
        w: Math.max(80, b.w - 32),
        h: Math.max(40, b.h - 54),
        value: norm.slice(1).join('\n'),
        fontSize: fsz(12.5),
        align: 'left',
        multiline: true,
        apply: (v) => `${norm[0]}\n${v.trim()}`,
      },
    );
    return slots;
  }

  if (el.type === 'note-card') {
    const norm = splitLinesWithDefaults(raw, ['Index Card', 'Add notes here']);
    slots.push(
      {
        key: 'title',
        label: 'Card title',
        x: b.x + 14,
        y: b.y + 10,
        w: Math.max(80, b.w - 28),
        h: 26,
        value: norm[0],
        fontSize: fsz(13.5),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'body',
        label: 'Card notes',
        x: b.x + 14,
        y: b.y + 44,
        w: Math.max(80, b.w - 28),
        h: Math.max(44, b.h - 56),
        value: norm.slice(1).join('\n'),
        fontSize: fsz(12.5),
        align: 'left',
        multiline: true,
        apply: (v) => `${norm[0]}\n${v.trim()}`,
      },
    );
    return slots;
  }

  if (el.type === 'note-quote') {
    const norm = splitLinesWithDefaults(raw, ['"Add quote here"', '— Attribution']);
    slots.push(
      {
        key: 'quote',
        label: 'Quote',
        x: b.x + 18,
        y: b.y + 24,
        w: Math.max(80, b.w - 36),
        h: Math.max(44, b.h - 62),
        value: norm[0],
        fontSize: fsz(13),
        align: 'left',
        multiline: true,
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'author',
        label: 'Attribution',
        x: b.x + 18,
        y: b.y + b.h - 32,
        w: Math.max(80, b.w - 36),
        h: 22,
        value: norm[1],
        fontSize: fsz(11.5),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  if (el.type === 'link-card') {
    const norm = splitLinesWithDefaults(raw, ['Reference Link', 'Short summary of the linked resource']);
    slots.push(
      {
        key: 'title',
        label: 'Link title',
        x: b.x + 14,
        y: b.y + 14,
        w: Math.max(80, b.w - 28),
        h: 26,
        value: norm[0],
        fontSize: fsz(13.5),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'desc',
        label: 'Summary',
        x: b.x + 14,
        y: b.y + 42,
        w: Math.max(80, b.w - 28),
        h: Math.max(30, b.h - 72),
        value: norm[1],
        fontSize: fsz(11.5),
        align: 'left',
        multiline: true,
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  // Only wireframes below
  if (!el.type.startsWith('wf-')) return slots;

  // ── Lo-Fi Wireframe Devices & Single-Slot Elements ───────────────────────
  if (['wf-phone', 'wf-android', 'wf-tablet', 'wf-tablet-port', 'wf-laptop'].includes(el.type)) {
    slots.push({
      key: 'label',
      label: 'Device label',
      x: b.x + 4,
      y: b.y - 24,
      w: Math.max(120, Math.min(b.w, 220)),
      h: 22,
      value: raw || el.type.replace('wf-', ''),
      fontSize: 12,
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-watch') {
    slots.push({
      key: 'label',
      label: 'Watch text',
      x: b.x + 12,
      y: b.y + b.h / 2 - 26,
      w: Math.max(60, b.w - 24),
      h: 26,
      value: raw || '10:09',
      fontSize: fsz(14),
      fontWeight: 'bold',
      align: 'center',
      tone: 'dark',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-browser') {
    slots.push({
      key: 'url',
      label: 'Browser URL',
      x: b.x + 76,
      y: b.y + 8,
      w: Math.max(80, b.w - 110),
      h: 22,
      value: raw || 'app.example.com',
      fontSize: fsz(11.5),
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-navbar') {
    slots.push({
      key: 'title',
      label: 'Navbar title',
      x: b.x + 40,
      y: b.y + (b.h - 28) / 2,
      w: Math.max(80, b.w - 80),
      h: 28,
      value: raw || 'Title',
      fontSize: fsz(14),
      fontWeight: 'bold',
      align: 'center',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-button' || el.type === 'wf-btn-outline') {
    slots.push({
      key: 'label',
      label: 'Button label',
      x: b.x + 6,
      y: b.y + (b.h - 28) / 2,
      w: Math.max(56, b.w - 12),
      h: Math.min(b.h - 4, 30),
      value: raw || 'Button',
      fontSize: fsz(13),
      fontWeight: 'bold',
      align: 'center',
      tone: el.type === 'wf-button' ? 'accent' : 'surface',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-input' || el.type === 'wf-dropdown' || el.type === 'wf-datepicker') {
    slots.push({
      key: 'placeholder',
      label: 'Input text',
      x: b.x + 8,
      y: b.y + (b.h - 28) / 2,
      w: Math.max(60, b.w - 34),
      h: Math.min(b.h - 4, 28),
      value: raw || 'Placeholder...',
      fontSize: fsz(12.5),
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-textarea') {
    slots.push({
      key: 'text',
      label: 'Text area',
      x: b.x + 8,
      y: b.y + 8,
      w: Math.max(80, b.w - 16),
      h: Math.max(40, b.h - 16),
      value: raw,
      fontSize: fsz(12.5),
      align: 'left',
      multiline: true,
      apply: (v) => v,
    });
    return slots;
  }

  if (el.type === 'wf-richtext') {
    slots.push({
      key: 'text',
      label: 'Rich text body',
      x: b.x + 10,
      y: b.y + 40,
      w: Math.max(80, b.w - 20),
      h: Math.max(40, b.h - 48),
      value: raw,
      fontSize: fsz(12.5),
      align: 'left',
      multiline: true,
      apply: (v) => v,
    });
    return slots;
  }

  if (el.type === 'wf-search') {
    slots.push({
      key: 'query',
      label: 'Search placeholder',
      x: b.x + 30,
      y: b.y + (b.h - 26) / 2,
      w: Math.max(60, b.w - 40),
      h: 26,
      value: raw || 'Search...',
      fontSize: fsz(12.5),
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-toggle') {
    const match = /^(\[(?:on|off)\]\s*)/i.exec(raw);
    const prefix = match ? match[1] : '';
    const display = (match ? raw.slice(prefix.length) : raw) || 'Enable notifications';
    slots.push({
      key: 'label',
      label: 'Toggle label',
      x: b.x + 2,
      y: b.y + (b.h - 26) / 2,
      w: Math.max(60, b.w - 54),
      h: 26,
      value: display,
      fontSize: fsz(13),
      align: 'left',
      apply: (v) => `${prefix}${cleanSingleLine(v)}`,
    });
    return slots;
  }

  if (el.type === 'wf-check') {
    const match = /^(\[(?:x| )\]\s*)/i.exec(raw);
    const prefix = match ? match[1] : '';
    const display = (match ? raw.slice(prefix.length) : raw) || 'Accept terms';
    slots.push({
      key: 'label',
      label: 'Checkbox label',
      x: b.x + 26,
      y: b.y + (b.h - 26) / 2,
      w: Math.max(60, b.w - 30),
      h: 26,
      value: display,
      fontSize: fsz(13),
      align: 'left',
      apply: (v) => `${prefix}${cleanSingleLine(v)}`,
    });
    return slots;
  }

  if (el.type === 'wf-slider' || el.type === 'wf-progress') {
    slots.push({
      key: 'label',
      label: el.type === 'wf-slider' ? 'Slider label' : 'Progress label',
      x: b.x + 2,
      y: b.y - 2,
      w: Math.max(80, b.w - 4),
      h: 22,
      value: raw || (el.type === 'wf-slider' ? 'Volume 65%' : 'Upload 65%'),
      fontSize: fsz(12),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-image' || el.type === 'wf-carousel') {
    slots.push({
      key: 'label',
      label: 'Image caption',
      x: b.x + Math.max(8, b.w / 2 - 72),
      y: b.y + b.h / 2 - 14,
      w: Math.min(b.w - 16, 144),
      h: 28,
      value: raw || (el.type === 'wf-carousel' ? 'Slide 1 / 4' : 'Image'),
      fontSize: fsz(12),
      fontWeight: 'bold',
      align: 'center',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-video') {
    slots.push({
      key: 'time',
      label: 'Video timestamp',
      x: b.x + b.w - 114,
      y: b.y + b.h - 44,
      w: 102,
      h: 22,
      value: raw || '01:24 / 04:10',
      fontSize: fsz(11),
      align: 'right',
      tone: 'dark',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-chart' || el.type === 'wf-linechart') {
    slots.push({
      key: 'title',
      label: 'Chart title',
      x: b.x + 10,
      y: b.y + 6,
      w: Math.max(80, b.w - 20),
      h: 24,
      value: raw || 'Monthly Revenue',
      fontSize: fsz(12.5),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-toast') {
    slots.push({
      key: 'message',
      label: 'Toast message',
      x: b.x + 30,
      y: b.y + (b.h - 26) / 2,
      w: Math.max(80, b.w - 42),
      h: 26,
      value: raw || 'Saved to workspace',
      fontSize: fsz(12.5),
      align: 'left',
      tone: 'dark',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-badge' || el.type === 'wf-fab') {
    slots.push({
      key: 'label',
      label: el.type === 'wf-fab' ? 'Button icon/text' : 'Badge label',
      x: b.x + 2,
      y: b.y + 2,
      w: Math.max(36, b.w - 4),
      h: Math.max(22, b.h - 4),
      value: raw || (el.type === 'wf-fab' ? '+' : 'Badge'),
      fontSize: fsz(el.type === 'wf-fab' ? 18 : 11.5),
      fontWeight: 'bold',
      align: 'center',
      tone: el.type === 'wf-fab' ? 'accent' : 'surface',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-upload') {
    slots.push({
      key: 'label',
      label: 'Upload prompt',
      x: b.x + 10,
      y: b.y + b.h / 2 + 4,
      w: Math.max(80, b.w - 20),
      h: 26,
      value: raw || 'Drop files or click to upload',
      fontSize: fsz(12),
      align: 'center',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-rating') {
    slots.push({
      key: 'label',
      label: 'Rating text',
      x: b.x + 128,
      y: b.y + (b.h - 24) / 2,
      w: Math.max(60, b.w - 130),
      h: 24,
      value: raw || '4.8 (128)',
      fontSize: fsz(12),
      align: 'left',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-chat') {
    slots.push({
      key: 'message',
      label: 'Chat message',
      x: b.x + 10,
      y: b.y + 10,
      w: Math.max(80, b.w - 20),
      h: Math.max(36, b.h - 20),
      value: raw || 'Hey! Looks great.',
      fontSize: fsz(12.5),
      align: 'left',
      multiline: true,
      apply: (v) => v,
    });
    return slots;
  }

  if (el.type === 'wf-calendar') {
    slots.push({
      key: 'month',
      label: 'Calendar header',
      x: b.x + 12,
      y: b.y + 4,
      w: Math.max(80, b.w - 24),
      h: 28,
      value: raw || 'March 2026',
      fontSize: fsz(13),
      fontWeight: 'bold',
      align: 'center',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-map') {
    slots.push({
      key: 'pin',
      label: 'Map pin label',
      x: b.x + b.w / 2 - 64,
      y: b.y + b.h / 2 + 6,
      w: 128,
      h: 24,
      value: raw || 'San Francisco, CA',
      fontSize: fsz(11.5),
      fontWeight: 'bold',
      align: 'center',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-tooltip') {
    slots.push({
      key: 'label',
      label: 'Tooltip text',
      x: b.x + 6,
      y: b.y + 4,
      w: Math.max(60, b.w - 12),
      h: Math.max(22, b.h - 14),
      value: raw || 'Helpful hint',
      fontSize: fsz(11.5),
      align: 'center',
      tone: 'dark',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-stepper-input') {
    const btnW = Math.min(38, b.w * 0.28);
    slots.push({
      key: 'value',
      label: 'Stepper value',
      x: b.x + btnW,
      y: b.y + 3,
      w: Math.max(36, b.w - btnW * 2),
      h: Math.max(22, b.h - 6),
      value: raw || '2',
      fontSize: fsz(13),
      fontWeight: 'bold',
      align: 'center',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  if (el.type === 'wf-audio') {
    slots.push({
      key: 'duration',
      label: 'Audio duration',
      x: b.x + b.w - 66,
      y: b.y + (b.h - 24) / 2,
      w: 58,
      h: 24,
      value: raw || '02:14',
      fontSize: fsz(11.5),
      align: 'right',
      apply: (v) => cleanSingleLine(v),
    });
    return slots;
  }

  // ── Lo-Fi Multi-Slot Pipe-Separated Elements ─────────────────────────────
  if (el.type === 'wf-tabbar' || el.type === 'wf-tabs' || el.type === 'wf-segmented') {
    const defaults = el.type === 'wf-tabbar' ? ['Home', 'Search', 'Profile'] : ['Overview', 'Analytics', 'Settings'];
    const items = splitPipesWithDefaults(raw, defaults);
    const step = b.w / Math.max(1, items.length);
    items.forEach((item, i) => {
      slots.push({
        key: `tab-${i}`,
        label: `Tab ${i + 1}`,
        x: b.x + i * step + 4,
        y: el.type === 'wf-tabbar' ? b.y + b.h - 24 : b.y + (b.h - 26) / 2,
        w: Math.max(44, step - 8),
        h: el.type === 'wf-tabbar' ? 22 : 26,
        value: item,
        fontSize: fsz(el.type === 'wf-tabbar' ? 11 : 12.5),
        fontWeight: i === 0 ? 'bold' : 'normal',
        align: 'center',
        apply: (v) => replacePipe(items, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-breadcrumbs') {
    const items = raw.split('/').map((s) => s.trim()).filter(Boolean);
    const list = items.length > 0 ? items : ['Home', 'Projects', 'Detail'];
    const step = Math.min(110, b.w / Math.max(1, list.length));
    list.forEach((item, i) => {
      slots.push({
        key: `crumb-${i}`,
        label: `Breadcrumb ${i + 1}`,
        x: b.x + 4 + i * step,
        y: b.y + (b.h - 24) / 2,
        w: Math.max(48, step - 10),
        h: 24,
        value: item,
        fontSize: fsz(12),
        fontWeight: i === list.length - 1 ? 'bold' : 'normal',
        align: 'left',
        apply: (v) => replaceSlash(list, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-pagination') {
    const items = splitPipesWithDefaults(raw, ['‹', '1', '2', '3', '…', '12', '›']);
    const step = b.w / Math.max(1, items.length);
    items.forEach((item, i) => {
      slots.push({
        key: `page-${i}`,
        label: `Page ${i + 1}`,
        x: b.x + i * step + 2,
        y: b.y + (b.h - 26) / 2,
        w: Math.max(28, step - 4),
        h: 26,
        value: item,
        fontSize: fsz(12),
        fontWeight: i === 1 ? 'bold' : 'normal',
        align: 'center',
        apply: (v) => replacePipe(items, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-stepper') {
    const items = splitPipesWithDefaults(raw, ['Account', 'Details', 'Confirm']);
    const step = b.w / Math.max(1, items.length);
    items.forEach((item, i) => {
      slots.push({
        key: `step-${i}`,
        label: `Step ${i + 1}`,
        x: b.x + i * step + 4,
        y: b.y + b.h - 24,
        w: Math.max(52, step - 8),
        h: 22,
        value: item,
        fontSize: fsz(11.5),
        fontWeight: i === 1 ? 'bold' : 'normal',
        align: 'center',
        apply: (v) => replacePipe(items, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-tags') {
    const items = splitPipesWithDefaults(raw, ['Design', 'UX', 'Mobile']);
    let cx = b.x + 2;
    items.forEach((item, i) => {
      const tw = Math.max(56, item.length * 7.8 + 26);
      slots.push({
        key: `tag-${i}`,
        label: `Tag ${i + 1}`,
        x: cx,
        y: b.y + (b.h - 26) / 2,
        w: tw,
        h: 26,
        value: item,
        fontSize: fsz(11.5),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replacePipe(items, i, v),
      });
      cx += tw + 8;
    });
    return slots;
  }

  if (el.type === 'wf-otp') {
    const items = splitPipesWithDefaults(raw, ['4', '8', '2', '9']);
    const n = Math.max(1, items.length);
    const gap = 8;
    const cellW = (b.w - gap * (n - 1)) / n;
    items.forEach((item, i) => {
      slots.push({
        key: `digit-${i}`,
        label: `Code digit ${i + 1}`,
        x: b.x + i * (cellW + gap),
        y: b.y + 4,
        w: Math.max(28, cellW),
        h: Math.max(28, b.h - 8),
        value: item,
        fontSize: fsz(16),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replacePipe(items, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-avatargroup') {
    const items = splitPipesWithDefaults(raw, ['AK', 'SR', 'MJ', '+4']);
    const r = Math.min(20, b.h / 2 - 2);
    const step = r * 1.45;
    items.forEach((item, i) => {
      slots.push({
        key: `avatar-${i}`,
        label: `Avatar ${i + 1}`,
        x: b.x + i * step,
        y: b.y + (b.h - r * 2) / 2,
        w: Math.max(28, r * 2),
        h: Math.max(24, r * 2),
        value: item,
        fontSize: fsz(11),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replacePipe(items, i, v),
      });
    });
    return slots;
  }

  // ── Lo-Fi Vertical List Elements ─────────────────────────────────────────
  if (el.type === 'wf-sidebar') {
    const items = lines.filter((l) => l.trim().length > 0);
    const list = items.length > 0 ? items : ['Dashboard', 'Projects', 'Team', 'Settings'];
    const rowH = Math.min(34, (b.h - 24) / Math.max(1, list.length));
    list.forEach((item, i) => {
      slots.push({
        key: `nav-${i}`,
        label: `Menu item ${i + 1}`,
        x: b.x + 12,
        y: b.y + 12 + i * rowH,
        w: Math.max(60, b.w - 24),
        h: Math.max(24, rowH - 4),
        value: item,
        fontSize: fsz(12.5),
        fontWeight: i === 0 ? 'bold' : 'normal',
        align: 'left',
        apply: (v) => replaceLine(list, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-radio') {
    const items = lines.filter((l) => l.trim().length > 0);
    const list = items.length > 0 ? items : ['Option A', 'Option B', 'Option C'];
    const rowH = b.h / Math.max(1, list.length);
    list.forEach((item, i) => {
      slots.push({
        key: `opt-${i}`,
        label: `Option ${i + 1}`,
        x: b.x + 26,
        y: b.y + i * rowH + Math.max(0, (rowH - 24) / 2),
        w: Math.max(60, b.w - 30),
        h: 24,
        value: item,
        fontSize: fsz(12.5),
        align: 'left',
        apply: (v) => replaceLine(list, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-timeline') {
    const items = lines.filter((l) => l.trim().length > 0);
    const list = items.length > 0 ? items : ['Order placed', 'Processing', 'Shipped', 'Delivered'];
    const rowH = b.h / Math.max(1, list.length);
    list.forEach((item, i) => {
      slots.push({
        key: `event-${i}`,
        label: `Timeline step ${i + 1}`,
        x: b.x + 30,
        y: b.y + i * rowH + Math.max(0, (rowH - 24) / 2),
        w: Math.max(80, b.w - 36),
        h: 24,
        value: item,
        fontSize: fsz(12.5),
        fontWeight: i === 0 ? 'bold' : 'normal',
        align: 'left',
        apply: (v) => replaceLine(list, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-popover') {
    const list = lines.length > 0 ? lines : ['Edit', 'Duplicate', 'Share', '---', 'Delete'];
    const rowH = (b.h - 12) / Math.max(1, list.length);
    list.forEach((item, i) => {
      if (item.trim() === '---') return;
      slots.push({
        key: `item-${i}`,
        label: `Menu action ${i + 1}`,
        x: b.x + 10,
        y: b.y + 6 + i * rowH,
        w: Math.max(60, b.w - 20),
        h: Math.max(22, rowH - 2),
        value: item,
        fontSize: fsz(12),
        align: 'left',
        apply: (v) => replaceLine(list, i, v),
      });
    });
    return slots;
  }

  // ── Lo-Fi Structured Multi-Part Elements ─────────────────────────────────
  if (el.type === 'wf-card') {
    const norm = splitLinesWithDefaults(raw, ['Card Title', 'Short description goes here.']);
    slots.push(
      {
        key: 'title',
        label: 'Card title',
        x: b.x + 14,
        y: b.y + 12,
        w: Math.max(80, b.w - 28),
        h: 26,
        value: norm[0],
        fontSize: fsz(14),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'body',
        label: 'Card body',
        x: b.x + 14,
        y: b.y + 42,
        w: Math.max(80, b.w - 28),
        h: Math.max(36, b.h - 56),
        value: norm.slice(1).join('\n'),
        fontSize: fsz(12),
        align: 'left',
        multiline: true,
        apply: (v) => `${norm[0]}\n${v.trim()}`,
      },
    );
    return slots;
  }

  if (el.type === 'wf-avatar') {
    const norm = splitLinesWithDefaults(raw, ['Alex Rivera', 'Product Designer']);
    const r = Math.min(24, b.h / 2 - 4);
    const tx = b.x + r * 2 + 12;
    slots.push(
      {
        key: 'name',
        label: 'Name',
        x: tx,
        y: b.y + b.h / 2 - 22,
        w: Math.max(60, b.w - (tx - b.x) - 6),
        h: 22,
        value: norm[0],
        fontSize: fsz(13),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'role',
        label: 'Role',
        x: tx,
        y: b.y + b.h / 2 + 2,
        w: Math.max(60, b.w - (tx - b.x) - 6),
        h: 20,
        value: norm[1],
        fontSize: fsz(11.5),
        align: 'left',
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  if (el.type === 'wf-kpi') {
    const norm = splitLinesWithDefaults(raw, ['Total Revenue', '$48,290']);
    slots.push(
      {
        key: 'label',
        label: 'KPI label',
        x: b.x + 14,
        y: b.y + 12,
        w: Math.max(60, b.w - 28),
        h: 22,
        value: norm[0],
        fontSize: fsz(11.5),
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'value',
        label: 'KPI value',
        x: b.x + 14,
        y: b.y + 38,
        w: Math.max(60, b.w - 28),
        h: 34,
        value: norm[1],
        fontSize: fsz(22),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  if (el.type === 'wf-textblock') {
    const norm = splitLinesWithDefaults(raw, ['Section Heading', 'Body copy summary text.']);
    slots.push(
      {
        key: 'heading',
        label: 'Heading',
        x: b.x + 2,
        y: b.y + 2,
        w: Math.max(80, b.w - 4),
        h: 28,
        value: norm[0],
        fontSize: fsz(16),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'body',
        label: 'Body text',
        x: b.x + 2,
        y: b.y + 34,
        w: Math.max(80, b.w - 4),
        h: Math.max(36, b.h - 38),
        value: norm.slice(1).join('\n'),
        fontSize: fsz(12.5),
        align: 'left',
        multiline: true,
        apply: (v) => `${norm[0]}\n${v.trim()}`,
      },
    );
    return slots;
  }

  if (el.type === 'wf-accordion') {
    const norm = splitLinesWithDefaults(raw, ['How does billing work?', 'You can upgrade or cancel anytime.']);
    const match = /^(\[collapsed\]\s*)/i.exec(norm[0]);
    const prefix = match ? match[1] : '';
    const titleVal = match ? norm[0].slice(prefix.length) : norm[0];
    slots.push({
      key: 'title',
      label: 'Accordion header',
      x: b.x + 12,
      y: b.y + 8,
      w: Math.max(80, b.w - 42),
      h: 26,
      value: titleVal,
      fontSize: fsz(13),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(norm, 0, `${prefix}${cleanSingleLine(v)}`, (s) => s),
    });
    if (!prefix && b.h >= 68) {
      slots.push({
        key: 'body',
        label: 'Accordion content',
        x: b.x + 12,
        y: b.y + 42,
        w: Math.max(80, b.w - 24),
        h: Math.max(28, b.h - 50),
        value: norm.slice(1).join('\n'),
        fontSize: fsz(12),
        align: 'left',
        multiline: true,
        apply: (v) => `${norm[0]}\n${v.trim()}`,
      });
    }
    return slots;
  }

  if (el.type === 'wf-donut') {
    const norm = splitLinesWithDefaults(raw, ['72%', 'Completion']);
    slots.push(
      {
        key: 'value',
        label: 'Donut metric',
        x: b.x + b.w / 2 - 48,
        y: b.y + b.h / 2 - 18,
        w: 96,
        h: 26,
        value: norm[0],
        fontSize: fsz(18),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'label',
        label: 'Donut label',
        x: b.x + b.w / 2 - 56,
        y: b.y + b.h / 2 + 8,
        w: 112,
        h: 20,
        value: norm[1],
        fontSize: fsz(11),
        align: 'center',
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  if (el.type === 'wf-empty') {
    const norm = splitLinesWithDefaults(raw, ['No projects yet', 'Create your first project to get started.']);
    slots.push(
      {
        key: 'title',
        label: 'Empty state title',
        x: b.x + 16,
        y: b.y + b.h / 2 - 4,
        w: Math.max(80, b.w - 32),
        h: 24,
        value: norm[0],
        fontSize: fsz(14),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'subtitle',
        label: 'Empty state description',
        x: b.x + 16,
        y: b.y + b.h / 2 + 22,
        w: Math.max(80, b.w - 32),
        h: 24,
        value: norm[1],
        fontSize: fsz(11.5),
        align: 'center',
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  if (el.type === 'wf-alert') {
    const norm = splitLinesWithDefaults(raw, ['info: Heads up', 'Your changes have been saved.']);
    const match = /^((?:info|success|warning|error)\s*:\s*)/i.exec(norm[0]);
    const prefix = match ? match[1] : '';
    const titleVal = match ? norm[0].slice(prefix.length) : norm[0];
    slots.push(
      {
        key: 'title',
        label: 'Alert title',
        x: b.x + 38,
        y: b.y + 10,
        w: Math.max(80, b.w - 50),
        h: 22,
        value: titleVal,
        fontSize: fsz(13),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, `${prefix}${cleanSingleLine(v)}`, (s) => s),
      },
      {
        key: 'body',
        label: 'Alert message',
        x: b.x + 38,
        y: b.y + 34,
        w: Math.max(80, b.w - 50),
        h: Math.max(22, b.h - 42),
        value: norm[1],
        fontSize: fsz(11.5),
        align: 'left',
        apply: (v) => replaceLine(norm, 1, v),
      },
    );
    return slots;
  }

  if (el.type === 'wf-field') {
    const norm = splitLinesWithDefaults(raw, ['Email address', 'you@company.com', 'We never share your email.']);
    const errMatch = /^(error\s*:\s*)/i.exec(norm[2]);
    const errPrefix = errMatch ? errMatch[1] : '';
    const helperVal = errMatch ? norm[2].slice(errPrefix.length) : norm[2];
    slots.push(
      {
        key: 'label',
        label: 'Field label',
        x: b.x + 2,
        y: b.y,
        w: Math.max(80, b.w - 4),
        h: 20,
        value: norm[0],
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'input',
        label: 'Input placeholder',
        x: b.x + 8,
        y: b.y + 24,
        w: Math.max(80, b.w - 16),
        h: 34,
        value: norm[1],
        fontSize: fsz(12.5),
        align: 'left',
        apply: (v) => replaceLine(norm, 1, v),
      },
      {
        key: 'helper',
        label: 'Helper text',
        x: b.x + 2,
        y: b.y + b.h - 20,
        w: Math.max(80, b.w - 4),
        h: 20,
        value: helperVal,
        fontSize: fsz(11),
        align: 'left',
        apply: (v) => replaceLine(norm, 2, `${errPrefix}${cleanSingleLine(v)}`, (s) => s),
      },
    );
    return slots;
  }

  if (el.type === 'wf-modal') {
    const norm = splitLinesWithDefaults(raw, ['Confirm Action', 'Are you sure you want to continue?', 'Cancel | Confirm']);
    const btns = splitPipesWithDefaults(norm[2], ['Cancel', 'Confirm']);
    slots.push(
      {
        key: 'title',
        label: 'Modal title',
        x: b.x + 18,
        y: b.y + 14,
        w: Math.max(80, b.w - 52),
        h: 26,
        value: norm[0],
        fontSize: fsz(15),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, 0, v),
      },
      {
        key: 'body',
        label: 'Modal body',
        x: b.x + 18,
        y: b.y + 52,
        w: Math.max(80, b.w - 36),
        h: Math.max(36, b.h - 110),
        value: norm[1],
        fontSize: fsz(12.5),
        align: 'left',
        multiline: true,
        apply: (v) => replaceLine(norm, 1, v),
      },
      {
        key: 'btn-secondary',
        label: 'Secondary button',
        x: b.x + b.w - 196,
        y: b.y + b.h - 46,
        w: 84,
        h: 32,
        value: btns[0] || 'Cancel',
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replaceLinePipe(norm, 2, 0, 'Cancel | Confirm', v),
      },
      {
        key: 'btn-primary',
        label: 'Primary button',
        x: b.x + b.w - 102,
        y: b.y + b.h - 46,
        w: 86,
        h: 32,
        value: btns[1] || 'Confirm',
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: 'center',
        tone: 'accent',
        apply: (v) => replaceLinePipe(norm, 2, 1, 'Cancel | Confirm', v),
      },
    );
    return slots;
  }

  if (el.type === 'wf-drawer') {
    const norm = splitLinesWithDefaults(raw, ['Filters', 'Category', 'Status', 'Date Range', 'Apply Filters']);
    slots.push({
      key: 'title',
      label: 'Drawer title',
      x: b.x + 16,
      y: b.y + 14,
      w: Math.max(80, b.w - 48),
      h: 26,
      value: norm[0],
      fontSize: fsz(14.5),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(norm, 0, v),
    });
    const fields = norm.slice(1, -1);
    fields.forEach((f, i) => {
      const fy = b.y + 56 + i * 54;
      if (fy > b.y + b.h - 68) return;
      slots.push({
        key: `field-${i}`,
        label: `Field ${i + 1}`,
        x: b.x + 16,
        y: fy,
        w: Math.max(80, b.w - 32),
        h: 22,
        value: f,
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(norm, i + 1, v),
      });
    });
    slots.push({
      key: 'cta',
      label: 'Drawer CTA',
      x: b.x + 16,
      y: b.y + b.h - 50,
      w: Math.max(80, b.w - 32),
      h: 36,
      value: norm[norm.length - 1],
      fontSize: fsz(12.5),
      fontWeight: 'bold',
      align: 'center',
      tone: 'accent',
      apply: (v) => replaceLine(norm, norm.length - 1, v),
    });
    return slots;
  }

  if (el.type === 'wf-table') {
    const rawRows = raw.trim()
      ? raw.split('\n')
      : ['Name | Role | Status', 'Maya | Designer | Active', 'Alex | Engineer | Active'];
    const parsed = rawRows.map((r) => r.split('|').map((c) => c.trim()));
    const colCount = Math.max(1, ...parsed.map((r) => r.length));
    const normalized = parsed.map((r) => {
      const copy = [...r];
      while (copy.length < colCount) copy.push('');
      return copy;
    });
    const rowH = b.h / Math.max(1, normalized.length);
    const colW = b.w / colCount;
    normalized.forEach((row, rIdx) => {
      row.forEach((cell, cIdx) => {
        slots.push({
          key: `cell-${rIdx}-${cIdx}`,
          label: `Row ${rIdx + 1}, Col ${cIdx + 1}`,
          x: b.x + cIdx * colW + 4,
          y: b.y + rIdx * rowH + Math.max(2, (rowH - 24) / 2),
          w: Math.max(40, colW - 8),
          h: Math.min(28, Math.max(22, rowH - 4)),
          value: cell,
          fontSize: fsz(11.5),
          fontWeight: rIdx === 0 ? 'bold' : 'normal',
          align: 'left',
          apply: (v) => {
            const copy = normalized.map((r) => [...r]);
            copy[rIdx][cIdx] = cleanPipeSegment(v);
            return copy.map((r) => r.join(' | ')).join('\n');
          },
        });
      });
    });
    return slots;
  }

  // ── Mid-Fi Wireframe Components (wf-mf-*) ────────────────────────────────
  if (el.type === 'wf-mf-appheader') {
    const items = splitPipesWithDefaults(raw, ['Acme Studio', 'Dashboard', 'Projects', 'Billing', 'New']);
    slots.push({
      key: 'brand',
      label: 'Brand name',
      x: b.x + 50,
      y: b.y + (b.h - 28) / 2,
      w: 134,
      h: 28,
      value: items[0] || 'Acme Studio',
      fontSize: fsz(14),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replacePipe(items, 0, v),
    });
    const navEnd = Math.max(1, items.length - 1);
    for (let i = 1; i < navEnd; i++) {
      slots.push({
        key: `nav-${i}`,
        label: `Nav link ${i}`,
        x: b.x + 186 + (i - 1) * 78,
        y: b.y + (b.h - 26) / 2,
        w: 74,
        h: 26,
        value: items[i],
        fontSize: fsz(12),
        fontWeight: i === 1 ? 'bold' : 'normal',
        align: 'left',
        apply: (v) => replacePipe(items, i, v),
      });
    }
    const ctaIdx = items.length > 2 ? items.length - 1 : items.length;
    slots.push({
      key: 'cta',
      label: 'Header button',
      x: b.x + b.w - 102,
      y: b.y + (b.h - 32) / 2,
      w: 86,
      h: 32,
      value: items.length > 2 ? items[items.length - 1] : 'New',
      fontSize: fsz(12),
      fontWeight: 'bold',
      align: 'center',
      tone: 'accent',
      apply: (v) => replacePipe(items, ctaIdx, v),
    });
    return slots;
  }

  if (el.type === 'wf-mf-meganav') {
    const headerH = 40;
    const topItems = splitPipesWithDefaults(lines[0], ['Product', 'Solutions', 'Pricing']);
    const menuItems = lines.slice(1).length ? lines.slice(1) : ['Analytics', 'Automations', 'Integrations', 'Security'];
    const allLines = [topItems.join(' | '), ...menuItems];
    topItems.forEach((it, i) => {
      slots.push({
        key: `top-${i}`,
        label: `Top nav ${i + 1}`,
        x: b.x + 16 + i * 86,
        y: b.y + 7,
        w: 80,
        h: 26,
        value: it,
        fontSize: fsz(12),
        fontWeight: i === 0 ? 'bold' : 'normal',
        align: 'left',
        apply: (v) => replaceLinePipe(allLines, 0, i, 'Product | Solutions | Pricing', v),
      });
    });
    menuItems.slice(0, 4).forEach((m, i) => {
      const my = b.y + headerH + 26 + i * 32;
      if (my > b.y + b.h - 20) return;
      slots.push({
        key: `menu-${i}`,
        label: `Menu item ${i + 1}`,
        x: b.x + 42,
        y: my - 11,
        w: Math.max(80, b.w * 0.48),
        h: 24,
        value: m,
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(allLines, i + 1, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-mf-cmdbar') {
    const cmds = lines.slice(1).length ? lines.slice(1) : ['Create new board', 'Open Wireframe Kit', 'Export SVG', 'Toggle Dark Mode'];
    const allLines = [lines[0] || 'Search commands...', ...cmds];
    slots.push({
      key: 'search',
      label: 'Search input',
      x: b.x + 40,
      y: b.y + 10,
      w: Math.max(80, b.w - 92),
      h: 26,
      value: allLines[0],
      fontSize: fsz(12.5),
      align: 'left',
      apply: (v) => replaceLine(allLines, 0, v),
    });
    cmds.slice(0, 5).forEach((cmd, i) => {
      const cy = b.y + 56 + i * 34;
      if (cy + 28 > b.y + b.h - 6) return;
      slots.push({
        key: `cmd-${i}`,
        label: `Command ${i + 1}`,
        x: b.x + 18,
        y: cy + 2,
        w: Math.max(80, b.w - 72),
        h: 26,
        value: cmd,
        fontSize: fsz(12),
        fontWeight: i === 0 ? 'bold' : 'normal',
        align: 'left',
        apply: (v) => replaceLine(allLines, i + 1, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-mf-bottomsheet') {
    const opts = lines.slice(1).length ? lines.slice(1) : ['Copy link', 'Export SVG', 'Invite team', 'Cancel'];
    const allLines = [lines[0] || 'Share Board', ...opts];
    slots.push({
      key: 'title',
      label: 'Sheet title',
      x: b.x + 16,
      y: b.y + 22,
      w: Math.max(80, b.w - 32),
      h: 26,
      value: allLines[0],
      fontSize: fsz(14),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(allLines, 0, v),
    });
    opts.slice(0, 4).forEach((o, i) => {
      const oy = b.y + 56 + i * 34;
      if (oy + 26 > b.y + b.h - 8) return;
      const isLast = i === opts.length - 1;
      slots.push({
        key: `opt-${i}`,
        label: `Action ${i + 1}`,
        x: b.x + 18,
        y: oy + 1,
        w: Math.max(80, b.w - 36),
        h: 26,
        value: o,
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: isLast ? 'center' : 'left',
        apply: (v) => replaceLine(allLines, i + 1, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-mf-login') {
    const pad = 22;
    const norm = splitLinesWithDefaults(raw, ['Welcome Back', 'Sign in to your workspace', 'Work email', '••••••••', 'Sign In']);
    slots.push(
      { key: 'title', label: 'Title', x: b.x + pad, y: b.y + 18, w: b.w - pad * 2, h: 28, value: norm[0], fontSize: fsz(18), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'subtitle', label: 'Subtitle', x: b.x + pad, y: b.y + 46, w: b.w - pad * 2, h: 22, value: norm[1], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'email', label: 'Email input', x: b.x + pad + 4, y: b.y + 84, w: b.w - pad * 2 - 8, h: 34, value: norm[2], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 2, v) },
      { key: 'password', label: 'Password input', x: b.x + pad + 4, y: b.y + 134, w: b.w - pad * 2 - 8, h: 34, value: norm[3], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 3, v) },
      { key: 'cta', label: 'Submit button', x: b.x + pad, y: b.y + 188, w: b.w - pad * 2, h: 40, value: norm[4], fontSize: fsz(12), fontWeight: 'bold', align: 'center', tone: 'accent', apply: (v) => replaceLine(norm, 4, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-signup') {
    const pad = 22;
    const norm = splitLinesWithDefaults(raw, ['Create Account', 'Full name', 'Email address', 'Create password', 'Create Free Account']);
    slots.push(
      { key: 'title', label: 'Title', x: b.x + pad, y: b.y + 16, w: b.w - pad * 2, h: 28, value: norm[0], fontSize: fsz(17), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'email', label: 'Email input', x: b.x + pad + 4, y: b.y + 106, w: b.w - pad * 2 - 8, h: 32, value: norm[2], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 2, v) },
      { key: 'password', label: 'Password input', x: b.x + pad + 4, y: b.y + 154, w: b.w - pad * 2 - 8, h: 32, value: norm[3], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 3, v) },
      { key: 'cta', label: 'Submit button', x: b.x + pad, y: b.y + 236, w: b.w - pad * 2, h: 40, value: norm[4], fontSize: fsz(12), fontWeight: 'bold', align: 'center', tone: 'accent', apply: (v) => replaceLine(norm, 4, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-checkout') {
    const pad = 22;
    const norm = splitLinesWithDefaults(raw, ['Payment Details', 'Card number •••• 4242', 'MM / YY', 'Pay $49.00']);
    slots.push(
      { key: 'title', label: 'Title', x: b.x + pad, y: b.y + 16, w: b.w - pad * 2, h: 26, value: norm[0], fontSize: fsz(16), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'card', label: 'Card input', x: b.x + pad + 4, y: b.y + 58, w: b.w - pad * 2 - 8, h: 34, value: norm[1], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'cta', label: 'Pay button', x: b.x + pad, y: b.y + 212, w: b.w - pad * 2, h: 42, value: norm[3], fontSize: fsz(12), fontWeight: 'bold', align: 'center', tone: 'accent', apply: (v) => replaceLine(norm, 3, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-settings') {
    const pad = 20;
    const norm = splitLinesWithDefaults(raw, ['Profile Settings', 'Alex Rivera', 'alex@acme.co', 'Email notifications', 'Save Changes']);
    slots.push(
      { key: 'title', label: 'Heading', x: b.x + pad, y: b.y + 14, w: b.w - pad * 2, h: 24, value: norm[0], fontSize: fsz(15), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'name', label: 'User name', x: b.x + pad + 54, y: b.y + 48, w: b.w - pad * 2 - 54, h: 22, value: norm[1], fontSize: fsz(13), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'email', label: 'Email', x: b.x + pad + 4, y: b.y + 110, w: b.w - pad * 2 - 8, h: 30, value: norm[2], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 2, v) },
      { key: 'toggle', label: 'Toggle label', x: b.x + pad, y: b.y + 154, w: b.w - pad * 2 - 52, h: 24, value: norm[3], fontSize: fsz(12), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 3, v) },
      { key: 'cta', label: 'Save button', x: b.x + b.w - pad - 116, y: b.y + b.h - 48, w: 116, h: 34, value: norm[4], fontSize: fsz(12), fontWeight: 'bold', align: 'center', tone: 'accent', apply: (v) => replaceLine(norm, 4, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-filterbar') {
    const items = splitPipesWithDefaults(raw, ['Search...', 'Status: Active', 'Sort: Latest', 'Reset']);
    const searchW = Math.min(200, b.w * 0.36);
    slots.push({
      key: 'search',
      label: 'Search input',
      x: b.x + 14,
      y: b.y + (b.h - 32) / 2,
      w: searchW - 4,
      h: 32,
      value: items[0] || 'Search...',
      fontSize: fsz(11.5),
      align: 'left',
      apply: (v) => replacePipe(items, 0, v),
    });
    let cx = b.x + searchW + 22;
    items.slice(1, -1).forEach((chip, idx) => {
      const cw = Math.min(118, Math.max(76, chip.length * 7.2 + 22));
      if (cx + cw > b.x + b.w - 64) return;
      slots.push({
        key: `chip-${idx}`,
        label: `Filter ${idx + 1}`,
        x: cx,
        y: b.y + (b.h - 30) / 2,
        w: cw,
        h: 30,
        value: chip,
        fontSize: fsz(11),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replacePipe(items, idx + 1, v),
      });
      cx += cw + 8;
    });
    if (items.length >= 2) {
      slots.push({
        key: 'reset',
        label: 'Reset action',
        x: b.x + b.w - 70,
        y: b.y + (b.h - 26) / 2,
        w: 58,
        h: 26,
        value: items[items.length - 1],
        fontSize: fsz(11.5),
        fontWeight: 'bold',
        align: 'right',
        apply: (v) => replacePipe(items, items.length - 1, v),
      });
    }
    return slots;
  }

  if (el.type === 'wf-mf-product') {
    const ih = Math.max(96, b.h * 0.44);
    const norm = splitLinesWithDefaults(raw, ['Wireless Headset', '$129.00', '4.8 (240)', 'Add to Cart']);
    slots.push(
      { key: 'title', label: 'Product name', x: b.x + 12, y: b.y + ih + 18, w: b.w - 24, h: 24, value: norm[0], fontSize: fsz(14.5), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'price', label: 'Price', x: b.x + 12, y: b.y + ih + 44, w: b.w - 24, h: 24, value: norm[1], fontSize: fsz(16), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'rating', label: 'Rating', x: b.x + 24, y: b.y + ih + 68, w: b.w - 36, h: 22, value: norm[2], fontSize: fsz(11), align: 'left', apply: (v) => replaceLine(norm, 2, v) },
      { key: 'cta', label: 'Button', x: b.x + 14, y: b.y + b.h - 48, w: b.w - 28, h: 36, value: norm[3], fontSize: fsz(12), fontWeight: 'bold', align: 'center', tone: 'accent', apply: (v) => replaceLine(norm, 3, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-pricing') {
    const defaultLines = ['Pro Plan', '$29 / month', 'Unlimited boards', 'Priority export', 'Team collaboration', 'Start Free Trial'];
    const allLines = lines.length >= 3 ? [...lines] : defaultLines;
    slots.push(
      { key: 'plan', label: 'Plan name', x: b.x + 18, y: b.y + 14, w: Math.max(80, b.w - 110), h: 26, value: allLines[0], fontSize: fsz(16), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(allLines, 0, v) },
      { key: 'price', label: 'Price', x: b.x + 18, y: b.y + 44, w: b.w - 36, h: 34, value: allLines[1], fontSize: fsz(22), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(allLines, 1, v) },
    );
    const feats = allLines.slice(2, -1);
    feats.slice(0, 4).forEach((ft, i) => {
      const fy = b.y + 114 + i * 28;
      if (fy > b.y + b.h - 62) return;
      slots.push({
        key: `feat-${i}`,
        label: `Feature ${i + 1}`,
        x: b.x + 40,
        y: fy - 12,
        w: Math.max(80, b.w - 58),
        h: 24,
        value: ft,
        fontSize: fsz(12),
        align: 'left',
        apply: (v) => replaceLine(allLines, i + 2, v),
      });
    });
    slots.push({
      key: 'cta',
      label: 'CTA button',
      x: b.x + 18,
      y: b.y + b.h - 52,
      w: b.w - 36,
      h: 38,
      value: allLines[allLines.length - 1],
      fontSize: fsz(12),
      fontWeight: 'bold',
      align: 'center',
      tone: 'accent',
      apply: (v) => replaceLine(allLines, allLines.length - 1, v),
    });
    return slots;
  }

  if (el.type === 'wf-mf-article') {
    const ih = Math.max(82, b.h * 0.42);
    const norm = splitLinesWithDefaults(raw, ['CATEGORY', 'Article Headline', 'Summary excerpt goes here.', 'Author • 5 min read']);
    slots.push(
      { key: 'category', label: 'Category', x: b.x + 14, y: b.y + ih + 10, w: b.w - 28, h: 20, value: norm[0], fontSize: fsz(10.5), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'headline', label: 'Headline', x: b.x + 14, y: b.y + ih + 30, w: b.w - 28, h: 26, value: norm[1], fontSize: fsz(15), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'excerpt', label: 'Excerpt', x: b.x + 14, y: b.y + ih + 58, w: b.w - 28, h: Math.max(30, b.h - ih - 102), value: norm[2], fontSize: fsz(11.5), align: 'left', multiline: true, apply: (v) => replaceLine(norm, 2, v) },
      { key: 'author', label: 'Author & read time', x: b.x + 42, y: b.y + b.h - 36, w: b.w - 56, h: 24, value: norm[3], fontSize: fsz(11), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 3, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-testimonial') {
    const norm = splitLinesWithDefaults(raw, ['"Loved using this product."', 'Alex Rivera', 'VP Product']);
    slots.push(
      { key: 'quote', label: 'Quote', x: b.x + 16, y: b.y + 34, w: b.w - 32, h: Math.max(40, b.h - 90), value: norm[0], fontSize: fsz(13), align: 'left', multiline: true, apply: (v) => replaceLine(norm, 0, v) },
      { key: 'author', label: 'Author', x: b.x + 54, y: b.y + b.h - 48, w: b.w - 70, h: 22, value: norm[1], fontSize: fsz(12), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'role', label: 'Role', x: b.x + 54, y: b.y + b.h - 28, w: b.w - 70, h: 20, value: norm[2], fontSize: fsz(10.5), align: 'left', apply: (v) => replaceLine(norm, 2, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-team') {
    const norm = splitLinesWithDefaults(raw, ['Team Member', 'Role', 'Online', 'Message']);
    slots.push(
      { key: 'name', label: 'Name', x: b.x + 12, y: b.y + 88, w: b.w - 24, h: 24, value: norm[0], fontSize: fsz(14.5), fontWeight: 'bold', align: 'center', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'role', label: 'Role', x: b.x + 12, y: b.y + 112, w: b.w - 24, h: 22, value: norm[1], fontSize: fsz(11.5), align: 'center', apply: (v) => replaceLine(norm, 1, v) },
      { key: 'status', label: 'Status badge', x: b.x + b.w / 2 - 40, y: b.y + 135, w: 80, h: 22, value: norm[2], fontSize: fsz(10.5), fontWeight: 'bold', align: 'center', apply: (v) => replaceLine(norm, 2, v) },
      { key: 'cta', label: 'Action button', x: b.x + 22, y: b.y + b.h - 46, w: b.w - 44, h: 32, value: norm[3], fontSize: fsz(12), fontWeight: 'bold', align: 'center', apply: (v) => replaceLine(norm, 3, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-notif') {
    const norm = splitLinesWithDefaults(raw, ['New Notification', 'Just now']);
    slots.push(
      { key: 'title', label: 'Notification title', x: b.x + 54, y: b.y + b.h / 2 - 22, w: b.w - 68, h: 22, value: norm[0], fontSize: fsz(13), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'subtitle', label: 'Notification subtitle', x: b.x + 54, y: b.y + b.h / 2 + 1, w: b.w - 68, h: 22, value: norm[1], fontSize: fsz(11.5), align: 'left', apply: (v) => replaceLine(norm, 1, v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-dashboard') {
    const norm = splitLinesWithDefaults(raw, ['Product Analytics', 'Active Users | Conversion | Revenue', '24,810 | 4.8% | $48.2k']);
    slots.push({
      key: 'title',
      label: 'Dashboard title',
      x: b.x + 16,
      y: b.y + 12,
      w: Math.max(100, b.w - 32),
      h: 26,
      value: norm[0],
      fontSize: fsz(15),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(norm, 0, v),
    });
    const labels = splitPipesWithDefaults(norm[1], ['Active Users', 'Conversion', 'Revenue']);
    const vals = splitPipesWithDefaults(norm[2], ['24,810', '4.8%', '$48.2k']);
    const kw = (b.w - 52) / 3;
    for (let i = 0; i < 3; i++) {
      const kx = b.x + 18 + i * (kw + 8);
      slots.push(
        { key: `kpi-label-${i}`, label: `Metric ${i + 1} label`, x: kx + 8, y: b.y + 52, w: Math.max(50, kw - 16), h: 20, value: labels[i] || `Metric ${i + 1}`, fontSize: fsz(10.5), fontWeight: 'bold', align: 'left', apply: (v) => replaceLinePipe(norm, 1, i, 'Active Users | Conversion | Revenue', v) },
        { key: `kpi-val-${i}`, label: `Metric ${i + 1} value`, x: kx + 8, y: b.y + 74, w: Math.max(50, kw - 16), h: 26, value: vals[i] || '—', fontSize: fsz(16), fontWeight: 'bold', align: 'left', apply: (v) => replaceLinePipe(norm, 2, i, '24,810 | 4.8% | $48.2k', v) },
      );
    }
    return slots;
  }

  if (el.type === 'wf-mf-kpigrid') {
    const rows = raw.trim() ? raw.split('\n') : ['MRR | $42,400 | +18%', 'Users | 18,920 | +12%', 'Churn | 1.4% | -0.3%'];
    const cw = (b.w - 16 * (rows.length - 1)) / Math.max(1, rows.length);
    rows.slice(0, 4).forEach((r, i) => {
      const parts = splitPipesWithDefaults(r, ['Metric', '0', '+0%']);
      const kx = b.x + i * (cw + 16);
      slots.push(
        { key: `card-${i}-label`, label: `Card ${i + 1} label`, x: kx + 10, y: b.y + 10, w: Math.max(48, cw - 20), h: 22, value: parts[0] || 'Metric', fontSize: fsz(11), fontWeight: 'bold', align: 'left', apply: (v) => replaceLinePipe(rows, i, 0, 'Metric | 0 | +0%', v) },
        { key: `card-${i}-val`, label: `Card ${i + 1} value`, x: kx + 10, y: b.y + 34, w: Math.max(48, cw - 20), h: 30, value: parts[1] || '0', fontSize: fsz(19), fontWeight: 'bold', align: 'left', apply: (v) => replaceLinePipe(rows, i, 1, 'Metric | 0 | +0%', v) },
        { key: `card-${i}-delta`, label: `Card ${i + 1} delta`, x: kx + 10, y: b.y + b.h - 28, w: Math.max(48, cw - 20), h: 22, value: parts[2] || '', fontSize: fsz(11), fontWeight: 'bold', align: 'left', apply: (v) => replaceLinePipe(rows, i, 2, 'Metric | 0 | +0%', v) },
      );
    });
    return slots;
  }

  if (el.type === 'wf-mf-revenue') {
    const norm = splitLinesWithDefaults(raw, ['Monthly Revenue', '$84,250  +22.4%', '7D | 30D | 12M']);
    const tabs = splitPipesWithDefaults(norm[2], ['7D', '30D', '12M']);
    slots.push(
      { key: 'title', label: 'Chart title', x: b.x + 16, y: b.y + 12, w: Math.max(80, b.w - 144), h: 22, value: norm[0], fontSize: fsz(11.5), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 0, v) },
      { key: 'metric', label: 'Headline metric', x: b.x + 16, y: b.y + 34, w: Math.max(80, b.w - 144), h: 28, value: norm[1], fontSize: fsz(19), fontWeight: 'bold', align: 'left', apply: (v) => replaceLine(norm, 1, v) },
    );
    tabs.slice(0, 3).forEach((t, i) => {
      slots.push({
        key: `range-${i}`,
        label: `Range ${i + 1}`,
        x: b.x + b.w - 116 + i * 32,
        y: b.y + 17,
        w: 32,
        h: 24,
        value: t,
        fontSize: fsz(10),
        fontWeight: 'bold',
        align: 'center',
        apply: (v) => replaceLinePipe(norm, 2, i, '7D | 30D | 12M', v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-mf-kanban') {
    const cards = lines.slice(1).length ? lines.slice(1) : ['Task A', 'Task B', 'Task C'];
    const allLines = [lines[0] || 'In Progress (3)', ...cards];
    slots.push({
      key: 'col-title',
      label: 'Column header',
      x: b.x + 12,
      y: b.y + 10,
      w: Math.max(80, b.w - 24),
      h: 24,
      value: allLines[0],
      fontSize: fsz(13),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(allLines, 0, v),
    });
    cards.slice(0, 4).forEach((ct, i) => {
      const cy = b.y + 44 + i * 74;
      if (cy + 62 > b.y + b.h - 10) return;
      slots.push({
        key: `card-${i}`,
        label: `Card ${i + 1}`,
        x: b.x + 18,
        y: cy + 28,
        w: Math.max(80, b.w - 36),
        h: 26,
        value: ct,
        fontSize: fsz(12),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replaceLine(allLines, i + 1, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-mf-leaderboard') {
    const items = lines.slice(1).length ? lines.slice(1) : ['Maya | 142 pts', 'Alex | 128 pts', 'Sam | 114 pts'];
    const allLines = [lines[0] || 'Top Contributors', ...items];
    slots.push({
      key: 'title',
      label: 'Leaderboard title',
      x: b.x + 16,
      y: b.y + 12,
      w: Math.max(80, b.w - 32),
      h: 26,
      value: allLines[0],
      fontSize: fsz(14.5),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(allLines, 0, v),
    });
    items.slice(0, 4).forEach((row, i) => {
      const parts = splitPipesWithDefaults(row, ['User', '100 pts']);
      const ry = b.y + 52 + i * 44;
      if (ry + 32 > b.y + b.h - 10) return;
      slots.push(
        { key: `name-${i}`, label: `Row ${i + 1} name`, x: b.x + 52, y: ry + 5, w: Math.max(60, b.w - 144), h: 26, value: parts[0] || 'User', fontSize: fsz(12), fontWeight: 'bold', align: 'left', apply: (v) => replaceLinePipe(allLines, i + 1, 0, 'User | 100 pts', v) },
        { key: `score-${i}`, label: `Row ${i + 1} score`, x: b.x + b.w - 90, y: ry + 5, w: 68, h: 26, value: parts[1] || '', fontSize: fsz(11.5), fontWeight: 'bold', align: 'right', apply: (v) => replaceLinePipe(allLines, i + 1, 1, 'User | 100 pts', v) },
      );
    });
    return slots;
  }

  if (el.type === 'wf-mf-ordersummary') {
    const items = lines.slice(1).length ? lines.slice(1) : ['Subtotal | $288.00', 'Total | $288.00'];
    const allLines = [lines[0] || 'Order Summary', ...items];
    slots.push({
      key: 'title',
      label: 'Summary title',
      x: b.x + 16,
      y: b.y + 12,
      w: Math.max(80, b.w - 32),
      h: 26,
      value: allLines[0],
      fontSize: fsz(15),
      fontWeight: 'bold',
      align: 'left',
      apply: (v) => replaceLine(allLines, 0, v),
    });
    items.forEach((row, i) => {
      const isLast = i === items.length - 1;
      const parts = splitPipesWithDefaults(row, ['Item', '$0.00']);
      const ry = b.y + (isLast ? b.h - 32 : 58 + i * 32);
      slots.push(
        { key: `row-${i}-label`, label: `Line ${i + 1} label`, x: b.x + 16, y: ry - 12, w: Math.max(60, b.w * 0.56), h: 24, value: parts[0] || '', fontSize: fsz(isLast ? 14 : 12), fontWeight: isLast ? 'bold' : 'normal', align: 'left', apply: (v) => replaceLinePipe(allLines, i + 1, 0, 'Item | $0.00', v) },
        { key: `row-${i}-amt`, label: `Line ${i + 1} amount`, x: b.x + b.w - 102, y: ry - 12, w: 86, h: 24, value: parts[1] || '', fontSize: fsz(isLast ? 14 : 12), fontWeight: 'bold', align: 'right', apply: (v) => replaceLinePipe(allLines, i + 1, 1, 'Item | $0.00', v) },
      );
    });
    return slots;
  }

  if (el.type === 'wf-mf-hero') {
    const pad = 28;
    const lw = b.w * 0.5;
    const norm = splitLinesWithDefaults(raw, ['Design faster together', 'Sketch, wireframe, and collaborate on one infinite canvas.', 'Get Started | Watch Demo']);
    const ctas = splitPipesWithDefaults(norm[2], ['Get Started', 'Watch Demo']);
    slots.push(
      { key: 'headline', label: 'Hero headline', x: b.x + pad, y: b.y + 62, w: lw, h: 64, value: norm[0], fontSize: fsz(22), fontWeight: 'bold', align: 'left', multiline: true, apply: (v) => replaceLine(norm, 0, v) },
      { key: 'subtitle', label: 'Hero subtitle', x: b.x + pad, y: b.y + 130, w: lw, h: Math.max(38, b.h - 202), value: norm[1], fontSize: fsz(12.5), align: 'left', multiline: true, apply: (v) => replaceLine(norm, 1, v) },
      { key: 'cta-primary', label: 'Primary CTA', x: b.x + pad, y: b.y + b.h - 62, w: 116, h: 38, value: ctas[0] || 'Get Started', fontSize: fsz(12), fontWeight: 'bold', align: 'center', tone: 'accent', apply: (v) => replaceLinePipe(norm, 2, 0, 'Get Started | Watch Demo', v) },
      { key: 'cta-secondary', label: 'Secondary CTA', x: b.x + pad + 128, y: b.y + b.h - 62, w: 112, h: 38, value: ctas[1] || 'Watch Demo', fontSize: fsz(12), fontWeight: 'bold', align: 'center', apply: (v) => replaceLinePipe(norm, 2, 1, 'Get Started | Watch Demo', v) },
    );
    return slots;
  }

  if (el.type === 'wf-mf-features') {
    const items = splitPipesWithDefaults(raw, ['Fast Canvas', 'Wireframe Kit', 'Dark Mode']);
    const cw = (b.w - 16 * (items.length - 1)) / Math.max(1, items.length);
    items.slice(0, 4).forEach((ft, i) => {
      const fx = b.x + i * (cw + 16);
      slots.push({
        key: `feature-${i}`,
        label: `Feature ${i + 1}`,
        x: fx + 14,
        y: b.y + 66,
        w: Math.max(60, cw - 28),
        h: 28,
        value: ft,
        fontSize: fsz(14),
        fontWeight: 'bold',
        align: 'left',
        apply: (v) => replacePipe(items, i, v),
      });
    });
    return slots;
  }

  if (el.type === 'wf-mf-pricingrow') {
    const tiers = lines.length >= 2 ? [...lines] : ['Starter | $0', 'Pro | $29', 'Enterprise | Custom'];
    const cw = (b.w - 16 * (tiers.length - 1)) / Math.max(1, tiers.length);
    tiers.slice(0, 4).forEach((tr, i) => {
      const parts = splitPipesWithDefaults(tr, ['Plan', '$0']);
      const isMid = i === 1;
      const tx = b.x + i * (cw + 16);
      const ty = b.y + (isMid ? 0 : 12);
      slots.push(
        { key: `tier-${i}-name`, label: `Tier ${i + 1} name`, x: tx + 10, y: ty + 16, w: Math.max(60, cw - 20), h: 24, value: parts[0] || 'Plan', fontSize: fsz(13), fontWeight: 'bold', align: 'center', apply: (v) => replaceLinePipe(tiers, i, 0, 'Plan | $0', v) },
        { key: `tier-${i}-price`, label: `Tier ${i + 1} price`, x: tx + 10, y: ty + 44, w: Math.max(60, cw - 20), h: 34, value: parts[1] || '$0', fontSize: fsz(22), fontWeight: 'bold', align: 'center', apply: (v) => replaceLinePipe(tiers, i, 1, 'Plan | $0', v) },
      );
    });
    return slots;
  }

  if (el.type === 'wf-mf-footer') {
    const norm = splitLinesWithDefaults(raw, ['WireBoard Pro | Product | Company | Support', '© 2026 WireBoard Inc.']);
    const cols = splitPipesWithDefaults(norm[0], ['WireBoard Pro', 'Product', 'Company', 'Support']);
    const cw = (b.w - 40) / Math.max(1, cols.length);
    cols.forEach((col, i) => {
      slots.push({
        key: `col-${i}`,
        label: `Footer column ${i + 1}`,
        x: b.x + 20 + i * cw,
        y: b.y + 20,
        w: Math.max(60, cw - 12),
        h: 26,
        value: col,
        fontSize: fsz(i === 0 ? 15 : 12),
        fontWeight: 'bold',
        align: 'left',
        tone: 'dark',
        apply: (v) => replaceLinePipe(norm, 0, i, 'WireBoard Pro | Product | Company | Support', v),
      });
    });
    slots.push({
      key: 'copyright',
      label: 'Footer copyright',
      x: b.x + 20,
      y: b.y + b.h - 32,
      w: Math.max(120, b.w - 40),
      h: 24,
      value: norm[1],
      fontSize: fsz(11),
      align: 'left',
      tone: 'dark',
      apply: (v) => replaceLine(norm, 1, v),
    });
    return slots;
  }

  return slots;
}

/**
 * Finds the best text slot under world point `(wx, wy)`.
 * Prefers a direct hit (with 6px tolerance); if the user double-clicked on
 * empty chrome of a multi-slot component, returns the nearest slot so they
 * never get dumped into a raw `|` / `\n` overlay.
 */
export function hitTestTextSlot(el: CanvasElement, wx: number, wy: number): TextSlot | null {
  const slots = getElementTextSlots(el);
  if (slots.length === 0) return null;
  if (slots.length === 1) return slots[0];

  const pad = 6;
  let bestDirect: { slot: TextSlot; dist: number } | null = null;
  let bestNearest: { slot: TextSlot; dist: number } | null = null;

  for (const s of slots) {
    const inside = wx >= s.x - pad && wx <= s.x + s.w + pad && wy >= s.y - pad && wy <= s.y + s.h + pad;
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    const centerDist = Math.hypot(wx - cx, wy - cy);

    if (inside) {
      if (!bestDirect || centerDist < bestDirect.dist) {
        bestDirect = { slot: s, dist: centerDist };
      }
    }

    const dx = Math.max(s.x - wx, 0, wx - (s.x + s.w));
    const dy = Math.max(s.y - wy, 0, wy - (s.y + s.h));
    const edgeDist = Math.hypot(dx, dy);
    if (!bestNearest || edgeDist < bestNearest.dist) {
      bestNearest = { slot: s, dist: edgeDist };
    }
  }

  return bestDirect?.slot ?? bestNearest?.slot ?? slots[0];
}
