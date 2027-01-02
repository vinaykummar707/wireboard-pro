import type { CanvasElement, FontWeight, TextAlign, TextOverflow, TextTransform, VerticalAlign } from '../types/canvas';
import { getContrastTextColor } from '../theme/tokens';

/** Structural subset of CanvasRenderingContext2D / DrawingContext used by rich text layout & drawing. */
export interface RichTextContext {
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  fill(): void;
  stroke(): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  font: string;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
}

export type RichListKind = 'none' | 'bullet' | 'number' | 'check';

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  code?: boolean;
  highlight?: boolean;
  linkUrl?: string;
}

export interface ParsedRichLine {
  lineIndex: number;
  indentLevel: number;
  listKind: RichListKind;
  checked?: boolean;
  bulletGlyph?: string;
  numberLabel?: string;
  content: string;
  rawLine: string;
}

export interface RichTextOptions {
  decoration?: 'none' | 'underline' | 'line-through';
  maxHeight?: number;
  fontSize?: number;
  fontWeight?: FontWeight | number;
  fontStyle?: 'normal' | 'italic';
  fontFamily?: string;
  textTransform?: TextTransform;
  letterSpacing?: number; // in em
  paragraphSpacing?: number; // extra gap in px between paragraphs
  textOverflow?: TextOverflow;
  accentColor?: string;
  onAccent?: string;
  isDark?: boolean;
}

