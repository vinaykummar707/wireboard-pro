import type { CanvasElement, TableData } from '../types/canvas';
import { createDefaultTableData, tableDataToText } from './notes';
import { makeEl } from './templates';

export type CanvasBlockCategory = 'all' | 'brainstorming' | 'frameworks' | 'architecture' | 'tables' | 'annotations';

export const CANVAS_BLOCK_CATEGORIES: { id: CanvasBlockCategory; label: string }[] = [
  { id: 'all', label: 'All Blocks' },
  { id: 'brainstorming', label: 'Brainstorming' },
  { id: 'frameworks', label: 'Frameworks & Strategy' },
  { id: 'architecture', label: 'Cloud & Architecture' },
  { id: 'tables', label: 'Tables & Matrices' },
  { id: 'annotations', label: 'Specs & Callouts' },
];

export interface CanvasBlockDef {
  id: string;
  category: Exclude<CanvasBlockCategory, 'all'>;
  name: string;
  desc: string;
  badge: string;
}

export const CANVAS_BLOCKS: CanvasBlockDef[] = [
  // Brainstorming & Ideation
  { id: 'brain-sticky-cluster', category: 'brainstorming', name: 'Sticky Note Cluster', desc: '2×2 color-coded stickies inside a topic zone', badge: 'Stickies' },
  { id: 'brain-affinity', category: 'brainstorming', name: 'Affinity Map', desc: '3 theme columns with grouped sticky notes', badge: 'Affinity' },
  { id: 'brain-hmw', category: 'brainstorming', name: 'How Might We (HMW)', desc: 'Problem statement + 3 HMW ideation prompts', badge: 'HMW' },
  { id: 'brain-pros-cons', category: 'brainstorming', name: 'Pros & Cons', desc: 'Side-by-side trade-off comparison columns', badge: 'Debate' },
  { id: 'brain-retro', category: 'brainstorming', name: 'Sprint Retrospective', desc: 'Went Well, Improve & Action Items board', badge: 'Retro' },
  { id: 'brain-empathy', category: 'brainstorming', name: 'Empathy Map', desc: 'Says, Thinks, Does & Feels user canvas', badge: 'UX' },
  { id: 'brain-persona', category: 'brainstorming', name: 'User Persona Card', desc: 'Role profile with goals, pains & needs', badge: 'Persona' },
  { id: 'brain-lean-brief', category: 'brainstorming', name: 'Lean Idea Canvas', desc: 'Problem, Solution, Audience & Metrics grid', badge: 'Lean' },
  { id: 'brain-parking-lot', category: 'brainstorming', name: 'Idea Parking Lot', desc: 'Capture off-topic ideas & follow-ups', badge: 'Park' },
  { id: 'frame-section', category: 'brainstorming', name: 'Section Container', desc: 'Large titled grouping zone for clusters', badge: 'Section' },

  // Frameworks & Strategy
  { id: 'block-mindmap-hub', category: 'frameworks', name: 'Mind Map Hub', desc: 'Central topic with 4 radial branches', badge: 'Map' },
  { id: 'block-moscow', category: 'frameworks', name: 'MoSCoW Prioritization', desc: 'Must, Should, Could & Won’t Have lanes', badge: 'MoSCoW' },
  { id: 'block-now-next-later', category: 'frameworks', name: 'Now / Next / Later', desc: 'Outcome-driven product horizon board', badge: 'Horizon' },
  { id: 'block-user-story-map', category: 'frameworks', name: 'User Story Map', desc: 'Backbone activities with vertical story cards', badge: 'Stories' },
  { id: 'block-five-whys', category: 'frameworks', name: '5 Whys Root Cause', desc: 'Step-by-step causal chain to root cause', badge: '5 Whys' },
  { id: 'block-matrix-2x2', category: 'frameworks', name: '2×2 Priority Matrix', desc: 'Impact vs Effort prioritization grid', badge: '2×2' },
  { id: 'block-swot', category: 'frameworks', name: 'SWOT Analysis', desc: '4-quadrant strategic planning canvas', badge: 'SWOT' },
  { id: 'block-kanban', category: 'frameworks', name: 'Kanban Board', desc: '3-column sprint board with starter cards', badge: 'Agile' },
  { id: 'block-roadmap', category: 'frameworks', name: 'Quarterly Roadmap', desc: 'Q1–Q4 swimlane with milestone tracks', badge: 'Q1–Q4' },
  { id: 'block-decision-tree', category: 'frameworks', name: 'Decision Branch', desc: 'Condition diamond with Yes/No paths', badge: 'Flow' },
  { id: 'swimlane-h', category: 'frameworks', name: 'Horizontal Swimlane', desc: 'Organize flows by role or tier', badge: 'Lanes' },
  { id: 'swimlane-v', category: 'frameworks', name: 'Vertical Swimlane', desc: 'Sprint, stage, or phase columns', badge: 'Cols' },

  // Cloud & Architecture
  { id: 'arch-vpc', category: 'architecture', name: 'Cloud VPC Boundary', desc: 'Region / VPC container with subnet label', badge: 'VPC' },
  { id: 'arch-k8s', category: 'architecture', name: 'Kubernetes Cluster', desc: 'Ingress + 3 replicated service pods', badge: 'K8s' },
  { id: 'arch-gateway', category: 'architecture', name: 'API Gateway Flow', desc: 'Client -> Gateway -> Auth check', badge: 'API' },
  { id: 'arch-queue', category: 'architecture', name: 'Event Queue & Worker', desc: 'Producer -> Kafka/SQS -> Consumer', badge: 'Async' },
  { id: 'arch-database', category: 'architecture', name: 'Primary DB & Cache', desc: 'PostgreSQL primary paired with Redis', badge: 'Data' },
  { id: 'arch-service', category: 'architecture', name: 'Microservice Node', desc: 'Domain service hexagon + REST/gRPC spec', badge: 'Svc' },
  { id: 'arch-observability', category: 'architecture', name: 'Observability Stack', desc: 'Metrics, Logs & Distributed Traces trio', badge: 'Ops' },
  { id: 'arch-legend', category: 'architecture', name: 'Architecture Legend', desc: 'Color-coded system diagram key', badge: 'Key' },

  // Tables & Matrices
  { id: 'table-basic', category: 'tables', name: 'Interactive Table', desc: 'Editable 3×3 data grid', badge: '3×3' },
  { id: 'table-matrix', category: 'tables', name: 'Feature Matrix', desc: 'Compare plans, tiers, or specs', badge: 'Matrix' },
  { id: 'table-journey', category: 'tables', name: 'User Journey Table', desc: 'Stages, actions & pain points', badge: 'UX' },
  { id: 'table-raci', category: 'tables', name: 'RACI Matrix', desc: 'Responsible, Accountable, Consulted, Informed', badge: 'RACI' },
  { id: 'table-sla', category: 'tables', name: 'SLA & Latency Table', desc: 'Service SLO targets, P99 & failover', badge: 'SLA' },
  { id: 'table-risk', category: 'tables', name: 'Risk Register', desc: 'Threat severity, owner & mitigation', badge: 'Risk' },

  // Specs & Callouts
  { id: 'block-meeting-notes', category: 'annotations', name: 'Meeting Action Notes', desc: 'Action item checklist + decision callout', badge: 'Notes' },
  { id: 'block-vote-dots', category: 'annotations', name: 'Priority Vote Pins', desc: 'Top-3 numbered pins for dot-voting sessions', badge: 'Vote' },
  { id: 'pin', category: 'annotations', name: 'Annotation Pin', desc: 'Numbered spec callout marker', badge: '#1' },
  { id: 'callout', category: 'annotations', name: 'Callout Bubble', desc: 'Speech note for design critiques', badge: 'Note' },
  { id: 'block-api-spec', category: 'annotations', name: 'API Contract Block', desc: 'Endpoint JSON schema + status note', badge: 'REST' },
];

