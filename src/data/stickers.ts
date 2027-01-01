import type { StampKind } from '../types/canvas';

export type StickerCategory = 'status' | 'reactions' | 'product' | 'workflow';

export const STICKER_CATEGORIES: { id: 'all' | StickerCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'status', label: 'Status' },
  { id: 'reactions', label: 'Reactions' },
  { id: 'product', label: 'Product' },
  { id: 'workflow', label: 'Sprint' },
];

export interface StickerPreset {
  id: StampKind;
  category: StickerCategory;
  name: string;
  w: number;
  h: number;
  fill: string;
  text: string;
  /** Inner SVG artwork designed inside a 100x100 viewBox (padded ~14px on all sides for the die-cut white vinyl border) */
  art: string;
}

function wrapDieCutSvg(id: string, art: string): string {
  const fId = `dc_${id.replace(/[^a-z0-9]/gi, '')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">
  <defs>
    <filter id="${fId}" x="-22%" y="-22%" width="144%" height="148%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="4.6" result="dilated"/>
      <feFlood flood-color="#ffffff" result="white"/>
      <feComposite in="white" in2="dilated" operator="in" result="outline"/>
      <feDropShadow in="outline" dx="0" dy="3" stdDeviation="2.2" flood-color="#0f172a" flood-opacity="0.22" result="shadowed"/>
      <feMerge>
        <feMergeNode in="shadowed"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <g filter="url(#${fId})">${art}</g>
</svg>`;
}

