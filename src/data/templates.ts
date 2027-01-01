import type { CanvasElement, StampKind } from '../types/canvas';

const SHARP_CORNER_TYPES = new Set(['diamond', 'triangle', 'hexagon', 'parallelogram']);

/** Return the default corner radius for an element type (polygons default to sharp corners). */
export function defaultCornerRadius(type: string): number {
  return SHARP_CORNER_TYPES.has(type) ? 0 : 10;
}

export function makeEl(type: string, props: Partial<CanvasElement>): CanvasElement {
  return {
    id: 'el_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3),
    type,
    x: 0,
    y: 0,
    w: 160,
    h: 100,
    stroke: '#334155',
    fill: 'transparent',
    strokeWidth: 2,
    strokeStyle: 'solid',
    arrowHead: 'arrow',
    opacity: 1,
    ...(SHARP_CORNER_TYPES.has(type) ? {} : { radius: 10 }),
    text: '',
    ...props,
  };
}

function makeStamp(stampKind: StampKind, x: number, y: number, size = 68, rotation = 0): CanvasElement {
  return makeEl('stamp', {
    x,
    y,
    w: size,
    h: size,
    stampKind,
    stroke: 'transparent',
    fill: 'transparent',
    rotation,
  });
}

export const STARTER_FLOWS = [
  {
    id: 'mobile',
    title: 'Mobile FinTech Flow',
    description: '5 iOS & Android screens, decision tree, stickers & specs',
    command: 'Mobile FinTech App Flow',
  },
  {
    id: 'tablet',
    title: 'Tablet Studio & Ops',
    description: 'Landscape + portrait iPad screens, kanban, field map & notes',
    command: 'Tablet Operations & Field Suite',
  },
  {
    id: 'saas-dashboard',
    title: 'Desktop SaaS Suite',
    description: '3 desktop screens: analytics, Cmd+K audit & security settings',
    command: 'Desktop SaaS Multi-Screen Suite',
  },
  {
    id: 'web',
    title: 'Web Growth Funnel',
    description: '3 browser pages (Landing, Pricing, Demo) & conversion flowchart',
    command: 'Web Growth Funnel & Pages',
  },
  {
    id: 'ecosystem',
    title: 'Cross-Device Sync',
    description: 'Laptop, tablet, iOS, Android & watch synced via CRDT hub',
    command: 'Cross-Device Sync Ecosystem',
  },
  {
    id: 'mindmap-brainstorm',
    title: 'Mind Map & Brainstorm',
    description: 'Radial product mind map, sticky clusters, votes & sprint lanes',
    command: 'Product Mind Map & Brainstorm',
  },
  {
    id: 'system-flowchart',
    title: 'Architecture Flowchart',
    description: '3-tier swimlane architecture, gateways, queues & API specs',
    command: 'System Architecture Flowchart',
  },
  {
    id: 'auth-flow',
    title: 'Auth, SSO & 2FA Flow',
    description: '4 auth screens, SAML 2.0 decision tree, JWT payload & checklist',
    command: 'Authentication, SSO & 2FA Flow',
  },
  {
    id: 'ecommerce-checkout',
    title: 'Omnichannel Checkout',
    description: 'Mobile discovery to desktop checkout & live courier tracking',
    command: 'Omnichannel E-Commerce Checkout',
  },
  {
    id: 'user-journey',
    title: 'User Journey War Room',
    description: '4-stage swimlanes, sticky variants, journey matrix & research',
    command: 'User Journey Mapping War Room',
  },
] as const;

export type StarterFlow = (typeof STARTER_FLOWS)[number];