export interface RichTextHitRegion {
  kind: 'checkbox' | 'link';
  lineIndex?: number;
  url?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const BULLET_GLYPHS = ['•', '◦', '▪'] as const;
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export function resolveFontWeightNum(w?: FontWeight | number | string, fallback = 400): number {
  if (typeof w === 'number' && Number.isFinite(w)) return w;
  switch (w) {
    case 'bold':
    case '700':
      return 700;
    case 'semibold':
    case '600':
      return 600;
    case 'medium':
    case '500':
      return 500;
    case 'normal':
    case '400':
      return 400;
    default:
      return fallback;
  }
}

export function applyTextTransform(text: string, transform?: TextTransform): string {
  if (!transform || transform === 'none') return text;
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  if (transform === 'capitalize') {
    return text.replace(/(^|[\s\-/("'[`])([a-z\u00e0-\u00ff])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
  }
  return text;
}

/** Parse leading indentation and list marker (bullet, numbered, or inline checkbox). */
export function parseRichLine(rawLine: string, lineIndex: number): ParsedRichLine {
  // Count indent: tab = 1 level, 2 spaces = 1 level (max 4 levels)
  let i = 0;
  let spaces = 0;
  let tabs = 0;
  while (i < rawLine.length) {
    const ch = rawLine[i];
    if (ch === '\t') {
      tabs++;
      i++;
    } else if (ch === ' ') {
      spaces++;
      i++;
    } else {
      break;
    }
  }
  const indentLevel = Math.min(4, tabs + Math.floor(spaces / 2));
  const rest = rawLine.slice(i);

  // 1. Inline checkbox: `[ ] text`, `[x] text`, `- [ ] text`, `* [x] text`
  const checkMatch = /^(?:[-*•]\s+)?\[( |x|X)\](?:\s(.*)|$)/.exec(rest);
  if (checkMatch) {
    return {
      lineIndex,
      indentLevel,
      listKind: 'check',
      checked: checkMatch[1].toLowerCase() === 'x',
      content: checkMatch[2] ?? '',
      rawLine,
    };
  }

  // 2. Unordered bullet: `- text`, `* text`, `• text`
  const bulletMatch = /^([-*•])\s(.*)$/.exec(rest);
  if (bulletMatch) {
    return {
      lineIndex,
      indentLevel,
      listKind: 'bullet',
      bulletGlyph: BULLET_GLYPHS[indentLevel % BULLET_GLYPHS.length],
      content: bulletMatch[2],
      rawLine,
    };
  }

  // 3. Numbered list: `1. text` or `1) text`
  const numMatch = /^(\d+)[.)]\s(.*)$/.exec(rest);
  if (numMatch) {
    return {
      lineIndex,
      indentLevel,
      listKind: 'number',
      numberLabel: `${numMatch[1]}.`,
      content: numMatch[2],
      rawLine,
    };
  }

  return {
    lineIndex,
    indentLevel: 0,
    listKind: 'none',
    content: rawLine,
    rawLine,
  };
}

/**
 * Lightweight inline Markdown parser:
 * - `` `code` ``
 * - `[label](url)`
 * - `==highlight==`
 * - `***bold italic***`
 * - `**bold**`
 * - `~~strike~~`
 * - `*italic*`
 */
export function parseInlineRuns(text: string): InlineRun[] {
  if (!text) return [{ text: '' }];
  const runs: InlineRun[] = [];
  let plain = '';
  let i = 0;
  const n = text.length;

  const flushPlain = () => {
    if (plain) {
      runs.push({ text: plain });
      plain = '';
    }
  };

  while (i < n) {
    const ch = text[i];

    // 1. Inline code: `...`
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        flushPlain();
        runs.push({ text: text.slice(i + 1, end), code: true });
        i = end + 1;
        continue;
      }
    }

    // 2. Link: [label](url)
    if (ch === '[') {
      const closeBracket = text.indexOf(']', i + 1);
      if (closeBracket > i + 1 && text[closeBracket + 1] === '(') {
        const closeParen = text.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const label = text.slice(i + 1, closeBracket);
          const url = text.slice(closeBracket + 2, closeParen).trim();
          if (url && !/\s/.test(url)) {
            flushPlain();
            runs.push({ text: label, linkUrl: url });
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    // 3. Highlight: ==...==
    if (ch === '=' && text[i + 1] === '=') {
      const end = text.indexOf('==', i + 2);
      if (end > i + 2) {
        flushPlain();
        runs.push({ text: text.slice(i + 2, end), highlight: true });
        i = end + 2;
        continue;
      }
    }

    // 4. Strikethrough: ~~...~~
    if (ch === '~' && text[i + 1] === '~') {
      const end = text.indexOf('~~', i + 2);
      if (end > i + 2) {
        flushPlain();
        runs.push({ text: text.slice(i + 2, end), strike: true });
        i = end + 2;
        continue;
      }
    }

    // 5. Bold + Italic: ***...***
    if (ch === '*' && text[i + 1] === '*' && text[i + 2] === '*') {
      const end = text.indexOf('***', i + 3);
      if (end > i + 3) {
        flushPlain();
        runs.push({ text: text.slice(i + 3, end), bold: true, italic: true });
        i = end + 3;
        continue;
      }
    }

    // 6. Bold: **...**
    if (ch === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2);
      if (end > i + 2) {
        flushPlain();
        runs.push({ text: text.slice(i + 2, end), bold: true });
        i = end + 2;
        continue;
      }
    }

    // 7. Italic: *...*
    if (ch === '*' && text[i + 1] !== '*' && text[i + 1] !== ' ') {
      let end = text.indexOf('*', i + 1);
      while (end > i + 1 && text[end - 1] === ' ') {
        end = text.indexOf('*', end + 1);
      }
      if (end > i + 1) {
        flushPlain();
        runs.push({ text: text.slice(i + 1, end), italic: true });
        i = end + 1;
        continue;
      }
    }

    plain += ch;
    i++;
  }

  flushPlain();
  return runs.length > 0 ? runs : [{ text: '' }];
}

function parseCanvasFont(fontStr: string): { style: 'normal' | 'italic'; weight: number; size: number; family: string } {
  const m = /^(italic\s+|oblique\s+)?(\d{3}|bold|normal)?\s*(\d+(?:\.\d+)?)px\s+(.+)$/i.exec(fontStr.trim());
  if (!m) {
    return { style: 'normal', weight: 400, size: 14, family: 'Inter, system-ui, sans-serif' };
  }
  const style = m[1] ? 'italic' : 'normal';
  const weight = m[2] ? resolveFontWeightNum(m[2].toLowerCase(), 400) : 400;
  const size = parseFloat(m[3]) || 14;
  const family = m[4] || 'Inter, system-ui, sans-serif';
  return { style, weight, size, family };
}

function buildRunFont(
  run: InlineRun,
  baseStyle: 'normal' | 'italic',
  baseWeight: number,
  baseSize: number,
  baseFamily: string,
): string {
  if (run.code) {
    const codeSize = Math.max(10, Math.round(baseSize * 0.88));
    return `${baseWeight >= 600 ? 600 : 500} ${codeSize}px ${MONO_FONT}`;
  }
  const style = run.italic || baseStyle === 'italic' ? 'italic ' : '';
  const weight = run.bold ? Math.max(700, baseWeight) : baseWeight;
  return `${style}${weight} ${baseSize}px ${baseFamily}`;
}

function measureTrackedText(c: RichTextContext, text: string, letterSpacingPx: number): number {
  if (!text) return 0;
  if (Math.abs(letterSpacingPx) < 0.05) {
    return c.measureText(text).width;
  }
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += c.measureText(text[i]).width;
    if (i < text.length - 1) w += letterSpacingPx;
  }
  return w;
}

function fillTrackedText(c: RichTextContext, text: string, x: number, y: number, letterSpacingPx: number): void {
  if (!text) return;
  if (Math.abs(letterSpacingPx) < 0.05) {
    c.fillText(text, x, y);
    return;
  }
  let cx = x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    c.fillText(ch, cx, y);
    cx += c.measureText(ch).width + letterSpacingPx;
  }
}

function drawRoundedRectPath(c: RichTextContext, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

interface Token {
  run: InlineRun;
  text: string;
  isSpace: boolean;
  width: number;
  padX: number;
  font: string;
}

interface VisualLine {
  tokens: Token[];
  totalWidth: number;
  parsed: ParsedRichLine;
  isFirstOfParagraph: boolean;
  prefixPx: number;
  indentPx: number;
  markerW: number;
}

function layoutRichText(
  c: RichTextContext,
  text: string,
  maxW: number,
  opts: RichTextOptions,
): { lines: VisualLine[]; baseSize: number; baseWeight: number; baseStyle: 'normal' | 'italic'; baseFamily: string; letterSpacingPx: number } {
  const parsedFont = parseCanvasFont(c.font || '14px Inter, system-ui, sans-serif');
  const baseSize = opts.fontSize ?? parsedFont.size;
  const baseWeight = opts.fontWeight !== undefined ? resolveFontWeightNum(opts.fontWeight, parsedFont.weight) : parsedFont.weight;
  const baseStyle = opts.fontStyle ?? parsedFont.style;
  const baseFamily = opts.fontFamily ?? parsedFont.family;
  const letterSpacingPx = (opts.letterSpacing ?? 0) * baseSize;

  const baseFontStr = `${baseStyle === 'italic' ? 'italic ' : ''}${baseWeight} ${baseSize}px ${baseFamily}`;
  const rawLines = text.split('\n');
  const visualLines: VisualLine[] = [];

  const indentStep = Math.max(14, Math.round(baseSize * 1.15));
  const codePadX = Math.max(3, Math.round(baseSize * 0.24));
  const hiPadX = 2;

  for (let li = 0; li < rawLines.length; li++) {
    const parsed = parseRichLine(rawLines[li], li);
    const indentPx = parsed.indentLevel * indentStep;

    let markerW = 0;
    if (parsed.listKind === 'bullet') {
      markerW = Math.max(15, Math.round(baseSize * 1.1));
    } else if (parsed.listKind === 'check') {
      markerW = Math.max(18, Math.round(baseSize * 1.35));
    } else if (parsed.listKind === 'number') {
      c.font = baseFontStr;
      const numW = measureTrackedText(c, `${parsed.numberLabel ?? '1.'} `, letterSpacingPx);
      markerW = Math.max(20, Math.ceil(numW + 4));
    }

    const prefixPx = parsed.listKind !== 'none' ? indentPx + markerW : 0;
    const availW = Math.max(24, maxW - prefixPx);

    const contentRaw = parsed.content;
    if (!contentRaw) {
      visualLines.push({
        tokens: [],
        totalWidth: 0,
        parsed,
        isFirstOfParagraph: true,
        prefixPx,
        indentPx,
        markerW,
      });
      continue;
    }

    const runs = parseInlineRuns(contentRaw);
    const tokens: Token[] = [];

    for (const run of runs) {
      const transformed = run.code ? run.text : applyTextTransform(run.text, opts.textTransform);
      const font = buildRunFont(run, baseStyle, baseWeight, baseSize, baseFamily);
      c.font = font;
      const ls = run.code ? 0 : letterSpacingPx;
      const padX = run.code ? codePadX : run.highlight ? hiPadX : 0;

      if (run.code) {
        // Keep inline code token intact unless wider than availW
        const w = measureTrackedText(c, transformed, 0) + padX * 2;
        tokens.push({ run, text: transformed, isSpace: false, width: w, padX, font });
        continue;
      }

      // Split into alternating space and non-space chunks so wrapping preserves spaces
      const parts = transformed.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        const isSpace = /^\s+$/.test(part);
        const w = measureTrackedText(c, part, ls) + (isSpace ? 0 : padX * 2);
        tokens.push({ run, text: part, isSpace, width: w, padX: isSpace ? 0 : padX, font });
      }
    }

    // Wrap tokens into visual lines
    let curTokens: Token[] = [];
    let curW = 0;
    let isFirst = true;

    const pushLine = () => {
      // Trim trailing whitespace tokens
      while (curTokens.length > 0 && curTokens[curTokens.length - 1].isSpace) {
        const popped = curTokens.pop()!;
        curW -= popped.width;
      }
      visualLines.push({
        tokens: curTokens,
        totalWidth: Math.max(0, curW),
        parsed,
        isFirstOfParagraph: isFirst,
        prefixPx,
        indentPx,
        markerW,
      });
      curTokens = [];
      curW = 0;
      isFirst = false;
    };

    for (const tok of tokens) {
      if (curTokens.length === 0 && tok.isSpace) {
        continue; // skip leading space on wrapped lines
      }
      if (curTokens.length > 0 && curW + tok.width > availW) {
        pushLine();
        if (tok.isSpace) continue;
      }

      // If single token itself exceeds availW, break by characters
      if (curTokens.length === 0 && tok.width > availW && tok.text.length > 1) {
        c.font = tok.font;
        const ls = tok.run.code ? 0 : letterSpacingPx;
        let chunk = '';
        let chunkW = tok.padX * 2;
        for (const ch of tok.text) {
          const chW = c.measureText(ch).width + (chunk ? ls : 0);
          if (chunk && chunkW + chW > availW) {
            curTokens.push({ ...tok, text: chunk, width: chunkW });
            curW = chunkW;
            pushLine();
            chunk = ch;
            chunkW = tok.padX * 2 + c.measureText(ch).width;
          } else {
            chunk += ch;
            chunkW += chW;
          }
        }
        if (chunk) {
          curTokens.push({ ...tok, text: chunk, width: chunkW });
          curW = chunkW;
        }
      } else {
        curTokens.push(tok);
        curW += tok.width;
      }
    }

    if (curTokens.length > 0 || isFirst) {
      pushLine();
    }
  }

  return { lines: visualLines, baseSize, baseWeight, baseStyle, baseFamily, letterSpacingPx };
}

/** Measure total rendered height of rich text for auto-grow (e.g. text & sticky elements). */
export function measureRichTextHeight(
  c: RichTextContext,
  text: string,
  maxW: number,
  lineH: number,
  opts: RichTextOptions = {},
): number {
  c.save();
  try {
    const { lines } = layoutRichText(c, text, Math.max(20, maxW), opts);
    const paraGap = Math.max(0, opts.paragraphSpacing ?? 0);
    if (lines.length === 0) return lineH;
    let total = 0;
    for (let i = 0; i < lines.length; i++) {
      if (i > 0 && lines[i].isFirstOfParagraph) total += paraGap;
      total += lineH;
    }
    return Math.max(lineH, total);
  } finally {
    c.restore();
  }
}

/**
 * Draw rich wrapped text with lists, checkboxes, inline Markdown, text transform, letter spacing, paragraph spacing, and ellipsis.
 * Returns interactive hit regions (checkboxes & links) in the current coordinate space.
 */
export function drawRichWrappedText(
  c: RichTextContext,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  align: CanvasTextAlign = 'left',
  opts: RichTextOptions = {},
): RichTextHitRegion[] {
  const hitRegions: RichTextHitRegion[] = [];
  if (!text) return hitRegions;

  c.save();
  const baseFill = c.fillStyle;
  const baseAlpha = c.globalAlpha;
  const isDark = opts.isDark ?? false;
  const accentColor = opts.accentColor || (isDark ? '#60a5fa' : '#2563eb');
  const onAccent = opts.onAccent || '#ffffff';
  const paraGap = Math.max(0, opts.paragraphSpacing ?? 0);

  const { lines, baseSize, baseWeight, baseStyle, baseFamily, letterSpacingPx } = layoutRichText(
    c,
    text,
    Math.max(20, maxW),
    opts,
  );
  const baseFontStr = `${baseStyle === 'italic' ? 'italic ' : ''}${baseWeight} ${baseSize}px ${baseFamily}`;

  const lineYs: number[] = [];
  let accY = 0;
  for (let i = 0; i < lines.length; i++) {
    if (i > 0 && lines[i].isFirstOfParagraph) accY += paraGap;
    lineYs.push(y + accY);
    accY += lineH;
  }

  let visibleCount = lines.length;
  if (opts.maxHeight !== undefined && opts.maxHeight > 0) {
    visibleCount = 0;
    for (let i = 0; i < lines.length; i++) {
      if (i === 0 || (lineYs[i] - y) + lineH <= opts.maxHeight + 1) {
        visibleCount = i + 1;
      } else {
        break;
      }
    }
  }
  const truncated = visibleCount < lines.length && opts.textOverflow === 'ellipsis';

  c.textAlign = 'left';
  c.textBaseline = 'top';

  for (let i = 0; i < visibleCount; i++) {
    const vl = lines[i];
    const ly = lineYs[i];
    const isList = vl.parsed.listKind !== 'none';
    const isChecked = vl.parsed.listKind === 'check' && !!vl.parsed.checked;

    // Horizontal origin of text content
    let textStartX = x;
    if (isList) {
      // Lists always use left-anchored hanging indent for readability
      textStartX = x + vl.prefixPx;
    } else if (align === 'center') {
      textStartX = x + (maxW - vl.totalWidth) / 2;
    } else if (align === 'right') {
      textStartX = x + maxW - vl.totalWidth;
    }

    // Draw list marker on the first visual line of the paragraph
    if (isList && vl.isFirstOfParagraph) {
      const markerX = x + vl.indentPx;
      if (vl.parsed.listKind === 'bullet') {
        c.font = baseFontStr;
        c.fillStyle = baseFill;
        c.globalAlpha = baseAlpha * 0.85;
        c.fillText(vl.parsed.bulletGlyph || '•', markerX + 2, ly);
      } else if (vl.parsed.listKind === 'number') {
        c.font = baseFontStr;
        c.fillStyle = baseFill;
        c.globalAlpha = baseAlpha * 0.85;
        fillTrackedText(c, vl.parsed.numberLabel || '1.', markerX, ly, letterSpacingPx);
      } else if (vl.parsed.listKind === 'check') {
        const boxSize = Math.max(11, Math.min(16, Math.round(baseSize * 0.88)));
        const boxX = markerX + 1;
        const boxY = ly + Math.max(0, Math.round((baseSize - boxSize) / 2)) + 1;

        hitRegions.push({
          kind: 'checkbox',
          lineIndex: vl.parsed.lineIndex,
          x: boxX - 3,
          y: boxY - 3,
          w: boxSize + 6,
          h: boxSize + 6,
        });

        c.globalAlpha = baseAlpha;
        drawRoundedRectPath(c, boxX, boxY, boxSize, boxSize, 3);
        if (isChecked) {
          c.fillStyle = accentColor;
          c.fill();
          // Checkmark stroke
          c.strokeStyle = onAccent;
          c.lineWidth = Math.max(1.5, boxSize * 0.14);
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.beginPath();
          c.moveTo(boxX + boxSize * 0.24, boxY + boxSize * 0.52);
          c.lineTo(boxX + boxSize * 0.44, boxY + boxSize * 0.72);
          c.lineTo(boxX + boxSize * 0.78, boxY + boxSize * 0.3);
          c.stroke();
        } else {
          c.strokeStyle = typeof baseFill === 'string' ? baseFill : '#64748b';
          c.globalAlpha = baseAlpha * 0.6;
          c.lineWidth = 1.4;
          c.stroke();
        }
      }
    }

    // Draw inline runs
    const isLastTruncatedLine = truncated && i === visibleCount - 1;
    let ellW = 0;
    if (isLastTruncatedLine) {
      c.font = baseFontStr;
      ellW = measureTrackedText(c, '…', letterSpacingPx);
    }
    const rightLimit = x + maxW - ellW;

    let cx = textStartX;
    for (const tok of vl.tokens) {
      if (isLastTruncatedLine && cx + tok.width > rightLimit && cx > textStartX) {
        break;
      }
      const { run } = tok;
      const ls = run.code ? 0 : letterSpacingPx;

      // Highlight pill
      if (run.highlight && !tok.isSpace) {
        c.globalAlpha = baseAlpha;
        c.fillStyle = isDark ? 'rgba(250, 204, 21, 0.30)' : 'rgba(250, 204, 21, 0.48)';
        drawRoundedRectPath(c, cx, ly - 1, tok.width, baseSize + 3, 3);
        c.fill();
      }

      // Inline code pill
      if (run.code) {
        c.globalAlpha = baseAlpha;
        c.fillStyle = isDark ? 'rgba(148, 163, 184, 0.20)' : 'rgba(15, 23, 42, 0.08)';
        drawRoundedRectPath(c, cx, ly - 1, tok.width, baseSize + 3, 4);
        c.fill();
      }

      c.font = tok.font;
      c.globalAlpha = isChecked ? baseAlpha * 0.52 : baseAlpha;
      c.fillStyle = run.linkUrl ? accentColor : baseFill;

      const textX = cx + tok.padX;
      const textY = run.code ? ly + Math.round(baseSize * 0.06) : ly;
      fillTrackedText(c, tok.text, textX, textY, ls);

      // Underline (element-level or link)
      const shouldUnderline = opts.decoration === 'underline' || !!run.linkUrl;
      const shouldStrike = opts.decoration === 'line-through' || !!run.strike || isChecked;

      if (shouldUnderline && !tok.isSpace) {
        c.strokeStyle = run.linkUrl ? accentColor : (typeof baseFill === 'string' ? baseFill : '#000');
        c.lineWidth = Math.max(1, baseSize * 0.07);
        c.beginPath();
        c.moveTo(textX, ly + baseSize + 1.5);
        c.lineTo(textX + (tok.width - tok.padX * 2), ly + baseSize + 1.5);
        c.stroke();
      }

      if (shouldStrike && !tok.isSpace) {
        c.strokeStyle = run.linkUrl ? accentColor : (typeof baseFill === 'string' ? baseFill : '#000');
        c.lineWidth = Math.max(1, baseSize * 0.075);
        c.beginPath();
        c.moveTo(textX, ly + baseSize * 0.56);
        c.lineTo(textX + (tok.width - tok.padX * 2), ly + baseSize * 0.56);
        c.stroke();
      }

      if (run.linkUrl && !tok.isSpace) {
        hitRegions.push({
          kind: 'link',
          url: run.linkUrl,
          x: cx,
          y: ly,
          w: tok.width,
          h: lineH,
        });
      }

      cx += tok.width;
    }

    if (isLastTruncatedLine) {
      c.font = baseFontStr;
      c.globalAlpha = isChecked ? baseAlpha * 0.52 : baseAlpha;
      c.fillStyle = baseFill;
      fillTrackedText(c, '…', Math.min(cx, rightLimit), ly, letterSpacingPx);
    }
  }

  c.restore();
  return hitRegions;
}

/**
 * Hit-test interactive rich text regions (inline checkboxes and `[label](url)` links)
 * on a canvas element at a given world point.
 */
export function hitTestRichText(
  c: RichTextContext,
  el: CanvasElement,
  worldPt: { x: number; y: number },
  defaultFont: string,
  isDark: boolean,
  accentColor: string,
): { kind: 'checkbox'; lineIndex: number } | { kind: 'link'; url: string } | null {
  const rawText = el.text ?? '';
  if (!rawText) return null;
  // Fast bail-out if text contains neither a checkbox pattern nor a link pattern
  const hasCheck = /\[[ xX]\]/.test(rawText);
  const hasLink = /\[[^\]]+\]\([^)\s]+\)/.test(rawText);
  if (!hasCheck && !hasLink) return null;

