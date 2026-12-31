import type { CanvasElement } from '../types/canvas';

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
    radius: 10,
    text: '',
    ...props,
  };
}

export const STARTER_FLOWS = [
  { id: 'mobile', title: 'Mobile Flow', description: 'iPhone screens & connectors', command: 'Mobile Onboarding Flow' },
  { id: 'tablet', title: 'Tablet Dashboard', description: 'Landscape workspace & KPIs', command: 'Tablet Workspace Flow' },
  { id: 'web', title: 'Web App', description: 'Browser window & navigation', command: 'Web SaaS Dashboard' },
  { id: 'ecosystem', title: 'Cross-Device', description: 'Phone, tablet & desktop flow', command: 'Multi-Device Ecosystem' },
] as const;

export type StarterFlow = (typeof STARTER_FLOWS)[number];

export function buildTemplate(name: StarterFlow['id']): CanvasElement[] {
  if (name === 'mobile') {
    return [
      makeEl('text', { x: 40, y: 8, w: 340, h: 36, text: 'Mobile Onboarding Flow', stroke: '#4f46e5', fontSize: 22 }),
      makeEl('wf-phone', { x: 40, y: 62, w: 280, h: 560, text: '1. Sign In', fill: '#ffffff' }),
      makeEl('wf-image', { x: 105, y: 120, w: 150, h: 108, text: 'Brand Hero' }),
      makeEl('wf-textblock', { x: 64, y: 248, w: 232, h: 64, text: 'Welcome back\nSign in to your infinite workspace.', stroke: '#0f172a' }),
      makeEl('wf-input', { x: 64, y: 326, w: 232, h: 44, text: 'alex@wireboard.dev' }),
      makeEl('wf-input', { x: 64, y: 382, w: 232, h: 44, text: '••••••••••' }),
      makeEl('wf-button', { x: 64, y: 446, w: 232, h: 44, text: 'Sign In', fill: '#4f46e5' }),
      makeEl('wf-btn-outline', { x: 64, y: 502, w: 232, h: 44, text: 'Continue with SSO' }),
      // Curved dashed pen arrow!
      makeEl('pen-arrow', {
        x: 328, y: 468, w: 108, h: 90, stroke: '#4f46e5', strokeWidth: 3, strokeStyle: 'dashed', arrowHead: 'arrow',
        points: [
          { x: 328, y: 468 }, { x: 362, y: 432 }, { x: 392, y: 386 }, { x: 416, y: 344 }, { x: 434, y: 320 }
        ]
      }),
      makeEl('wf-phone', { x: 442, y: 62, w: 280, h: 560, text: '2. Dashboard', fill: '#ffffff' }),
      makeEl('wf-navbar', { x: 456, y: 102, w: 252, h: 42, text: 'Workspace' }),
      makeEl('wf-search', { x: 458, y: 154, w: 248, h: 38, text: 'Search boards...' }),
      makeEl('wf-kpi', { x: 458, y: 204, w: 118, h: 80, text: 'Boards\n18  +3' }),
      makeEl('wf-kpi', { x: 588, y: 204, w: 118, h: 80, text: 'Active\n5  Live' }),
      makeEl('wf-linechart', { x: 458, y: 298, w: 248, h: 118, text: 'Engagement Trend' }),
      makeEl('wf-avatar', { x: 458, y: 430, w: 248, h: 56, text: 'Maya Chen\nUpdated 4m ago' }),
      makeEl('wf-tabbar', { x: 456, y: 548, w: 252, h: 48, text: 'Home | Search | Profile' }),
      makeEl('callout', { x: 754, y: 116, w: 184, h: 92, fill: '#e0e7ff', stroke: '#4f46e5', strokeStyle: 'dashed', text: 'Try the dashed\npen-arrow (Shift+P)!' }),
      makeEl('sticky', { x: 754, y: 236, w: 192, h: 164, fill: '#fef08a', stroke: '#854d0e', text: 'Pro Tips:\n• Pinch or use + / −\n  to zoom the canvas\n• Lock frames so you\n  sketch inside them\n• Export PNG / SVG' }),
    ];
  }
  if (name === 'tablet') {
    return [
      makeEl('wf-tablet', { x: 40, y: 56, w: 720, h: 480, text: 'Tablet Operations Console', fill: '#ffffff' }),
      makeEl('wf-sidebar', { x: 66, y: 78, w: 152, h: 436, text: 'Overview\nAnalytics\nWireframes\nTeam\nSettings' }),
      makeEl('wf-navbar', { x: 232, y: 78, w: 504, h: 46, text: 'Executive Summary' }),
      makeEl('wf-kpi', { x: 232, y: 138, w: 158, h: 86, text: 'Active Users\n24,810  +12%' }),
      makeEl('wf-kpi', { x: 405, y: 138, w: 158, h: 86, text: 'Conversion\n4.8%  +0.6%' }),
      makeEl('wf-kpi', { x: 578, y: 138, w: 158, h: 86, text: 'Latency\n118ms' }),
      makeEl('wf-chart', { x: 232, y: 240, w: 246, h: 146, text: 'Weekly Throughput' }),
      makeEl('wf-linechart', { x: 490, y: 240, w: 246, h: 146, text: 'Growth Curve' }),
      makeEl('wf-table', { x: 232, y: 400, w: 504, h: 114, text: 'Module | Status | Owner\nCanvas Engine | Ready | Alex\nWireframes | 35+ | Maya' }),
    ];
  }
  if (name === 'web') {
    return [
      makeEl('wf-browser', { x: 40, y: 56, w: 700, h: 460, text: 'https://wireboard.app', fill: '#ffffff' }),
      makeEl('wf-navbar', { x: 60, y: 106, w: 660, h: 48, text: 'WireBoard   Features   Pricing   Docs' }),
      makeEl('wf-badge', { x: 84, y: 178, w: 116, h: 28, text: 'NEW v2.0', fill: '#e0e7ff', stroke: '#4f46e5' }),
      makeEl('wf-textblock', { x: 84, y: 218, w: 292, h: 116, text: 'Infinite canvas for\nfast wireframing\n\nBuilt for touch, stylus, and desktop.', stroke: '#0f172a' }),
      makeEl('wf-button', { x: 84, y: 348, w: 148, h: 44, text: 'Get Started', fill: '#4f46e5' }),
      makeEl('wf-btn-outline', { x: 244, y: 348, w: 132, h: 44, text: 'Live Demo' }),
      makeEl('wf-video', { x: 408, y: 186, w: 290, h: 196, text: '01:24 / 03:45' }),
      makeEl('wf-toast', { x: 84, y: 432, w: 614, h: 48, text: 'Real-time dashed arrows, 7 device frames, and vector SVG export included.' }),
    ];
  }
  return [
    makeEl('wf-laptop', { x: 40, y: 76, w: 460, h: 290, text: 'Desktop Studio', fill: '#ffffff' }),
    makeEl('wf-chart', { x: 76, y: 106, w: 220, h: 136, text: 'System Metrics' }),
    makeEl('wf-kpi', { x: 312, y: 106, w: 150, h: 136, text: 'Sync Latency\n24ms' }),
    makeEl('arrow', { x: 512, y: 210, x2: 590, y2: 210, stroke: '#4f46e5', strokeWidth: 3, strokeStyle: 'dashed', arrowHead: 'double' }),
    makeEl('wf-tablet-port', { x: 602, y: 60, w: 250, h: 336, text: 'Companion iPad', fill: '#ffffff' }),
    makeEl('wf-navbar', { x: 620, y: 88, w: 214, h: 38, text: 'Field View' }),
    makeEl('wf-card', { x: 620, y: 140, w: 214, h: 140, text: 'Live Feed\nConnected to studio' }),
    makeEl('arrow', { x: 862, y: 220, x2: 926, y2: 220, stroke: '#059669', strokeWidth: 3, strokeStyle: 'dotted', arrowHead: 'dot' }),
    makeEl('wf-watch', { x: 938, y: 118, w: 160, h: 204, text: 'Alerts', fill: '#0f172a' }),
  ];
}
