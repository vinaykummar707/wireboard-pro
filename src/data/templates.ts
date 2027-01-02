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

export type StarterFlowCategory = 'product' | 'architecture' | 'workshop';

export const STARTER_FLOWS = [
  {
    id: 'mobile',
    category: 'product' as StarterFlowCategory,
    title: 'Mobile FinTech Flow',
    description: '5 iOS & Android screens, decision tree, stickers & specs',
    command: 'Mobile FinTech App Flow',
  },
  {
    id: 'tablet',
    category: 'product' as StarterFlowCategory,
    title: 'Tablet Studio & Ops',
    description: 'Landscape + portrait iPad screens, kanban, field map & notes',
    command: 'Tablet Operations & Field Suite',
  },
  {
    id: 'saas-dashboard',
    category: 'product' as StarterFlowCategory,
    title: 'Desktop SaaS Suite',
    description: '3 desktop screens: analytics, Cmd+K audit & security settings',
    command: 'Desktop SaaS Multi-Screen Suite',
  },
  {
    id: 'web',
    category: 'product' as StarterFlowCategory,
    title: 'Web Growth Funnel',
    description: '3 browser pages (Landing, Pricing, Demo) & conversion flowchart',
    command: 'Web Growth Funnel & Pages',
  },
  {
    id: 'ecosystem',
    category: 'product' as StarterFlowCategory,
    title: 'Cross-Device Sync',
    description: 'Laptop, tablet, iOS, Android & watch synced via CRDT hub',
    command: 'Cross-Device Sync Ecosystem',
  },
  {
    id: 'aws-cloud-arch',
    category: 'architecture' as StarterFlowCategory,
    title: 'AWS Multi-Region Cloud',
    description: 'CloudFront WAF, Active EKS + Aurora, SQS & EU DR failover',
    command: 'AWS Multi-Region Cloud Architecture',
  },
  {
    id: 'microservices-mesh',
    category: 'architecture' as StarterFlowCategory,
    title: 'Microservices & Event Mesh',
    description: 'API Gateway, gRPC domain services, Kafka bus & OpenTelemetry',
    command: 'Microservices & Event Mesh Architecture',
  },
  {
    id: 'cicd-devsecops',
    category: 'architecture' as StarterFlowCategory,
    title: 'CI/CD & DevSecOps Pipeline',
    description: 'Git PR, SAST/SBOM gates, ArgoCD staging & Canary Prod rollout',
    command: 'CI/CD & DevSecOps Pipeline',
  },
  {
    id: 'ai-rag-platform',
    category: 'architecture' as StarterFlowCategory,
    title: 'Enterprise AI / RAG Platform',
    description: 'Doc ingestion, Vector DB, hybrid reranker, guardrails & LLM eval',
    command: 'Enterprise AI & RAG Platform',
  },
  {
    id: 'c4-container',
    category: 'architecture' as StarterFlowCategory,
    title: 'C4 Container Architecture',
    description: 'Industry-standard C4 system boundary, containers & external APIs',
    command: 'C4 Container Model Architecture',
  },
  {
    id: 'data-lakehouse',
    category: 'architecture' as StarterFlowCategory,
    title: 'Modern Data Lakehouse',
    description: 'Medallion Bronze/Silver/Gold, Kafka CDC, dbt, Warehouse & BI',
    command: 'Modern Data Lakehouse Architecture',
  },
  {
    id: 'zero-trust-security',
    category: 'architecture' as StarterFlowCategory,
    title: 'Zero-Trust Security Blueprint',
    description: 'IdP MFA, device posture, ZTNA proxy, mTLS mesh & SIEM SOC',
    command: 'Zero-Trust Enterprise Security Blueprint',
  },
  {
    id: 'erd-database',
    category: 'architecture' as StarterFlowCategory,
    title: 'Enterprise ERD & Schema',
    description: 'Multi-tenant SaaS schema: Orgs, Users, Billing, Invoices & Audit',
    command: 'Enterprise ERD & Database Schema',
  },
  {
    id: 'system-flowchart',
    category: 'architecture' as StarterFlowCategory,
    title: 'Payment System Flowchart',
    description: '3-tier swimlane architecture, gateways, queues & API specs',
    command: 'System Architecture Flowchart',
  },
  {
    id: 'auth-flow',
    category: 'product' as StarterFlowCategory,
    title: 'Auth, SSO & 2FA Flow',
    description: '4 auth screens, SAML 2.0 decision tree, JWT payload & checklist',
    command: 'Authentication, SSO & 2FA Flow',
  },
  {
    id: 'ecommerce-checkout',
    category: 'product' as StarterFlowCategory,
    title: 'Omnichannel Checkout',
    description: 'Mobile discovery to desktop checkout & live courier tracking',
    command: 'Omnichannel E-Commerce Checkout',
  },
  {
    id: 'mindmap-brainstorm',
    category: 'workshop' as StarterFlowCategory,
    title: 'Mind Map & Brainstorm',
    description: 'Radial product mind map, sticky clusters, votes & sprint lanes',
    command: 'Product Mind Map & Brainstorm',
  },
  {
    id: 'user-journey',
    category: 'workshop' as StarterFlowCategory,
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
  // 11. AWS MULTI-REGION CLOUD ARCHITECTURE
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'aws-cloud-arch') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'AWS Multi-Region Cloud — Active/Passive EKS, Aurora Global & DR Failover',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('approved', 772, 2, 58, -6),

      // Edge & DNS Tier
      makeEl('ellipse', { x: 40, y: 120, w: 150, h: 74, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Global Users\nWeb & Mobile' }),
      makeEl('arrow', { x: 194, y: 157, x2: 254, y2: 157, stroke: '#0284c7', strokeWidth: 2.2, text: 'DNS' }),
      makeEl('hexagon', { x: 258, y: 118, w: 176, h: 78, fill: '#fef3c7', stroke: '#d97706', fontWeight: 'bold', text: 'Route 53 + WAF\nHealth Checks' }),
      makeEl('arrow', { x: 438, y: 157, x2: 500, y2: 157, stroke: '#4f46e5', strokeWidth: 2.2, text: 'Edge TLS' }),
      makeEl('parallelogram', { x: 504, y: 120, w: 186, h: 74, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'CloudFront CDN\nEdge Caching' }),

      // Primary Region Frame (us-east-1)
      makeEl('frame', { x: 40, y: 248, w: 760, h: 430, stroke: '#0284c7', strokeStyle: 'dashed', text: 'Primary Region · us-east-1 (Active VPC 10.0.0.0/16)' }),
      makeEl('rect', { x: 64, y: 292, w: 158, h: 74, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Application LB\nMulti-AZ Ingress' }),
      makeEl('hexagon', { x: 274, y: 288, w: 198, h: 82, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Amazon EKS Cluster\nApp Services (3 AZ)' }),
      makeEl('rect', { x: 530, y: 292, w: 238, h: 74, fill: '#fee2e2', stroke: '#dc2626', fontWeight: 'bold', text: 'ElastiCache Redis\nSession & Hot Cache' }),
      makeEl('parallelogram', { x: 64, y: 430, w: 180, h: 72, fill: '#fef9c3', stroke: '#ca8a04', fontWeight: 'bold', text: 'Amazon SQS + SNS\nAsync Job Queue' }),
      makeEl('hexagon', { x: 290, y: 426, w: 182, h: 80, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'AWS Lambda\nEvent Workers' }),
      makeEl('rect', { x: 530, y: 428, w: 238, h: 76, fill: '#dcfce7', stroke: '#059669', fontWeight: 'bold', text: 'Aurora PostgreSQL\nPrimary Writer (Multi-AZ)' }),
      makeEl('rect', { x: 530, y: 556, w: 238, h: 76, fill: '#f1f5f9', stroke: '#475569', fontWeight: 'bold', text: 'Amazon S3 Bucket\nAssets & Encrypted Backups' }),

      // Primary Region Connectors
      makeEl('arrow', { x: 597, y: 198, x2: 143, y2: 288, stroke: '#4f46e5', strokeWidth: 2.2, connectorStyle: 'elbow', text: 'Primary Route' }),
      makeEl('arrow', { x: 226, y: 329, x2: 270, y2: 329, stroke: '#334155', strokeWidth: 2 }),
      makeEl('arrow', { x: 476, y: 329, x2: 526, y2: 329, stroke: '#dc2626', strokeWidth: 2, strokeStyle: 'dashed', text: '<2ms' }),
      makeEl('arrow', { x: 373, y: 374, x2: 648, y2: 424, stroke: '#059669', strokeWidth: 2, connectorStyle: 'curved', text: 'SQL/TLS' }),
      makeEl('arrow', { x: 310, y: 374, x2: 154, y2: 426, stroke: '#ca8a04', strokeWidth: 2, connectorStyle: 'curved', text: 'Enqueue' }),
      makeEl('arrow', { x: 248, y: 466, x2: 286, y2: 466, stroke: '#9333ea', strokeWidth: 2 }),
      makeEl('arrow', { x: 381, y: 510, x2: 526, y2: 594, stroke: '#475569', strokeWidth: 2, connectorStyle: 'curved', text: 'PutObject' }),

      // DR Region Frame (eu-west-1)
      makeEl('frame', { x: 870, y: 248, w: 410, h: 430, stroke: '#64748b', strokeStyle: 'dashed', text: 'DR Region · eu-west-1 (Warm Standby)' }),
      makeEl('hexagon', { x: 912, y: 292, w: 326, h: 80, fill: '#eef2ff', stroke: '#6366f1', text: 'Standby EKS Cluster\nMin 2 Pods · Scales on Failover' }),
      makeEl('rect', { x: 912, y: 428, w: 326, h: 76, fill: '#dcfce7', stroke: '#059669', text: 'Aurora Global Read Replica\nAsync Replication (< 1s lag)' }),
      makeEl('rect', { x: 912, y: 556, w: 326, h: 76, fill: '#f1f5f9', stroke: '#475569', text: 'S3 Cross-Region Replica\nVersioned + KMS Encrypted' }),

      // Cross-Region Replication Arrows
      makeEl('arrow', { x: 772, y: 466, x2: 908, y2: 466, stroke: '#059669', strokeWidth: 2.4, strokeStyle: 'dashed', text: 'Global DB Sync' }),
      makeEl('arrow', { x: 772, y: 594, x2: 908, y2: 594, stroke: '#475569', strokeWidth: 2.2, strokeStyle: 'dashed', text: 'CRR' }),
      makeEl('arrow', { x: 694, y: 157, x2: 1075, y2: 244, stroke: '#d97706', strokeWidth: 2.2, strokeStyle: 'dotted', connectorStyle: 'elbow', text: 'Failover (< 60s)' }),

      // Governance, SLA Table & IaC Snippet
      makeEl('table', {
        x: 40, y: 710, w: 620, h: 176, stroke: '#cbd5e1',
        tableData: {
          headerRow: true,
          headerCol: true,
          rows: [
            ['Resilience Tier', 'Target SLA', 'RPO', 'RTO', 'Failover Mode'],
            ['Edge / CDN', '99.99%', '0 s', '< 10 s', 'Automatic DNS'],
            ['Compute (EKS)', '99.95%', '0 s', '< 60 s', 'Warm Standby'],
            ['Aurora Global', '99.99%', '< 1 s', '< 60 s', 'Managed Promote'],
          ],
        },
      }),
      makeEl('code-block', {
        x: 692, y: 710, w: 300, h: 176, fill: '#0f172a', codeLang: 'YAML',
        text: 'region_primary: us-east-1\nregion_dr: eu-west-1\naurora_global: true\nfailover_rto_sec: 60\nwaf_managed_rules: owasp',
      }),
      makeEl('note-decision', {
        x: 1020, y: 710, w: 260, h: 176, fill: '#10b981',
        text: 'DECISION: WARM STANDBY\nCut DR hosting cost by 58% vs active-active while meeting <60s RTO SLA.',
      }),
      makeEl('pin', { x: 752, y: 416, w: 30, h: 30, pinNumber: 1, fill: '#059669', text: 'Quarterly failover game-day verified' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 12. MICROSERVICES & EVENT MESH ARCHITECTURE
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'microservices-mesh') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'Enterprise Microservices & Event Mesh — gRPC, Kafka Saga & Telemetry',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('lightning', 772, 2, 56, -8),

      makeEl('swimlane', {
        x: 40, y: 66, w: 1220, h: 630, swimlaneOrientation: 'horizontal',
        text: 'Ingress & BFF\nDomain Services\nEvent Mesh & Data', stroke: '#94a3b8',
      }),

      // Tier 1: Ingress & BFF
      makeEl('rect', { x: 220, y: 112, w: 176, h: 78, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Web & Mobile BFF\nGraphQL Federation' }),
      makeEl('hexagon', { x: 486, y: 110, w: 210, h: 82, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Kong / Envoy Gateway\nAuthN · Rate Limit · mTLS' }),
      makeEl('rect', { x: 790, y: 112, w: 190, h: 78, fill: '#fef3c7', stroke: '#d97706', text: 'IdP / OAuth2\nJWKS Token Issuer' }),
      makeEl('arrow', { x: 400, y: 151, x2: 482, y2: 151, stroke: '#334155', strokeWidth: 2.2, text: 'HTTPS' }),
      makeEl('arrow', { x: 700, y: 151, x2: 786, y2: 151, stroke: '#d97706', strokeWidth: 2, strokeStyle: 'dashed', text: 'Verify JWT' }),

      // Tier 2: Domain Services
      makeEl('hexagon', { x: 220, y: 318, w: 186, h: 84, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Order Service\nSaga Orchestrator' }),
      makeEl('hexagon', { x: 468, y: 318, w: 186, h: 84, fill: '#dcfce7', stroke: '#059669', fontWeight: 'bold', text: 'Inventory Service\nStock Reservation' }),
      makeEl('hexagon', { x: 716, y: 318, w: 186, h: 84, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'Billing Service\nStripe / Ledger' }),
      makeEl('hexagon', { x: 964, y: 318, w: 186, h: 84, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Notification Svc\nEmail · Push · SMS' }),
      makeEl('arrow', { x: 590, y: 196, x2: 313, y2: 314, stroke: '#4f46e5', strokeWidth: 2.2, connectorStyle: 'curved', text: 'gRPC' }),
      makeEl('arrow', { x: 410, y: 360, x2: 464, y2: 360, stroke: '#059669', strokeWidth: 2, text: 'Reserve' }),
      makeEl('arrow', { x: 658, y: 360, x2: 712, y2: 360, stroke: '#9333ea', strokeWidth: 2, text: 'Charge' }),

      // Tier 3: Event Mesh & Data
      makeEl('rect', { x: 220, y: 534, w: 186, h: 78, fill: '#f1f5f9', stroke: '#475569', text: 'Orders DB\nPostgres + Outbox' }),
      makeEl('parallelogram', { x: 472, y: 534, w: 280, h: 78, fill: '#fef9c3', stroke: '#ca8a04', fontWeight: 'bold', text: 'Apache Kafka Event Mesh\norders.created · payment.ok' }),
      makeEl('rect', { x: 810, y: 534, w: 170, h: 78, fill: '#fee2e2', stroke: '#dc2626', text: 'Dead Letter Queue\nAuto-Replay Alert' }),
      makeEl('rect', { x: 1020, y: 534, w: 196, h: 78, fill: '#f3e8ff', stroke: '#9333ea', text: 'OpenTelemetry Hub\nGrafana · Tempo · Loki' }),
      makeEl('arrow', { x: 313, y: 406, x2: 313, y2: 530, stroke: '#475569', strokeWidth: 2 }),
      makeEl('arrow', { x: 560, y: 406, x2: 560, y2: 530, stroke: '#ca8a04', strokeWidth: 2, strokeStyle: 'dashed', arrowHead: 'double' }),
      makeEl('arrow', { x: 809, y: 406, x2: 680, y2: 530, stroke: '#ca8a04', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 756, y: 573, x2: 806, y2: 573, stroke: '#dc2626', strokeWidth: 2, text: 'Poison' }),
      makeEl('arrow', { x: 720, y: 530, x2: 1056, y2: 406, stroke: '#0284c7', strokeWidth: 2.2, connectorStyle: 'curved', text: 'Event Fan-out' }),

      // Right-Side Specs
      makeEl('code-block', {
        x: 1296, y: 66, w: 316, h: 194, fill: '#0f172a', codeLang: 'JSON',
        text: '// CloudEvents v1.0\n{\n  "type": "order.confirmed",\n  "source": "/svc/orders",\n  "traceId": "4bf92f3577b3",\n  "idempotency": "ord_7821"\n}',
      }),
      makeEl('note-decision', {
        x: 1296, y: 284, w: 316, h: 138, fill: '#10b981',
        text: 'DECISION: DB-PER-SERVICE\nZero cross-service SQL joins; communicate exclusively via gRPC or versioned Kafka events.',
      }),
      makeEl('note-checklist', {
        x: 1296, y: 446, w: 316, h: 162, fill: '#fef9c3',
        text: 'Production Readiness\n[x] mTLS via Istio mesh\n[x] Schema Registry Avro\n[x] Circuit breakers tuned\n[ ] Chaos latency injection',
      }),
      makeEl('pin', { x: 684, y: 522, w: 30, h: 30, pinNumber: 1, fill: '#ca8a04', text: '3-broker Kafka cluster with RF=3' }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 13. CI/CD & DEVSECOPS PIPELINE
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'cicd-devsecops') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'Enterprise CI/CD & DevSecOps — PR Gates, SBOM, GitOps & Canary Prod',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('rocket', 770, 0, 56, -6),

      // Horizontal Pipeline Stages
      makeEl('ellipse', { x: 40, y: 122, w: 148, h: 76, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Git PR Push\nFeature Branch' }),
      makeEl('arrow', { x: 192, y: 160, x2: 248, y2: 160, stroke: '#334155', strokeWidth: 2.2 }),
      makeEl('rect', { x: 252, y: 118, w: 184, h: 84, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'CI Build & Test\nLint · Unit · Coverage' }),
      makeEl('arrow', { x: 440, y: 160, x2: 496, y2: 160, stroke: '#334155', strokeWidth: 2.2 }),
      makeEl('hexagon', { x: 500, y: 116, w: 194, h: 88, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'DevSecOps Scan\nSAST · Trivy · SBOM' }),
      makeEl('arrow', { x: 698, y: 160, x2: 754, y2: 160, stroke: '#9333ea', strokeWidth: 2.2 }),
      makeEl('diamond', { x: 758, y: 108, w: 148, h: 104, fill: '#fef3c7', stroke: '#d97706', text: '0 Critical\nCVEs?' }),

      // Security Fail Branch
      makeEl('arrow', { x: 832, y: 216, x2: 832, y2: 288, stroke: '#dc2626', strokeWidth: 2.2, text: 'Block PR' }),
      makeEl('rect', { x: 734, y: 292, w: 196, h: 72, fill: '#fee2e2', stroke: '#dc2626', fontWeight: 'bold', text: 'Fail Build & Notify\nSlack #sec-alerts' }),

      // Pass Branch -> Registry -> Staging -> Prod Canary
      makeEl('arrow', { x: 910, y: 160, x2: 970, y2: 160, stroke: '#10b981', strokeWidth: 2.2, text: 'Sign (Cosign)' }),
      makeEl('parallelogram', { x: 974, y: 120, w: 186, h: 80, fill: '#dcfce7', stroke: '#059669', fontWeight: 'bold', text: 'OCI Registry\nSigned Image' }),
      makeEl('arrow', { x: 1164, y: 160, x2: 1222, y2: 160, stroke: '#059669', strokeWidth: 2.2, text: 'ArgoCD' }),
      makeEl('rect', { x: 1226, y: 118, w: 186, h: 84, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Staging Env\nE2E + Load Test' }),

      // Canary Rollout Row
      makeEl('arrow', { x: 1319, y: 206, x2: 1319, y2: 288, stroke: '#4f46e5', strokeWidth: 2.2, text: 'Promote' }),
      makeEl('frame', { x: 1020, y: 292, w: 460, h: 210, stroke: '#10b981', strokeStyle: 'dashed', text: 'Production Progressive Delivery (Argo Rollouts)' }),
      makeEl('rect', { x: 1044, y: 336, w: 124, h: 68, fill: '#fef9c3', stroke: '#ca8a04', fontWeight: 'bold', text: 'Canary 10%\n5m Soak' }),
      makeEl('arrow', { x: 1172, y: 370, x2: 1202, y2: 370, stroke: '#10b981', strokeWidth: 2 }),
      makeEl('diamond', { x: 1204, y: 326, w: 108, h: 88, fill: '#fef3c7', stroke: '#d97706', text: 'SLO\nGreen?' }),
      makeEl('arrow', { x: 1316, y: 370, x2: 1344, y2: 370, stroke: '#10b981', strokeWidth: 2 }),
      makeEl('rect', { x: 1348, y: 336, w: 112, h: 68, fill: '#dcfce7', stroke: '#16a34a', fontWeight: 'bold', text: 'Prod 100%\nVerified' }),
      makeEl('rect', { x: 1172, y: 432, w: 174, h: 52, fill: '#fee2e2', stroke: '#dc2626', text: 'Instant Auto-Rollback' }),
      makeEl('arrow', { x: 1258, y: 416, x2: 1258, y2: 430, stroke: '#dc2626', strokeWidth: 2 }),

      // DORA Metrics + YAML Pipeline Spec
      makeEl('table', {
        x: 40, y: 318, w: 620, h: 184, stroke: '#cbd5e1',
        tableData: {
          headerRow: true,
          headerCol: true,
          rows: [
            ['DORA Metric', 'Current', 'Elite Target', 'Status'],
            ['Deploy Frequency', '14 / week', 'On-demand', 'Elite'],
            ['Lead Time for Changes', '38 min', '< 1 hour', 'Elite'],
            ['Change Failure Rate', '2.1%', '< 5%', 'Healthy'],
            ['Mean Time to Recover', '4 min', '< 15 min', 'Auto-Rollback'],
          ],
        },
      }),
      makeEl('code-block', {
        x: 40, y: 534, w: 380, h: 158, fill: '#0f172a', codeLang: 'YAML',
        text: 'steps:\n  - run: npm test -- --coverage\n  - uses: aquasecurity/trivy-action@0.24\n  - run: cosign sign $IMAGE_DIGEST\n  - run: argocd app sync prod-canary',
      }),
      makeEl('note-decision', {
        x: 450, y: 534, w: 320, h: 146, fill: '#10b981',
        text: 'DECISION: SIGNED ARTIFACTS\nEnforce Cosign admission policy in EKS so unsigned containers can never deploy to Prod.',
      }),
      makeStamp('checkmark', 1412, 274, 56, 10),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 14. ENTERPRISE AI / RAG PLATFORM ARCHITECTURE
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'ai-rag-platform') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'Enterprise AI / RAG Platform — Ingestion, Hybrid Retrieval & Guardrails',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('idea', 768, 0, 56, -8),

      // Lane 1: Offline Ingestion Pipeline
      makeEl('frame', { x: 40, y: 68, w: 1220, h: 210, stroke: '#0284c7', strokeStyle: 'dashed', text: '1. Offline Knowledge Ingestion & Indexing Pipeline' }),
      makeEl('parallelogram', { x: 68, y: 126, w: 184, h: 80, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Enterprise Sources\nDrive · Confluence · DB' }),
      makeEl('arrow', { x: 256, y: 166, x2: 316, y2: 166, stroke: '#334155', strokeWidth: 2 }),
      makeEl('rect', { x: 320, y: 124, w: 204, h: 84, fill: '#fef3c7', stroke: '#d97706', fontWeight: 'bold', text: 'Parser & PII Redactor\nSemantic Chunking (512t)' }),
      makeEl('arrow', { x: 528, y: 166, x2: 588, y2: 166, stroke: '#334155', strokeWidth: 2 }),
      makeEl('hexagon', { x: 592, y: 122, w: 196, h: 88, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'Embedding Model\nDense + BM25 Sparse' }),
      makeEl('arrow', { x: 792, y: 166, x2: 852, y2: 166, stroke: '#059669', strokeWidth: 2, text: 'Upsert' }),
      makeEl('rect', { x: 856, y: 122, w: 214, h: 88, fill: '#dcfce7', stroke: '#059669', fontWeight: 'bold', text: 'Vector + Hybrid Store\npgvector / Pinecone + ACLs' }),
      makeEl('note-checklist', { x: 1094, y: 106, w: 148, h: 122, fill: '#fef9c3', text: 'ACL Sync\n[x] Org tenant ID\n[x] Doc permissions\n[x] Delta refresh' }),

      // Lane 2: Online Retrieval & Inference
      makeEl('frame', { x: 40, y: 316, w: 1220, h: 248, stroke: '#4f46e5', strokeStyle: 'dashed', text: '2. Real-Time Query, Retrieval, Guardrails & Grounded Generation' }),
      makeEl('ellipse', { x: 64, y: 396, w: 150, h: 78, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'User Prompt\n+ Session Context' }),
      makeEl('arrow', { x: 218, y: 435, x2: 274, y2: 435, stroke: '#4f46e5', strokeWidth: 2.2 }),
      makeEl('diamond', { x: 278, y: 382, w: 144, h: 106, fill: '#fee2e2', stroke: '#dc2626', text: 'Input\nGuardrail?' }),
      makeEl('arrow', { x: 426, y: 435, x2: 484, y2: 435, stroke: '#10b981', strokeWidth: 2.2, text: 'Safe' }),
      makeEl('hexagon', { x: 488, y: 392, w: 196, h: 86, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Hybrid Retriever\nTop-20 -> Rerank Top-5' }),
      makeEl('arrow', { x: 962, y: 214, x2: 586, y2: 388, stroke: '#059669', strokeWidth: 2.2, strokeStyle: 'dashed', connectorStyle: 'curved', text: 'ACL-Filtered Chunks' }),
      makeEl('arrow', { x: 688, y: 435, x2: 746, y2: 435, stroke: '#4f46e5', strokeWidth: 2.2, text: 'Context' }),
      makeEl('hexagon', { x: 750, y: 392, w: 204, h: 86, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'LLM Model Router\nGemini Pro / Flash Fallback' }),
      makeEl('arrow', { x: 958, y: 435, x2: 1016, y2: 435, stroke: '#9333ea', strokeWidth: 2.2, text: 'Stream' }),
      makeEl('rect', { x: 1020, y: 392, w: 216, h: 86, fill: '#dcfce7', stroke: '#16a34a', fontWeight: 'bold', text: 'Grounded Answer UI\nInline Citations + Feedback' }),

      // Eval & Telemetry Strip Below
      makeEl('table', {
        x: 40, y: 598, w: 580, h: 174, stroke: '#cbd5e1',
        tableData: {
          headerRow: true,
          headerCol: true,
          rows: [
            ['Eval Dimension', 'Target', 'Current', 'Gate'],
            ['Faithfulness / Grounding', '>= 0.94', '0.96', 'CI Blocking'],
            ['Context Recall@5', '>= 0.88', '0.91', 'Weekly'],
            ['Time to First Token', '< 650 ms', '480 ms', 'SLO Alert'],
          ],
        },
      }),
      makeEl('code-block', {
        x: 652, y: 598, w: 320, h: 174, fill: '#0f172a', codeLang: 'JSON',
        text: '{\n  "traceId": "rag_881a",\n  "chunks": 5,\n  "rerankMs": 64,\n  "ttftMs": 480,\n  "grounded": true\n}',
      }),
      makeEl('note-decision', {
        x: 1002, y: 598, w: 258, h: 174, fill: '#10b981',
        text: 'DECISION: HYBRID SEARCH\nCombine dense vectors + BM25 keyword search to boost exact SKU & error-code recall by +24%.',
      }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 15. C4 CONTAINER ARCHITECTURE MODEL
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'c4-container') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 680, h: 36,
        text: 'C4 Model (Level 2) — Enterprise Banking System Container Diagram',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),

      // Actors Row
      makeEl('ellipse', { x: 180, y: 68, w: 200, h: 86, fill: '#1e3a8a', stroke: '#1e40af', textColor: '#ffffff', fontWeight: 'bold', text: '[Person] Customer\nManages accounts & transfers' }),
      makeEl('ellipse', { x: 560, y: 68, w: 200, h: 86, fill: '#1e3a8a', stroke: '#1e40af', textColor: '#ffffff', fontWeight: 'bold', text: '[Person] Ops Analyst\nReviews flagged transactions' }),

      // System Boundary Frame
      makeEl('frame', { x: 40, y: 210, w: 940, h: 430, stroke: '#4f46e5', strokeStyle: 'dashed', text: 'Internet Banking Platform [Software System]' }),
      makeEl('rect', { x: 76, y: 258, w: 220, h: 96, fill: '#dbeafe', stroke: '#2563eb', fontWeight: 'bold', text: 'Web SPA [React / TS]\nServes customer UI via CDN' }),
      makeEl('rect', { x: 356, y: 258, w: 220, h: 96, fill: '#dbeafe', stroke: '#2563eb', fontWeight: 'bold', text: 'Mobile App [iOS / Android]\nNative biometric banking' }),
      makeEl('rect', { x: 640, y: 258, w: 296, h: 96, fill: '#e0e7ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Ops Portal [Next.js]\nInternal fraud review console' }),
      makeEl('rect', { x: 220, y: 424, w: 260, h: 100, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Core API [Go / gRPC]\nBusiness logic, auth & ledger' }),
      makeEl('rect', { x: 556, y: 424, w: 220, h: 100, fill: '#f1f5f9', stroke: '#475569', fontWeight: 'bold', text: 'Primary DB [PostgreSQL]\nAccounts, users & ledger rows' }),
      makeEl('parallelogram', { x: 806, y: 436, w: 150, h: 76, fill: '#fef9c3', stroke: '#ca8a04', text: 'Event Bus\n[Kafka]' }),

      // External Systems
      makeEl('rect', { x: 1044, y: 258, w: 240, h: 96, fill: '#f1f5f9', stroke: '#64748b', text: '[External] Core Mainframe\nLegacy settlement ledger' }),
      makeEl('rect', { x: 1044, y: 424, w: 240, h: 96, fill: '#f1f5f9', stroke: '#64748b', text: '[External] SendGrid / Twilio\nTransactional alerts & OTP' }),

      // C4 Protocol Arrows
      makeEl('arrow', { x: 240, y: 158, x2: 186, y2: 254, stroke: '#1e40af', strokeWidth: 2, text: 'HTTPS' }),
      makeEl('arrow', { x: 320, y: 158, x2: 450, y2: 254, stroke: '#1e40af', strokeWidth: 2, text: 'Mobile' }),
      makeEl('arrow', { x: 660, y: 158, x2: 760, y2: 254, stroke: '#1e40af', strokeWidth: 2, text: 'SSO / VPN' }),
      makeEl('arrow', { x: 186, y: 358, x2: 310, y2: 420, stroke: '#4f46e5', strokeWidth: 2, text: 'JSON/HTTPS' }),
      makeEl('arrow', { x: 466, y: 358, x2: 380, y2: 420, stroke: '#4f46e5', strokeWidth: 2, text: 'JSON/HTTPS' }),
      makeEl('arrow', { x: 788, y: 358, x2: 484, y2: 446, stroke: '#4f46e5', strokeWidth: 2, connectorStyle: 'curved', text: 'gRPC' }),
      makeEl('arrow', { x: 484, y: 474, x2: 552, y2: 474, stroke: '#475569', strokeWidth: 2, text: 'SQL/TLS' }),
      makeEl('arrow', { x: 484, y: 498, x2: 804, y2: 498, stroke: '#ca8a04', strokeWidth: 2, strokeStyle: 'dashed', connectorStyle: 'curved', text: 'Publish' }),
      makeEl('arrow', { x: 960, y: 474, x2: 1040, y2: 474, stroke: '#64748b', strokeWidth: 2, text: 'REST API' }),
      makeEl('arrow', { x: 940, y: 306, x2: 1040, y2: 306, stroke: '#64748b', strokeWidth: 2, text: 'ISO 20022' }),

      // C4 Legend
      makeEl('note-card', {
        x: 1044, y: 68, w: 240, h: 146, fill: '#fffdf7',
        text: 'C4 Diagram Key\n• Dark Blue: Human Actors\n• Blue/Indigo: Owned Containers\n• Gray: External Systems\n• Dashed Box: System Boundary',
      }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 16. MODERN DATA LAKEHOUSE (MEDALLION ARCHITECTURE)
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'data-lakehouse') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'Modern Data Lakehouse — Medallion (Bronze / Silver / Gold) & ML',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),

      makeEl('swimlane', {
        x: 40, y: 66, w: 1200, h: 480, swimlaneOrientation: 'vertical',
        text: '1. Ingestion\n2. Bronze (Raw)\n3. Silver (Curated)\n4. Gold & BI', stroke: '#94a3b8',
      }),

      // Col 1: Sources & Ingestion
      makeEl('rect', { x: 64, y: 126, w: 236, h: 78, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'App Postgres CDC\nDebezium Stream' }),
      makeEl('rect', { x: 64, y: 236, w: 236, h: 78, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Clickstream Events\nKafka / Kinesis' }),
      makeEl('rect', { x: 64, y: 346, w: 236, h: 78, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'SaaS Connectors\nFivetran (Stripe, CRM)' }),

      // Col 2: Bronze Raw
      makeEl('parallelogram', { x: 364, y: 168, w: 236, h: 96, fill: '#fed7aa', stroke: '#c2410c', fontWeight: 'bold', text: 'Bronze Delta Lake\nAppend-Only Raw Parquet' }),
      makeEl('rect', { x: 364, y: 312, w: 236, h: 86, fill: '#fef9c3', stroke: '#ca8a04', text: 'Schema Registry\nQuarantine Bad Rows' }),

      // Col 3: Silver Curated
      makeEl('hexagon', { x: 664, y: 164, w: 236, h: 100, fill: '#e2e8f0', stroke: '#475569', fontWeight: 'bold', text: 'dbt + Apache Spark\nDedup · PII Mask · Join' }),
      makeEl('rect', { x: 664, y: 312, w: 236, h: 86, fill: '#f1f5f9', stroke: '#475569', text: 'Data Quality Tests\nGreat Expectations' }),

      // Col 4: Gold & Consumption
      makeEl('rect', { x: 964, y: 126, w: 244, h: 78, fill: '#fef08a', stroke: '#b45309', fontWeight: 'bold', text: 'Gold Star Schema\nSnowflake / BigQuery' }),
      makeEl('rect', { x: 964, y: 236, w: 244, h: 78, fill: '#dcfce7', stroke: '#059669', fontWeight: 'bold', text: 'Executive BI\nLooker / Power BI' }),
      makeEl('rect', { x: 964, y: 346, w: 244, h: 78, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'ML Feature Store\nChurn & Fraud Models' }),

      // Flow Connectors
      makeEl('arrow', { x: 304, y: 165, x2: 360, y2: 205, stroke: '#c2410c', strokeWidth: 2 }),
      makeEl('arrow', { x: 304, y: 275, x2: 360, y2: 230, stroke: '#c2410c', strokeWidth: 2 }),
      makeEl('arrow', { x: 304, y: 385, x2: 360, y2: 355, stroke: '#ca8a04', strokeWidth: 2 }),
      makeEl('arrow', { x: 604, y: 216, x2: 660, y2: 216, stroke: '#475569', strokeWidth: 2.2, text: 'Airflow' }),
      makeEl('arrow', { x: 904, y: 214, x2: 960, y2: 165, stroke: '#b45309', strokeWidth: 2.2 }),
      makeEl('arrow', { x: 904, y: 214, x2: 960, y2: 275, stroke: '#059669', strokeWidth: 2.2 }),
      makeEl('arrow', { x: 904, y: 214, x2: 960, y2: 385, stroke: '#9333ea', strokeWidth: 2.2 }),

      // Governance & dbt Snippet
      makeEl('code-block', {
        x: 40, y: 576, w: 360, h: 158, fill: '#0f172a', codeLang: 'SQL',
        text: "-- models/gold/fct_daily_mrr.sql\nSELECT org_id, SUM(amount_cents)/100 AS mrr\nFROM {{ ref('slv_subscriptions') }}\nWHERE status = 'active' GROUP BY 1;",
      }),
      makeEl('table', {
        x: 432, y: 576, w: 500, h: 158, stroke: '#cbd5e1',
        tableData: {
          headerRow: true,
          headerCol: true,
          rows: [
            ['Layer', 'Freshness SLA', 'Retention', 'Format'],
            ['Bronze', '< 5 min', '7 years', 'Delta / Iceberg'],
            ['Silver', '15 min', '3 years', 'Cleaned Parquet'],
            ['Gold', '1 hour', '2 years', 'Aggregated Tables'],
          ],
        },
      }),
      makeEl('note-decision', {
        x: 964, y: 576, w: 276, h: 158, fill: '#10b981',
        text: 'DECISION: OPEN TABLE FORMAT\nStandardize on Apache Iceberg so Spark, Trino & BigQuery share one zero-copy storage layer.',
      }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 17. ZERO-TRUST ENTERPRISE SECURITY BLUEPRINT
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'zero-trust-security') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'Zero-Trust Security Architecture — Identity, ZTNA, mTLS & SIEM SOC',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),
      makeStamp('lock', 768, 2, 56, -8),

      // Untrusted Edge
      makeEl('frame', { x: 40, y: 74, w: 260, h: 420, stroke: '#dc2626', strokeStyle: 'dashed', text: 'Untrusted Perimeter' }),
      makeEl('ellipse', { x: 74, y: 126, w: 192, h: 78, fill: '#fee2e2', stroke: '#dc2626', fontWeight: 'bold', text: 'Remote Workforce\nFIDO2 Hardware Key' }),
      makeEl('rect', { x: 74, y: 244, w: 192, h: 78, fill: '#fef3c7', stroke: '#d97706', fontWeight: 'bold', text: 'Managed Device\nMDM + EDR Agent' }),
      makeEl('rect', { x: 74, y: 362, w: 192, h: 78, fill: '#f1f5f9', stroke: '#64748b', text: 'B2B API Partner\nShort-Lived mTLS Cert' }),

      // Policy Decision & Enforcement Point
      makeEl('frame', { x: 368, y: 74, w: 340, h: 420, stroke: '#4f46e5', strokeStyle: 'dashed', text: 'Policy Engine & ZTNA Edge' }),
      makeEl('diamond', { x: 454, y: 124, w: 168, h: 108, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Identity +\nDevice Trust?' }),
      makeEl('hexagon', { x: 428, y: 278, w: 220, h: 86, fill: '#dcfce7', stroke: '#059669', fontWeight: 'bold', text: 'ZTNA Identity Proxy\nPer-Request AuthZ' }),
      makeEl('rect', { x: 428, y: 396, w: 220, h: 66, fill: '#fee2e2', stroke: '#dc2626', text: 'Deny & Step-Up MFA\nLog Anomaly Event' }),

      // Micro-Segmented Protected Resources
      makeEl('frame', { x: 776, y: 74, w: 480, h: 420, stroke: '#059669', strokeStyle: 'dashed', text: 'Micro-Segmented Internal Zones (mTLS Only)' }),
      makeEl('rect', { x: 806, y: 126, w: 200, h: 84, fill: '#e0f2fe', stroke: '#0284c7', fontWeight: 'bold', text: 'Internal SaaS Apps\nJust-in-Time RBAC' }),
      makeEl('rect', { x: 1030, y: 126, w: 200, h: 84, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'Prod K8s Mesh\nSPIFFE / Istio mTLS' }),
      makeEl('rect', { x: 806, y: 252, w: 200, h: 84, fill: '#fef9c3', stroke: '#ca8a04', fontWeight: 'bold', text: 'HashiCorp Vault\nDynamic DB Secrets' }),
      makeEl('rect', { x: 1030, y: 252, w: 200, h: 84, fill: '#f3e8ff', stroke: '#9333ea', fontWeight: 'bold', text: 'SIEM & SOC Engine\nReal-Time Detection' }),
      makeEl('wf-alert', { x: 806, y: 374, w: 424, h: 84, text: 'info: Never Trust, Always Verify\nEvery service-to-service call requires mutual TLS and a 15-minute scoped token.' }),

      // Arrows
      makeEl('arrow', { x: 270, y: 165, x2: 450, y2: 178, stroke: '#4f46e5', strokeWidth: 2.2 }),
      makeEl('arrow', { x: 270, y: 283, x2: 450, y2: 196, stroke: '#d97706', strokeWidth: 2 }),
      makeEl('arrow', { x: 538, y: 236, x2: 538, y2: 274, stroke: '#059669', strokeWidth: 2.2, text: 'Allow' }),
      makeEl('arrow', { x: 652, y: 321, x2: 802, y2: 174, stroke: '#0284c7', strokeWidth: 2.2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 652, y: 321, x2: 802, y2: 294, stroke: '#ca8a04', strokeWidth: 2.2 }),
      makeEl('arrow', { x: 652, y: 428, x2: 1026, y2: 310, stroke: '#9333ea', strokeWidth: 2, strokeStyle: 'dashed', connectorStyle: 'curved', text: 'Audit Stream' }),

      // Checklist & Policy
      makeEl('note-checklist', {
        x: 40, y: 526, w: 340, h: 166, fill: '#fef9c3',
        text: 'Zero-Trust Controls (NIST 800-207)\n[x] Phishing-resistant WebAuthn MFA\n[x] Device posture required for Prod\n[x] Short-lived JIT SSH / DB creds\n[ ] Automated SIEM containment playbook',
      }),
      makeEl('code-block', {
        x: 410, y: 526, w: 380, h: 166, fill: '#0f172a', codeLang: 'JSON',
        text: '{\n  "policy": "prod-db-access",\n  "requireMfa": "fido2",\n  "deviceManaged": true,\n  "maxSessionTtl": "15m"\n}',
      }),
    ];
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 18. ENTERPRISE ERD & MULTI-TENANT SAAS SCHEMA
  // ──────────────────────────────────────────────────────────────────────────
  if (name === 'erd-database') {
    return [
      makeEl('text', {
        x: 40, y: 8, w: 720, h: 36,
        text: 'Enterprise SaaS ERD — Multi-Tenant Orgs, RBAC, Billing & Audit Schema',
        stroke: '#334155', fontSize: 22, fontWeight: 'bold',
      }),

      // Table 1: organizations
      makeEl('table', {
        x: 40, y: 74, w: 310, h: 190, stroke: '#4f46e5',
        tableData: {
          headerRow: true,
          rows: [
            ['organizations', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['slug', 'text', 'UQ'],
            ['plan_tier', 'enum', 'IDX'],
            ['created_at', 'timestamptz', ''],
          ],
        },
      }),
      // Table 2: memberships
      makeEl('table', {
        x: 430, y: 74, w: 310, h: 190, stroke: '#0284c7',
        tableData: {
          headerRow: true,
          rows: [
            ['memberships', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['org_id', 'uuid', 'FK'],
            ['user_id', 'uuid', 'FK'],
            ['role', 'text', 'IDX'],
          ],
        },
      }),
      // Table 3: users
      makeEl('table', {
        x: 820, y: 74, w: 310, h: 190, stroke: '#059669',
        tableData: {
          headerRow: true,
          rows: [
            ['users', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['email', 'citext', 'UQ'],
            ['sso_sub', 'text', 'IDX'],
            ['mfa_enabled', 'boolean', ''],
          ],
        },
      }),
      // Table 4: subscriptions
      makeEl('table', {
        x: 40, y: 344, w: 310, h: 190, stroke: '#d97706',
        tableData: {
          headerRow: true,
          rows: [
            ['subscriptions', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['org_id', 'uuid', 'FK'],
            ['stripe_sub_id', 'text', 'UQ'],
            ['status', 'enum', 'IDX'],
          ],
        },
      }),
      // Table 5: invoices
      makeEl('table', {
        x: 430, y: 344, w: 310, h: 190, stroke: '#9333ea',
        tableData: {
          headerRow: true,
          rows: [
            ['invoices', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['sub_id', 'uuid', 'FK'],
            ['amount_cents', 'bigint', ''],
            ['paid_at', 'timestamptz', 'IDX'],
          ],
        },
      }),
      // Table 6: audit_events
      makeEl('table', {
        x: 820, y: 344, w: 310, h: 190, stroke: '#475569',
        tableData: {
          headerRow: true,
          rows: [
            ['audit_events', 'Type', 'Key'],
            ['id', 'bigint', 'PK'],
            ['org_id', 'uuid', 'FK'],
            ['actor_id', 'uuid', 'FK'],
            ['action_json', 'jsonb', 'GIN'],
          ],
        },
      }),

      // Cardinality Connectors
      makeEl('arrow', { x: 354, y: 168, x2: 426, y2: 168, stroke: '#4f46e5', strokeWidth: 2.2, text: '1 : N' }),
      makeEl('arrow', { x: 816, y: 168, x2: 744, y2: 168, stroke: '#059669', strokeWidth: 2.2, text: '1 : N' }),
      makeEl('arrow', { x: 195, y: 268, x2: 195, y2: 340, stroke: '#d97706', strokeWidth: 2.2, text: '1 : 1' }),
      makeEl('arrow', { x: 354, y: 438, x2: 426, y2: 438, stroke: '#9333ea', strokeWidth: 2.2, text: '1 : N' }),
      makeEl('arrow', { x: 975, y: 268, x2: 975, y2: 340, stroke: '#475569', strokeWidth: 2.2, strokeStyle: 'dashed', text: '1 : N' }),

      // Indexing & Migration Notes
      makeEl('code-block', {
        x: 40, y: 572, w: 460, h: 150, fill: '#0f172a', codeLang: 'SQL',
        text: 'CREATE INDEX CONCURRENTLY idx_audit_org_time\n  ON audit_events (org_id, created_at DESC);\nALTER TABLE memberships ENABLE ROW LEVEL SECURITY;',
      }),
      makeEl('note-decision', {
        x: 534, y: 572, w: 340, h: 150, fill: '#10b981',
        text: "DECISION: ROW-LEVEL SECURITY\nEnforce tenant isolation via Postgres RLS policies keyed on current_setting('app.org_id').",
      }),
      makeEl('pin', { x: 1118, y: 334, w: 30, h: 30, pinNumber: 1, fill: '#475569', text: 'Partition audit_events monthly by created_at' }),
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