  const elW = Math.abs(el.w);
  const elH = Math.abs(el.h);
  const elX = Math.min(el.x, el.x + el.w);
  const elY = Math.min(el.y, el.y + el.h);

  // Un-rotate worldPt around element center if rotated (rotation is stored in degrees)
  let px = worldPt.x;
  let py = worldPt.y;
  if (el.rotation && el.rotation % 360 !== 0) {
    const cx = elX + elW / 2;
    const cy = elY + elH / 2;
    const rad = -(el.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = px - cx;
    const dy = py - cy;
    px = cx + dx * cos - dy * sin;
    py = cy + dx * sin + dy * cos;
  }

  if (px < elX - 4 || px > elX + elW + 4 || py < elY - 4 || py > elY + elH + 4) {
    return null;
  }

  const family = el.fontFamily || defaultFont;
  const fWeight = resolveFontWeightNum(el.fontWeight, 400);
  const fStyle = el.fontStyle === 'italic' ? 'italic' : 'normal';
  const lhMult = el.lineHeight || 1.3;
  const tAlign = (el.textAlign || 'left') as CanvasTextAlign;

  let tx = elX;
  let ty = elY;
  let maxW = elW;
  let fontSize = el.fontSize || 16;
  let lineH = fontSize * lhMult;
  let align: CanvasTextAlign = tAlign;
  let textToTest = rawText;
  let maxHeight: number | undefined;
  let weight = fWeight;
  let lineIndexOffset = 0;

  if (el.type === 'text') {
    tx = elX + 2;
    ty = elY + 2;
    maxW = Math.max(60, elW);
    fontSize = el.fontSize || 18;
    lineH = fontSize * (el.lineHeight || 1.28);
    weight = resolveFontWeightNum(el.fontWeight, 600);
  } else if (el.type === 'sticky') {
    const variant = el.stickyVariant || 'classic';
    const padL = variant === 'outline' ? 18 : 16;
    const padR = 16;
    const padT = variant === 'pinned' ? 28 : variant === 'lined' ? 30 : variant === 'minimal' ? 18 : 16;
    tx = elX + padL;
    ty = elY + padT;
    maxW = Math.max(40, elW - padL - padR);
    fontSize = el.fontSize || 14;
    lineH = fontSize * (el.lineHeight || 1.38);
    weight = resolveFontWeightNum(el.fontWeight, 500);
  } else if (el.type === 'callout') {
    const tail = 14;
    const isTop = el.calloutTail === 'tl' || el.calloutTail === 'tr';
    const bodyY = isTop ? elY + tail : elY;
    tx = elX + 12;
    ty = bodyY + 12;
    maxW = Math.max(40, elW - 24);
    fontSize = el.fontSize || 13;
    lineH = fontSize * (el.lineHeight || 1.32);
    weight = resolveFontWeightNum(el.fontWeight, 600);
  } else if (
    el.type === 'rect' ||
    el.type === 'ellipse' ||
    el.type === 'diamond' ||
    el.type === 'triangle' ||
    el.type === 'star' ||
    el.type === 'hexagon' ||
    el.type === 'parallelogram' ||
    el.type === 'placeholder'
  ) {
    const padX = el.type === 'ellipse' ? Math.round(elW * 0.16)
      : el.type === 'diamond' ? Math.round(elW * 0.22)
      : el.type === 'triangle' ? Math.round(elW * 0.2)
      : el.type === 'star' ? Math.round(elW * 0.24)
      : el.type === 'hexagon' ? Math.round(elW * 0.22 + 6)
      : el.type === 'parallelogram' ? Math.round(Math.min(elW * 0.22, 36) + 6)
      : 12;
    const padY = el.type === 'ellipse' ? Math.round(elH * 0.16)
      : el.type === 'diamond' ? Math.round(elH * 0.22)
      : el.type === 'star' ? Math.round(elH * 0.24)
      : 10;
    const boxY = el.type === 'triangle' ? elY + elH * 0.26 : elY;
    const boxH = el.type === 'triangle' ? elH * 0.72 : elH;
    tx = elX + padX;
    maxW = Math.max(24, elW - padX * 2);
    fontSize = el.fontSize || 14;
    lineH = fontSize * (el.lineHeight || 1.3);
    weight = resolveFontWeightNum(el.fontWeight, 600);
    align = (el.textAlign || 'center') as CanvasTextAlign;
    const totalH = measureRichTextHeight(c, rawText, maxW, lineH, {
      fontSize,
      fontWeight: weight,
      fontStyle: fStyle,
      fontFamily: family,
      textTransform: el.textTransform,
      letterSpacing: el.letterSpacing,
      paragraphSpacing: el.paragraphSpacing,
    });
    const innerH = Math.max(18, boxH - padY * 2);
    const vAlign = el.verticalAlign || 'middle';
    if (vAlign === 'top') ty = boxY + padY;
    else if (vAlign === 'bottom') ty = boxY + padY + Math.max(0, innerH - totalH);
    else ty = boxY + padY + Math.max(0, (innerH - totalH) / 2);
  } else if (el.type === 'note-card' || el.type === 'note-todo' || el.type === 'note-feedback' || el.type === 'note-decision') {
    const parts = rawText.split('\n');
    textToTest = parts.slice(1).join('\n');
    lineIndexOffset = 1;
    tx = el.type === 'note-todo' || el.type === 'note-decision' ? elX + 16 : elX + 14;
    ty = el.type === 'note-card' ? elY + 42 : el.type === 'note-todo' ? elY + 38 : el.type === 'note-feedback' ? elY + 44 : elY + 39;
    maxW = Math.max(40, elW - 28);
    fontSize = el.fontSize || 13;
    lineH = el.type === 'note-card' ? 22 : fontSize * (el.lineHeight || 1.38);
    maxHeight = Math.max(20, elH - (ty - elY) - 12);
  } else if (el.type === 'note-quote') {
    tx = elX + 18;
    ty = elY + 30;
    maxW = Math.max(40, elW - 36);
    fontSize = el.fontSize || 14;
    lineH = fontSize * (el.lineHeight || 1.4);
  } else if (el.type === 'wf-richtext') {
    const fScale = el.fontSize ? el.fontSize / 14 : 1;
    tx = elX + 14;
    ty = elY + 46;
    maxW = Math.max(40, elW - 28);
    fontSize = Math.max(8, Math.round(12.5 * fScale * 10) / 10);
    lineH = Math.max(8, Math.round(18 * fScale * 10) / 10);
    maxHeight = Math.max(20, elH - 54);
  } else if (el.type === 'wf-textblock' || el.type === 'wf-card' || el.type === 'wf-accordion' || el.type === 'wf-alert') {
    const fScale = el.fontSize ? el.fontSize / 14 : 1;
    const parts = rawText.split('\n');
    textToTest = parts.slice(1).join('\n');
    lineIndexOffset = 1;
    const imgH = Math.max(30, elH * 0.45);
    tx = el.type === 'wf-textblock' ? elX + 2 : el.type === 'wf-alert' ? elX + 42 : el.type === 'wf-accordion' ? elX + 14 : elX + 12;
    ty = el.type === 'wf-card' ? elY + imgH + 30 : el.type === 'wf-textblock' ? elY + 28 : el.type === 'wf-accordion' ? elY + 48 : elY + 33;
    maxW = el.type === 'wf-textblock' ? Math.max(40, elW - 4) : el.type === 'wf-alert' ? Math.max(40, elW - 54) : Math.max(40, elW - 28);
    fontSize = Math.max(8, Math.round((el.type === 'wf-textblock' ? 12.5 : 12) * fScale * 10) / 10);
    lineH = Math.max(8, Math.round((el.type === 'wf-textblock' ? 17 : 16) * fScale * 10) / 10);
    maxHeight = Math.max(20, elH - (ty - elY) - 10);
  } else if (el.type === 'wf-chat') {
    const fScale = el.fontSize ? el.fontSize / 14 : 1;
    tx = elX + 14;
    ty = elY + 14;
    maxW = Math.max(40, elW - 28);
    fontSize = Math.max(8, Math.round(12.5 * fScale * 10) / 10);
    lineH = Math.max(8, Math.round(17 * fScale * 10) / 10);
  } else {
    return null;
  }

  if (!textToTest) return null;

  c.save();
  try {
    c.font = `${fStyle === 'italic' ? 'italic ' : ''}${weight} ${fontSize}px ${family}`;
    const paraGap = Math.max(0, el.paragraphSpacing ?? 0);
    const opts: RichTextOptions = {
      fontSize,
      fontWeight: weight,
      fontStyle: fStyle,
      fontFamily: family,
      textTransform: el.textTransform,
      letterSpacing: el.letterSpacing,
      paragraphSpacing: paraGap,
      textOverflow: el.textOverflow,
      accentColor,
      isDark,
      maxHeight,
    };
    const { lines, baseSize, letterSpacingPx } = layoutRichText(c, textToTest, maxW, opts);
    const lineYs: number[] = [];
    let accY = 0;
    for (let i = 0; i < lines.length; i++) {
      if (i > 0 && lines[i].isFirstOfParagraph) accY += paraGap;
      lineYs.push(ty + accY);
      accY += lineH;
    }
    let visibleCount = lines.length;
    if (maxHeight !== undefined && maxHeight > 0) {
      visibleCount = 0;
      for (let i = 0; i < lines.length; i++) {
        if (i === 0 || (lineYs[i] - ty) + lineH <= maxHeight + 1) visibleCount = i + 1;
        else break;
      }
    }

    for (let i = 0; i < visibleCount; i++) {
      const vl = lines[i];
      const ly = lineYs[i];
      const isList = vl.parsed.listKind !== 'none';

      // Check checkbox hit
      if (vl.parsed.listKind === 'check' && vl.isFirstOfParagraph) {
        const boxSize = Math.max(11, Math.min(16, Math.round(baseSize * 0.88)));
        const boxX = tx + vl.indentPx + 1;
        const boxY = ly + Math.max(0, Math.round((baseSize - boxSize) / 2)) + 1;
        if (px >= boxX - 4 && px <= boxX + boxSize + 4 && py >= boxY - 4 && py <= boxY + boxSize + 4) {
          return { kind: 'checkbox', lineIndex: vl.parsed.lineIndex + lineIndexOffset };
        }
      }

      // Check link hit
      let textStartX = tx;
      if (isList) textStartX = tx + vl.prefixPx;
      else if (align === 'center') textStartX = tx + (maxW - vl.totalWidth) / 2;
      else if (align === 'right') textStartX = tx + maxW - vl.totalWidth;

      let cx = textStartX;
      for (const tok of vl.tokens) {
        if (tok.run.linkUrl && !tok.isSpace) {
          if (px >= cx && px <= cx + tok.width && py >= ly && py <= ly + lineH) {
            return { kind: 'link', url: tok.run.linkUrl };
          }
        }
        cx += tok.width;
      }
      void letterSpacingPx;
    }
  } finally {
    c.restore();
  }

  return null;
}

/** Toggle `[ ]` <-> `[x]` on a specific line index in text. */
export function toggleCheckboxAtLine(text: string, lineIndex: number): string {
  const lines = text.split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return text;
  lines[lineIndex] = lines[lineIndex].replace(
    /^(\s*(?:[-*•]\s+)?)\[( |x|X)\]/,
    (_, prefix: string, mark: string) => `${prefix}[${mark === ' ' ? 'x' : ' '}]`,
  );
  return lines.join('\n');
}

/** Strip any list prefix (bullet, number, checkbox) while preserving leading indentation. */
function stripListPrefix(line: string): { indent: string; body: string; kind: RichListKind } {
  const indentMatch = /^(\s*)/.exec(line);
  const indent = indentMatch ? indentMatch[1] : '';
  const rest = line.slice(indent.length);

  const checkM = /^(?:[-*•]\s+)?\[[ xX]\]\s?(.*)$/.exec(rest);
  if (checkM) return { indent, body: checkM[1], kind: 'check' };

  const bulletM = /^[-*•]\s(.*)$/.exec(rest);
  if (bulletM) return { indent, body: bulletM[1], kind: 'bullet' };

  const numM = /^\d+[.)]\s(.*)$/.exec(rest);
  if (numM) return { indent, body: numM[1], kind: 'number' };