export const CANVAS_BLOCK_BY_ID: Record<string, CanvasBlockDef> = Object.fromEntries(
  CANVAS_BLOCKS.map((b) => [b.id, b]),
);

function makeTableEl(td: TableData, w: number, h: number): CanvasElement {
  return makeEl('table', {
    x: 0,
    y: 0,
    w,
    h,
    fill: 'transparent',
    stroke: '#94a3b8',
    radius: 8,
    tableData: td,
    text: tableDataToText(td),
  });
}

function buildRawBlockElements(
  blockId: string,
  opts: { frameCount?: number; maxPin?: number; stroke?: string; preview?: boolean } = {},
): CanvasElement[] {
  const frameN = (opts.frameCount ?? 0) + 1;
  const pinN = (opts.maxPin ?? 0) + 1;
  const defaultStroke = opts.stroke || '#334155';

  // Brainstorming & Ideation
  if (blockId === 'brain-sticky-cluster') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 420, h: 372, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'Ideas & Brainstorm' }),
      makeEl('sticky', { x: 20, y: 24, w: 180, h: 152, fill: '#fef08a', stroke: 'transparent', radius: 10, fontSize: 13, text: 'Idea #1\nWhat if we simplify onboarding?' }),
      makeEl('sticky', { x: 220, y: 24, w: 180, h: 152, fill: '#bae6fd', stroke: 'transparent', radius: 10, fontSize: 13, text: 'Idea #2\nAdd 1-click starter templates' }),
      makeEl('sticky', { x: 20, y: 196, w: 180, h: 152, fill: '#bbf7d0', stroke: 'transparent', radius: 10, fontSize: 13, text: 'Idea #3\nAuto-group related notes' }),
      makeEl('sticky', { x: 220, y: 196, w: 180, h: 152, fill: '#fbcfe8', stroke: 'transparent', radius: 10, fontSize: 13, text: 'Idea #4\nShare read-only live link' }),
    ];
  }
  if (blockId === 'brain-affinity') {
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 690,
        h: 340,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: 'vertical',
        text: 'Theme 1 · Discovery\nTheme 2 · Friction\nTheme 3 · Opportunities',
      }),
      makeEl('sticky', { x: 22, y: 56, w: 186, h: 116, fill: '#fef08a', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Users search by goal, not feature name' }),
      makeEl('sticky', { x: 22, y: 188, w: 186, h: 116, fill: '#fef08a', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Teams reuse last sprint’s board' }),
      makeEl('sticky', { x: 252, y: 56, w: 186, h: 116, fill: '#fed7aa', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Too many clicks to start from scratch' }),
      makeEl('sticky', { x: 252, y: 188, w: 186, h: 116, fill: '#fed7aa', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Hard to spot final decisions' }),
      makeEl('sticky', { x: 482, y: 56, w: 186, h: 116, fill: '#bbf7d0', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Quick-insert brainstorm kits' }),
      makeEl('sticky', { x: 482, y: 188, w: 186, h: 116, fill: '#bbf7d0', stroke: 'transparent', radius: 8, fontSize: 13, text: 'One-click summary export' }),
    ];
  }
  if (blockId === 'brain-hmw') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 616, h: 278, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'How Might We — Ideation' }),
      makeEl('rect', { x: 20, y: 20, w: 576, h: 58, fill: '#eef2ff', stroke: '#4f46e5', radius: 10, fontWeight: 'bold', text: 'Problem Statement: New users take too long to reach their first “aha” moment.' }),
      makeEl('sticky', { x: 20, y: 98, w: 178, h: 156, fill: '#fef08a', stroke: 'transparent', radius: 10, fontSize: 13, text: 'HMW cut setup time from 5 min to 30 sec?' }),
      makeEl('sticky', { x: 219, y: 98, w: 178, h: 156, fill: '#ddd6fe', stroke: 'transparent', radius: 10, fontSize: 13, text: 'HMW guide teams without noisy popups?' }),
      makeEl('sticky', { x: 418, y: 98, w: 178, h: 156, fill: '#bae6fd', stroke: 'transparent', radius: 10, fontSize: 13, text: 'HMW make collaboration feel effortless?' }),
    ];
  }
  if (blockId === 'brain-pros-cons') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 488, h: 320, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'Pros vs Cons — Decision' }),
      makeEl('rect', { x: 20, y: 20, w: 214, h: 42, fill: '#dcfce7', stroke: '#16a34a', radius: 8, fontWeight: 'bold', text: 'Pros · Upside' }),
      makeEl('rect', { x: 254, y: 20, w: 214, h: 42, fill: '#fee2e2', stroke: '#dc2626', radius: 8, fontWeight: 'bold', text: 'Cons · Risks' }),
      makeEl('sticky', { x: 20, y: 78, w: 214, h: 104, fill: '#bbf7d0', stroke: 'transparent', radius: 8, fontSize: 13, text: '+ Faster time to market\n+ Lower maintenance' }),
      makeEl('sticky', { x: 20, y: 196, w: 214, h: 104, fill: '#bbf7d0', stroke: 'transparent', radius: 8, fontSize: 13, text: '+ Fits existing user mental model' }),
      makeEl('sticky', { x: 254, y: 78, w: 214, h: 104, fill: '#fecdd3', stroke: 'transparent', radius: 8, fontSize: 13, text: '− Requires data migration\n− Extra QA pass' }),
      makeEl('sticky', { x: 254, y: 196, w: 214, h: 104, fill: '#fecdd3', stroke: 'transparent', radius: 8, fontSize: 13, text: '− Needs fallback for legacy clients' }),
    ];
  }
  if (blockId === 'brain-retro') {
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 690,
        h: 340,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: 'vertical',
        text: 'Went Well\nTo Improve\nAction Items',
      }),
      makeEl('sticky', { x: 22, y: 58, w: 186, h: 122, fill: '#bbf7d0', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Zero-downtime deploy went smoothly' }),
      makeEl('sticky', { x: 252, y: 58, w: 186, h: 122, fill: '#fed7aa', stroke: 'transparent', radius: 8, fontSize: 13, text: 'Design handoff specs arrived late in sprint' }),
      makeEl('note-checklist', {
        x: 480,
        y: 58,
        w: 190,
        h: 150,
        fill: '#fef9c3',
        text: 'Next Sprint Actions\n[ ] Freeze scope by Tue\n[ ] Automate smoke tests\n[ ] Async demo video',
      }),
    ];
  }
  if (blockId === 'brain-empathy') {
    return [
      makeEl('rect', { x: 0, y: 0, w: 244, h: 174, fill: '#e0f2fe', stroke: '#0284c7', radius: 10, text: 'SAYS\n“I just want to map ideas fast with my team.”' }),
      makeEl('rect', { x: 258, y: 0, w: 244, h: 174, fill: '#ede9fe', stroke: '#7c3aed', radius: 10, text: 'THINKS\n“Will this stay organized as the project grows?”' }),
      makeEl('rect', { x: 0, y: 188, w: 244, h: 174, fill: '#dcfce7', stroke: '#059669', radius: 10, text: 'DOES\nSketches flows live during calls, exports PNGs' }),
      makeEl('rect', { x: 258, y: 188, w: 244, h: 174, fill: '#fef3c7', stroke: '#d97706', radius: 10, text: 'FEELS\nEnergized when ideas click; frustrated by clutter' }),
      makeEl('ellipse', { x: 195, y: 145, w: 112, h: 72, fill: '#0f172a', stroke: '#ffffff', strokeWidth: 3, textColor: '#ffffff', fontWeight: 'bold', text: 'Target\nUser' }),
    ];
  }
  if (blockId === 'brain-persona') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 500, h: 316, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'User Persona Profile' }),
      makeEl('rect', { x: 20, y: 20, w: 460, h: 64, fill: '#eef2ff', stroke: '#4f46e5', radius: 10, fontWeight: 'bold', text: 'Maya Chen · Product Lead (SaaS, 50–200 employees)\n“I need one place to go from rough brainstorm to clear spec.”' }),
      makeEl('rect', { x: 20, y: 100, w: 222, h: 94, fill: '#dcfce7', stroke: '#059669', radius: 10, text: 'Goals\n• Align eng & design fast\n• Reuse workshop templates' }),
      makeEl('rect', { x: 258, y: 100, w: 222, h: 94, fill: '#fee2e2', stroke: '#dc2626', radius: 10, text: 'Pain Points\n• Scattered docs & slides\n• Slow manual formatting' }),
      makeEl('rect', { x: 20, y: 208, w: 460, h: 88, fill: '#fef9c3', stroke: '#ca8a04', radius: 10, text: 'Key Jobs-to-be-Done\nRun 30-min ideation sessions → cluster themes → prioritize top 3 bets → share link' }),
    ];
  }
  if (blockId === 'brain-lean-brief') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 520, h: 332, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'Lean Idea Canvas' }),
      makeEl('rect', { x: 20, y: 20, w: 232, h: 138, fill: '#fee2e2', stroke: '#dc2626', radius: 10, fontWeight: 'bold', text: '1. Problem\n• Top 3 user pains\n• Current workaround' }),
      makeEl('rect', { x: 268, y: 20, w: 232, h: 138, fill: '#dcfce7', stroke: '#059669', radius: 10, fontWeight: 'bold', text: '2. Solution\n• Core capability\n• Key differentiator' }),
      makeEl('rect', { x: 20, y: 174, w: 232, h: 138, fill: '#e0f2fe', stroke: '#0284c7', radius: 10, fontWeight: 'bold', text: '3. Target Audience\n• Early adopters\n• Primary channel' }),
      makeEl('rect', { x: 268, y: 174, w: 232, h: 138, fill: '#fef3c7', stroke: '#d97706', radius: 10, fontWeight: 'bold', text: '4. Success Metrics\n• Activation rate\n• Weekly retention' }),
    ];
  }
  if (blockId === 'brain-parking-lot') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 432, h: 226, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'Idea Parking Lot · Revisit Later' }),
      makeEl('sticky', { x: 20, y: 24, w: 184, h: 178, fill: '#fef08a', stroke: 'transparent', radius: 10, fontSize: 13, text: 'Parked Idea\nGreat thought for v2 — keep current scope focused.' }),
      makeEl('note-checklist', {
        x: 222,
        y: 24,
        w: 190,
        h: 178,
        fill: '#fef9c3',
        text: 'Open Questions\n[ ] Legal sign-off?\n[ ] Pricing tier fit?\n[ ] Mobile support?',
      }),
    ];
  }
  if (blockId === 'frame-section') {
    const w = opts.preview ? 460 : 960;
    const h = opts.preview ? 290 : 600;
    return [
      makeEl('frame', {
        x: 0,
        y: 0,
        w,
        h,
        fill: 'transparent',
        strokeStyle: 'dashed',
        radius: 12,
        text: opts.preview ? 'Section 1' : `Section ${frameN}`,
      }),
    ];
  }

  // Tables
  if (blockId === 'table-basic' || blockId === 'table-matrix' || blockId === 'table-journey') {
    const preset = blockId === 'table-matrix' ? 'matrix' : blockId === 'table-journey' ? 'journey' : 'basic';
    const td = createDefaultTableData(preset);
    return [makeTableEl(td, preset === 'basic' ? 420 : 540, preset === 'basic' ? 180 : 220)];
  }
  if (blockId === 'table-raci') {
    return [
      makeTableEl(
        {
          headerRow: true,
          headerCol: true,
          rows: [
            ['Deliverable', 'Eng Lead', 'PM', 'Design', 'SecOps'],
            ['Architecture RFC', 'R', 'C', 'I', 'A'],
            ['UI Prototype', 'C', 'A', 'R', 'I'],
            ['Prod Cutover', 'A', 'I', 'I', 'R'],
          ],
        },
        560,
        210,
      ),
    ];
  }
  if (blockId === 'table-sla') {
    return [
      makeTableEl(
        {
          headerRow: true,
          headerCol: true,
          rows: [
            ['Service Tier', 'Availability', 'P99 Latency', 'RPO / RTO'],
            ['Edge API', '99.99%', '< 80 ms', '0s / 30s'],
            ['Core Ledger', '99.95%', '< 150 ms', '5s / 2m'],
            ['Async Workers', '99.90%', '< 2 s', '1m / 10m'],
          ],
        },
        560,
        210,
      ),
    ];
  }
  if (blockId === 'table-risk') {
    return [
      makeTableEl(
        {
          headerRow: true,
          headerCol: false,
          rows: [
            ['Risk Item', 'Impact', 'Owner', 'Mitigation'],
            ['Region Outage', 'High', 'SRE', 'Multi-AZ active-passive DR'],
            ['API Burst Spike', 'Med', 'Platform', 'Edge rate-limit + SQS buffer'],
            ['Schema Drift', 'Med', 'Data', 'CI contract tests & versioning'],
          ],
        },
        580,
        210,
      ),
    ];
  }

  // Cloud & Architecture
  if (blockId === 'arch-vpc') {
    const w = opts.preview ? 440 : 620;
    const h = opts.preview ? 260 : 380;
    return [
      makeEl('frame', {
        x: 0,
        y: 0,
        w,
        h,
        fill: 'transparent',
        stroke: '#0284c7',
        strokeStyle: 'dashed',
        radius: 14,
        text: 'AWS VPC · us-east-1 (10.0.0.0/16)',
      }),
      makeEl('rect', {
        x: 24,
        y: 36,
        w: Math.round((w - 72) / 2),
        h: h - 64,
        fill: '#e0f2fe',
        stroke: '#0284c7',
        strokeStyle: 'dashed',
        radius: 10,
        text: 'Public Subnet\nALB / NAT Gateway',
      }),
      makeEl('rect', {
        x: Math.round((w - 72) / 2) + 48,
        y: 36,
        w: Math.round((w - 72) / 2),
        h: h - 64,
        fill: '#eef2ff',
        stroke: '#4f46e5',
        strokeStyle: 'dashed',
        radius: 10,
        text: 'Private Subnet\nApp Pods & RDS',
      }),
    ];
  }
  if (blockId === 'arch-k8s') {
    return [
      makeEl('frame', {
        x: 0,
        y: 0,
        w: 500,
        h: 270,
        fill: 'transparent',
        stroke: '#4f46e5',
        strokeStyle: 'dashed',
        radius: 14,
        text: 'Kubernetes Cluster (EKS / GKE)',
      }),
      makeEl('parallelogram', {
        x: 28,
        y: 100,
        w: 136,
        h: 68,
        fill: '#e0f2fe',
        stroke: '#0284c7',
        text: 'Ingress\nController',
      }),
      makeEl('arrow', { x: 168, y: 134, x2: 230, y2: 64, stroke: '#4f46e5', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 168, y: 134, x2: 230, y2: 134, stroke: '#4f46e5', strokeWidth: 2 }),
      makeEl('arrow', { x: 168, y: 134, x2: 230, y2: 204, stroke: '#4f46e5', strokeWidth: 2, connectorStyle: 'curved' }),
      makeEl('hexagon', { x: 234, y: 34, w: 128, h: 58, fill: '#eef2ff', stroke: '#4f46e5', text: 'Pod #1' }),
      makeEl('hexagon', { x: 234, y: 105, w: 128, h: 58, fill: '#eef2ff', stroke: '#4f46e5', text: 'Pod #2' }),
      makeEl('hexagon', { x: 234, y: 176, w: 128, h: 58, fill: '#eef2ff', stroke: '#4f46e5', text: 'Pod #3' }),
      makeEl('rect', {
        x: 386,
        y: 96,
        w: 92,
        h: 76,
        fill: '#dcfce7',
        stroke: '#059669',
        radius: 10,
        text: 'HPA\nAuto-Scale',
      }),
    ];
  }
  if (blockId === 'arch-gateway') {
    return [
      makeEl('ellipse', { x: 0, y: 20, w: 130, h: 72, fill: '#e0f2fe', stroke: '#0284c7', text: 'Client App' }),
      makeEl('arrow', { x: 134, y: 56, x2: 194, y2: 56, stroke: '#334155', strokeWidth: 2, text: 'HTTPS' }),
      makeEl('hexagon', { x: 198, y: 16, w: 150, h: 80, fill: '#eef2ff', stroke: '#4f46e5', fontWeight: 'bold', text: 'API Gateway\nWAF + Rate Limit' }),
      makeEl('arrow', { x: 352, y: 56, x2: 412, y2: 56, stroke: '#4f46e5', strokeWidth: 2, text: 'JWT' }),
      makeEl('diamond', { x: 416, y: 6, w: 128, h: 100, fill: '#fef3c7', stroke: '#d97706', text: 'Token\nValid?' }),
    ];
  }
  if (blockId === 'arch-queue') {
    return [
      makeEl('hexagon', { x: 0, y: 10, w: 146, h: 74, fill: '#eef2ff', stroke: '#4f46e5', text: 'Producer\nService' }),
      makeEl('arrow', { x: 150, y: 47, x2: 208, y2: 47, stroke: '#ca8a04', strokeWidth: 2, text: 'Publish' }),
      makeEl('parallelogram', { x: 212, y: 12, w: 164, h: 70, fill: '#fef9c3', stroke: '#ca8a04', fontWeight: 'bold', text: 'Kafka / SQS\nEvent Topic' }),
      makeEl('arrow', { x: 380, y: 47, x2: 438, y2: 47, stroke: '#059669', strokeWidth: 2, text: 'Consume' }),
      makeEl('hexagon', { x: 442, y: 10, w: 146, h: 74, fill: '#dcfce7', stroke: '#059669', text: 'Worker Pool\n+ DLQ Retry' }),
    ];
  }
  if (blockId === 'arch-database') {
    return [
      makeEl('rect', { x: 0, y: 0, w: 176, h: 86, fill: '#f1f5f9', stroke: '#475569', radius: 12, fontWeight: 'bold', text: 'PostgreSQL Primary\nACID Storage' }),
      makeEl('arrow', { x: 180, y: 43, x2: 244, y2: 43, stroke: '#dc2626', strokeWidth: 2, strokeStyle: 'dashed', arrowHead: 'double', text: 'Cache' }),
      makeEl('rect', { x: 248, y: 0, w: 168, h: 86, fill: '#fee2e2', stroke: '#dc2626', radius: 12, fontWeight: 'bold', text: 'Redis Cluster\nSub-ms Read' }),
    ];
  }
  if (blockId === 'arch-service') {
    return [
      makeEl('hexagon', {
        x: 0,
        y: 0,
        w: 196,
        h: 92,
        fill: '#eef2ff',
        stroke: '#4f46e5',
        strokeWidth: 2.2,
        fontWeight: 'bold',
        text: 'Order Service\ngRPC • Stateless',
      }),
      makeEl('note-checklist', {
        x: 0,
        y: 108,
        w: 196,
        h: 112,
        fill: '#fef9c3',
        text: 'Service Contract\n[x] Health /readyz\n[x] Circuit breaker\n[ ] Trace headers',
      }),
    ];
  }
  if (blockId === 'arch-observability') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 486, h: 152, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 12, text: 'Observability & Telemetry' }),
      makeEl('rect', { x: 18, y: 36, w: 138, h: 92, fill: '#e0f2fe', stroke: '#0284c7', radius: 10, fontWeight: 'bold', text: 'Metrics\nPrometheus\n& Grafana' }),
      makeEl('rect', { x: 174, y: 36, w: 138, h: 92, fill: '#fef3c7', stroke: '#d97706', radius: 10, fontWeight: 'bold', text: 'Logs\nOpenSearch\n/ Loki' }),
      makeEl('rect', { x: 330, y: 36, w: 138, h: 92, fill: '#f3e8ff', stroke: '#9333ea', radius: 10, fontWeight: 'bold', text: 'Traces\nOpenTelemetry\n& Tempo' }),
    ];
  }
  if (blockId === 'arch-legend') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 248, h: 204, fill: 'transparent', stroke: '#94a3b8', radius: 10, text: 'Diagram Legend' }),
      makeEl('rect', { x: 16, y: 30, w: 216, h: 32, fill: '#e0f2fe', stroke: '#0284c7', radius: 6, text: 'Edge / Client Layer' }),
      makeEl('rect', { x: 16, y: 72, w: 216, h: 32, fill: '#eef2ff', stroke: '#4f46e5', radius: 6, text: 'Core Compute / Services' }),
      makeEl('rect', { x: 16, y: 114, w: 216, h: 32, fill: '#fef9c3', stroke: '#ca8a04', radius: 6, text: 'Async Queue / Event Bus' }),
      makeEl('rect', { x: 16, y: 156, w: 216, h: 32, fill: '#dcfce7', stroke: '#059669', radius: 6, text: 'Storage / Managed Cloud' }),
    ];
  }

  // Frameworks & Strategy
  if (blockId === 'block-moscow') {
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 780,
        h: 320,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: 'vertical',
        text: 'Must Have\nShould Have\nCould Have\nWon’t Have',
      }),
      makeEl('sticky', { x: 16, y: 58, w: 162, h: 108, fill: '#fecdd3', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Core auth & save flow' }),
      makeEl('sticky', { x: 211, y: 58, w: 162, h: 108, fill: '#fef08a', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Team share permissions' }),
      makeEl('sticky', { x: 406, y: 58, w: 162, h: 108, fill: '#bae6fd', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Custom theme presets' }),
      makeEl('sticky', { x: 601, y: 58, w: 162, h: 108, fill: '#e2e8f0', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Native desktop offline sync' }),
    ];
  }
  if (blockId === 'block-now-next-later') {
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 690,
        h: 320,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: 'vertical',
        text: 'Now · Committed\nNext · Exploring\nLater · Vision',
      }),
      makeEl('note-todo', { x: 18, y: 56, w: 194, h: 112, fill: '#10b981', text: 'NOW\nShip brainstorm block kit\nOwner: Product • Active' }),
      makeEl('note-todo', { x: 248, y: 56, w: 194, h: 112, fill: '#f59e0b', text: 'NEXT\nReal-time multiplayer cursors\nOwner: Platform • Scoping' }),
      makeEl('note-todo', { x: 478, y: 56, w: 194, h: 112, fill: 'transparent', text: 'LATER\nAI diagram-to-code handoff\nOwner: R&D • Horizon' }),
    ];
  }
  if (blockId === 'block-user-story-map') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 616, h: 324, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 14, text: 'User Story Map' }),
      makeEl('rect', { x: 20, y: 20, w: 178, h: 48, fill: '#eef2ff', stroke: '#4f46e5', radius: 8, fontWeight: 'bold', text: '1. Discover & Start' }),
      makeEl('rect', { x: 219, y: 20, w: 178, h: 48, fill: '#eef2ff', stroke: '#4f46e5', radius: 8, fontWeight: 'bold', text: '2. Ideate & Group' }),
      makeEl('rect', { x: 418, y: 20, w: 178, h: 48, fill: '#eef2ff', stroke: '#4f46e5', radius: 8, fontWeight: 'bold', text: '3. Prioritize & Share' }),
      makeEl('sticky', { x: 20, y: 84, w: 178, h: 98, fill: '#fef08a', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Pick starter block from library' }),
      makeEl('sticky', { x: 20, y: 196, w: 178, h: 98, fill: '#bae6fd', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Invite teammates with link' }),
      makeEl('sticky', { x: 219, y: 84, w: 178, h: 98, fill: '#fef08a', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Add sticky notes rapidly' }),
      makeEl('sticky', { x: 219, y: 196, w: 178, h: 98, fill: '#bae6fd', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Cluster notes into themes' }),
      makeEl('sticky', { x: 418, y: 84, w: 178, h: 98, fill: '#fef08a', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Vote on top 3 ideas' }),
      makeEl('sticky', { x: 418, y: 196, w: 178, h: 98, fill: '#bae6fd', stroke: 'transparent', radius: 8, fontSize: 12.5, text: 'Export board as PNG / SVG' }),
    ];
  }
  if (blockId === 'block-five-whys') {
    return [
      makeEl('rect', { x: 0, y: 0, w: 320, h: 52, fill: '#fee2e2', stroke: '#dc2626', radius: 10, fontWeight: 'bold', text: 'Problem: Activation dropped 18% this week' }),
      makeEl('arrow', { x: 160, y: 54, x2: 160, y2: 86, stroke: '#94a3b8', strokeWidth: 2 }),
      makeEl('rect', { x: 0, y: 88, w: 320, h: 50, fill: '#fef9c3', stroke: '#ca8a04', radius: 10, text: 'Why 1? Users abandon the blank canvas' }),
      makeEl('arrow', { x: 160, y: 140, x2: 160, y2: 172, stroke: '#94a3b8', strokeWidth: 2 }),
      makeEl('rect', { x: 0, y: 174, w: 320, h: 50, fill: '#fef3c7', stroke: '#d97706', radius: 10, text: 'Why 2? Starter blocks are hard to discover' }),
      makeEl('arrow', { x: 160, y: 226, x2: 160, y2: 258, stroke: '#94a3b8', strokeWidth: 2 }),
      makeEl('rect', { x: 0, y: 260, w: 320, h: 54, fill: '#dcfce7', stroke: '#059669', radius: 10, fontWeight: 'bold', text: 'Root Cause: Surface practical brainstorm kits upfront' }),
    ];
  }
  if (blockId === 'swimlane-h' || blockId === 'swimlane-v') {
    const orientation = blockId === 'swimlane-v' ? 'vertical' : 'horizontal';
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: opts.preview ? 520 : orientation === 'vertical' ? 760 : 840,
        h: opts.preview ? 280 : orientation === 'vertical' ? 480 : 440,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: orientation,
        text: orientation === 'vertical' ? 'Discovery\nDesign\nBuild' : 'User\nSystem',
      }),
    ];
  }
  if (blockId === 'block-kanban') {
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 690,
        h: 360,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: 'vertical',
        text: 'To Do\nIn Progress\nDone',
      }),
      makeEl('note-todo', { x: 18, y: 54, w: 194, h: 118, fill: '#6366f1', text: 'BACKLOG\nDefine API rate limits\nOwner: Platform • P1' }),
      makeEl('note-todo', { x: 248, y: 54, w: 194, h: 118, fill: '#f59e0b', text: 'IN PROGRESS\nBuild SSO login flow\nOwner: Auth • P0' }),
      makeEl('note-todo', { x: 478, y: 54, w: 194, h: 118, fill: '#10b981', text: 'SHIPPED\nZero-downtime migration\nOwner: SRE • Done' }),
    ];
  }
  if (blockId === 'block-matrix-2x2') {
    return [
      makeEl('rect', { x: 0, y: 0, w: 230, h: 170, fill: '#dcfce7', stroke: '#16a34a', radius: 10, text: 'Quick Wins\nHigh Impact · Low Effort' }),
      makeEl('rect', { x: 242, y: 0, w: 230, h: 170, fill: '#e0f2fe', stroke: '#0284c7', radius: 10, text: 'Major Projects\nHigh Impact · High Effort' }),
      makeEl('rect', { x: 0, y: 182, w: 230, h: 170, fill: '#fef9c3', stroke: '#ca8a04', radius: 10, text: 'Fill-Ins\nLow Impact · Low Effort' }),
      makeEl('rect', { x: 242, y: 182, w: 230, h: 170, fill: '#fee2e2', stroke: '#dc2626', radius: 10, text: 'Reconsider\nLow Impact · High Effort' }),
    ];
  }
  if (blockId === 'block-swot') {
    return [
      makeEl('rect', { x: 0, y: 0, w: 230, h: 164, fill: '#dcfce7', stroke: '#059669', radius: 10, fontWeight: 'bold', text: 'Strengths\n• Fast local-first UX' }),
      makeEl('rect', { x: 242, y: 0, w: 230, h: 164, fill: '#fee2e2', stroke: '#dc2626', radius: 10, fontWeight: 'bold', text: 'Weaknesses\n• Enterprise SSO gap' }),
      makeEl('rect', { x: 0, y: 176, w: 230, h: 164, fill: '#e0f2fe', stroke: '#0284c7', radius: 10, fontWeight: 'bold', text: 'Opportunities\n• Cloud architecture teams' }),
      makeEl('rect', { x: 242, y: 176, w: 230, h: 164, fill: '#fef3c7', stroke: '#d97706', radius: 10, fontWeight: 'bold', text: 'Threats\n• Incumbent suite bundles' }),
    ];
  }
  if (blockId === 'block-mindmap-hub') {
    return [
      makeEl('ellipse', { x: 180, y: 92, w: 164, h: 74, fill: '#4f46e5', stroke: '#312e81', textColor: '#ffffff', fontWeight: 'bold', text: 'Central Topic' }),
      makeEl('arrow', { x: 184, y: 112, x2: 132, y2: 52, stroke: '#4f46e5', strokeWidth: 2.2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 184, y: 146, x2: 132, y2: 206, stroke: '#0ea5e9', strokeWidth: 2.2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 340, y: 112, x2: 392, y2: 52, stroke: '#10b981', strokeWidth: 2.2, connectorStyle: 'curved' }),
      makeEl('arrow', { x: 340, y: 146, x2: 392, y2: 206, stroke: '#a855f7', strokeWidth: 2.2, connectorStyle: 'curved' }),
      makeEl('rect', { x: 0, y: 18, w: 130, h: 48, fill: '#eef2ff', stroke: '#4f46e5', radius: 24, text: 'Idea 1' }),
      makeEl('rect', { x: 0, y: 192, w: 130, h: 48, fill: '#e0f2fe', stroke: '#0284c7', radius: 24, text: 'Idea 2' }),
      makeEl('rect', { x: 394, y: 18, w: 130, h: 48, fill: '#dcfce7', stroke: '#059669', radius: 24, text: 'Idea 3' }),
      makeEl('rect', { x: 394, y: 192, w: 130, h: 48, fill: '#f3e8ff', stroke: '#9333ea', radius: 24, text: 'Idea 4' }),
    ];
  }
  if (blockId === 'block-roadmap') {
    return [
      makeEl('swimlane', {
        x: 0,
        y: 0,
        w: 760,
        h: 280,
        fill: 'transparent',
        stroke: '#94a3b8',
        strokeStyle: 'dashed',
        radius: 12,
        swimlaneOrientation: 'vertical',
        text: 'Q1 Foundation\nQ2 Scale\nQ3 Enterprise\nQ4 AI Assist',
      }),
      makeEl('rect', { x: 18, y: 66, w: 230, h: 44, fill: '#eef2ff', stroke: '#4f46e5', radius: 22, fontWeight: 'bold', text: 'Core v2 Engine' }),
      makeEl('rect', { x: 206, y: 132, w: 264, h: 44, fill: '#dcfce7', stroke: '#059669', radius: 22, fontWeight: 'bold', text: 'Multi-Region Sync' }),
      makeEl('rect', { x: 400, y: 198, w: 336, h: 44, fill: '#f3e8ff', stroke: '#9333ea', radius: 22, fontWeight: 'bold', text: 'SAML SSO + AI Copilot' }),
    ];
  }
  if (blockId === 'block-decision-tree') {
    return [
      makeEl('diamond', { x: 0, y: 44, w: 144, h: 96, fill: '#fef3c7', stroke: '#d97706', text: 'Condition\nMet?' }),
      makeEl('arrow', { x: 148, y: 74, x2: 236, y2: 34, stroke: '#10b981', strokeWidth: 2.2, connectorStyle: 'curved', text: 'Yes' }),
      makeEl('arrow', { x: 148, y: 110, x2: 236, y2: 150, stroke: '#dc2626', strokeWidth: 2.2, connectorStyle: 'curved', text: 'No' }),
      makeEl('rect', { x: 240, y: 4, w: 170, h: 58, fill: '#dcfce7', stroke: '#16a34a', radius: 10, text: 'Proceed to Next' }),
      makeEl('rect', { x: 240, y: 122, w: 170, h: 58, fill: '#fee2e2', stroke: '#dc2626', radius: 10, text: 'Fallback / Retry' }),
    ];
  }

  // Annotations & Specs
  if (blockId === 'block-meeting-notes') {
    return [
      makeEl('note-checklist', {
        x: 0,
        y: 0,
        w: 280,
        h: 162,
        fill: '#fef9c3',
        text: 'Meeting Action Items\n[x] Share workshop board\n[ ] Assign owners to top 3 bets\n[ ] Schedule Friday review',
      }),
      makeEl('note-decision', {
        x: 0,
        y: 178,
        w: 280,
        h: 98,
        fill: '#10b981',
        text: 'DECISION\nShip Brainstorming kit first before adding integrations.',
      }),
    ];
  }
  if (blockId === 'block-vote-dots') {
    return [
      makeEl('frame', { x: 0, y: 0, w: 236, h: 152, fill: 'transparent', stroke: '#94a3b8', strokeStyle: 'dashed', radius: 12, text: 'Dot-Voting Priority Pins' }),
      makeEl('pin', { x: 18, y: 24, w: 28, h: 28, stroke: '#ffffff', fill: 'transparent', fontSize: 12, pinNumber: pinN, text: 'Top Pick (#1)' }),
      makeEl('pin', { x: 18, y: 66, w: 28, h: 28, stroke: '#ffffff', fill: 'transparent', fontSize: 12, pinNumber: pinN + 1, text: 'Runner-Up (#2)' }),
      makeEl('pin', { x: 18, y: 108, w: 28, h: 28, stroke: '#ffffff', fill: 'transparent', fontSize: 12, pinNumber: pinN + 2, text: 'Quick Win (#3)' }),
    ];
  }
  if (blockId === 'pin') {
    return [
      makeEl('pin', {
        x: 0,
        y: 0,
        w: 28,
        h: 28,
        stroke: '#ffffff',
        fill: 'transparent',
        fontSize: 12,
        pinNumber: pinN,
        text: 'Spec note',
      }),
    ];
  }
  if (blockId === 'block-api-spec') {
    return [
      makeEl('code-block', {
        x: 0,
        y: 0,
        w: 300,
        h: 164,
        fill: '#0f172a',
        codeLang: 'API',
        text: 'POST /v1/orders\n{\n  "orderId": "ord_9421",\n  "status": "confirmed",\n  "latencyMs": 42\n}',
      }),
      makeEl('note-decision', {
        x: 0,
        y: 178,
        w: 300,
        h: 92,
        fill: '#10b981',
        text: 'SLA CONTRACT\nIdempotent · 201 Created · P99 < 120ms',
      }),
    ];
  }
  return [
    makeEl('callout', {
      x: 0,
      y: 0,
      w: 220,
      h: 96,
      stroke: defaultStroke,
      fill: '#fef9c3',
      radius: 12,
      text: 'Callout note',
    }),
  ];
}

export function buildBlockPreviewElements(blockId: string): CanvasElement[] {
  return buildRawBlockElements(blockId, { preview: true });
}

/** Builds a single or composite Canvas Block centered at `(centerX, centerY)`. */
export function buildCanvasBlockAt(
  blockId: string,
  centerX: number,
  centerY: number,
  opts: { frameCount?: number; maxPin?: number; stroke?: string } = {},
): CanvasElement[] {
  const els = buildRawBlockElements(blockId, opts);
  if (els.length === 0) return els;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of els) {
    const x1 = el.type === 'arrow' || el.type === 'line' ? Math.min(el.x, el.x2 ?? el.x) : el.x;
    const y1 = el.type === 'arrow' || el.type === 'line' ? Math.min(el.y, el.y2 ?? el.y) : el.y;
    const x2 = el.type === 'arrow' || el.type === 'line' ? Math.max(el.x, el.x2 ?? el.x) : el.x + el.w;
    const y2 = el.type === 'arrow' || el.type === 'line' ? Math.max(el.y, el.y2 ?? el.y) : el.y + el.h;
    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
  }
  const dx = Math.round(centerX - (minX + maxX) / 2);
  const dy = Math.round(centerY - (minY + maxY) / 2);
  return els.map((el) => ({
    ...el,
    x: el.x + dx,
    y: el.y + dy,
    ...(el.x2 !== undefined ? { x2: el.x2 + dx } : {}),
    ...(el.y2 !== undefined ? { y2: el.y2 + dy } : {}),
  }));
}