export function buildTemplate(name: StarterFlow['id']): CanvasElement[] {
  // ──────────────────────────────────────────────────────────────────────────
  // 1. MOBILE FINTECH FLOW (4 iOS + 1 Android + Branching Flowchart + Workshop)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'mobile') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 640, h: 36,
        text: 'NovaPay Mobile — Onboarding, Wallet & Instant Transfer Flow',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('rocket', 688, 0, 56, -8),
      makeStamp('approved', 1510, 4, 62, 7),

      // Screen 1: iOS Sign In
      makeEl('wf-phone', { x: 40, y: 74, w: 280, h: 580, text: '1. iOS Sign In + Face ID' }),
      makeEl('wf-image', { x: 105, y: 122, w: 150, h: 86, text: 'NovaPay Logo' }),
      makeEl('wf-textblock', { x: 60, y: 222, w: 240, h: 56, text: 'Welcome back\nSign in to your multi-currency wallet.' }),
      makeEl('wf-input', { x: 60, y: 290, w: 240, h: 42, text: 'maya@novapay.io' }),
      makeEl('wf-input', { x: 60, y: 342, w: 240, h: 42, text: '••••••••••••' }),
      makeEl('wf-toggle', { x: 60, y: 396, w: 240, h: 32, text: 'Enable Face ID quick unlock' }),
      makeEl('wf-button', { x: 60, y: 442, w: 240, h: 42, text: 'Sign In Securely' }),
      makeEl('wf-btn-outline', { x: 60, y: 494, w: 240, h: 40, text: 'Continue with Passkey' }),
      makeEl('wf-badge', { x: 104, y: 552, w: 152, h: 26, text: 'SOC 2 • PCI-DSS' }),

      // Connector 1 -> 2
      makeEl('arrow', {
        x: 328, y: 462, x2: 392, y2: 320,
        stroke: '#4f46e5', strokeWidth: 2.5, connectorStyle: 'curved', text: 'New device',
      }),

      // Screen 2: iOS 2FA Verification
      makeEl('wf-phone', { x: 400, y: 74, w: 280, h: 580, text: '2. Biometric & 2FA Gate' }),
      makeEl('wf-navbar', { x: 414, y: 112, w: 252, h: 42, text: 'Verify Identity' }),
      makeEl('wf-textblock', { x: 420, y: 170, w: 240, h: 58, text: 'Enter 4-digit code\nSent via SMS to +1 ••• ••42.' }),
      makeEl('wf-otp', { x: 420, y: 244, w: 240, h: 52, text: '7 | 4 | 9 | •' }),
      makeEl('wf-progress', { x: 420, y: 316, w: 240, h: 36, text: 'Code expires in 42s (70%)' }),
      makeEl('wf-check', { x: 420, y: 368, w: 240, h: 28, text: 'Trust this iPhone for 30 days' }),
      makeEl('wf-button', { x: 420, y: 414, w: 240, h: 42, text: 'Verify & Unlock' }),
      makeEl('wf-alert', { x: 420, y: 472, w: 240, h: 86, text: 'info: Passkey Ready\nSkip SMS codes next time with Face ID.' }),

      // Connector 2 -> 3
      makeEl('arrow', {
        x: 688, y: 434, x2: 752, y2: 340,
        stroke: '#10b981', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Verified',
      }),

      // Screen 3: iOS Wallet Home
      makeEl('wf-phone', { x: 760, y: 74, w: 280, h: 580, text: '3. Wallet Home' }),
      makeEl('wf-navbar', { x: 774, y: 112, w: 252, h: 40, text: 'NovaPay' }),
      makeEl('wf-kpi', { x: 776, y: 162, w: 120, h: 74, text: 'Balance\n$14,820' }),
      makeEl('wf-kpi', { x: 904, y: 162, w: 120, h: 74, text: 'Cashback\n+3.4%' }),
      makeEl('wf-linechart', { x: 776, y: 246, w: 248, h: 112, text: '30-Day Spend Velocity' }),
      makeEl('wf-avatargroup', { x: 776, y: 368, w: 248, h: 42, text: 'AR | MC | KL | +6' }),
      makeEl('wf-avatar', { x: 776, y: 418, w: 248, h: 52, text: 'Alex Rivera\n-$120.00 • Dinner split' }),
      makeEl('wf-avatar', { x: 776, y: 478, w: 248, h: 52, text: 'Stripe Payout\n+$2,450.00 • Cleared' }),
      makeEl('wf-tabbar', { x: 774, y: 582, w: 252, h: 48, text: 'Home | Cards | Send | Vault' }),

      // Connector 3 -> 4
      makeEl('arrow', {
        x: 1048, y: 388, x2: 1112, y2: 340,
        stroke: '#4f46e5', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Tap Send',
      }),

      // Screen 4: iOS Send Money + Bottom Sheet
      makeEl('wf-phone', { x: 1120, y: 74, w: 280, h: 580, text: '4. Send & Confirm Sheet' }),
      makeEl('wf-navbar', { x: 1134, y: 112, w: 252, h: 40, text: 'Instant Transfer' }),
      makeEl('wf-search', { x: 1136, y: 162, w: 248, h: 36, text: 'Search @handle or IBAN...' }),
      makeEl('wf-avatar', { x: 1136, y: 208, w: 248, h: 52, text: 'Priya Nair\n@priya • Instant EUR/USD' }),
      makeEl('wf-kpi', { x: 1136, y: 268, w: 248, h: 68, text: 'Transfer Amount\n$450.00  (0% fee)' }),
      makeEl('wf-mf-bottomsheet', {
        x: 1134, y: 350, w: 252, h: 202,
        text: 'Confirm Transfer\nHold to authorize $450.00\nInstant Rail • Arrives in 2s\nSlide to Pay $450.00',
      }),
      makeEl('wf-fab', { x: 1332, y: 572, w: 48, h: 48, text: '✓' }),

      // Connector 4 -> 5
      makeEl('arrow', {
        x: 1408, y: 452, x2: 1472, y2: 340,
        stroke: '#10b981', strokeWidth: 2.5, connectorStyle: 'curved', text: '200 OK',
      }),

      // Screen 5: Android Parity Receipt
      makeEl('wf-android', { x: 1480, y: 74, w: 280, h: 580, text: '5. Android Parity Receipt' }),
      makeEl('wf-navbar', { x: 1494, y: 112, w: 252, h: 40, text: 'Transfer Receipt' }),
      makeEl('wf-alert', { x: 1496, y: 164, w: 248, h: 74, text: 'success: Sent $450.00\nSettled instantly to @priya.' }),
      makeEl('wf-map', { x: 1496, y: 250, w: 248, h: 118, text: 'FX Corridor: NYC → BLR' }),
      makeEl('wf-timeline', { x: 1496, y: 380, w: 248, h: 130, text: 'Authorized via Face ID\nAML check passed (180ms)\nSettled to recipient bank' }),
      makeEl('wf-button', { x: 1496, y: 524, w: 248, h: 40, text: 'Share PDF Receipt' }),
      makeEl('wf-btn-outline', { x: 1496, y: 574, w: 248, h: 38, text: 'Done' }),
      makeStamp('fire', 1712, 578, 60, 10),

      // Branching Auth Flowchart Below Screens
      makeEl('diamond', {
        x: 112, y: 710, w: 148, h: 98,
        fill: '#eef2ff', stroke: '#4f46e5', text: 'Trusted\nDevice?',
      }),
      makeEl('arrow', {
        x: 186, y: 656, x2: 186, y2: 708,
        stroke: '#64748b', strokeWidth: 2, strokeStyle: 'dashed',
      }),
      makeEl('arrow', {
        x: 262, y: 759, x2: 536, y2: 660,
        stroke: '#f59e0b', strokeWidth: 2.2, connectorStyle: 'elbow', text: 'No → OTP',
      }),
      makeEl('arrow', {
        x: 262, y: 780, x2: 890, y2: 660,
        stroke: '#10b981', strokeWidth: 2.2, connectorStyle: 'curved', text: 'Yes → Fast-track Home',
      }),

      // Workshop Strip Below: Decision, Checklist, Feedback, API Payload & Callout
      makeEl('note-decision', {
        x: 340, y: 724, w: 274, h: 122, fill: '#10b981',
        text: 'DECISION: PASSKEY FIRST\nPrompt Face ID enrollment after first cleared transfer to cut 2FA drop-off by 38%.',
      }),
      makeEl('note-checklist', {
        x: 644, y: 724, w: 260, h: 152, fill: '#fef9c3',
        text: 'QA Edge Cases\n[x] Low balance guardrail\n[x] Offline queue banner\n[ ] Biometric fallback PIN\n[ ] Android back gesture',
      }),
      makeEl('note-feedback', {
        x: 934, y: 724, w: 266, h: 128, fill: '#3b82f6',
        text: 'Maya Chen (Design Lead)\nCan we show the live FX rate lock countdown inside the bottom sheet?',
      }),
      makeEl('code-block', {
        x: 1230, y: 724, w: 300, h: 156, fill: '#0f172a', codeLang: 'JSON',
        text: 'POST /v2/transfers/instant\n{\n  "amount": 45000,\n  "currency": "USD",\n  "recipient": "@priya",\n  "auth": "webauthn_faceid"\n}',
      }),
      makeEl('callout', {
        x: 1556, y: 724, w: 204, h: 108,
        fill: '#e0e7ff', stroke: '#4f46e5', strokeStyle: 'dashed',
        text: 'Double-click any screen label or card to edit inline!',
      }),
      makeEl('pin', { x: 1384, y: 356, w: 30, h: 30, pinNumber: 1, fill: '#4f46e5', text: 'Haptic feedback on slide confirm' }),
      makeEl('pin', { x: 1744, y: 248, w: 30, h: 30, pinNumber: 2, fill: '#059669', text: 'Material 3 sheet spacing verified' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2. TABLET STUDIO & OPS (2 Landscape iPad + 1 Portrait iPad + Workshop)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'tablet') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 620, h: 36,
        text: 'AeroOps Tablet Suite — Executive Console, Split Kanban & Field Inspector',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('lightning', 670, 0, 56, -6),
      makeStamp('checkmark', 1848, 6, 58, 8),

      // Screen 1: Landscape Tablet Executive Console
      makeEl('wf-tablet', { x: 40, y: 68, w: 720, h: 490, text: '1. Landscape Tablet — Fleet Executive Console' }),
      makeEl('wf-sidebar', { x: 66, y: 90, w: 152, h: 446, text: 'Overview\nLive Fleet\nDispatch Board\nInspections\nMaintenance\nSettings' }),
      makeEl('wf-navbar', { x: 230, y: 90, w: 506, h: 44, text: 'AeroOps Regional Command' }),
      makeEl('wf-kpi', { x: 230, y: 146, w: 160, h: 82, text: 'Active Units\n142 / 148' }),
      makeEl('wf-kpi', { x: 403, y: 146, w: 160, h: 82, text: 'On-Time SLA\n98.4%  +1.2%' }),
      makeEl('wf-kpi', { x: 576, y: 146, w: 160, h: 82, text: 'Open Alerts\n3  Priority' }),
      makeEl('wf-chart', { x: 230, y: 242, w: 248, h: 142, text: 'Daily Dispatch Volume' }),
      makeEl('wf-linechart', { x: 488, y: 242, w: 248, h: 142, text: 'Avg Turnaround (min)' }),
      makeEl('wf-table', {
        x: 230, y: 398, w: 506, h: 138,
        text: 'Hub | Active | Readiness | Lead\nBengaluru Central | 54 | 99% | Priya\nHyderabad West | 48 | 97% | Kiran\nChennai Port | 40 | 98% | Dev',
      }),

      // Connector 1 -> 2
      makeEl('arrow', {
        x: 768, y: 312, x2: 834, y2: 312,
        stroke: '#4f46e5', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Dispatch',
      }),

      // Screen 2: Landscape Tablet Split-View Kanban + Filter Drawer
      makeEl('wf-tablet', { x: 842, y: 68, w: 720, h: 490, text: '2. Landscape Tablet — Split-View Dispatch Kanban' }),
      makeEl('wf-mf-filterbar', {
        x: 866, y: 90, w: 672, h: 52,
        text: 'Search tickets... | Priority: All | Shift: Morning | + New Dispatch',
      }),
      makeEl('wf-mf-kanban', {
        x: 866, y: 154, w: 214, h: 312,
        text: 'QUEUED (3)\nBattery swap #408\nTire sensor recal\nBrake pad check',
      }),
      makeEl('wf-mf-kanban', {
        x: 1090, y: 154, w: 214, h: 312,
        text: 'IN SERVICE (2)\nFirmware OTA v4.2\nHVAC filter replace',
      }),
      makeEl('wf-drawer', {
        x: 1316, y: 154, w: 222, h: 312,
        text: 'Bay Filters\nTechnician\nSeverity\nSLA Window\nApply Filters',
      }),
      makeEl('wf-progress', { x: 866, y: 482, w: 672, h: 42, text: 'Shift Completion Progress — 74% (29 of 39 jobs)' }),

      // Connector 2 -> 3
      makeEl('arrow', {
        x: 1570, y: 312, x2: 1636, y2: 312,
        stroke: '#0ea5e9', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Assign',
      }),

      // Screen 3: Portrait Tablet Field Inspector
      makeEl('wf-tablet-port', { x: 1644, y: 68, w: 320, h: 490, text: '3. Portrait iPad — Field Inspector' }),
      makeEl('wf-navbar', { x: 1662, y: 96, w: 284, h: 40, text: 'Unit #408 Inspection' }),
      makeEl('wf-map', { x: 1662, y: 146, w: 284, h: 120, text: 'Depot Bay 4 — GPS Locked' }),
      makeEl('wf-carousel', { x: 1662, y: 276, w: 284, h: 112, text: 'Damage Photos (1 / 4)' }),
      makeEl('wf-audio', { x: 1662, y: 398, w: 284, h: 52, text: 'Voice Note 01:18' }),
      makeEl('wf-button', { x: 1662, y: 462, w: 284, h: 40, text: 'Sign Off & Sync Report' }),
      makeEl('wf-badge', { x: 1662, y: 512, w: 140, h: 24, text: 'OFFLINE READY' }),

      // Workshop & Handoff Row Below
      makeEl('sticky', {
        x: 40, y: 600, w: 210, h: 150, fill: '#fef08a', stickyVariant: 'taped',
        text: 'Stylus UX Goal:\nTechnicians wear gloves—keep all tap targets >= 48px.',
      }),
      makeEl('sticky', {
        x: 276, y: 600, w: 224, h: 150, fill: '#bae6fd', stickyVariant: 'lined',
        text: 'Offline Sync Rules\n• Queue photos in IndexedDB\n• Delta sync on depot Wi-Fi\n• Auto-retry every 15s',
      }),
      makeEl('note-todo', {
        x: 526, y: 600, w: 244, h: 138, fill: '#6366f1',
        text: 'SPRINT 14\nAdd Apple Pencil scribble markup on damage photos\nOwner: Tablet Eng • P1',
      }),
      makeEl('note-quote', {
        x: 796, y: 600, w: 284, h: 146, fill: '#f3e8ff',
        text: 'Splitting the kanban and filter drawer side-by-side saves us 20 taps per shift.\n— Depot Supervisor #2',
      }),
      makeEl('note-decision', {
        x: 1106, y: 600, w: 288, h: 136, fill: '#10b981',
        text: 'DECISION: PORTRAIT MODE\nLock Field Inspector to portrait for one-handed clipboard ergonomics.',
      }),
      makeEl('link-card', {
        x: 1420, y: 600, w: 300, h: 112, fill: '#4f46e5',
        linkUrl: 'specs.aeroops.internal/tablet-v3',
        text: 'Tablet Ergonomics Spec v3\n48px touch grid & offline sync contract',
      }),
      makeStamp('review', 1756, 616, 68, -6),
      makeEl('pin', { x: 1546, y: 158, w: 30, h: 30, pinNumber: 1, fill: '#4f46e5', text: 'Slide-over drawer collapses on 11-inch iPad' }),
      makeEl('pin', { x: 1948, y: 398, w: 30, h: 30, pinNumber: 2, fill: '#0ea5e9', text: 'Auto-transcribe voice notes on Wi-Fi' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3. DESKTOP SAAS SUITE (3 Desktop Screens: Analytics + Cmd+K + Settings)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'saas-dashboard') {
    return [
      makeEl('text', {
        x: 24, y: 0, w: 680, h: 36,
        text: 'Acme Cloud Desktop Suite — Analytics, Command Palette & Security Admin',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('crown', 716, -6, 56, 8),

      // Screen 1: Desktop 1440 Analytics Overview
      makeEl('frame', { x: 24, y: 58, w: 960, h: 640, text: '1. Desktop 1440 — Revenue & Account Analytics', stroke: '#94a3b8' }),
      makeEl('wf-mf-appheader', { x: 44, y: 78, w: 920, h: 60, text: 'Acme Cloud | Overview | Customers | Audit | Settings | + Invite' }),
      makeEl('wf-sidebar', { x: 44, y: 152, w: 176, h: 526, text: 'Overview\nRevenue\nCustomers\nAutomations\nAudit Log\nSecurity' }),
      makeEl('wf-mf-kpigrid', { x: 236, y: 152, w: 728, h: 96, text: 'MRR | $84,250 | +22%\nActive Teams | 1,420 | +14%\nNet Retention | 118% | +3%' }),
      makeEl('wf-mf-revenue', { x: 236, y: 262, w: 468, h: 220, text: 'Monthly Recurring Revenue\n$84,250  +22.4%\n7D | 30D | 12M' }),
      makeEl('wf-mf-leaderboard', { x: 718, y: 262, w: 246, h: 220, text: 'Top Accounts\nNorthstar | $12.4k\nKite Labs | $9.8k\nHelios | $7.2k' }),
      makeEl('table', {
        x: 236, y: 496, w: 728, h: 182, stroke: '#cbd5e1',
        tableData: {
          headerRow: true,
          rows: [
            ['Account', 'Plan', 'Seats', 'Status', 'MRR'],
            ['Northstar Labs', 'Enterprise', '48', 'Active', '$12,400'],
            ['Kite Systems', 'Pro Annual', '24', 'Active', '$4,800'],
            ['Helios Health', 'Pro Monthly', '16', 'Trial', '$1,920'],
          ],
        },
      }),

      // Connector 1 -> 2
      makeEl('arrow', {
        x: 992, y: 230, x2: 1062, y2: 230,
        stroke: '#4f46e5', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Cmd + K',
      }),

      // Screen 2: Desktop Browser — Command Palette & Live Audit
      makeEl('wf-browser', { x: 1070, y: 58, w: 680, h: 460, text: 'app.acmecloud.io / audit-activity' }),
      makeEl('wf-breadcrumbs', { x: 1094, y: 108, w: 320, h: 28, text: 'Acme Cloud / Governance / Audit Stream' }),
      makeEl('wf-mf-cmdbar', {
        x: 1094, y: 146, w: 368, h: 214,
        text: 'Jump to account or action...\nCreate API Token (⌘T)\nExport SOC 2 Audit CSV\nImpersonate Sandbox Org',
      }),
      makeEl('wf-donut', { x: 1482, y: 146, w: 244, h: 170, text: '94%\nSLA Healthy' }),
      makeEl('wf-timeline', {
        x: 1482, y: 326, w: 244, h: 172,
        text: 'SSO cert rotated • 2m\n48 seats provisioned • 14m\nWebhook v2 enabled • 1h',
      }),
      makeEl('wf-alert', {
        x: 1094, y: 376, w: 368, h: 74,
        text: 'info: Real-Time Stream\nAll admin mutations are signed and retained for 365 days.',
      }),
      makeEl('wf-pagination', { x: 1094, y: 466, w: 240, h: 34, text: '1 | 2 | 3 | ... | 24' }),

      // Connector 2 -> 3
      makeEl('arrow', {
        x: 1410, y: 526, x2: 1410, y2: 584,
        stroke: '#0ea5e9', strokeWidth: 2.5, text: 'Settings',
      }),

      // Screen 3: Desktop Browser — Security & Team Settings
      makeEl('wf-browser', { x: 1070, y: 592, w: 680, h: 430, text: 'app.acmecloud.io / settings / security' }),
      makeEl('wf-tabs', { x: 1094, y: 644, w: 360, h: 36, text: 'Security | SSO & SCIM | Webhooks | Billing' }),
      makeEl('wf-mf-settings', {
        x: 1094, y: 694, w: 360, h: 248,
        text: 'Workspace Security\nEnforce SAML 2.0 SSO\nRequire Hardware 2FA\nSession timeout: 12 hours\nSave Security Policy',
      }),
      makeEl('wf-mf-notif', {
        x: 1474, y: 694, w: 256, h: 86,
        text: 'SCIM Directory Synced\n48 members synced via Okta • 3m ago',
      }),
      makeEl('wf-toggle', { x: 1474, y: 796, w: 256, h: 34, text: 'IP Allowlist enforcement' }),
      makeEl('wf-toggle', { x: 1474, y: 838, w: 256, h: 34, text: 'Weekly digest to Slack' }),
      makeEl('wf-alert', {
        x: 1474, y: 888, w: 256, h: 84,
        text: 'warning: Key Rotation\nProduction webhook secret expires in 9 days.',
      }),

      // Engineering & Architecture Notes Under Screen 1
      makeEl('code-block', {
        x: 24, y: 734, w: 332, h: 164, fill: '#0f172a', codeLang: 'TS',
        text: 'export async function syncKpiMetrics() {\n  const mrr = await stripe.mrr.summary();\n  return { mrr, nrr: 1.18, cached: true };\n}',
      }),
      makeEl('note-decision', {
        x: 382, y: 734, w: 288, h: 136, fill: '#10b981',
        text: 'DECISION: CMD+K NAVIGATION\nKeep secondary admin tools behind Cmd+K so the primary nav stays under 6 items.',
      }),
      makeEl('link-card', {
        x: 696, y: 734, w: 288, h: 112, fill: '#4f46e5',
        linkUrl: 'docs.acmecloud.internal/rbac-v4',
        text: 'RBAC & Audit Spec v4\nRole permissions & SCIM mapping',
      }),
      makeStamp('approved', 908, 862, 68, -8),
      makeStamp('puzzle', 696, 864, 62, 6),
      makeEl('pin', { x: 966, y: 162, w: 30, h: 30, pinNumber: 1, fill: '#4f46e5', text: 'Sync KPI cards with live billing webhook' }),
      makeEl('pin', { x: 1732, y: 698, w: 30, h: 30, pinNumber: 2, fill: '#059669', text: 'Verify Okta SCIM deprovisioning flow' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 4. WEB GROWTH FUNNEL (3 Browser Pages + Conversion Flowchart + Notes)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'web') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 660, h: 36,
        text: 'WireBoard Web Growth Funnel — Landing, Pricing & Interactive Demo',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('fire', 710, 0, 56, -7),

      // Page 1: Landing Page
      makeEl('wf-browser', { x: 40, y: 66, w: 640, h: 660, text: 'wireboard.app / home' }),
      makeEl('wf-mf-appheader', { x: 58, y: 112, w: 604, h: 52, text: 'WireBoard | Features | Templates | Pricing | Start Free' }),
      makeEl('wf-mf-hero', {
        x: 58, y: 176, w: 604, h: 200,
        text: 'Sketch, Wireframe & Ship Faster\nThe infinite canvas built for product teams.\nStart Free Canvas | Watch 2m Demo',
      }),
      makeEl('wf-mf-features', {
        x: 58, y: 388, w: 604, h: 152,
        text: '85+ Smart Wireframes | 4 Live Visual Styles | Instant SVG & PNG Export',
      }),
      makeEl('wf-mf-testimonial', {
        x: 58, y: 552, w: 604, h: 154,
        text: 'We replaced three separate diagramming tools in one week.\n— Sarah Jenkins, VP Product at Northstar',
      }),

      // Connector 1 -> 2
      makeEl('arrow', {
        x: 688, y: 276, x2: 752, y2: 276,
        stroke: '#4f46e5', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Compare Plans',
      }),

      // Page 2: Pricing & FAQ
      makeEl('wf-browser', { x: 760, y: 66, w: 640, h: 660, text: 'wireboard.app / pricing' }),
      makeEl('wf-tabs', { x: 930, y: 116, w: 300, h: 36, text: 'Annual (Save 20%) | Monthly' }),
      makeEl('wf-mf-pricingrow', {
        x: 780, y: 168, w: 600, h: 230,
        text: 'Starter $0 | Pro $14/mo (Popular) | Enterprise Custom',
      }),
      makeEl('wf-accordion', {
        x: 780, y: 414, w: 600, h: 86,
        text: 'Can I import existing SVG or PNG wireframes?\nYes — drag and drop assets directly onto any board with zero limits.',
      }),
      makeEl('wf-accordion', {
        x: 780, y: 510, w: 600, h: 46,
        text: '[collapsed] Do guests need an account to review boards?',
      }),
      makeEl('wf-mf-footer', {
        x: 780, y: 570, w: 600, h: 136,
        text: 'WireBoard Pro | Product • Templates • Security • Changelog',
      }),

      // Connector 2 -> 3
      makeEl('arrow', {
        x: 1408, y: 276, x2: 1472, y2: 276,
        stroke: '#10b981', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Start Trial',
      }),

      // Page 3: Interactive Demo & Sign Up
      makeEl('wf-browser', { x: 1480, y: 66, w: 540, h: 660, text: 'wireboard.app / demo-signup' }),
      makeEl('wf-video', { x: 1502, y: 116, w: 496, h: 184, text: '01:12 / 02:30 — Interactive Tour' }),
      makeEl('wf-rating', { x: 1502, y: 314, w: 260, h: 30, text: '4.9 / 5 on G2 (420+ reviews)' }),
      makeEl('wf-mf-signup', {
        x: 1502, y: 356, w: 496, h: 276,
        text: 'Create Your Free Workspace\nFull name\nWork email\nTeam size\nLaunch My First Board',
      }),
      makeEl('wf-toast', {
        x: 1502, y: 648, w: 496, h: 46,
        text: 'No credit card required • Instant access to 10 starter flows.',
      }),

      // Conversion Funnel Flowchart Below
      makeEl('text', {
        x: 40, y: 762, w: 360, h: 30,
        text: 'Acquisition & Activation Funnel Logic',
        stroke: '#334155', fontSize: 16, fontWeight: 'bold',
      }),
      makeEl('parallelogram', {
        x: 40, y: 806, w: 204, h: 74, fill: '#e0f2fe', stroke: '#0284c7',
        text: 'Organic / Referral\nLanding Visit',
      }),
      makeEl('arrow', { x: 248, y: 843, x2: 312, y2: 843, stroke: '#334155', strokeWidth: 2.2 }),
      makeEl('rect', {
        x: 318, y: 806, w: 200, h: 74, fill: '#eef2ff', stroke: '#4f46e5',
        text: 'Interactive Sandbox\n(No Login)',
      }),
      makeEl('arrow', { x: 522, y: 843, x2: 586, y2: 843, stroke: '#334155', strokeWidth: 2.2 }),
      makeEl('diamond', {
        x: 592, y: 792, w: 154, h: 102, fill: '#fef3c7', stroke: '#d97706',
        text: 'Team > 10\nSeats?',
      }),
      makeEl('arrow', {
        x: 750, y: 822, x2: 844, y2: 796,
        stroke: '#10b981', strokeWidth: 2.2, connectorStyle: 'curved', text: 'No',
      }),
      makeEl('arrow', {
        x: 750, y: 864, x2: 844, y2: 890,
        stroke: '#6366f1', strokeWidth: 2.2, connectorStyle: 'curved', text: 'Yes',
      }),
      makeEl('rect', {
        x: 850, y: 764, w: 224, h: 64, fill: '#dcfce7', stroke: '#16a34a',
        text: 'Self-Serve Pro Trial\n(14-Day Free)',
      }),
      makeEl('rect', {
        x: 850, y: 856, w: 224, h: 64, fill: '#f3e8ff', stroke: '#9333ea',
        text: 'Book Enterprise Demo\n(SAML + Custom SLA)',
      }),

      // Growth Workshop Cards
      makeEl('sticky', {
        x: 1126, y: 774, w: 214, h: 144, fill: '#fef08a', stickyVariant: 'classic',
        text: 'A/B Test #12:\nInteractive hero sandbox lifted signup conversion +19%.',
      }),
      makeEl('sticky', {
        x: 1364, y: 774, w: 214, h: 144, fill: '#fbcfe8', stickyVariant: 'pinned',
        text: 'Pricing Cue:\nHighlight "Annual Save 20%" pill by default on desktop.',
      }),
      makeEl('note-checklist', {
        x: 1602, y: 774, w: 266, h: 148, fill: '#ecfdf5',
        text: 'Launch Readiness\n[x] Lighthouse perf >= 96\n[x] OG social preview cards\n[ ] Stripe annual toggle QA',
      }),
      makeStamp('trophy', 1900, 774, 68, 8),
      makeStamp('megaphone', 1910, 858, 64, -10),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 5. CROSS-DEVICE SYNC ECOSYSTEM (All 5 Hardware Devices + Central CRDT Hub)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'ecosystem') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 680, h: 36,
        text: 'PulseSync Omnichannel — Real-Time CRDT Sync Across 5 Devices',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('puzzle', 728, 0, 56, -8),

      // Top-Left: Laptop Studio
      makeEl('wf-laptop', { x: 40, y: 74, w: 460, h: 296, text: 'Desktop Studio (macOS / Web)' }),
      makeEl('wf-chart', { x: 76, y: 102, w: 216, h: 134, text: 'Sync Throughput' }),
      makeEl('wf-kpi', { x: 306, y: 102, w: 158, h: 134, text: 'P99 Latency\n24ms' }),
      makeEl('wf-progress', { x: 76, y: 252, w: 388, h: 42, text: 'CRDT Vector Clock Synced (100%)' }),

      // Top-Right: Companion Portrait Tablet
      makeEl('wf-tablet-port', { x: 870, y: 66, w: 274, h: 356, text: 'Companion iPad (Stylus)' }),
      makeEl('wf-navbar', { x: 888, y: 94, w: 238, h: 38, text: 'Live Sketch Mode' }),
      makeEl('wf-card', { x: 888, y: 142, w: 238, h: 146, text: 'Shared Canvas\n3 cursors active now' }),
      makeEl('wf-avatargroup', { x: 888, y: 302, w: 238, h: 40, text: 'MK | AR | PN | +2' }),
      makeEl('wf-badge', { x: 888, y: 354, w: 144, h: 24, text: 'PENCIL PRO SYNC' }),

      // Center: CRDT Sync Hub Hexagon
      makeEl('hexagon', {
        x: 560, y: 320, w: 240, h: 126,
        fill: '#eef2ff', stroke: '#4f46e5', strokeWidth: 2.5,
        text: 'CRDT Sync Hub\nWebSocket + IndexedDB\nZero-Conflict Merge',
      }),
      makeStamp('lightning', 756, 302, 54, 12),

      // Bottom-Left: iOS Phone
      makeEl('wf-phone', { x: 100, y: 452, w: 244, h: 416, text: 'iPhone Companion' }),
      makeEl('wf-navbar', { x: 114, y: 486, w: 216, h: 38, text: 'Quick Capture' }),
      makeEl('wf-chat', { x: 116, y: 536, w: 212, h: 86, text: 'Maya pinned a note on Screen 3: "Check dark mode contrast."' }),
      makeEl('wf-audio', { x: 116, y: 636, w: 212, h: 50, text: 'Voice memo 0:34' }),
      makeEl('wf-button', { x: 116, y: 702, w: 212, h: 38, text: 'Push to Board' }),
      makeEl('wf-tabbar', { x: 114, y: 794, w: 216, h: 44, text: 'Feed | Snap | Alerts' }),

      // Bottom-Center: Android Phone
      makeEl('wf-android', { x: 558, y: 516, w: 244, h: 352, text: 'Android Field App' }),
      makeEl('wf-navbar', { x: 572, y: 550, w: 216, h: 36, text: 'Field Sync' }),
      makeEl('wf-alert', { x: 574, y: 598, w: 212, h: 72, text: 'success: Online\n14 offline ops merged.' }),
      makeEl('wf-timeline', { x: 574, y: 682, w: 212, h: 114, text: 'Photo uploaded\nCRDT state merged\nWatch notified' }),
      makeEl('wf-badge', { x: 574, y: 808, w: 130, h: 24, text: 'MATERIAL 3' }),

      // Bottom-Right: Smart Watch
      makeEl('wf-watch', { x: 924, y: 526, w: 168, h: 216, text: 'Approvals', fill: '#0f172a' }),

      // Hub <-> Device Bidirectional Connectors
      makeEl('arrow', {
        x: 506, y: 246, x2: 596, y2: 320,
        stroke: '#4f46e5', strokeWidth: 2.5, strokeStyle: 'dashed', arrowHead: 'double', connectorStyle: 'curved', text: 'WSS',
      }),
      makeEl('arrow', {
        x: 864, y: 268, x2: 764, y2: 332,
        stroke: '#0ea5e9', strokeWidth: 2.5, strokeStyle: 'dashed', arrowHead: 'double', connectorStyle: 'curved', text: '60fps',
      }),
      makeEl('arrow', {
        x: 352, y: 536, x2: 572, y2: 422,
        stroke: '#10b981', strokeWidth: 2.5, strokeStyle: 'dashed', arrowHead: 'double', connectorStyle: 'curved', text: 'Delta',
      }),
      makeEl('arrow', {
        x: 680, y: 452, x2: 680, y2: 510,
        stroke: '#f59e0b', strokeWidth: 2.5, strokeStyle: 'dashed', arrowHead: 'double', text: 'Queue',
      }),
      makeEl('arrow', {
        x: 794, y: 418, x2: 918, y2: 590,
        stroke: '#ec4899', strokeWidth: 2.5, strokeStyle: 'dotted', arrowHead: 'dot', connectorStyle: 'curved', text: 'Push',
      }),

      // Right-Side Technical Spec Panel
      makeEl('code-block', {
        x: 1210, y: 120, w: 316, h: 176, fill: '#0f172a', codeLang: 'JSON',
        text: '{\n  "op": "crdt.merge",\n  "clock": "v42:mac,v19:ios",\n  "deltaBytes": 412,\n  "conflicts": 0\n}',
      }),
      makeEl('note-decision', {
        x: 1210, y: 326, w: 316, h: 146, fill: '#10b981',
        text: 'DECISION: LOCAL-FIRST\nPersist every stroke to IndexedDB immediately; sync deltas over WebSocket when online.',
      }),
      makeEl('note-checklist', {
        x: 1210, y: 500, w: 316, h: 158, fill: '#fef9c3',
        text: 'Sync Parity Matrix\n[x] Multi-cursor presence\n[x] Offline queue replay\n[x] Watch haptic ping\n[ ] End-to-end encryption',
      }),
      makeStamp('approved', 1456, 676, 68, -6),
      makeEl('pin', { x: 1124, y: 616, w: 30, h: 30, pinNumber: 1, fill: '#4f46e5', text: '1-tap approval triggers webhook' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 6. MIND MAP & BRAINSTORM (Radial Mind Map + Sticky Clusters + Sprint Lanes)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'mindmap-brainstorm') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 640, h: 36,
        text: 'WireBoard v3 Launch — Product Mind Map & Sprint Brainstorm',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('idea', 686, 0, 56, -10),

      // Central Mind Map Node
      makeEl('ellipse', {
        x: 520, y: 350, w: 260, h: 118,
        fill: '#4f46e5', stroke: '#312e81', strokeWidth: 3, textColor: '#ffffff',
        fontSize: 17, fontWeight: 'bold',
        text: 'WireBoard v3\nLaunch Strategy',
      }),

      // Branch 1 (Top-Left): Canvas & Speed
      makeEl('arrow', { x: 540, y: 372, x2: 394, y2: 234, stroke: '#4f46e5', strokeWidth: 3, connectorStyle: 'curved' }),
      makeEl('rect', {
        x: 224, y: 176, w: 178, h: 56, fill: '#eef2ff', stroke: '#4f46e5', radius: 28,
        fontWeight: 'bold', text: 'Canvas & Speed',
      }),
      makeEl('arrow', { x: 224, y: 196, x2: 184, y2: 136, stroke: '#6366f1', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 224, y: 218, x2: 190, y2: 278, stroke: '#6366f1', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('sticky', {
        x: 28, y: 74, w: 176, h: 112, fill: '#fef08a', stickyVariant: 'classic',
        text: '60fps pan & zoom with 1,500+ nodes',
      }),
      makeEl('sticky', {
        x: 28, y: 224, w: 176, h: 112, fill: '#fde68a', stickyVariant: 'taped',
        text: 'Instant dark mode + 4 live wireframe themes',
      }),
      makeStamp('dot-vote', 178, 60, 48, 8),

      // Branch 2 (Bottom-Left): Mobile & Stylus
      makeEl('arrow', { x: 542, y: 446, x2: 396, y2: 584, stroke: '#0ea5e9', strokeWidth: 3, connectorStyle: 'curved' }),
      makeEl('rect', {
        x: 224, y: 584, w: 178, h: 56, fill: '#e0f2fe', stroke: '#0284c7', radius: 28,
        fontWeight: 'bold', text: 'Mobile & Stylus',
      }),
      makeEl('arrow', { x: 224, y: 600, x2: 186, y2: 530, stroke: '#0ea5e9', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 224, y: 626, x2: 186, y2: 710, stroke: '#0ea5e9', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('sticky', {
        x: 28, y: 454, w: 176, h: 116, fill: '#bae6fd', stickyVariant: 'pinned',
        text: 'Apple Pencil palm rejection & pressure curves',
      }),
      makeEl('sticky', {
        x: 28, y: 644, w: 176, h: 116, fill: '#a5f3fc', stickyVariant: 'lined',
        text: 'One-thumb radial toolbar on tablets',
      }),

      // Branch 3 (Top-Right): Collaboration
      makeEl('arrow', { x: 760, y: 372, x2: 892, y2: 234, stroke: '#10b981', strokeWidth: 3, connectorStyle: 'curved' }),
      makeEl('rect', {
        x: 894, y: 176, w: 178, h: 56, fill: '#dcfce7', stroke: '#059669', radius: 28,
        fontWeight: 'bold', text: 'Collaboration',
      }),
      makeEl('arrow', { x: 1072, y: 194, x2: 1116, y2: 134, stroke: '#10b981', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 1072, y: 218, x2: 1116, y2: 278, stroke: '#10b981', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('sticky', {
        x: 1118, y: 74, w: 184, h: 112, fill: '#bbf7d0', stickyVariant: 'minimal',
        text: 'Live multiplayer cursors & follow-me mode',
      }),
      makeEl('sticky', {
        x: 1118, y: 224, w: 184, h: 112, fill: '#d1fae5', stickyVariant: 'outline',
        text: 'Threaded review pins + sticker voting',
      }),
      makeStamp('crown', 1264, 58, 52, 10),

      // Branch 4 (Bottom-Right): Templates & AI
      makeEl('arrow', { x: 758, y: 446, x2: 892, y2: 584, stroke: '#a855f7', strokeWidth: 3, connectorStyle: 'curved' }),
      makeEl('rect', {
        x: 894, y: 584, w: 178, h: 56, fill: '#f3e8ff', stroke: '#9333ea', radius: 28,
        fontWeight: 'bold', text: 'Templates & AI',
      }),
      makeEl('arrow', { x: 1072, y: 600, x2: 1116, y2: 530, stroke: '#a855f7', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 1072, y: 626, x2: 1116, y2: 710, stroke: '#a855f7', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('sticky', {
        x: 1118, y: 454, w: 184, h: 116, fill: '#e9d5ff', stickyVariant: 'classic',
        text: '10 realistic multi-device starter flows',
      }),
      makeEl('sticky', {
        x: 1118, y: 644, w: 184, h: 116, fill: '#fbcfe8', stickyVariant: 'taped',
        text: 'Prompt-to-wireframe & smart auto-layout',
      }),
      makeStamp('mind-blown', 1266, 434, 54, -8),

      // Right-Side Prioritization Swimlane
      makeEl('swimlane', {
        x: 1364, y: 74, w: 540, h: 686, swimlaneOrientation: 'vertical',
        text: 'Now (Sprint 1)\nNext (Sprint 2)', stroke: '#94a3b8',
      }),
      makeEl('note-todo', {
        x: 1384, y: 134, w: 230, h: 136, fill: '#4f46e5',
        text: 'IN PROGRESS\nShip 10 rich multi-device starter flows\nOwner: Design • P0',
      }),
      makeEl('note-checklist', {
        x: 1384, y: 294, w: 230, h: 168, fill: '#fef9c3',
        text: 'Sprint 1 Exit Criteria\n[x] Live library previews\n[x] Inline text editing\n[x] Dark mode parity\n[ ] Launch video cut',
      }),
      makeEl('note-decision', {
        x: 1384, y: 486, w: 230, h: 146, fill: '#10b981',
        text: 'DECISION: NO BLOAT\nStay a fast wireframing studio—skip complex timeline animation.',
      }),
      makeEl('note-todo', {
        x: 1654, y: 134, w: 230, h: 136, fill: '#0ea5e9',
        text: 'PLANNED\nApple Pencil Scribble + gesture shortcuts\nOwner: Mobile • P1',
      }),
      makeEl('note-quote', {
        x: 1654, y: 294, w: 230, h: 168, fill: '#f3e8ff',
        text: 'Being able to brainstorm stickies and wireframe iPhones on the same board is huge.\n— Beta Tester #11',
      }),
      makeStamp('rocket', 1732, 514, 72, 8),
      makeStamp('dot-vote', 1658, 526, 52, -12),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 7. SYSTEM ARCHITECTURE FLOWCHART (3-Tier Horizontal Swimlanes + API Spec)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'system-flowchart') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 680, h: 36,
        text: 'Event-Driven Payment Architecture — 3-Tier Swimlane Flowchart',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('lightning', 728, 0, 56, -6),

      // 3-Tier Horizontal Swimlane
      makeEl('swimlane', {
        x: 40, y: 66, w: 1280, h: 630, swimlaneOrientation: 'horizontal',
        text: 'Client Apps\nAPI Gateway\nServices & DB', stroke: '#94a3b8',
      }),

      // Tier 1: Client Apps
      makeEl('ellipse', {
        x: 220, y: 124, w: 170, h: 82, fill: '#e0f2fe', stroke: '#0284c7',
        fontWeight: 'bold', text: 'Web & Mobile\nCheckout UI',
      }),
      makeEl('parallelogram', {
        x: 470, y: 126, w: 196, h: 78, fill: '#eef2ff', stroke: '#4f46e5',
        text: 'Idempotency Key\n+ Payment Payload',
      }),
      makeEl('rect', {
        x: 1030, y: 126, w: 230, h: 78, fill: '#dcfce7', stroke: '#16a34a',
        fontWeight: 'bold', text: 'Real-Time Receipt\n(SSE / Push Notification)',
      }),
      makeEl('arrow', { x: 394, y: 165, x2: 464, y2: 165, stroke: '#334155', strokeWidth: 2.2, text: 'Submit' }),

      // Tier 2: API Gateway
      makeEl('diamond', {
        x: 492, y: 318, w: 152, h: 104, fill: '#fef3c7', stroke: '#d97706',
        text: 'JWT & Rate\nLimit OK?',
      }),
      makeEl('rect', {
        x: 224, y: 334, w: 166, h: 72, fill: '#fee2e2', stroke: '#dc2626',
        text: '401 / 429 Error\nRetry-After Header',
      }),
      makeEl('hexagon', {
        x: 734, y: 326, w: 196, h: 88, fill: '#f3e8ff', stroke: '#9333ea',
        fontWeight: 'bold', text: 'Fraud & Risk\nScoring Engine',
      }),
      makeEl('diamond', {
        x: 1018, y: 318, w: 152, h: 104, fill: '#fef3c7', stroke: '#d97706',
        text: 'Risk Score\n< 75?',
      }),

      // Tier 1 -> Tier 2 arrows
      makeEl('arrow', { x: 568, y: 208, x2: 568, y2: 312, stroke: '#4f46e5', strokeWidth: 2.2, text: 'POST /pay' }),
      makeEl('arrow', { x: 488, y: 370, x2: 396, y2: 370, stroke: '#dc2626', strokeWidth: 2.2, text: 'No' }),
      makeEl('arrow', { x: 648, y: 370, x2: 728, y2: 370, stroke: '#10b981', strokeWidth: 2.2, text: 'Yes' }),
      makeEl('arrow', { x: 934, y: 370, x2: 1012, y2: 370, stroke: '#334155', strokeWidth: 2.2, text: 'Score' }),

      // Tier 3: Services & DB
      makeEl('hexagon', {
        x: 230, y: 544, w: 204, h: 86, fill: '#e0e7ff', stroke: '#4f46e5',
        fontWeight: 'bold', text: 'Ledger Service\n(Double-Entry)',
      }),
      makeEl('rect', {
        x: 516, y: 548, w: 186, h: 78, fill: '#f1f5f9', stroke: '#475569',
        text: 'PostgreSQL\nACID Ledger DB',
      }),
      makeEl('parallelogram', {
        x: 774, y: 548, w: 196, h: 78, fill: '#fef9c3', stroke: '#ca8a04',
        text: 'Kafka Event Bus\npayment.settled',
      }),
      makeEl('hexagon', {
        x: 1042, y: 544, w: 210, h: 86, fill: '#dcfce7', stroke: '#059669',
        fontWeight: 'bold', text: 'Webhook & Push\nDispatcher',
      }),

      // Tier 2 <-> Tier 3 arrows
      makeEl('arrow', {
        x: 1094, y: 426, x2: 332, y2: 538,
        stroke: '#10b981', strokeWidth: 2.4, connectorStyle: 'elbow', text: 'Approved',
      }),
      makeEl('arrow', { x: 438, y: 587, x2: 510, y2: 587, stroke: '#334155', strokeWidth: 2.2, text: 'Commit' }),
      makeEl('arrow', { x: 706, y: 587, x2: 768, y2: 587, stroke: '#ca8a04', strokeWidth: 2.2, text: 'Outbox' }),
      makeEl('arrow', { x: 974, y: 587, x2: 1036, y2: 587, stroke: '#059669', strokeWidth: 2.2, text: 'Consume' }),
      makeEl('arrow', {
        x: 1146, y: 538, x2: 1146, y2: 210,
        stroke: '#16a34a', strokeWidth: 2.4, strokeStyle: 'dashed', text: 'Notify UI',
      }),

      // Right-Side Architecture Specs
      makeEl('code-block', {
        x: 1356, y: 66, w: 320, h: 196, fill: '#0f172a', codeLang: 'JSON',
        text: '{\n  "event": "payment.settled",\n  "idempotencyKey": "pay_9f2a",\n  "latencyMs": 142,\n  "riskScore": 18,\n  "ledgerTxId": "tx_88412"\n}',
      }),
      makeEl('note-decision', {
        x: 1356, y: 288, w: 320, h: 138, fill: '#10b981',
        text: 'DECISION: OUTBOX PATTERN\nWrite ledger + Kafka outbox in one Postgres transaction to prevent ghost charges.',
      }),
      makeEl('link-card', {
        x: 1356, y: 452, w: 320, h: 108, fill: '#4f46e5',
        linkUrl: 'arch.novapay.internal/rfc-042',
        text: 'RFC-042 Payment Idempotency\nRetry backoff & DLQ runbook',
      }),
      makeEl('note-checklist', {
        x: 1356, y: 584, w: 320, h: 146, fill: '#fef9c3',
        text: 'Chaos Test Checklist\n[x] Duplicate webhook replay\n[x] Kafka broker failover\n[ ] Fraud service timeout 500ms',
      }),
      makeStamp('lock', 1244, 306, 56, -8),
      makeStamp('approved', 1608, 740, 68, 6),
      makeEl('pin', { x: 920, y: 314, w: 30, h: 30, pinNumber: 1, fill: '#9333ea', text: 'ML model P95 latency budget: 45ms' }),
      makeEl('pin', { x: 690, y: 536, w: 30, h: 30, pinNumber: 2, fill: '#4f46e5', text: 'Serializable isolation on balance rows' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 8. AUTH, SSO & 2FA FLOW (4 Screens + SAML Decision Tree + JWT Spec)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'auth-flow') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 580, h: 36,
        text: 'Enterprise Auth — Login, Signup, 2FA & Magic Link Recovery',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('lock', 628, 0, 54, -8),

      // Screen 1: Login
      makeEl('wf-mf-login', {
        x: 40, y: 68, w: 310, h: 296,
        text: 'Welcome Back\nSign in to your workspace\nWork email\nPassword\nSign In',
      }),
      makeEl('arrow', { x: 356, y: 214, x2: 432, y2: 214, stroke: '#334155', strokeWidth: 2.5, text: 'New user' }),

      // Screen 2: Signup
      makeEl('wf-mf-signup', {
        x: 440, y: 56, w: 320, h: 320,
        text: 'Create Account\nFull name\nWork email\nPassword\nCreate Free Account',
      }),
      makeEl('arrow', { x: 766, y: 214, x2: 840, y2: 214, stroke: '#334155', strokeWidth: 2.5, text: 'Verify' }),

      // Screen 3: 2FA Verification
      makeEl('frame', { x: 848, y: 78, w: 296, h: 274, text: '3. 2FA Verification', stroke: '#94a3b8' }),
      makeEl('wf-textblock', { x: 868, y: 100, w: 256, h: 56, text: 'Check your authenticator\nEnter the 4-digit code for alex@acme.co.' }),
      makeEl('wf-otp', { x: 868, y: 170, w: 256, h: 52, text: '4 | 8 | 2 | •' }),
      makeEl('wf-button', { x: 868, y: 238, w: 256, h: 42, text: 'Verify & Continue' }),
      makeEl('wf-badge', { x: 868, y: 294, w: 158, h: 26, text: 'WEBAUTHN READY' }),

      // Connector 1 -> 4 (Recovery)
      makeEl('arrow', {
        x: 1152, y: 214, x2: 1226, y2: 214,
        stroke: '#f59e0b', strokeWidth: 2.4, strokeStyle: 'dashed', text: 'Lost 2FA?',
      }),

      // Screen 4: Magic Link Recovery
      makeEl('frame', { x: 1234, y: 78, w: 296, h: 274, text: '4. Magic Link Recovery', stroke: '#94a3b8' }),
      makeEl('wf-textblock', { x: 1254, y: 100, w: 256, h: 54, text: 'Account Recovery\nSend a 10-minute one-time sign-in link.' }),
      makeEl('wf-field', { x: 1254, y: 164, w: 256, h: 74, text: 'Recovery email\nalex@acme.co\nSingle-use link expires in 10m' }),
      makeEl('wf-button', { x: 1254, y: 256, w: 256, h: 42, text: 'Send Magic Link' }),

      // SAML 2.0 Decision Tree Below
      makeEl('diamond', {
        x: 116, y: 426, w: 158, h: 104, fill: '#eef2ff', stroke: '#4f46e5',
        text: 'Enterprise\nSSO Domain?',
      }),
      makeEl('arrow', { x: 195, y: 370, x2: 195, y2: 420, stroke: '#4f46e5', strokeWidth: 2.2, strokeStyle: 'dashed' }),
      makeEl('arrow', { x: 278, y: 478, x2: 360, y2: 478, stroke: '#10b981', strokeWidth: 2.2, text: 'Yes (SAML)' }),
      makeEl('hexagon', {
        x: 366, y: 436, w: 214, h: 84, fill: '#dcfce7', stroke: '#059669',
        fontWeight: 'bold', text: 'Okta / Azure AD\nSAML 2.0 Redirect',
      }),
      makeEl('wf-alert', {
        x: 40, y: 562, w: 540, h: 76,
        text: 'info: Zero-Password Enterprise Login\nVerified domains automatically bypass password entry and enforce IdP MFA.',
      }),

      // Security Specs & Checklist
      makeEl('code-block', {
        x: 620, y: 424, w: 336, h: 214, fill: '#0f172a', codeLang: 'JSON',
        text: '// Short-lived Access Token\n{\n  "sub": "usr_92a1",\n  "org": "acme_ent",\n  "amr": ["saml", "webauthn"],\n  "exp": 900\n}',
      }),
      makeEl('note-checklist', {
        x: 988, y: 424, w: 280, h: 176, fill: '#fef9c3',
        text: 'OWASP Auth Checklist\n[x] Rate limit 5 attempts/min\n[x] Argon2id password hash\n[x] HttpOnly SameSite cookies\n[ ] Backup recovery codes UI',
      }),
      makeEl('note-decision', {
        x: 1296, y: 424, w: 234, h: 146, fill: '#f59e0b',
        text: 'SECURITY NOTE\nRevoke all refresh tokens immediately on password or 2FA reset.',
      }),
      makeStamp('checkmark', 1226, 588, 60, -6),
      makeStamp('warning', 1464, 584, 58, 8),
      makeEl('pin', { x: 1126, y: 174, w: 30, h: 30, pinNumber: 1, fill: '#4f46e5', text: 'Auto-submit when 4th digit entered' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 9. OMNICHANNEL E-COMMERCE CHECKOUT (Mobile -> Desktop -> Live Tracking)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'ecommerce-checkout') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 660, h: 36,
        text: 'Omnichannel E-Commerce — Mobile Discovery, Express Checkout & Tracking',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('star', 708, 0, 56, -8),

      // Step 1: Mobile Product Discovery
      makeEl('wf-phone', { x: 40, y: 68, w: 286, h: 576, text: '1. Mobile Discovery (iOS)' }),
      makeEl('wf-navbar', { x: 54, y: 106, w: 258, h: 38, text: 'Audio Studio' }),
      makeEl('wf-carousel', { x: 56, y: 154, w: 254, h: 142, text: 'Studio Pro ANC (1 / 5)' }),
      makeEl('wf-textblock', { x: 56, y: 308, w: 254, h: 48, text: 'Studio Pro Headphones\nSpatial ANC • 40h Battery • $249' }),
      makeEl('wf-rating', { x: 56, y: 364, w: 254, h: 26, text: '4.9 (312 reviews)' }),
      makeEl('wf-tags', { x: 56, y: 400, w: 254, h: 34, text: 'Obsidian | Silver | Sand' }),
      makeEl('wf-stepper-input', { x: 56, y: 446, w: 118, h: 38, text: '1' }),
      makeEl('wf-button', { x: 184, y: 446, w: 126, h: 38, text: 'Add to Bag' }),
      makeEl('wf-alert', { x: 56, y: 498, w: 254, h: 68, text: 'success: In Stock\nOrder in 2h for tomorrow delivery.' }),
      makeEl('wf-tabbar', { x: 54, y: 576, w: 258, h: 46, text: 'Shop | Saved | Bag (1)' }),

      // Connector 1 -> 2
      makeEl('arrow', {
        x: 334, y: 356, x2: 404, y2: 356,
        stroke: '#4f46e5', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Synced Cart',
      }),

      // Step 2: Desktop Express Checkout
      makeEl('frame', { x: 412, y: 68, w: 876, h: 576, text: '2. Desktop Express Checkout', stroke: '#94a3b8' }),
      makeEl('wf-stepper', { x: 438, y: 94, w: 824, h: 56, text: '1. Bag | 2. Shipping | 3. Payment | 4. Confirmed' }),
      makeEl('wf-mf-product', {
        x: 438, y: 170, w: 236, h: 310,
        text: 'Studio Pro ANC\n$249.00\n4.9 (312 reviews)\nObsidian • Qty 1',
      }),
      makeEl('wf-mf-checkout', {
        x: 694, y: 170, w: 306, h: 296,
        text: 'Express Payment\nApple Pay / Card •••• 4242\nMM / YY | CVC\nPay $224.00 Now',
      }),
      makeEl('wf-mf-ordersummary', {
        x: 1020, y: 170, w: 244, h: 244,
        text: 'Order Summary\nHeadphones | $249.00\nShipping | Free\nSAVE10 | -$25.00\nTotal | $224.00',
      }),
      makeEl('wf-alert', {
        x: 1020, y: 428, w: 244, h: 78,
        text: 'success: Free 2-Day Express\nCarbon-neutral courier included.',
      }),
      makeEl('wf-toast', {
        x: 438, y: 556, w: 826, h: 48,
        text: '256-bit TLS Encrypted • 30-day no-questions-asked return guarantee.',
      }),

      // Connector 2 -> 3
      makeEl('arrow', {
        x: 1296, y: 356, x2: 1364, y2: 356,
        stroke: '#10b981', strokeWidth: 2.5, connectorStyle: 'curved', text: 'Order #8492',
      }),

      // Step 3: Live Courier Tracking
      makeEl('frame', { x: 1372, y: 68, w: 368, h: 576, text: '3. Post-Purchase Live Tracking', stroke: '#94a3b8' }),
      makeEl('wf-map', { x: 1392, y: 96, w: 328, h: 156, text: 'Courier 1.4 km away • ETA 14m' }),
      makeEl('wf-timeline', {
        x: 1392, y: 268, w: 328, h: 136,
        text: 'Order confirmed • 10:04 AM\nPacked at fulfillment hub\nOut for express delivery',
      }),
      makeEl('wf-modal', {
        x: 1392, y: 420, w: 328, h: 196,
        text: 'Unlock $20 Referral Credit\nShare your personal invite link with a friend.\nMaybe Later | Copy Link',
      }),
      makeStamp('gift', 1682, 404, 58, 12),
      makeStamp('party', 1680, 50, 62, -10),

      // Conversion Research & Notes Below
      makeEl('note-quote', {
        x: 40, y: 680, w: 332, h: 134, fill: '#f3e8ff',
        text: 'Adding items on my phone and checking out on my laptop with Apple Pay felt effortless.\n— Shopper Interview #9',
      }),
      makeEl('note-decision', {
        x: 404, y: 680, w: 360, h: 134, fill: '#10b981',
        text: 'DECISION: AUTO-APPLY PROMOS\nAutomatically apply best eligible promo code (SAVE10) to reduce cart abandonment.',
      }),
      makeEl('note-feedback', {
        x: 796, y: 680, w: 344, h: 134, fill: '#3b82f6',
        text: 'Rohan (Growth PM)\nKeep the referral modal non-blocking on the tracking screen so users see ETA first.',
      }),
      makeEl('pin', { x: 984, y: 156, w: 30, h: 30, pinNumber: 1, fill: '#059669', text: 'Support Apple Pay, Google Pay & Link 1-click' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 10. USER JOURNEY WAR ROOM (4-Stage Swimlanes + Sticky Variants + Matrix)
  // ──────────────────────────────────────────────────────────────────────────
  return [
    makeEl('text', {
      x: 40, y: 8, w: 620, h: 36,
      text: 'Customer Onboarding — User Journey War Room & Opportunity Map',
      stroke: '#334155', fontSize: 22, fontWeight: 'bold',
    }),
    makeStamp('target', 668, 0, 56, -8),

    // 4-Column Vertical Swimlane
    makeEl('swimlane', {
      x: 40, y: 66, w: 1000, h: 356, swimlaneOrientation: 'vertical',
      text: '1. Discovery\n2. Sign Up\n3. First Value\n4. Retention', stroke: '#94a3b8',
    }),

    // Row 1 Stickies (Positive / Action moments)
    makeEl('sticky', {
      x: 62, y: 120, w: 204, h: 122, fill: '#fef08a', stickyVariant: 'classic',
      text: 'Finds template gallery from search; previews live dark mode.',
    }),
    makeEl('sticky', {
      x: 312, y: 120, w: 204, h: 122, fill: '#bae6fd', stickyVariant: 'taped',
      text: 'Signs up with Google SSO in under 15 seconds.',
    }),
    makeEl('sticky', {
      x: 562, y: 120, w: 204, h: 122, fill: '#bbf7d0', stickyVariant: 'pinned',
      text: 'Drops Mobile Flow starter & edits labels inline.',
    }),
    makeEl('sticky', {
      x: 812, y: 120, w: 204, h: 122, fill: '#e9d5ff', stickyVariant: 'minimal',
      text: 'Returns weekly for sprint critiques & design handoff.',
    }),

    // Row 2 Stickies (Friction / Ideas)
    makeEl('sticky', {
      x: 62, y: 266, w: 204, h: 128, fill: '#fecaca', stickyVariant: 'outline',
      text: 'Friction: Unsure how many boards are included in free tier.',
    }),
    makeEl('sticky', {
      x: 312, y: 266, w: 204, h: 128, fill: '#fed7aa', stickyVariant: 'lined',
      text: 'Friction: Email verification link can land in Promotions tab.',
    }),
    makeEl('sticky', {
      x: 562, y: 266, w: 204, h: 128, fill: '#fef08a', stickyVariant: 'classic',
      text: 'Aha Moment: Switching all 85+ components to Warm Ink style!',
    }),
    makeEl('sticky', {
      x: 812, y: 266, w: 204, h: 128, fill: '#bbf7d0', stickyVariant: 'taped',
      text: 'Expansion: Exports crisp SVG straight into Jira tickets.',
    }),

    // Stickers on Journey Swimlane
    makeStamp('bug', 236, 250, 48, -10),
    makeStamp('idea', 734, 248, 52, 8),
    makeStamp('dot-vote', 740, 106, 46, -6),
    makeStamp('heart', 986, 106, 48, 10),

    // Interactive Journey Matrix Table
    makeEl('table', {
      x: 40, y: 454, w: 1000, h: 224, stroke: '#cbd5e1',
      tableData: {
        headerRow: true,
        headerCol: true,
        rows: [
          ['Dimension', '1. Discovery', '2. Sign Up', '3. First Value', '4. Retention'],
          ['User Goal', 'Evaluate speed & fit', 'Create team space', 'Build 1st realistic flow', 'Review & ship specs'],
          ['Emotion', 'Curious (7/10)', 'Impatient (6/10)', 'Delighted (9/10)', 'Confident (9/10)'],
          ['Pain Point', 'Unclear plan limits', 'OTP / email lag', 'Blank canvas anxiety', 'Exporting to tickets'],
          ['Opportunity', 'Live interactive demo', '1-click Passkey/SSO', '10 rich starter flows', '1-click SVG/PNG handoff'],
        ],
      },
    }),

    // Right-Side Research & Action Column
    makeEl('note-quote', {
      x: 1084, y: 66, w: 320, h: 158, fill: '#f3e8ff',
      text: 'Starting from a realistic 5-screen mobile flow saved our PM team half a day of setup.\n— Head of Product, FinTech Beta',
    }),
    makeEl('note-decision', {
      x: 1084, y: 248, w: 320, h: 146, fill: '#10b981',
      text: 'NORTH STAR METRIC\nPercentage of new workspaces that customize & export a starter flow within 5 minutes.',
    }),
    makeEl('note-checklist', {
      x: 1084, y: 418, w: 320, h: 162, fill: '#fef9c3',
      text: 'Q1 Activation Experiments\n[x] Visual starter flow picker\n[x] Inline double-click editing\n[ ] Guided 3-step tooltip tour\n[ ] Shareable read-only links',
    }),
    makeEl('callout', {
      x: 1084, y: 602, w: 320, h: 86,
      fill: '#e0e7ff', stroke: '#4f46e5', strokeStyle: 'dashed',
      text: 'Use stickers (dot-vote, bug, idea) during live team workshops!',
    }),
    makeEl('pin', { x: 540, y: 440, w: 30, h: 30, pinNumber: 1, fill: '#4f46e5', text: 'Biggest activation lever: Stage 3 First Value' }),
  ];
}