  return { indent, body: rest, kind: 'none' };
}

/** Toggle bullet, numbered, or checklist formatting across all non-empty lines of text. */
export function toggleListOnText(text: string, mode: 'bullet' | 'number' | 'check'): string {
  if (!text.trim()) {
    if (mode === 'bullet') return '- ';
    if (mode === 'number') return '1. ';
    return '[ ] ';
  }
  const lines = text.split('\n');
  const parsed = lines.map((l) => stripListPrefix(l));
  const nonEmpty = parsed.filter((p) => p.body.trim().length > 0 || p.kind !== 'none');
  const allMatch = nonEmpty.length > 0 && nonEmpty.every((p) => p.kind === mode);

  if (allMatch) {
    // Remove list prefixes
    return parsed.map((p) => (p.body ? `${p.indent}${p.body}` : '')).join('\n');
  }

  let numCounter = 1;
  return parsed
    .map((p, idx) => {
      if (!p.body.trim() && p.kind === 'none' && lines.length > 1 && idx > 0) {
        return '';
      }
      if (mode === 'bullet') return `${p.indent}- ${p.body}`;
      if (mode === 'check') return `${p.indent}[ ] ${p.body}`;
      const out = `${p.indent}${numCounter}. ${p.body}`;
      numCounter++;
      return out;
    })
    .join('\n');
}

