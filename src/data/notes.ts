import type { StampKind, StickyVariant, TableData } from '../types/canvas';

export const STICKY_COLORS: { hex: string; name: string }[] = [
  { hex: '#fef08a', name: 'Butter Yellow' },
  { hex: '#fed7aa', name: 'Soft Peach' },
  { hex: '#fbcfe8', name: 'Blush Pink' },
  { hex: '#ddd6fe', name: 'Lavender' },
  { hex: '#bae6fd', name: 'Sky Blue' },
  { hex: '#bbf7d0', name: 'Fresh Mint' },
  { hex: '#fef9c3', name: 'Warm Cream' },
  { hex: '#1e293b', name: 'Charcoal Slate' },
];

export const STICKY_VARIANTS: { id: StickyVariant; label: string; desc: string; defaultFill: string }[] = [
  { id: 'classic', label: 'Paper Peel', desc: 'Tactile folded corner note', defaultFill: '#fef08a' },
  { id: 'taped', label: 'Washi Tape', desc: 'Matte paper with top tape', defaultFill: '#fed7aa' },
  { id: 'pinned', label: 'Pushpin', desc: 'Pinned board note', defaultFill: '#fbcfe8' },
  { id: 'lined', label: 'Notepad', desc: 'Ruled lines for neat lists', defaultFill: '#bae6fd' },
  { id: 'minimal', label: 'Accent Bar', desc: 'Modern card with color top bar', defaultFill: '#6366f1' },
  { id: 'outline', label: 'Wireframe', desc: 'Low-fi dashed note with stripe', defaultFill: '#10b981' },
];

export interface NotePreset {
  id: string;
  kind: 'sticky-variant' | 'note-element';
  type: string;
  stickyVariant?: StickyVariant;
  linkUrl?: string;
  codeLang?: string;
  name: string;
  desc: string;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  radius: number;
  fontSize: number;
  text: string;
}

export const NOTE_PRESETS: NotePreset[] = [
  {
    id: 'sticky-classic',
    kind: 'sticky-variant',
    type: 'sticky',
    stickyVariant: 'classic',
    name: 'Paper Peel Sticky',
    desc: 'Classic folded-corner note',
    w: 184,
    h: 164,
    fill: '#fef08a',
    stroke: 'transparent',
    radius: 10,
    fontSize: 14,
    text: 'Quick idea or observation…',
  },
  {
    id: 'sticky-taped',
    kind: 'sticky-variant',
    type: 'sticky',
    stickyVariant: 'taped',
    name: 'Washi Taped Note',
    desc: 'Pinned with top masking tape',
    w: 184,
    h: 164,
    fill: '#fed7aa',
    stroke: 'transparent',
    radius: 4,
    fontSize: 14,
    text: 'Workshop note…',
  },
  {
    id: 'sticky-pinned',
    kind: 'sticky-variant',
    type: 'sticky',
    stickyVariant: 'pinned',
    name: 'Pushpin Note',
    desc: 'Corkboard-style pinned note',
    w: 184,
    h: 164,
    fill: '#fbcfe8',
    stroke: 'transparent',
    radius: 4,
    fontSize: 14,
    text: 'Key takeaway…',
  },
  {
    id: 'sticky-lined',
    kind: 'sticky-variant',
    type: 'sticky',
    stickyVariant: 'lined',
    name: 'Lined Notepad',
    desc: 'Ruled pad for structured lists',
    w: 204,
    h: 180,
    fill: '#bae6fd',
    stroke: 'transparent',
    radius: 8,
    fontSize: 14,
    text: '• First point\n• Second point\n• Third point',
  },
  {
    id: 'sticky-minimal',
    kind: 'sticky-variant',
    type: 'sticky',
    stickyVariant: 'minimal',
    name: 'Modern Accent Note',
    desc: 'Clean card with colored top bar',
    w: 210,
    h: 152,
    fill: '#6366f1',
    stroke: 'transparent',
    radius: 12,
    fontSize: 14,
    text: 'Spec detail or micro-copy note…',
  },
  {
    id: 'sticky-outline',
    kind: 'sticky-variant',
    type: 'sticky',
    stickyVariant: 'outline',
    name: 'Wireframe Note',
    desc: 'Dashed lo-fi note with accent stripe',
    w: 210,
    h: 148,
    fill: '#10b981',
    stroke: 'transparent',
    radius: 8,
    fontSize: 14,
    text: 'UX annotation or edge case…',
  },
  {
    id: 'note-checklist',
    kind: 'note-element',
    type: 'note-checklist',
    name: 'Checklist Note',
    desc: 'Interactive-style [x] / [ ] list',
    w: 216,
    h: 172,
    fill: '#fef9c3',
    stroke: 'transparent',
    radius: 12,
    fontSize: 13,
    text: 'Screen Checklist\n[x] Primary CTA visible\n[ ] Empty state covered\n[ ] Error handling',
  },
  {
    id: 'note-card',
    kind: 'note-element',
    type: 'note-card',
    name: 'Index Card',
    desc: 'Ruled story & assumption card',
    w: 248,
    h: 156,
    fill: '#fffdf7',
    stroke: 'transparent',
    radius: 8,
    fontSize: 13,
    text: 'User Story\nAs a new user, I want to complete signup in under 30 seconds.',
  },
  {
    id: 'note-todo',
    kind: 'note-element',
    type: 'note-todo',
    name: 'Task / Kanban Card',
    desc: 'Status pill, title & owner line',
    w: 236,
    h: 132,
    fill: '#6366f1',
    stroke: 'transparent',
    radius: 12,
    fontSize: 13,
    text: 'IN PROGRESS\nRedesign onboarding flow\nOwner: UX · P1',
  },
  {
    id: 'note-feedback',
    kind: 'note-element',
    type: 'note-feedback',
    name: 'Review Comment Card',
    desc: 'Reviewer avatar + critique note',
    w: 244,
    h: 126,
    fill: '#3b82f6',
    stroke: 'transparent',
    radius: 14,
    fontSize: 13,
    text: 'Design Review\nCan we combine email and password onto one screen?',
  },
  {
    id: 'note-decision',
    kind: 'note-element',
    type: 'note-decision',
    name: 'Decision Callout',
    desc: 'Highlight UX decisions & rationale',
    w: 260,
    h: 112,
    fill: '#10b981',
    stroke: 'transparent',
    radius: 10,
    fontSize: 13,
    text: 'DECISION\nUse single-column checkout to reduce mobile drop-off.',
  },
  {
    id: 'note-quote',
    kind: 'note-element',
    type: 'note-quote',
    name: 'User Insight Quote',
    desc: 'Research quote with attribution',
    w: 244,
    h: 152,
    fill: '#f3e8ff',
    stroke: 'transparent',
    radius: 14,
    fontSize: 14,
    text: 'I expected to see my saved items right on the home screen.\n— User Interview #4',
  },
  {
    id: 'link-card',
    kind: 'note-element',
    type: 'link-card',
    linkUrl: 'https://example.com/spec',
    name: 'Link / Spec Card',
    desc: 'Clickable PRD, ticket or staging link',
    w: 264,
    h: 92,
    fill: '#4f46e5',
    stroke: 'transparent',
    radius: 12,
    fontSize: 13,
    text: 'Checkout v2 PRD & Ticket\nSpec doc with edge cases & API notes',
  },
  {
    id: 'code-block',
    kind: 'note-element',
    type: 'code-block',
    codeLang: 'JSON',
    name: 'Code / JSON Block',
    desc: 'Monospace API payload or handoff note',
    w: 288,
    h: 172,
    fill: '#0f172a',
    stroke: 'transparent',
    radius: 12,
    fontSize: 12,
    text: '{\n  "status": "ok",\n  "step": "verify_otp",\n  "expiresIn": 300\n}',
  },
];