export const STICKER_PRESETS: StickerPreset[] = [
  // ── STATUS & REVIEW (8) ──────────────────────────────────────────────────
  {
    id: 'approved',
    category: 'status',
    name: 'Approved',
    w: 84,
    h: 84,
    fill: '#10b981',
    text: 'APPROVED',
    art: `
      <defs>
        <linearGradient id="g_app" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#34d399"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <path d="M35 64 L27 87 L41 81 L48 89 L52 66 Z" fill="#f59e0b" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M65 64 L73 87 L59 81 L52 89 L48 66 Z" fill="#fbbf24" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M50 13 L58 18 L68 17 L72 26 L81 31 L79 41 L84 50 L79 59 L81 69 L72 74 L68 83 L58 82 L50 87 L42 82 L32 83 L28 74 L19 69 L21 59 L16 50 L21 41 L19 31 L28 26 L32 17 L42 18 Z" transform="translate(0,-6) scale(0.92) translate(4.3,4)" fill="url(#g_app)" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="50" cy="44" r="22" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-dasharray="4 3"/>
      <path d="M37 44 L46 53 L64 35" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 28 Q42 22 51 23" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2.6" stroke-linecap="round"/>
    `,
  },
  {
    id: 'wip',
    category: 'status',
    name: 'Work in Progress',
    w: 84,
    h: 84,
    fill: '#f59e0b',
    text: 'WIP',
    art: `
      <defs>
        <linearGradient id="g_wip" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <path d="M44 15 H56 L58 24 A26 26 0 0 1 66 27 L73 22 L81 30 L76 37 A26 26 0 0 1 79 45 L87 47 V59 L79 61 A26 26 0 0 1 76 69 L81 76 L73 84 L66 79 A26 26 0 0 1 58 82 L56 90 H44 L42 82 A26 26 0 0 1 34 79 L27 84 L19 76 L24 69 A26 26 0 0 1 21 61 L13 59 V47 L21 45 A26 26 0 0 1 24 37 L19 30 L27 22 L34 27 A26 26 0 0 1 42 24 Z" transform="scale(0.88) translate(6.8,4)" fill="url(#g_wip)" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="50" cy="50" r="14" fill="#ffffff" stroke="#1e293b" stroke-width="2.8"/>
      <circle cx="50" cy="50" r="6" fill="#38bdf8" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="24" y="61" width="52" height="20" rx="7" fill="#1e293b" stroke="#ffffff" stroke-width="2"/>
      <text x="50" y="75" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="900" font-size="12.5" fill="#fde047" letter-spacing="1">WIP</text>
    `,
  },
  {
    id: 'blocked',
    category: 'status',
    name: 'Blocked',
    w: 84,
    h: 84,
    fill: '#ef4444',
    text: 'BLOCKED',
    art: `
      <defs>
        <linearGradient id="g_blk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#dc2626"/>
        </linearGradient>
      </defs>
      <polygon points="35,16 65,16 84,35 84,65 65,84 35,84 16,65 16,35" fill="url(#g_blk)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="37.5,22 62.5,22 78,37.5 78,62.5 62.5,78 37.5,78 22,62.5 22,37.5" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="2" stroke-linejoin="round"/>
      <path d="M36 36 L64 64 M64 36 L36 64" stroke="#ffffff" stroke-width="7.5" stroke-linecap="round"/>
    `,
  },
  {
    id: 'review',
    category: 'status',
    name: 'Needs Review',
    w: 84,
    h: 84,
    fill: '#6366f1',
    text: 'REVIEW',
    art: `
      <defs>
        <linearGradient id="g_rev" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#a5f3fc"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <rect x="65" y="59" width="10" height="25" rx="5" transform="rotate(-45 70 71)" fill="#6366f1" stroke="#1e293b" stroke-width="2.8"/>
      <circle cx="44" cy="44" r="24" fill="#6366f1" stroke="#1e293b" stroke-width="3"/>
      <circle cx="44" cy="44" r="17" fill="url(#g_rev)" stroke="#1e293b" stroke-width="2.4"/>
      <path d="M34 37 A11 11 0 0 1 48 31" fill="none" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="76" cy="24" r="4" fill="#fbbf24" stroke="#1e293b" stroke-width="2"/>
    `,
  },
  {
    id: 'warning',
    category: 'status',
    name: 'Warning',
    w: 84,
    h: 84,
    fill: '#f59e0b',
    text: 'WARN',
    art: `
      <defs>
        <linearGradient id="g_warn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <path d="M45 19 C47.5 14.5 52.5 14.5 55 19 L84 72 C86.5 76.5 83.5 82 78.5 82 H21.5 C16.5 82 13.5 76.5 16 72 Z" fill="url(#g_warn)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M50 36 V58" stroke="#1e293b" stroke-width="7" stroke-linecap="round"/>
      <circle cx="50" cy="70" r="4.2" fill="#1e293b"/>
    `,
  },
  {
    id: 'bug',
    category: 'status',
    name: 'Bug / Issue',
    w: 84,
    h: 84,
    fill: '#ef4444',
    text: 'BUG',
    art: `
      <path d="M22 44 H32 M20 56 H30 M24 68 H34 M78 44 H68 M80 56 H70 M76 68 H66" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M41 25 Q36 16 29 17 M59 25 Q64 16 71 17" fill="none" stroke="#1e293b" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="50" cy="31" r="12" fill="#1e293b"/>
      <circle cx="45.5" cy="28" r="2.2" fill="#ffffff"/>
      <circle cx="54.5" cy="28" r="2.2" fill="#ffffff"/>
      <ellipse cx="50" cy="57" rx="22" ry="25" fill="#ef4444" stroke="#1e293b" stroke-width="3"/>
      <line x1="50" y1="33" x2="50" y2="82" stroke="#1e293b" stroke-width="2.8"/>
      <circle cx="39" cy="48" r="4" fill="#1e293b"/>
      <circle cx="61" cy="48" r="4" fill="#1e293b"/>
      <circle cx="38" cy="64" r="4.5" fill="#1e293b"/>
      <circle cx="62" cy="64" r="4.5" fill="#1e293b"/>
      <path d="M35 40 A14 14 0 0 1 43 35" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2.6" stroke-linecap="round"/>
    `,
  },
  {
    id: 'draft',
    category: 'status',
    name: 'Draft / Sketch',
    w: 84,
    h: 84,
    fill: '#38bdf8',
    text: 'DRAFT',
    art: `
      <rect x="20" y="18" width="48" height="62" rx="7" fill="#f8fafc" stroke="#1e293b" stroke-width="3"/>
      <rect x="28" y="30" width="24" height="4" rx="2" fill="#94a3b8"/>
      <rect x="28" y="40" width="30" height="4" rx="2" fill="#cbd5e1"/>
      <rect x="28" y="50" width="20" height="4" rx="2" fill="#cbd5e1"/>
      <g transform="rotate(-38 64 58)">
        <rect x="57" y="32" width="13" height="40" rx="2" fill="#fbbf24" stroke="#1e293b" stroke-width="2.8"/>
        <rect x="57" y="25" width="13" height="9" rx="2" fill="#f472b6" stroke="#1e293b" stroke-width="2.8"/>
        <polygon points="57,72 70,72 63.5,84" fill="#fde68a" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
        <polygon points="61.2,79 65.8,79 63.5,84" fill="#1e293b"/>
      </g>
    `,
  },
  {
    id: 'urgent',
    category: 'status',
    name: 'Urgent / Alert',
    w: 84,
    h: 84,
    fill: '#ef4444',
    text: 'URGENT',
    art: `
      <defs>
        <linearGradient id="g_urg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#dc2626"/>
        </linearGradient>
      </defs>
      <path d="M18 36 Q14 26 22 20 M82 36 Q86 26 78 20" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="76" r="8" fill="#fbbf24" stroke="#1e293b" stroke-width="2.8"/>
      <path d="M24 68 C24 58 29 54 29 44 C29 31 38 22 50 22 C62 22 71 31 71 44 C71 54 76 58 76 68 Z" fill="url(#g_urg)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="50" cy="18" r="4.5" fill="#fbbf24" stroke="#1e293b" stroke-width="2.5"/>
      <path d="M36 42 C36 34 41 29 47 28" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="3.4" stroke-linecap="round"/>
    `,
  },

  // ── REACTIONS & FACES (8) ────────────────────────────────────────────────
  {
    id: 'thumbs-up',
    category: 'reactions',
    name: 'Thumbs Up',
    w: 84,
    h: 84,
    fill: '#facc15',
    text: 'NICE',
    art: `
      <defs>
        <linearGradient id="g_th" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <path d="M36 45 L45 21 C47 16 55 17 55 24 L53 39 H72 C78 39 81 44 79 50 L74 72 C72 78 68 81 62 81 H36 Z" fill="url(#g_th)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M62 49 H76 M61 59 H74 M60 69 H71" stroke="#d97706" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="17" y="42" width="19" height="40" rx="5" fill="#3b82f6" stroke="#1e293b" stroke-width="3"/>
      <circle cx="26.5" cy="72" r="3" fill="#ffffff"/>
      <path d="M47 26 L44 35" stroke="rgba(255,255,255,0.65)" stroke-width="2.5" stroke-linecap="round"/>
    `,
  },
  {
    id: 'fire',
    category: 'reactions',
    name: 'Hot / Fire',
    w: 82,
    h: 84,
    fill: '#f97316',
    text: 'HOT',
    art: `
      <defs>
        <linearGradient id="g_fire" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#ef4444"/>
        </linearGradient>
      </defs>
      <path d="M51 14 C61 28 76 37 76 56 C76 72 64 84 50 84 C34 84 24 72 24 56 C24 44 31 35 35 30 C35 38 40 42 40 42 C39 30 44 21 51 14 Z" fill="url(#g_fire)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M51 39 C58 48 64 53 64 63 C64 72 58 79 50 79 C42 79 36 72 36 63 C36 56 40 51 44 48 C44 53 47 55 47 55 C47 48 48 43 51 39 Z" fill="#fde047" stroke="#f97316" stroke-width="2"/>
      <ellipse cx="47" cy="67" rx="5" ry="7" fill="#fef9c3"/>
    `,
  },
  {
    id: 'heart',
    category: 'reactions',
    name: 'Love It',
    w: 84,
    h: 84,
    fill: '#f43f5e',
    text: 'LOVE',
    art: `
      <defs>
        <linearGradient id="g_hrt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#e11d48"/>
        </linearGradient>
      </defs>
      <path d="M50 82 C46 79 18 61 18 39 C18 26 28 18 39 18 C45 18 48 21 50 25 C52 21 55 18 61 18 C72 18 82 26 82 39 C82 61 54 79 50 82 Z" fill="url(#g_hrt)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M29 37 C29 30 34 26 40 26" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="29" cy="45" r="2.2" fill="rgba(255,255,255,0.75)"/>
    `,
  },
  {
    id: 'party',
    category: 'reactions',
    name: 'Celebrate',
    w: 84,
    h: 84,
    fill: '#8b5cf6',
    text: 'YAY',
    art: `
      <path d="M20 80 L34 38 L62 66 Z" fill="#fbbf24" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M28 56 L44 72 M32 45 L55 68" stroke="#ec4899" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="48" cy="52" rx="19" ry="6" transform="rotate(45 48 52)" fill="#7c3aed" stroke="#1e293b" stroke-width="2.6"/>
      <path d="M50 36 Q55 24 65 22" fill="none" stroke="#10b981" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M62 47 Q74 44 80 35" fill="none" stroke="#3b82f6" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M40 26 Q42 18 48 16" fill="none" stroke="#f43f5e" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="74" cy="24" r="4" fill="#f43f5e" stroke="#1e293b" stroke-width="1.8"/>
      <circle cx="81" cy="53" r="3.5" fill="#fbbf24" stroke="#1e293b" stroke-width="1.8"/>
      <rect x="57" y="29" width="6" height="6" rx="1.5" transform="rotate(20 60 32)" fill="#38bdf8" stroke="#1e293b" stroke-width="1.6"/>
    `,
  },
  {
    id: 'dot-vote',
    category: 'reactions',
    name: '+1 Vote',
    w: 80,
    h: 80,
    fill: '#ec4899',
    text: '+1',
    art: `
      <defs>
        <linearGradient id="g_v1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f472b6"/>
          <stop offset="100%" stop-color="#db2777"/>
        </linearGradient>
      </defs>
      <path d="M50 14 L58 24 L71 21 L72 34 L84 41 L77 52 L83 64 L70 69 L68 82 L55 78 L46 86 L39 75 L26 78 L25 65 L15 58 L22 47 L17 35 L30 30 L33 18 L45 23 Z" fill="url(#g_v1)" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <text x="50" y="61" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="900" font-size="31" fill="#ffffff" stroke="#1e293b" stroke-width="1.6" paint-order="stroke">+1</text>
    `,
  },
  {
    id: 'question',
    category: 'reactions',
    name: 'Question',
    w: 84,
    h: 84,
    fill: '#8b5cf6',
    text: '?',
    art: `
      <defs>
        <linearGradient id="g_q" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a78bfa"/>
          <stop offset="100%" stop-color="#6d28d9"/>
        </linearGradient>
      </defs>
      <path d="M22 24 H78 A8 8 0 0 1 86 32 V62 A8 8 0 0 1 78 70 H44 L27 83 V70 H22 A8 8 0 0 1 14 62 V32 A8 8 0 0 1 22 24 Z" fill="url(#g_q)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M41 40 C41 34 45 31 50 31 C56 31 59 35 59 40 C59 45 53 46 51 50 V53" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="50.5" cy="61" r="3.4" fill="#ffffff"/>
    `,
  },
  {
    id: 'mind-blown',
    category: 'reactions',
    name: 'Wow / Starry-Eyed',
    w: 84,
    h: 84,
    fill: '#fbbf24',
    text: 'WOW',
    art: `
      <defs>
        <linearGradient id="g_wow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="33" fill="url(#g_wow)" stroke="#1e293b" stroke-width="3"/>
      <path d="M36 33 L39 40 L46 41 L41 46 L42 53 L36 49 L30 53 L31 46 L26 41 L33 40 Z" fill="#f43f5e" stroke="#1e293b" stroke-width="2" stroke-linejoin="round"/>
      <path d="M64 33 L67 40 L74 41 L69 46 L70 53 L64 49 L58 53 L59 46 L54 41 L61 40 Z" fill="#f43f5e" stroke="#1e293b" stroke-width="2" stroke-linejoin="round"/>
      <path d="M35 60 Q50 74 65 60 Z" fill="#1e293b" stroke="#1e293b" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M43 65 Q50 71 57 65 Z" fill="#fb7185"/>
    `,
  },
  {
    id: 'clap',
    category: 'reactions',
    name: 'Applause',
    w: 84,
    h: 84,
    fill: '#f59e0b',
    text: 'CLAP',
    art: `
      <path d="M24 22 L28 30 M38 15 L39 24 M15 35 L23 39" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M48 31 L63 19 C67 16 72 20 69 25 L59 37 L74 28 C78 26 82 31 78 35 L63 48 L76 42 C80 40 83 45 79 49 L62 63 L50 75 C42 82 30 78 27 69 L26 55 C26 49 30 44 36 41 Z" fill="#fbbf24" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M36 44 L51 32 C55 29 60 33 57 38 L47 50 L62 41 C66 39 70 44 66 48 L51 61 L64 55 C68 53 71 58 67 62 L50 76 C42 83 28 81 24 71 L21 57 C20 51 25 46 31 44 Z" fill="#fde047" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
    `,
  },

  // ── PRODUCT & UX (8) ─────────────────────────────────────────────────────
  {
    id: 'idea',
    category: 'product',
    name: 'Great Idea',
    w: 84,
    h: 84,
    fill: '#eab308',
    text: 'IDEA',
    art: `
      <defs>
        <linearGradient id="g_bulb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#facc15"/>
        </linearGradient>
      </defs>
      <path d="M50 10 V15 M21 22 L25 26 M79 22 L75 26 M14 45 H19 M81 45 H86" stroke="#f59e0b" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M50 21 C35 21 26 32 26 44 C26 53 33 59 37 66 H63 C67 59 74 53 74 44 C74 32 65 21 50 21 Z" fill="url(#g_bulb)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <rect x="38" y="66" width="24" height="12" rx="3" fill="#94a3b8" stroke="#1e293b" stroke-width="2.8"/>
      <path d="M43 78 H57 C57 83 54 85 50 85 C46 85 43 83 43 78 Z" fill="#64748b" stroke="#1e293b" stroke-width="2.6"/>
      <path d="M43 48 Q50 40 57 48 M50 45 V65" fill="none" stroke="#d97706" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M35 37 A14 14 0 0 1 46 28" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
    `,
  },
  {
    id: 'rocket',
    category: 'product',
    name: 'Ship It',
    w: 84,
    h: 84,
    fill: '#ef4444',
    text: 'SHIP',
    art: `
      <path d="M26 61 C18 66 15 80 15 84 C20 84 34 80 39 73 Z" fill="#f97316" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M27 65 C22 69 20 77 20 79 C23 79 31 76 35 72 Z" fill="#fde047"/>
      <path d="M31 48 L19 52 L28 65 Z" fill="#ef4444" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M52 69 L48 81 L35 72 Z" fill="#ef4444" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M32 68 C29 52 46 22 81 18 C78 53 48 70 32 68 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M62 23 C70 20 76 19 81 18 C80 24 78 30 75 37 Z" fill="#ef4444" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="54" cy="45" r="8.5" fill="#38bdf8" stroke="#1e293b" stroke-width="2.8"/>
      <circle cx="52" cy="42.5" r="2.5" fill="#ffffff"/>
    `,
  },
  {
    id: 'star',
    category: 'product',
    name: 'Priority Star',
    w: 84,
    h: 84,
    fill: '#facc15',
    text: 'STAR',
    art: `
      <defs>
        <linearGradient id="g_star" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <path d="M50 15 L60 36 L83 39 L66 55 L70 78 L50 67 L30 78 L34 55 L17 39 L40 36 Z" fill="url(#g_star)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M44 38 L50 25 L53 34" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="24" cy="24" r="3" fill="#38bdf8"/>
      <circle cx="78" cy="24" r="2.5" fill="#f43f5e"/>
    `,
  },
  {
    id: 'trophy',
    category: 'product',
    name: 'Winner / Goal',
    w: 84,
    h: 84,
    fill: '#f59e0b',
    text: 'WIN',
    art: `
      <defs>
        <linearGradient id="g_tr" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <path d="M31 27 H19 C19 42 25 49 34 49" fill="none" stroke="#f59e0b" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M69 27 H81 C81 42 75 49 66 49" fill="none" stroke="#f59e0b" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M31 27 H19 C19 42 25 49 34 49 M69 27 H81 C81 42 75 49 66 49" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M30 20 H70 V42 C70 54 61 63 50 63 C39 63 30 54 30 42 Z" fill="url(#g_tr)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <rect x="44" y="62" width="12" height="12" fill="#d97706" stroke="#1e293b" stroke-width="2.6"/>
      <rect x="31" y="73" width="38" height="10" rx="3" fill="#334155" stroke="#1e293b" stroke-width="2.8"/>
      <path d="M50 30 L53 37 L60 38 L55 43 L56 50 L50 46 L44 50 L45 43 L40 38 L47 37 Z" fill="#ffffff"/>
    `,
  },
  {
    id: 'target',
    category: 'product',
    name: 'Target / Goal',
    w: 84,
    h: 84,
    fill: '#ef4444',
    text: 'GOAL',
    art: `
      <circle cx="46" cy="54" r="30" fill="#ef4444" stroke="#1e293b" stroke-width="3"/>
      <circle cx="46" cy="54" r="20" fill="#ffffff" stroke="#1e293b" stroke-width="2.4"/>
      <circle cx="46" cy="54" r="10" fill="#ef4444" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="46" y1="54" x2="77" y2="23" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
      <polygon points="73,17 85,15 83,27 76,24" fill="#38bdf8" stroke="#1e293b" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="46" cy="54" r="3.5" fill="#fde047"/>
    `,
  },
  {
    id: 'lightning',
    category: 'product',
    name: 'Quick Win / Fast',
    w: 82,
    h: 84,
    fill: '#facc15',
    text: 'FAST',
    art: `
      <defs>
        <linearGradient id="g_bolt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <polygon points="56,14 25,53 47,53 41,86 75,45 52,45" fill="url(#g_bolt)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M51 26 L38 45" stroke="rgba(255,255,255,0.75)" stroke-width="3" stroke-linecap="round"/>
    `,
  },
  {
    id: 'diamond',
    category: 'product',
    name: 'Gem / Polish',
    w: 84,
    h: 84,
    fill: '#38bdf8',
    text: 'GEM',
    art: `
      <defs>
        <linearGradient id="g_dia" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#bae6fd"/>
          <stop offset="50%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <polygon points="30,22 70,22 85,42 50,82 15,42" fill="url(#g_dia)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="30,22 50,42 70,22" fill="#e0f2fe" stroke="#1e293b" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="15" y1="42" x2="85" y2="42" stroke="#1e293b" stroke-width="2.4"/>
      <line x1="36" y1="42" x2="50" y2="82" stroke="#1e293b" stroke-width="2.2"/>
      <line x1="64" y1="42" x2="50" y2="82" stroke="#1e293b" stroke-width="2.2"/>
      <circle cx="77" cy="21" r="3" fill="#fde047"/>
    `,
  },
  {
    id: 'megaphone',
    category: 'product',
    name: 'Announcement',
    w: 84,
    h: 84,
    fill: '#f43f5e',
    text: 'NEWS',
    art: `
      <path d="M77 35 L85 31 M79 48 H87 M77 61 L85 65" stroke="#f59e0b" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M29 56 L36 78 C37 81 42 81 44 77 L42 58 Z" fill="#334155" stroke="#1e293b" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M22 40 H38 L68 23 V73 L38 56 H22 A6 6 0 0 1 16 50 V46 A6 6 0 0 1 22 40 Z" fill="#f43f5e" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <rect x="24" y="40" width="14" height="16" fill="#f8fafc" stroke="#1e293b" stroke-width="2.6"/>
      <ellipse cx="68" cy="48" rx="5" ry="24" fill="#fb7185" stroke="#1e293b" stroke-width="2.6"/>
    `,
  },

  // ── SPRINT & CALLOUTS (8) ────────────────────────────────────────────────
  {
    id: 'crown',
    category: 'workflow',
    name: 'MVP / Top Pick',
    w: 84,
    h: 84,
    fill: '#f59e0b',
    text: 'MVP',
    art: `
      <defs>
        <linearGradient id="g_crn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <path d="M17 69 L14 33 L34 48 L50 24 L66 48 L86 33 L83 69 Z" fill="url(#g_crn)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <rect x="17" y="69" width="66" height="11" rx="4" fill="#d97706" stroke="#1e293b" stroke-width="3"/>
      <circle cx="50" cy="54" r="5" fill="#ef4444" stroke="#1e293b" stroke-width="2"/>
      <circle cx="31" cy="57" r="3.8" fill="#38bdf8" stroke="#1e293b" stroke-width="1.8"/>
      <circle cx="69" cy="57" r="3.8" fill="#38bdf8" stroke="#1e293b" stroke-width="1.8"/>
    `,
  },
  {
    id: 'clock',
    category: 'workflow',
    name: 'Deadline / Timer',
    w: 84,
    h: 84,
    fill: '#14b8a6',
    text: 'TIME',
    art: `
      <circle cx="26" cy="26" r="10" fill="#fb7185" stroke="#1e293b" stroke-width="2.8"/>
      <circle cx="74" cy="26" r="10" fill="#fb7185" stroke="#1e293b" stroke-width="2.8"/>
      <line x1="30" y1="77" x2="23" y2="85" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
      <line x1="70" y1="77" x2="77" y2="85" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="53" r="29" fill="#14b8a6" stroke="#1e293b" stroke-width="3"/>
      <circle cx="50" cy="53" r="22" fill="#ffffff" stroke="#1e293b" stroke-width="2.4"/>
      <path d="M50 38 V53 L61 59" fill="none" stroke="#1e293b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="50" cy="53" r="3" fill="#ef4444"/>
    `,
  },
  {
    id: 'lock',
    category: 'workflow',
    name: 'Locked / Final',
    w: 84,
    h: 84,
    fill: '#f59e0b',
    text: 'FINAL',
    art: `
      <defs>
        <linearGradient id="g_lck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <path d="M33 44 V32 A17 17 0 0 1 67 32 V44" fill="none" stroke="#94a3b8" stroke-width="9" stroke-linecap="round"/>
      <path d="M33 44 V32 A17 17 0 0 1 67 32 V44" fill="none" stroke="#1e293b" stroke-width="2.8" stroke-linecap="round"/>
      <rect x="22" y="42" width="56" height="40" rx="9" fill="url(#g_lck)" stroke="#1e293b" stroke-width="3"/>
      <circle cx="50" cy="58" r="5.5" fill="#1e293b"/>
      <path d="M50 62 V72" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round"/>
    `,
  },
  {
    id: 'coffee',
    category: 'workflow',
    name: 'Break / Fuel',
    w: 84,
    h: 84,
    fill: '#ea580c',
    text: 'FUEL',
    art: `
      <path d="M38 25 Q35 19 39 14 M50 23 Q47 17 51 12 M62 25 Q59 19 63 14" fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>
      <path d="M68 42 H76 A8 8 0 0 1 76 58 H68" fill="none" stroke="#ea580c" stroke-width="7" stroke-linecap="round"/>
      <path d="M68 42 H76 A8 8 0 0 1 76 58 H68" fill="none" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M22 34 H68 V64 C68 74 60 81 45 81 C30 81 22 74 22 64 Z" fill="#f97316" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="45" cy="34" rx="23" ry="6" fill="#7c2d12" stroke="#1e293b" stroke-width="2.6"/>
      <path d="M31 48 V64" stroke="rgba(255,255,255,0.45)" stroke-width="3.2" stroke-linecap="round"/>
    `,
  },
  {
    id: 'flag',
    category: 'workflow',
    name: 'Milestone',
    w: 84,
    h: 84,
    fill: '#10b981',
    text: 'GOAL',
    art: `
      <path d="M28 18 V84" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
      <path d="M28 21 L79 34 L28 52 Z" fill="#10b981" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M36 31 L56 36" stroke="rgba(255,255,255,0.65)" stroke-width="3" stroke-linecap="round"/>
      <circle cx="28" cy="18" r="4.5" fill="#fbbf24" stroke="#1e293b" stroke-width="2.4"/>
      <rect x="19" y="79" width="18" height="6" rx="3" fill="#64748b" stroke="#1e293b" stroke-width="2.4"/>
    `,
  },
  {
    id: 'puzzle',
    category: 'workflow',
    name: 'Integration',
    w: 84,
    h: 84,
    fill: '#6366f1',
    text: 'SYNC',
    art: `
      <defs>
        <linearGradient id="g_puz" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#4f46e5"/>
        </linearGradient>
      </defs>
      <path d="M24 30 H42 C42 22 46 18 51 18 C56 18 60 22 60 30 H72 V45 C80 45 84 49 84 54 C84 59 80 63 72 63 V78 H56 C56 71 52 68 48 68 C44 68 40 71 40 78 H24 V60 C31 60 34 56 34 52 C34 48 31 44 24 44 Z" fill="url(#g_puz)" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M32 37 H44" stroke="rgba(255,255,255,0.55)" stroke-width="3" stroke-linecap="round"/>
    `,
  },
  {
    id: 'gift',
    category: 'workflow',
    name: 'Delight / Bonus',
    w: 84,
    h: 84,
    fill: '#ec4899',
    text: 'BONUS',
    art: `
      <path d="M50 32 C42 18 28 20 31 30 C33 35 45 34 50 32 Z" fill="#fbbf24" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M50 32 C58 18 72 20 69 30 C67 35 55 34 50 32 Z" fill="#fbbf24" stroke="#1e293b" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="20" y="44" width="60" height="37" rx="5" fill="#ec4899" stroke="#1e293b" stroke-width="3"/>
      <rect x="16" y="33" width="68" height="14" rx="4" fill="#f472b6" stroke="#1e293b" stroke-width="3"/>
      <rect x="44" y="33" width="12" height="48" fill="#fbbf24" stroke="#1e293b" stroke-width="2.6"/>
    `,
  },
  {
    id: 'checkmark',
    category: 'workflow',
    name: 'Done / Verified',
    w: 84,
    h: 84,
    fill: '#22c55e',
    text: 'DONE',
    art: `
      <defs>
        <linearGradient id="g_chk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4ade80"/>
          <stop offset="100%" stop-color="#16a34a"/>
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="32" fill="url(#g_chk)" stroke="#1e293b" stroke-width="3"/>
      <path d="M35 51 L46 62 L66 39" fill="none" stroke="#ffffff" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M30 33 A24 24 0 0 1 49 24" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="3.2" stroke-linecap="round"/>
    `,
  },
];

export const STICKER_PRESET_BY_ID: Record<StampKind, StickerPreset> = Object.fromEntries(
  STICKER_PRESETS.map((s) => [s.id, s]),
) as Record<StampKind, StickerPreset>;

const dataUriCache = new Map<string, string>();

export function getStickerDataUri(kind: StampKind | string | undefined): string {
  const key = (kind && kind in STICKER_PRESET_BY_ID ? kind : 'approved') as StampKind;
  const cached = dataUriCache.get(key);
  if (cached) return cached;
  const preset = STICKER_PRESET_BY_ID[key];
  const svg = wrapDieCutSvg(preset.id, preset.art);
  const encoded = typeof btoa === 'function'
    ? btoa(unescape(encodeURIComponent(svg)))
    : '';
  const uri = `data:image/svg+xml;base64,${encoded}`;
  dataUriCache.set(key, uri);
  return uri;
}