/** Quick-format helper for ElementInspector buttons when not focused inside the textarea. */
export function wrapOrAppendInlineMarkdown(
  text: string,
  kind: 'bold' | 'italic' | 'strike' | 'code' | 'highlight' | 'link',
): string {
  const trimmed = text.trim();
  const sample = (prefix: string, suffix: string, placeholder: string) => {
    if (!trimmed) return `${prefix}${placeholder}${suffix}`;
    return `${text} ${prefix}${placeholder}${suffix}`;
  };
  switch (kind) {
    case 'bold':
      return sample('**', '**', 'bold');
    case 'italic':
      return sample('*', '*', 'italic');
    case 'strike':
      return sample('~~', '~~', 'strike');
    case 'code':
      return sample('`', '`', 'code');
    case 'highlight':
      return sample('==', '==', 'highlight');
    case 'link':
      return !trimmed ? '[Link](https://example.com)' : `${text} [Link](https://example.com)`;
  }
}

/** Renumber contiguous ordered list items at the same indent level starting from `startLine`. */
function renumberOrderedList(lines: string[], startLine: number, targetIndent: string): void {
  // Walk backward to find the start of the contiguous numbered block at targetIndent
  let first = startLine;
  while (first > 0) {
    const prev = lines[first - 1];
    if (prev.startsWith(targetIndent) && /^\d+[.)]\s/.test(prev.slice(targetIndent.length))) {
      first--;
    } else {
      break;
    }
  }
  let counter = 1;
  for (let i = first; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith(targetIndent)) {
      const rest = l.slice(targetIndent.length);
      const m = /^\d+([.)]\s.*)$/.exec(rest);
      if (m) {
        lines[i] = `${targetIndent}${counter}${m[1]}`;
        counter++;
        continue;
      }
    }
    break;
  }
}