export const NOTE_PRESET_BY_ID: Record<string, NotePreset> = Object.fromEntries(
  NOTE_PRESETS.map((p) => [p.id, p]),
);

export interface StampPreset {
  id: StampKind;
  name: string;
  badge: string;
  glyph: string;
  w: number;
  h: number;
  fill: string;
  text: string;
  shape: 'pill' | 'circle';
}

export const STAMP_PRESETS: StampPreset[] = [
  { id: 'approved', name: 'Approved', badge: '✓ APPROVED', glyph: '✓', w: 126, h: 36, fill: '#10b981', text: 'APPROVED', shape: 'pill' },
  { id: 'wip', name: 'WIP', badge: '⚙ WIP', glyph: '⚙', w: 94, h: 36, fill: '#f59e0b', text: 'WIP', shape: 'pill' },
  { id: 'blocked', name: 'Blocked', badge: '✕ BLOCKED', glyph: '✕', w: 118, h: 36, fill: '#ef4444', text: 'BLOCKED', shape: 'pill' },
  { id: 'review', name: 'Needs Review', badge: '● NEEDS REVIEW', glyph: '●', w: 148, h: 36, fill: '#6366f1', text: 'NEEDS REVIEW', shape: 'pill' },
  { id: 'dot-vote', name: 'Dot Vote', badge: '+1', glyph: '+1', w: 38, h: 38, fill: '#ec4899', text: '+1', shape: 'circle' },
  { id: 'thumbs-up', name: 'Thumbs Up', badge: '👍', glyph: '👍', w: 46, h: 46, fill: '#3b82f6', text: '👍', shape: 'circle' },
  { id: 'question', name: 'Question', badge: '?', glyph: '?', w: 44, h: 44, fill: '#8b5cf6', text: '?', shape: 'circle' },
];

export const STAMP_PRESET_BY_ID: Record<StampKind, StampPreset> = Object.fromEntries(
  STAMP_PRESETS.map((s) => [s.id, s]),
) as Record<StampKind, StampPreset>;

export const CODE_LANGUAGES = ['JSON', 'TS', 'JS', 'API', 'CSS', 'SQL', 'YAML'] as const;

export function tableDataToText(data: TableData): string {
  return data.rows.map((r) => r.join(' | ')).join('\n');
}

export function createDefaultTableData(preset: 'basic' | 'matrix' | 'journey' = 'basic'): TableData {
  if (preset === 'matrix') {
    return {
      headerRow: true,
      headerCol: true,
      rows: [
        ['Feature', 'Free', 'Pro', 'Team'],
        ['Pages', '3', 'Unlimited', 'Unlimited'],
        ['Export', 'PNG', 'PNG/SVG/PDF', 'All + JSON'],
        ['Frames', 'Basic', 'Auto Layout', 'Auto Layout'],
      ],
    };
  }
  if (preset === 'journey') {
    return {
      headerRow: true,
      headerCol: true,
      rows: [
        ['Stage', 'Discover', 'Signup', 'First Task'],
        ['Action', 'Lands on site', 'Creates account', 'Drops first frame'],
        ['Pain Point', 'Unclear value', 'Too many fields', 'Blank canvas'],
        ['Opportunity', 'Live demo', '1-click OAuth', 'Starter flows'],
      ],
    };
  }
  return {
    headerRow: true,
    headerCol: false,
    rows: [
      ['Column 1', 'Column 2', 'Column 3'],
      ['Item A', 'Value 1', 'Notes'],
      ['Item B', 'Value 2', 'Notes'],
    ],
  };
}