/**
 * Rich-text keyboard handler for the canvas inline `<textarea>`:
 * - `Enter`: auto-continue bullet / numbered / checklist items; double-Enter exits empty list item; renumbers ordered lists.
 * - `Tab` / `Shift+Tab`: indent / outdent current or selected lines by 2 spaces.
 * - `Cmd/Ctrl + B / I / E / K`, `Cmd/Ctrl + Shift + X / H`: wrap selection in inline Markdown.
 * Returns `true` if the event was handled.
 */
export function handleRichTextKeyDown(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  setValue: (next: string) => void,
): boolean {
  const ta = e.currentTarget;
  const start = ta.selectionStart ?? 0;
  const end = ta.selectionEnd ?? 0;
  const meta = e.metaKey || e.ctrlKey;

  const applyWithSelection = (nextVal: string, selStart: number, selEnd = selStart) => {
    setValue(nextVal);
    requestAnimationFrame(() => {
      try {
        ta.selectionStart = selStart;
        ta.selectionEnd = selEnd;
      } catch {
        // textarea unmounted
      }
    });
  };

  // 1. Inline Markdown shortcuts
  if (meta && !e.altKey) {
    const key = e.key.toLowerCase();
    let wrap: [string, string, string] | null = null;
    if (key === 'b' && !e.shiftKey) wrap = ['**', '**', 'bold'];
    else if (key === 'i' && !e.shiftKey) wrap = ['*', '*', 'italic'];
    else if (key === 'e' && !e.shiftKey) wrap = ['`', '`', 'code'];
    else if (key === 'x' && e.shiftKey) wrap = ['~~', '~~', 'strike'];
    else if (key === 'h' && e.shiftKey) wrap = ['==', '==', 'highlight'];
    else if (key === 'k' && !e.shiftKey) wrap = ['[', '](https://)', 'link'];

    if (wrap) {
      e.preventDefault();
      e.stopPropagation();
      const [pre, suf, fallback] = wrap;
      const selected = value.slice(start, end);
      const inner = selected || fallback;
      const next = value.slice(0, start) + pre + inner + suf + value.slice(end);
      applyWithSelection(next, start + pre.length, start + pre.length + inner.length);
      return true;
    }
  }

  // 2. Tab / Shift+Tab: indent / outdent
  if (e.key === 'Tab' && !meta && !e.altKey) {
    e.preventDefault();
    e.stopPropagation();
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = value.indexOf('\n', end);
    const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
    const block = value.slice(lineStart, lineEnd);
    const blockLines = block.split('\n');

    let firstLineDelta = 0;
    let totalDelta = 0;
    const updated = blockLines.map((line, idx) => {
      if (e.shiftKey) {
        if (line.startsWith('  ')) {
          if (idx === 0) firstLineDelta = -2;
          totalDelta -= 2;
          return line.slice(2);
        }
        if (line.startsWith('\t') || line.startsWith(' ')) {
          if (idx === 0) firstLineDelta = -1;
          totalDelta -= 1;
          return line.slice(1);
        }
        return line;
      } else {
        if (idx === 0) firstLineDelta = 2;
        totalDelta += 2;
        return '  ' + line;
      }
    });

    const next = value.slice(0, lineStart) + updated.join('\n') + value.slice(lineEnd);
    const nextStart = Math.max(lineStart, start + firstLineDelta);
    const nextEnd = Math.max(nextStart, end + totalDelta);
    applyWithSelection(next, nextStart, nextEnd);
    return true;
  }

  // 3. Enter: smart list continuation & double-Enter exit
  if (e.key === 'Enter' && !e.shiftKey && !meta && !e.altKey) {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = value.indexOf('\n', start);
    const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
    const currentLine = value.slice(lineStart, lineEnd);
    const indentMatch = /^(\s*)/.exec(currentLine);
    const indent = indentMatch ? indentMatch[1] : '';
    const rest = currentLine.slice(indent.length);

    // Check list patterns
    const checkM = /^((?:[-*•]\s+)?)\[[ xX]\]\s(.*)$/.exec(rest);
    const emptyCheckM = /^((?:[-*•]\s+)?)\[[ xX]\]\s?$/.exec(rest);
    const bulletM = /^([-*•])\s(.+)$/.exec(rest);
    const emptyBulletM = /^([-*•])\s?$/.exec(rest);
    const numM = /^(\d+)([.)])\s(.+)$/.exec(rest);
    const emptyNumM = /^(\d+)([.)])\s?$/.exec(rest);

    // Double-Enter on an empty list item -> exit list mode cleanly
    if ((emptyCheckM || emptyBulletM || emptyNumM) && start === end && start >= lineStart + indent.length) {
      e.preventDefault();
      e.stopPropagation();
      const next = value.slice(0, lineStart) + value.slice(lineEnd);
      applyWithSelection(next, lineStart);
      return true;
    }

    if (checkM || bulletM || numM) {
      e.preventDefault();
      e.stopPropagation();
      let nextPrefix = '';
      if (checkM) {
        nextPrefix = `${indent}${checkM[1]}[ ] `;
      } else if (bulletM) {
        nextPrefix = `${indent}${bulletM[1]} `;
      } else if (numM) {
        const nextNum = parseInt(numM[1], 10) + 1;
        nextPrefix = `${indent}${nextNum}${numM[2]} `;
      }

      const before = value.slice(0, start);
      const after = value.slice(end);
      let next = `${before}\n${nextPrefix}${after}`;
      const cursor = start + 1 + nextPrefix.length;

      if (numM) {
        const allLines = next.split('\n');
        const currentLineIdx = before.split('\n').length - 1;
        renumberOrderedList(allLines, currentLineIdx, indent);
        next = allLines.join('\n');
      }

      applyWithSelection(next, cursor);
      return true;
    }
  }

  return false;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Section 4: Wireframe UX Copy Snippets & In-Place WYSIWYG Editor Helpers
 * ═══════════════════════════════════════════════════════════════════════════ */

export interface WireframeCopySnippet {
  id: string;
  label: string;
  text: string;
}

export const WIREFRAME_COPY_SNIPPETS: WireframeCopySnippet[] = [
  {
    id: 'headline',
    label: 'Headline',
    text: 'Ship wireframes **2x faster** with live components',
  },
  {
    id: 'body',
    label: 'Body Copy',
    text: 'Keep stakeholders aligned with interactive flows, clear annotations, and rapid iteration before writing code.',
  },
  {
    id: 'bullets',
    label: 'Bullets',
    text: '- Fast onboarding flow\n- Real-time collaboration\n- Export clean specs',
  },
  {
    id: 'checklist',
    label: 'Checklist',
    text: '[x] Audit current user flow\n[ ] Draft mobile wireframes\n[ ] Review copy with PM',
  },
  {
    id: 'empty',
    label: 'Empty State',
    text: 'No projects yet\nCreate your first board to start brainstorming.',
  },
];

export interface ElementTextBoxGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  fontFamily: string;
  lineHeight: number;
  textAlign: TextAlign;
  verticalAlign: VerticalAlign;
  color: string;
  letterSpacing: number;
  paragraphSpacing: number;
  textTransform: TextTransform;
  textDecoration: 'none' | 'underline' | 'line-through';
  textOverflow: TextOverflow;
}

const SHAPE_LABEL_TYPES = new Set([
  'rect', 'ellipse', 'diamond', 'triangle', 'star', 'hexagon', 'parallelogram', 'placeholder',
]);

const RICH_EDITABLE_TYPES = new Set([
  'text',
  'sticky',
  'callout',
  'rect', 'ellipse', 'diamond', 'triangle', 'star', 'hexagon', 'parallelogram', 'placeholder',
  'note-card', 'note-todo', 'note-feedback', 'note-decision', 'note-quote', 'note-checklist',
  'wf-textblock', 'wf-richtext', 'wf-chat', 'wf-card', 'wf-accordion', 'wf-alert', 'wf-modal',
  'wf-button', 'wf-btn-outline', 'wf-input', 'wf-textarea', 'wf-dropdown', 'wf-search', 'wf-badge', 'wf-toast', 'wf-tooltip',
]);

export function isDirectRichEditableElement(el: CanvasElement): boolean {
  return RICH_EDITABLE_TYPES.has(el.type);
}

/**
 * Compute the exact world-space text box geometry and computed typography
 * for overlaying the in-place WYSIWYG editor directly inside the element.
 */
export function getElementTextBoxGeometry(
  el: CanvasElement,
  defaultFont: string,
  isDark: boolean,
): ElementTextBoxGeometry {
  const elW = Math.abs(el.w);
  const elH = Math.abs(el.h);
  const elX = Math.min(el.x, el.x + el.w);
  const elY = Math.min(el.y, el.y + el.h);
  const family = el.fontFamily || defaultFont;
  const fill = el.fill || 'transparent';
  const defaultFg = isDark ? '#f1f5f9' : '#0f172a';

  let x = elX + 8;
  let y = elY + 8;
  let w = Math.max(40, elW - 16);
  let h = Math.max(24, elH - 16);
  let fontSize = el.fontSize || 14;
  let fontWeight = resolveFontWeightNum(el.fontWeight, 500);
  const fontStyle: 'normal' | 'italic' = el.fontStyle === 'italic' ? 'italic' : 'normal';
  let lineHeight = el.lineHeight || 1.32;
  let textAlign: TextAlign = el.textAlign || 'left';
  let verticalAlign: VerticalAlign = el.verticalAlign || 'top';
  let color = el.textColor && el.textColor !== 'transparent' ? el.textColor : defaultFg;

  if (el.type === 'text') {
    x = elX + 2;
    y = elY + 2;
    w = Math.max(60, elW);
    h = Math.max(28, elH - 4);
    fontSize = el.fontSize || 18;
    fontWeight = resolveFontWeightNum(el.fontWeight, 600);
    lineHeight = el.lineHeight || 1.28;
    color = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : (el.stroke && el.stroke !== 'transparent' ? el.stroke : defaultFg);
  } else if (el.type === 'sticky') {
    const variant = el.stickyVariant || 'classic';
    const padL = variant === 'outline' ? 18 : 16;
    const padR = 16;
    const padT = variant === 'pinned' ? 28 : variant === 'lined' ? 30 : variant === 'minimal' ? 18 : 16;
    const padB = 16;
    x = elX + padL;
    y = elY + padT;
    w = Math.max(40, elW - padL - padR);
    h = Math.max(28, elH - padT - padB);
    fontSize = el.fontSize || 14;
    fontWeight = resolveFontWeightNum(el.fontWeight, 500);
    lineHeight = el.lineHeight || 1.38;
    const noteColor = fill !== 'transparent' ? fill : '#fef08a';
    const textBg = variant === 'minimal' || variant === 'outline' ? (isDark ? '#232329' : '#ffffff') : noteColor;
    color = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : getContrastTextColor(textBg, '#f8fafc', '#1e293b');
  } else if (el.type === 'callout') {
    const tail = 14;
    const isTop = el.calloutTail === 'tl' || el.calloutTail === 'tr';
    const bodyY = isTop ? elY + tail : elY;
    const bh = Math.max(24, elH - tail);
    x = elX + 12;
    y = bodyY + 12;
    w = Math.max(40, elW - 24);
    h = Math.max(20, bh - 24);
    fontSize = el.fontSize || 13;
    fontWeight = resolveFontWeightNum(el.fontWeight, 600);
    lineHeight = el.lineHeight || 1.32;
    color = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : (fill !== 'transparent' ? getContrastTextColor(fill, '#f8fafc', '#0f172a') : defaultFg);
  } else if (SHAPE_LABEL_TYPES.has(el.type)) {
    const padX = el.type === 'ellipse' ? Math.round(elW * 0.16)
      : el.type === 'diamond' ? Math.round(elW * 0.22)
      : el.type === 'triangle' ? Math.round(elW * 0.2)
      : el.type === 'star' ? Math.round(elW * 0.24)
      : el.type === 'hexagon' ? Math.round(elW * 0.22 + 6)
      : el.type === 'parallelogram' ? Math.round(Math.min(elW * 0.22, 36) + 6)
      : 12;
    const padY = el.type === 'ellipse' ? Math.round(elH * 0.16)
      : el.type === 'diamond' ? Math.round(elH * 0.22)
      : el.type === 'star' ? Math.round(elH * 0.24)
      : 10;
    const boxY = el.type === 'triangle' ? elY + elH * 0.26 : elY;
    const boxH = el.type === 'triangle' ? elH * 0.72 : elH;
    x = elX + padX;
    y = boxY + padY;
    w = Math.max(24, elW - padX * 2);
    h = Math.max(20, boxH - padY * 2);
    fontSize = el.fontSize || 14;
    fontWeight = resolveFontWeightNum(el.fontWeight, 600);
    lineHeight = el.lineHeight || 1.3;
    textAlign = el.textAlign || 'center';
    verticalAlign = el.verticalAlign || 'middle';
    color = el.textColor && el.textColor !== 'transparent'
      ? el.textColor
      : (fill !== 'transparent'
          ? getContrastTextColor(fill, '#f8fafc', '#0f172a')
          : (el.stroke && el.stroke !== 'transparent' ? el.stroke : defaultFg));
  } else if (el.type === 'note-checklist') {
    x = elX + 14;
    y = elY + 13;
    w = Math.max(40, elW - 28);
    h = Math.max(28, elH - 22);
    fontSize = el.fontSize || 13;
    lineHeight = el.lineHeight || 1.45;
    const noteBg = fill !== 'transparent' ? fill : '#fef9c3';
    color = el.textColor && el.textColor !== 'transparent' ? el.textColor : getContrastTextColor(noteBg, '#f8fafc', '#1e293b');
  } else if (el.type === 'note-card' || el.type === 'note-todo' || el.type === 'note-feedback' || el.type === 'note-decision') {
    x = elX + 14;
    y = elY + 14;
    w = Math.max(40, elW - 28);
    h = Math.max(28, elH - 24);
    fontSize = el.fontSize || 13;
    lineHeight = el.lineHeight || 1.38;
    const cardBg = el.type === 'note-card' ? (fill !== 'transparent' ? fill : (isDark ? '#232329' : '#fffdf7')) : (isDark ? '#232329' : '#ffffff');
    color = el.textColor && el.textColor !== 'transparent' ? el.textColor : getContrastTextColor(cardBg, '#f8fafc', '#1e293b');
  } else if (el.type === 'note-quote') {
    x = elX + 18;
    y = elY + 24;
    w = Math.max(40, elW - 36);
    h = Math.max(28, elH - 36);
    fontSize = el.fontSize || 14;
    lineHeight = el.lineHeight || 1.4;
    const noteBg = fill !== 'transparent' ? fill : '#f3e8ff';
    color = el.textColor && el.textColor !== 'transparent' ? el.textColor : getContrastTextColor(noteBg, '#f8fafc', '#1e293b');
  } else if (el.type === 'wf-richtext') {
    const fScale = el.fontSize ? el.fontSize / 14 : 1;
    x = elX + 14;
    y = elY + 46;
    w = Math.max(40, elW - 28);
    h = Math.max(28, elH - 56);
    fontSize = Math.max(8, Math.round(12.5 * fScale * 10) / 10);
    fontWeight = 400;
    lineHeight = el.lineHeight || 1.44;
  } else if (el.type === 'wf-textblock') {
    const fScale = el.fontSize ? el.fontSize / 14 : 1;
    x = elX + 2;
    y = elY + 2;
    w = Math.max(40, elW - 4);
    h = Math.max(28, elH - 4);
    fontSize = Math.max(10, Math.round(13.5 * fScale * 10) / 10);
    lineHeight = el.lineHeight || 1.38;
  } else if (el.type === 'wf-chat') {
    const fScale = el.fontSize ? el.fontSize / 14 : 1;
    x = elX + 14;
    y = elY + 14;
    w = Math.max(40, elW - 28);
    h = Math.max(24, elH - 28);
    fontSize = Math.max(8, Math.round(12.5 * fScale * 10) / 10);
    lineHeight = el.lineHeight || 1.36;
  } else if (el.type === 'wf-button' || el.type === 'wf-btn-outline' || el.type === 'wf-badge' || el.type === 'wf-tooltip') {
    x = elX + 8;
    y = elY + 4;
    w = Math.max(32, elW - 16);
    h = Math.max(20, elH - 8);
    fontSize = el.fontSize || 13;
    fontWeight = 600;
    textAlign = el.textAlign || 'center';
    verticalAlign = el.verticalAlign || 'middle';
    if (el.type === 'wf-button') {
      color = el.textColor || (fill !== 'transparent' ? getContrastTextColor(fill, '#ffffff', '#0f172a') : '#ffffff');
    } else if (el.type === 'wf-tooltip') {
      const tipBg = fill !== 'transparent' ? fill : (isDark ? '#f1f5f9' : '#0f172a');
      color = el.textColor || getContrastTextColor(tipBg, '#f8fafc', '#0f172a');
    }
  } else if (el.type === 'wf-input' || el.type === 'wf-textarea' || el.type === 'wf-dropdown' || el.type === 'wf-search' || el.type === 'wf-toast') {
    x = elX + (el.type === 'wf-search' || el.type === 'wf-toast' ? 32 : 12);
    y = elY + (el.type === 'wf-textarea' ? 10 : 4);
    w = Math.max(40, elW - (el.type === 'wf-search' || el.type === 'wf-toast' ? 44 : 24));
    h = Math.max(20, elH - (el.type === 'wf-textarea' ? 20 : 8));
    fontSize = el.fontSize || 13;
    verticalAlign = el.type === 'wf-textarea' ? 'top' : 'middle';
  }

  return {
    x,
    y,
    w,
    h,
    fontSize,
    fontWeight,
    fontStyle,
    fontFamily: family,
    lineHeight,
    textAlign,
    verticalAlign,
    color,
    letterSpacing: el.letterSpacing ?? 0,
    paragraphSpacing: el.paragraphSpacing ?? 0,
    textTransform: el.textTransform || 'none',
    textDecoration: el.textDecoration || 'none',
    textOverflow: el.textOverflow || 'visible',
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Convert inline Markdown runs to safe WYSIWYG HTML tags. */
export function inlineRunsToHtml(text: string): string {
  if (!text) return '';
  const runs = parseInlineRuns(text);
  return runs
    .map((run) => {
      let out = escapeHtml(run.text);
      if (run.code) return `<code>${out}</code>`;
      if (run.linkUrl) return `<a href="${escapeHtml(run.linkUrl)}" data-href="${escapeHtml(run.linkUrl)}">${out}</a>`;
      if (run.highlight) out = `<mark>${out}</mark>`;
      if (run.strike) out = `<del>${out}</del>`;
      if (run.italic) out = `<em>${out}</em>`;
      if (run.bold) out = `<strong>${out}</strong>`;
      return out;
    })
    .join('');
}

/**
 * Convert WireBoard rich-text Markdown into live WYSIWYG HTML lines for `<InlineRichTextEditor />`.
 * Each line is a `<div class="wb-rt-line" data-list="..." data-indent="..." data-checked="...">`.
 */
export function richTextToEditorHtml(markdown: string): string {
  const rawLines = (markdown ?? '').split('\n');
  const numCounters: Record<number, number> = {};

  return rawLines
    .map((raw, idx) => {
      const parsed = parseRichLine(raw, idx);
      if (parsed.listKind !== 'number') {
        Object.keys(numCounters).forEach((k) => {
          delete numCounters[Number(k)];
        });
      }
      let numVal = 1;
      if (parsed.listKind === 'number') {
        const prev = numCounters[parsed.indentLevel] ?? 0;
        numVal = prev + 1;
        numCounters[parsed.indentLevel] = numVal;
      }
      const bodyHtml = inlineRunsToHtml(parsed.content) || '<br>';
      const checkedAttr = parsed.listKind === 'check' ? ` data-checked="${parsed.checked ? 'true' : 'false'}"` : '';
      const numAttr = parsed.listKind === 'number' ? ` data-num="${numVal}"` : '';
      let markerHtml = '';
      if (parsed.listKind === 'bullet') {
        const glyph = BULLET_GLYPHS[parsed.indentLevel % BULLET_GLYPHS.length];
        markerHtml = `<span class="wb-rt-marker" contenteditable="false">${glyph}</span>`;
      } else if (parsed.listKind === 'number') {
        markerHtml = `<span class="wb-rt-marker" contenteditable="false">${numVal}.</span>`;
      } else if (parsed.listKind === 'check') {
        markerHtml = `<span class="wb-rt-cb" contenteditable="false" role="checkbox" aria-checked="${parsed.checked ? 'true' : 'false'}"></span>`;
      }
      return `<div class="wb-rt-line" data-list="${parsed.listKind}" data-indent="${parsed.indentLevel}"${checkedAttr}${numAttr}>${markerHtml}<span class="wb-rt-content">${bodyHtml}</span></div>`;
    })
    .join('');
}

/** Serialize an inline DOM subtree back to our exact Markdown syntax. */
function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u200B/g, '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '';
  if (el.classList.contains('wb-rt-marker') || el.classList.contains('wb-rt-cb')) return '';

  let inner = '';
  for (const child of Array.from(el.childNodes)) {
    inner += serializeInlineNode(child);
  }
  if (!inner) return '';

  if (tag === 'code') return `\`${inner}\``;
  if (tag === 'a') {
    const href = el.getAttribute('data-href') || el.getAttribute('href') || 'https://example.com';
    return `[${inner}](${href})`;
  }
  if (tag === 'mark') return `==${inner}==`;
  if (tag === 'del' || tag === 's' || tag === 'strike') return `~~${inner}~~`;
  if (tag === 'strong' || tag === 'b') return `**${inner}**`;
  if (tag === 'em' || tag === 'i') return `*${inner}*`;
  return inner;
}

/**
 * Losslessly serialize the `<InlineRichTextEditor />` DOM back to our Markdown text format
 * so canvas rendering, hit-testing, storage, and SVG/PNG export stay 100% consistent.
 */
export function editorDomToRichText(root: HTMLElement): string {
  const lineEls = Array.from(root.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  );
  if (lineEls.length === 0) {
    return (root.textContent ?? '').replace(/\u200B/g, '').replace(/\u00A0/g, ' ');
  }

  const outLines: string[] = [];
  const numCounters: Record<number, number> = {};

  for (const lineEl of lineEls) {
    const listKind = (lineEl.getAttribute('data-list') as RichListKind) || 'none';
    const indentLevel = Math.max(0, Math.min(4, parseInt(lineEl.getAttribute('data-indent') || '0', 10) || 0));
    const checked = lineEl.getAttribute('data-checked') === 'true';

    const contentSpan = lineEl.querySelector(':scope > .wb-rt-content');
    let body = '';
    if (contentSpan) {
      for (const child of Array.from(contentSpan.childNodes)) {
        body += serializeInlineNode(child);
      }
    } else {
      for (const child of Array.from(lineEl.childNodes)) {
        body += serializeInlineNode(child);
      }
    }

    if (listKind !== 'number') {
      Object.keys(numCounters).forEach((k) => {
        delete numCounters[Number(k)];
      });
    }

    const indentStr = '  '.repeat(indentLevel);
    if (listKind === 'bullet') {
      outLines.push(`${indentStr}- ${body}`);
    } else if (listKind === 'check') {
      outLines.push(`${indentStr}[${checked ? 'x' : ' '}] ${body}`);
    } else if (listKind === 'number') {
      const nextNum = (numCounters[indentLevel] ?? 0) + 1;
      numCounters[indentLevel] = nextNum;
      outLines.push(`${indentStr}${nextNum}. ${body}`);
    } else {
      outLines.push(body);
    }
  }

  return outLines.join('\n');
}
