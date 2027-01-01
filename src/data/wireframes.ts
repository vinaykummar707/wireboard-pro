import type { WireframeDef } from '../types/canvas';
import { WIREFRAME_NAMES } from './wireframeNames';

export const WIREFRAMES: WireframeDef[] = [
  // ---- Device Frames (7) ----
  {
    id: 'wf-phone', cat: 'frames', name: WIREFRAME_NAMES['wf-phone'], w: 280, h: 560, text: 'iPhone Screen',
    svg: '<rect x="19" y="3" width="22" height="38" rx="4" fill="#fff"/><rect x="26" y="6" width="8" height="2.4" rx="1.2" fill="#0f172a"/><line x1="26" y1="37" x2="34" y2="37"/>'
  },
  {
    id: 'wf-android', cat: 'frames', name: WIREFRAME_NAMES['wf-android'], w: 280, h: 560, text: 'Android Screen',
    svg: '<rect x="19" y="3" width="22" height="38" rx="3" fill="#fff"/><circle cx="30" cy="6.5" r="1.3" fill="#0f172a"/><rect x="25" y="36" width="10" height="2" rx="1" fill="#94a3b8"/>'
  },
  {
    id: 'wf-tablet', cat: 'frames', name: WIREFRAME_NAMES['wf-tablet'], w: 560, h: 390, text: 'Tablet Landscape',
    svg: '<rect x="5" y="6" width="50" height="32" rx="4" fill="#fff"/><circle cx="9" cy="22" r="1.3" fill="#64748b"/>'
  },
  {
    id: 'wf-tablet-port', cat: 'frames', name: WIREFRAME_NAMES['wf-tablet-port'], w: 400, h: 540, text: 'Tablet Portrait',
    svg: '<rect x="14" y="3" width="32" height="38" rx="4" fill="#fff"/><circle cx="30" cy="7" r="1.2" fill="#64748b"/>'
  },
  {
    id: 'wf-laptop', cat: 'frames', name: WIREFRAME_NAMES['wf-laptop'], w: 620, h: 390, text: 'Laptop App',
    svg: '<rect x="9" y="6" width="42" height="26" rx="2.5" fill="#fff"/><path d="M3 32h54l-2 4H5l-2-4Z" fill="#cbd5e1"/>'
  },
  {
    id: 'wf-browser', cat: 'frames', name: WIREFRAME_NAMES['wf-browser'], w: 580, h: 380, text: 'https://app.wireboard.dev',
    svg: '<rect x="4" y="6" width="52" height="32" rx="3" fill="#fff"/><line x1="4" y1="13" x2="56" y2="13"/><circle cx="9" cy="9.5" r="1" fill="#ef4444"/><circle cx="13" cy="9.5" r="1" fill="#f59e0b"/>'
  },
  {
    id: 'wf-watch', cat: 'frames', name: WIREFRAME_NAMES['wf-watch'], w: 170, h: 210, text: 'Watch UI', defaultFill: '#0f172a',
    svg: '<rect x="24" y="3" width="12" height="7" rx="2" fill="#94a3b8"/><rect x="24" y="34" width="12" height="7" rx="2" fill="#94a3b8"/><rect x="17" y="9" width="26" height="26" rx="7" fill="#1e293b"/><rect x="43" y="16" width="2.5" height="6" rx="1" fill="#475569"/>'
  },

  // ---- Navigation (6) ----
  {
    id: 'wf-navbar', cat: 'nav', name: WIREFRAME_NAMES['wf-navbar'], w: 256, h: 48, text: 'Dashboard',
    svg: '<rect x="4" y="14" width="52" height="16" rx="2" fill="#fff"/><line x1="9" y1="22" x2="15" y2="22"/><line x1="21" y1="22" x2="38" y2="22" stroke-width="2.5"/><circle cx="49" cy="22" r="2.5"/>'
  },
  {
    id: 'wf-tabbar', cat: 'nav', name: WIREFRAME_NAMES['wf-tabbar'], w: 256, h: 52, text: 'Home | Search | Profile',
    svg: '<rect x="4" y="14" width="52" height="16" rx="2" fill="#fff"/><rect x="11" y="19" width="6" height="6" rx="1"/><circle cx="30" cy="22" r="3"/><rect x="43" y="19" width="6" height="6" rx="1"/>'
  },
  {
    id: 'wf-tabs', cat: 'nav', name: WIREFRAME_NAMES['wf-tabs'], w: 252, h: 38, text: 'Overview | Activity | Files',
    svg: '<rect x="4" y="15" width="52" height="14" rx="7" fill="#e2e8f0"/><rect x="6" y="17" width="17" height="10" rx="5" fill="#fff" stroke="none"/>'
  },
  {
    id: 'wf-sidebar', cat: 'nav', name: WIREFRAME_NAMES['wf-sidebar'], w: 176, h: 280, text: 'Overview\nAnalytics\nProjects\nTeam\nSettings',
    svg: '<rect x="6" y="5" width="18" height="34" rx="2" fill="#f1f5f9"/><line x1="10" y1="12" x2="20" y2="12"/><line x1="10" y1="18" x2="18" y2="18"/><line x1="10" y1="24" x2="20" y2="24"/><rect x="28" y="5" width="26" height="34" rx="2" fill="#fff" stroke-dasharray="2 2"/>'
  },
  {
    id: 'wf-breadcrumbs', cat: 'nav', name: WIREFRAME_NAMES['wf-breadcrumbs'], w: 250, h: 32, text: 'Home / Projects / WireBoard',
    svg: '<line x1="6" y1="22" x2="16" y2="22"/><path d="m20 19 3 3-3 3"/><line x1="27" y1="22" x2="37" y2="22"/><path d="m41 19 3 3-3 3"/><line x1="48" y1="22" x2="54" y2="22"/>'
  },
  {
    id: 'wf-pagination', cat: 'nav', name: WIREFRAME_NAMES['wf-pagination'], w: 220, h: 36, text: '1 | 2 | 3 | ... | 12',
    svg: '<rect x="8" y="16" width="8" height="12" rx="2" fill="#fff"/><rect x="20" y="16" width="8" height="12" rx="2" fill="#4f46e5" stroke="none"/><rect x="32" y="16" width="8" height="12" rx="2" fill="#fff"/><rect x="44" y="16" width="8" height="12" rx="2" fill="#fff"/>'
  },

  // ---- Inputs (10) ----
  {
    id: 'wf-button', cat: 'inputs', name: WIREFRAME_NAMES['wf-button'], w: 180, h: 44, text: 'Continue',
    svg: '<rect x="8" y="14" width="44" height="16" rx="5" fill="#4f46e5" stroke="none"/><line x1="20" y1="22" x2="40" y2="22" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'
  },
  {
    id: 'wf-btn-outline', cat: 'inputs', name: WIREFRAME_NAMES['wf-btn-outline'], w: 180, h: 44, text: 'Secondary',
    svg: '<rect x="8" y="14" width="44" height="16" rx="5" fill="#fff"/><line x1="20" y1="22" x2="40" y2="22" stroke-width="2.2" stroke-linecap="round"/>'
  },
  {
    id: 'wf-input', cat: 'inputs', name: WIREFRAME_NAMES['wf-input'], w: 236, h: 44, text: 'Email address...',
    svg: '<rect x="6" y="14" width="48" height="16" rx="3" fill="#fff"/><line x1="12" y1="22" x2="28" y2="22" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-textarea', cat: 'inputs', name: WIREFRAME_NAMES['wf-textarea'], w: 236, h: 86, text: 'Write your notes here...',
    svg: '<rect x="6" y="9" width="48" height="26" rx="3" fill="#fff"/><line x1="12" y1="16" x2="36" y2="16" stroke-opacity="0.4"/><line x1="12" y1="22" x2="28" y2="22" stroke-opacity="0.4"/>'
  },
  {
    id: 'wf-search', cat: 'inputs', name: WIREFRAME_NAMES['wf-search'], w: 236, h: 42, text: 'Search items...',
    svg: '<rect x="6" y="14" width="48" height="16" rx="8" fill="#fff"/><circle cx="15" cy="21.5" r="3"/><line x1="17.5" y1="24" x2="20" y2="26.5"/>'
  },
  {
    id: 'wf-dropdown', cat: 'inputs', name: WIREFRAME_NAMES['wf-dropdown'], w: 220, h: 44, text: 'Select option',
    svg: '<rect x="6" y="14" width="48" height="16" rx="3" fill="#fff"/><path d="m42 20 3 3 3-3"/>'
  },
  {
    id: 'wf-toggle', cat: 'inputs', name: WIREFRAME_NAMES['wf-toggle'], w: 196, h: 36, text: 'Push alerts',
    svg: '<rect x="14" y="15" width="32" height="14" rx="7" fill="#4f46e5" stroke="none"/><circle cx="39" cy="22" r="4.5" fill="#fff" stroke="none"/>'
  },
  {
    id: 'wf-check', cat: 'inputs', name: WIREFRAME_NAMES['wf-check'], w: 200, h: 34, text: 'Remember me',
    svg: '<rect x="8" y="16" width="12" height="12" rx="2" fill="#4f46e5" stroke="none"/><polyline points="11 22 13.5 24.5 17.5 19" stroke="#fff"/><line x1="26" y1="22" x2="50" y2="22"/>'
  },
  {
    id: 'wf-radio', cat: 'inputs', name: WIREFRAME_NAMES['wf-radio'], w: 210, h: 78, text: 'Monthly plan\nAnnual plan (Save 20%)',
    svg: '<circle cx="12" cy="16" r="5" fill="#fff"/><circle cx="12" cy="16" r="2.2" fill="#4f46e5" stroke="none"/><line x1="22" y1="16" x2="48" y2="16"/><circle cx="12" cy="30" r="5" fill="#fff"/><line x1="22" y1="30" x2="44" y2="30"/>'
  },
  {
    id: 'wf-slider', cat: 'inputs', name: WIREFRAME_NAMES['wf-slider'], w: 220, h: 38, text: 'Volume  72%',
    svg: '<line x1="8" y1="22" x2="52" y2="22" stroke="#cbd5e1" stroke-width="3"/><line x1="8" y1="22" x2="36" y2="22" stroke="#4f46e5" stroke-width="3"/><circle cx="36" cy="22" r="4.5" fill="#fff" stroke="#4f46e5"/>'
  },

  // ---- Content (9) ----
  {
    id: 'wf-image', cat: 'content', name: WIREFRAME_NAMES['wf-image'], w: 220, h: 140, text: 'Image',
    svg: '<rect x="8" y="7" width="44" height="30" rx="2" fill="#e2e8f0"/><line x1="8" y1="7" x2="52" y2="37" stroke-opacity="0.45"/><line x1="52" y1="7" x2="8" y2="37" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-video', cat: 'content', name: WIREFRAME_NAMES['wf-video'], w: 260, h: 156, text: '01:24 / 04:10',
    svg: '<rect x="7" y="7" width="46" height="30" rx="3" fill="#1e293b" stroke="none"/><polygon points="26,16 37,22 26,28" fill="#fff" stroke="none"/>'
  },
  {
    id: 'wf-card', cat: 'content', name: WIREFRAME_NAMES['wf-card'], w: 236, h: 150, text: 'Card Title\nShort description goes here',
    svg: '<rect x="8" y="6" width="44" height="32" rx="4" fill="#fff"/><rect x="13" y="11" width="34" height="12" rx="2" fill="#e2e8f0" stroke="none"/><line x1="13" y1="28" x2="36" y2="28" stroke-width="2.2"/><line x1="13" y1="33" x2="44" y2="33" stroke-opacity="0.4"/>'
  },
  {
    id: 'wf-chart', cat: 'content', name: WIREFRAME_NAMES['wf-chart'], w: 248, h: 146, text: 'Weekly Usage',
    svg: '<rect x="8" y="7" width="44" height="30" rx="3" fill="#fff"/><rect x="14" y="24" width="6" height="9" fill="#94a3b8" stroke="none"/><rect x="23" y="17" width="6" height="16" fill="#64748b" stroke="none"/><rect x="32" y="21" width="6" height="12" fill="#94a3b8" stroke="none"/><rect x="41" y="13" width="6" height="20" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-linechart', cat: 'content', name: WIREFRAME_NAMES['wf-linechart'], w: 248, h: 146, text: 'Growth Trend',
    svg: '<rect x="8" y="7" width="44" height="30" rx="3" fill="#fff"/><polyline points="13,30 22,23 30,26 40,14 48,18" stroke="#4f46e5" stroke-width="2.2"/>'
  },
  {
    id: 'wf-avatar', cat: 'content', name: WIREFRAME_NAMES['wf-avatar'], w: 236, h: 58, text: 'Alex Rivera\nProduct Designer',
    svg: '<rect x="4" y="10" width="52" height="24" rx="4" fill="#fff"/><circle cx="16" cy="22" r="6" fill="#cbd5e1"/><line x1="27" y1="19" x2="46" y2="19" stroke-width="2.2"/><line x1="27" y1="25" x2="40" y2="25" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-kpi', cat: 'content', name: WIREFRAME_NAMES['wf-kpi'], w: 174, h: 92, text: 'Active Users\n12,480  +14%',
    svg: '<rect x="8" y="8" width="44" height="28" rx="4" fill="#fff"/><line x1="14" y1="16" x2="28" y2="16" stroke-opacity="0.5"/><line x1="14" y1="26" x2="36" y2="26" stroke-width="3.5"/>'
  },
  {
    id: 'wf-table', cat: 'content', name: WIREFRAME_NAMES['wf-table'], w: 300, h: 150, text: 'Item | Status | Owner\nCanvas | Done | Maya\nWireframe | Active | Alex\nExport | Review | Sam',
    svg: '<rect x="6" y="7" width="48" height="30" rx="2" fill="#fff"/><line x1="6" y1="16" x2="54" y2="16"/><line x1="6" y1="25" x2="54" y2="25"/><line x1="22" y1="7" x2="22" y2="37"/><line x1="38" y1="7" x2="38" y2="37"/>'
  },
  {
    id: 'wf-textblock', cat: 'content', name: WIREFRAME_NAMES['wf-textblock'], w: 236, h: 92, text: 'Section Heading\nLorem ipsum dolor sit amet, consectetur adipiscing elit.',
    svg: '<line x1="8" y1="13" x2="34" y2="13" stroke-width="3"/><line x1="8" y1="21" x2="50" y2="21" stroke-opacity="0.45"/><line x1="8" y1="27" x2="46" y2="27" stroke-opacity="0.45"/><line x1="8" y1="33" x2="38" y2="33" stroke-opacity="0.45"/>'
  },

  // ---- Overlays & Misc (3) ----
  {
    id: 'wf-modal', cat: 'overlays', name: WIREFRAME_NAMES['wf-modal'], w: 270, h: 168, text: 'Confirm Action\nAre you sure you want to publish this prototype?\nCancel | Publish',
    svg: '<rect x="9" y="7" width="42" height="30" rx="4" fill="#fff"/><line x1="15" y1="14" x2="34" y2="14" stroke-width="2.4"/><line x1="15" y1="21" x2="44" y2="21" stroke-opacity="0.4"/><rect x="33" y="27" width="13" height="6" rx="1.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-toast', cat: 'overlays', name: WIREFRAME_NAMES['wf-toast'], w: 260, h: 48, text: 'Changes saved automatically',
    svg: '<rect x="5" y="14" width="50" height="16" rx="4" fill="#e0e7ff" stroke="#4f46e5"/><circle cx="13" cy="22" r="2.8" fill="#4f46e5" stroke="none"/><line x1="20" y1="22" x2="46" y2="22"/>'
  },
  {
    id: 'wf-badge', cat: 'overlays', name: WIREFRAME_NAMES['wf-badge'], w: 96, h: 28, text: 'NEW v2.0',
    svg: '<rect x="14" y="15" width="32" height="14" rx="7" fill="#e0e7ff" stroke="#4f46e5"/><line x1="22" y1="22" x2="38" y2="22" stroke="#4f46e5"/>'
  },
  // ---- Expanded UI Kit (12+ new elements) ----
  {
    id: 'wf-stepper', cat: 'nav', name: WIREFRAME_NAMES['wf-stepper'], w: 300, h: 56, text: '1. Cart | 2. Pay | 3. Done',
    svg: '<circle cx="14" cy="22" r="5" fill="#4f46e5" stroke="none"/><line x1="19" y1="22" x2="25" y2="22" stroke="#4f46e5"/><circle cx="30" cy="22" r="5" fill="#fff" stroke="#4f46e5"/><line x1="35" y1="22" x2="41" y2="22" stroke="#cbd5e1"/><circle cx="46" cy="22" r="5" fill="#fff" stroke="#cbd5e1"/>'
  },
  {
    id: 'wf-fab', cat: 'nav', name: WIREFRAME_NAMES['wf-fab'], w: 56, h: 56, text: '+',
    svg: '<circle cx="30" cy="22" r="13" fill="#4f46e5" stroke="none"/><line x1="24" y1="22" x2="36" y2="22" stroke="#fff" stroke-width="2.4"/><line x1="30" y1="16" x2="30" y2="28" stroke="#fff" stroke-width="2.4"/>'
  },
  {
    id: 'wf-accordion', cat: 'nav', name: WIREFRAME_NAMES['wf-accordion'], w: 260, h: 86, text: 'Shipping details\nFree standard delivery in 3-5 days.',
    svg: '<rect x="6" y="7" width="48" height="30" rx="3" fill="#fff"/><line x1="6" y1="18" x2="54" y2="18"/><path d="m45 11 3 3 3-3"/><line x1="12" y1="25" x2="40" y2="25" stroke-opacity="0.45"/><line x1="12" y1="31" x2="32" y2="31" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-datepicker', cat: 'inputs', name: WIREFRAME_NAMES['wf-datepicker'], w: 220, h: 44, text: 'Dec 31, 2026',
    svg: '<rect x="6" y="14" width="48" height="16" rx="3" fill="#fff"/><rect x="40" y="17" width="10" height="10" rx="1.5"/><line x1="40" y1="21" x2="50" y2="21"/>'
  },
  {
    id: 'wf-otp', cat: 'inputs', name: WIREFRAME_NAMES['wf-otp'], w: 240, h: 52, text: '4 | 2 | 9 | •',
    svg: '<rect x="8" y="14" width="9" height="16" rx="2" fill="#fff"/><rect x="20" y="14" width="9" height="16" rx="2" fill="#fff"/><rect x="32" y="14" width="9" height="16" rx="2" fill="#fff"/><rect x="44" y="14" width="9" height="16" rx="2" fill="#fff"/>'
  },
  {
    id: 'wf-upload', cat: 'inputs', name: WIREFRAME_NAMES['wf-upload'], w: 250, h: 112, text: 'Drop files here or browse',
    svg: '<rect x="6" y="7" width="48" height="30" rx="4" fill="#f8fafc" stroke-dasharray="3 2"/><path d="M30 27V17m0 0-4 4m4-4 4 4"/>'
  },
  {
    id: 'wf-rating', cat: 'inputs', name: WIREFRAME_NAMES['wf-rating'], w: 180, h: 36, text: '4.5 / 5',
    svg: '<polygon points="14,15 16,20 21,20 17,23 18,28 14,25 10,28 11,23 7,20 12,20" fill="#f59e0b" stroke="none"/><polygon points="29,15 31,20 36,20 32,23 33,28 29,25 25,28 26,23 22,20 27,20" fill="#f59e0b" stroke="none"/><polygon points="44,15 46,20 51,20 47,23 48,28 44,25 40,28 41,23 37,20 42,20" fill="#cbd5e1" stroke="none"/>'
  },
  {
    id: 'wf-progress', cat: 'content', name: WIREFRAME_NAMES['wf-progress'], w: 236, h: 42, text: 'Upload progress  68%',
    svg: '<rect x="6" y="18" width="48" height="8" rx="4" fill="#e2e8f0" stroke="none"/><rect x="6" y="18" width="32" height="8" rx="4" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-donut', cat: 'content', name: WIREFRAME_NAMES['wf-donut'], w: 168, h: 168, text: '68%\nComplete',
    svg: '<circle cx="30" cy="22" r="13" stroke="#e2e8f0" stroke-width="5"/><path d="M30 9a13 13 0 1 1-11 20" stroke="#4f46e5" stroke-width="5" stroke-linecap="round"/>'
  },
  {
    id: 'wf-chat', cat: 'content', name: WIREFRAME_NAMES['wf-chat'], w: 240, h: 66, text: 'Looks super clean! Ready to ship.',
    svg: '<rect x="8" y="10" width="42" height="22" rx="8" fill="#e0e7ff" stroke="#4f46e5"/><line x1="15" y1="18" x2="40" y2="18"/><line x1="15" y1="24" x2="32" y2="24" stroke-opacity="0.5"/>'
  },
  {
    id: 'wf-timeline', cat: 'content', name: WIREFRAME_NAMES['wf-timeline'], w: 248, h: 126, text: 'Spec approved • 2m ago\nWireframe pushed • 1h ago\nKickoff meeting • Yesterday',
    svg: '<line x1="14" y1="10" x2="14" y2="34" stroke="#cbd5e1"/><circle cx="14" cy="12" r="3" fill="#4f46e5" stroke="none"/><circle cx="14" cy="22" r="3" fill="#64748b" stroke="none"/><circle cx="14" cy="32" r="3" fill="#94a3b8" stroke="none"/><line x1="23" y1="12" x2="48" y2="12"/><line x1="23" y1="22" x2="44" y2="22"/><line x1="23" y1="32" x2="40" y2="32"/>'
  },
  {
    id: 'wf-calendar', cat: 'content', name: WIREFRAME_NAMES['wf-calendar'], w: 216, h: 184, text: 'December 2026',
    svg: '<rect x="10" y="6" width="40" height="32" rx="3" fill="#fff"/><line x1="10" y1="14" x2="50" y2="14"/><circle cx="26" cy="24" r="3.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-map', cat: 'content', name: WIREFRAME_NAMES['wf-map'], w: 240, h: 140, text: 'Hyderabad, IN',
    svg: '<rect x="6" y="7" width="48" height="30" rx="3" fill="#e2e8f0"/><path d="M6 25l16-6 12 8 20-10" stroke="#94a3b8" stroke-width="1.5"/><circle cx="30" cy="19" r="4" fill="#ef4444" stroke="#fff" stroke-width="1.5"/>'
  },
  {
    id: 'wf-tooltip', cat: 'overlays', name: WIREFRAME_NAMES['wf-tooltip'], w: 184, h: 48, text: 'Double-tap to edit text',
    svg: '<rect x="8" y="12" width="44" height="18" rx="5" fill="#0f172a" stroke="none"/><polygon points="27,30 33,30 30,35" fill="#0f172a" stroke="none"/>'
  },
  {
    id: 'wf-empty', cat: 'overlays', name: WIREFRAME_NAMES['wf-empty'], w: 240, h: 162, text: 'No items yet\nTap + to create your first item',
    svg: '<rect x="8" y="6" width="44" height="32" rx="4" fill="#fff" stroke-dasharray="3 2"/><circle cx="30" cy="17" r="5" fill="#e2e8f0" stroke="none"/><line x1="18" y1="27" x2="42" y2="27"/>'
  },
  // ---- Core Primitives (12 new) ----
  {
    id: 'wf-segmented', cat: 'inputs', name: WIREFRAME_NAMES['wf-segmented'], w: 240, h: 38, text: 'Day | Week | Month',
    svg: '<rect x="5" y="15" width="50" height="14" rx="4" fill="#e2e8f0" stroke="none"/><rect x="7" y="17" width="16" height="10" rx="3" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-tags', cat: 'inputs', name: WIREFRAME_NAMES['wf-tags'], w: 270, h: 36, text: 'Design | React | Wireframe',
    svg: '<rect x="5" y="16" width="16" height="12" rx="6" fill="#e0e7ff" stroke="#4f46e5"/><rect x="24" y="16" width="15" height="12" rx="6" fill="#f1f5f9"/><rect x="42" y="16" width="13" height="12" rx="6" fill="#f1f5f9"/>'
  },
  {
    id: 'wf-stepper-input', cat: 'inputs', name: WIREFRAME_NAMES['wf-stepper-input'], w: 136, h: 40, text: '2',
    svg: '<rect x="10" y="14" width="40" height="16" rx="3" fill="#fff"/><line x1="21" y1="14" x2="21" y2="30"/><line x1="39" y1="14" x2="39" y2="30"/><line x1="14" y1="22" x2="18" y2="22"/><line x1="42" y1="22" x2="46" y2="22"/><line x1="44" y1="20" x2="44" y2="24"/>'
  },
  {
    id: 'wf-field', cat: 'inputs', name: WIREFRAME_NAMES['wf-field'], w: 256, h: 82, text: 'Email address\nalex@acme.co\nWe never share your email.',
    svg: '<line x1="7" y1="10" x2="24" y2="10" stroke-width="2"/><rect x="7" y="14" width="46" height="14" rx="3" fill="#fff"/><line x1="7" y1="33" x2="34" y2="33" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-richtext', cat: 'inputs', name: WIREFRAME_NAMES['wf-richtext'], w: 300, h: 146, text: 'Write formatted notes, specs, or comments here...',
    svg: '<rect x="6" y="6" width="48" height="32" rx="3" fill="#fff"/><line x1="6" y1="15" x2="54" y2="15"/><line x1="11" y1="10.5" x2="26" y2="10.5" stroke-width="2"/><line x1="11" y1="22" x2="42" y2="22" stroke-opacity="0.45"/><line x1="11" y1="28" x2="34" y2="28" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-alert', cat: 'overlays', name: WIREFRAME_NAMES['wf-alert'], w: 290, h: 74, text: 'info: Heads up\nYour changes will apply to all team members.',
    svg: '<rect x="5" y="11" width="50" height="22" rx="4" fill="#dbeafe" stroke="#2563eb"/><circle cx="13" cy="22" r="3" fill="#2563eb" stroke="none"/><line x1="20" y1="19" x2="42" y2="19" stroke-width="2"/><line x1="20" y1="25" x2="48" y2="25" stroke-opacity="0.5"/>'
  },
  {
    id: 'wf-drawer', cat: 'overlays', name: WIREFRAME_NAMES['wf-drawer'], w: 270, h: 320, text: 'Filter Results\nStatus\nAssignee\nDate Range\nApply Filters',
    svg: '<rect x="24" y="4" width="30" height="36" rx="3" fill="#fff"/><line x1="24" y1="12" x2="54" y2="12"/><rect x="28" y="16" width="22" height="5" rx="1.5" fill="#f1f5f9"/><rect x="28" y="24" width="22" height="5" rx="1.5" fill="#f1f5f9"/><rect x="28" y="33" width="22" height="4" rx="1.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-popover', cat: 'overlays', name: WIREFRAME_NAMES['wf-popover'], w: 196, h: 150, text: 'Edit details\nDuplicate\nShare link\n---\nDelete',
    svg: '<rect x="12" y="5" width="36" height="34" rx="4" fill="#fff"/><rect x="15" y="9" width="30" height="6" rx="2" fill="#e0e7ff" stroke="none"/><line x1="16" y1="20" x2="36" y2="20" stroke-opacity="0.5"/><line x1="16" y1="26" x2="38" y2="26" stroke-opacity="0.5"/><line x1="16" y1="33" x2="30" y2="33" stroke="#dc2626"/>'
  },
  {
    id: 'wf-skeleton', cat: 'content', name: WIREFRAME_NAMES['wf-skeleton'], w: 248, h: 150, text: '',
    svg: '<rect x="8" y="6" width="44" height="32" rx="4" fill="#fff"/><circle cx="16" cy="14" r="4" fill="#e2e8f0" stroke="none"/><rect x="23" y="11" width="22" height="3" rx="1.5" fill="#e2e8f0" stroke="none"/><rect x="12" y="22" width="36" height="11" rx="2" fill="#e2e8f0" stroke="none"/>'
  },
  {
    id: 'wf-avatargroup', cat: 'content', name: WIREFRAME_NAMES['wf-avatargroup'], w: 164, h: 46, text: 'AR | MC | RP | +4',
    svg: '<circle cx="16" cy="22" r="7" fill="#e0e7ff" stroke="#fff"/><circle cx="25" cy="22" r="7" fill="#dbeafe" stroke="#fff"/><circle cx="34" cy="22" r="7" fill="#dcfce7" stroke="#fff"/><circle cx="43" cy="22" r="7" fill="#4f46e5" stroke="#fff"/>'
  },
  {
    id: 'wf-carousel', cat: 'content', name: WIREFRAME_NAMES['wf-carousel'], w: 280, h: 168, text: 'Slide 1 of 4',
    svg: '<rect x="6" y="7" width="48" height="26" rx="3" fill="#e2e8f0"/><path d="m12 20 3-3m-3 3 3 3M48 20l-3-3m3 3-3 3"/><circle cx="24" cy="37" r="1.6" fill="#4f46e5" stroke="none"/><circle cx="30" cy="37" r="1.3" fill="#94a3b8" stroke="none"/><circle cx="36" cy="37" r="1.3" fill="#94a3b8" stroke="none"/>'
  },
  {
    id: 'wf-audio', cat: 'content', name: WIREFRAME_NAMES['wf-audio'], w: 268, h: 58, text: '01:42',
    svg: '<rect x="4" y="12" width="52" height="20" rx="5" fill="#fff"/><circle cx="13" cy="22" r="5" fill="#4f46e5" stroke="none"/><line x1="23" y1="19" x2="23" y2="25" stroke="#4f46e5" stroke-width="2"/><line x1="28" y1="16" x2="28" y2="28" stroke="#4f46e5" stroke-width="2"/><line x1="33" y1="18" x2="33" y2="26" stroke="#94a3b8" stroke-width="2"/><line x1="38" y1="15" x2="38" y2="29" stroke="#94a3b8" stroke-width="2"/>'
  },

  // ---- Mid-Fidelity Navigation (4) ----
  {
    id: 'wf-mf-appheader', cat: 'mf-nav', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-appheader'], w: 560, h: 64,
    text: 'Acme Studio | Dashboard | Projects | Billing | New',
    svg: '<rect x="3" y="11" width="54" height="22" rx="4" fill="#fff"/><rect x="7" y="17" width="8" height="10" rx="2" fill="#4f46e5" stroke="none"/><line x1="19" y1="22" x2="29" y2="22" stroke-width="2"/><line x1="33" y1="22" x2="40" y2="22" stroke-opacity="0.45"/><rect x="44" y="17" width="9" height="10" rx="2.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-meganav', cat: 'mf-nav', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-meganav'], w: 460, h: 196,
    text: 'Product | Solutions | Pricing\nAnalytics\nAutomations\nIntegrations\nSecurity',
    svg: '<rect x="4" y="5" width="52" height="10" rx="2" fill="#fff"/><rect x="4" y="18" width="52" height="21" rx="3" fill="#fff"/><line x1="10" y1="24" x2="24" y2="24" stroke-width="2"/><line x1="10" y1="30" x2="22" y2="30" stroke-opacity="0.45"/><rect x="32" y="22" width="18" height="13" rx="2" fill="#e0e7ff" stroke="none"/>'
  },
  {
    id: 'wf-mf-cmdbar', cat: 'mf-nav', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-cmdbar'], w: 360, h: 210,
    text: 'Search commands or jump to...\nCreate new board\nOpen Wireframe Kit\nExport SVG\nToggle Dark Mode',
    svg: '<rect x="8" y="4" width="44" height="36" rx="4" fill="#fff"/><line x1="8" y1="14" x2="52" y2="14"/><circle cx="15" cy="9" r="2.2"/><rect x="13" y="19" width="34" height="6" rx="1.5" fill="#e0e7ff" stroke="none"/><line x1="13" y1="30" x2="36" y2="30" stroke-opacity="0.45"/><line x1="13" y1="35" x2="32" y2="35" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-mf-bottomsheet', cat: 'mf-nav', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-bottomsheet'], w: 300, h: 210,
    text: 'Share Board\nCopy link\nExport as SVG\nInvite collaborators\nCancel',
    svg: '<rect x="12" y="6" width="36" height="34" rx="5" fill="#fff"/><line x1="25" y1="10" x2="35" y2="10" stroke="#94a3b8" stroke-width="2"/><line x1="18" y1="18" x2="34" y2="18" stroke-width="2.2"/><line x1="18" y1="25" x2="40" y2="25" stroke-opacity="0.45"/><line x1="18" y1="31" x2="38" y2="31" stroke-opacity="0.45"/>'
  },

  // ---- Mid-Fidelity Forms (5) ----
  {
    id: 'wf-mf-login', cat: 'mf-forms', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-login'], w: 320, h: 290,
    text: 'Welcome Back\nSign in to your workspace\nWork email\nPassword\nSign In',
    svg: '<rect x="11" y="4" width="38" height="36" rx="4" fill="#fff"/><line x1="17" y1="11" x2="34" y2="11" stroke-width="2.4"/><rect x="16" y="16" width="28" height="6" rx="1.5" fill="#f8fafc"/><rect x="16" y="24" width="28" height="6" rx="1.5" fill="#f8fafc"/><rect x="16" y="32" width="28" height="5" rx="1.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-signup', cat: 'mf-forms', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-signup'], w: 340, h: 330,
    text: 'Create Account\nFull name\nEmail address\nPassword\nCreate Free Account',
    svg: '<rect x="10" y="3" width="40" height="38" rx="4" fill="#fff"/><line x1="16" y1="9" x2="35" y2="9" stroke-width="2.2"/><rect x="15" y="14" width="14" height="5" rx="1.2" fill="#f8fafc"/><rect x="31" y="14" width="14" height="5" rx="1.2" fill="#f8fafc"/><rect x="15" y="21" width="30" height="5" rx="1.2" fill="#f8fafc"/><rect x="15" y="28" width="30" height="5" rx="1.2" fill="#f8fafc"/><rect x="15" y="35" width="30" height="4" rx="1.2" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-checkout', cat: 'mf-forms', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-checkout'], w: 340, h: 280,
    text: 'Payment Details\nCard number •••• 4242\nMM / YY | CVC\nPay $49.00',
    svg: '<rect x="8" y="4" width="44" height="36" rx="4" fill="#fff"/><line x1="14" y1="11" x2="32" y2="11" stroke-width="2.2"/><rect x="14" y="16" width="32" height="6" rx="1.5" fill="#f8fafc"/><rect x="14" y="24" width="15" height="5" rx="1.5" fill="#f8fafc"/><rect x="31" y="24" width="15" height="5" rx="1.5" fill="#f8fafc"/><rect x="14" y="32" width="32" height="5" rx="1.5" fill="#059669" stroke="none"/>'
  },
  {
    id: 'wf-mf-settings', cat: 'mf-forms', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-settings'], w: 380, h: 250,
    text: 'Profile Settings\nAlex Rivera\nalex@acme.co\nEmail notifications\nSave Changes',
    svg: '<rect x="6" y="4" width="48" height="36" rx="4" fill="#fff"/><circle cx="15" cy="14" r="4.5" fill="#cbd5e1"/><line x1="23" y1="12" x2="40" y2="12" stroke-width="2"/><line x1="23" y1="17" x2="35" y2="17" stroke-opacity="0.45"/><rect x="11" y="24" width="38" height="5" rx="1.5" fill="#f8fafc"/><rect x="34" y="32" width="15" height="5" rx="1.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-filterbar', cat: 'mf-forms', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-filterbar'], w: 540, h: 58,
    text: 'Search projects... | Status: Active | Sort: Latest | Reset',
    svg: '<rect x="3" y="13" width="54" height="18" rx="4" fill="#fff"/><rect x="7" y="17" width="19" height="10" rx="2" fill="#f1f5f9" stroke-opacity="0.6"/><rect x="29" y="17" width="11" height="10" rx="5" fill="#e0e7ff" stroke="none"/><rect x="43" y="17" width="10" height="10" rx="5" fill="#f1f5f9" stroke="none"/>'
  },

  // ---- Mid-Fidelity Cards (6) ----
  {
    id: 'wf-mf-product', cat: 'mf-cards', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-product'], w: 248, h: 310,
    text: 'Wireless Headset\n$129.00\n4.8 (240 reviews)\nAdd to Cart',
    svg: '<rect x="12" y="3" width="36" height="38" rx="4" fill="#fff"/><rect x="15" y="6" width="30" height="15" rx="2" fill="#e2e8f0" stroke="none"/><line x1="16" y1="26" x2="36" y2="26" stroke-width="2.2"/><line x1="16" y1="31" x2="27" y2="31" stroke="#4f46e5" stroke-width="2"/><rect x="16" y="34" width="28" height="4.5" rx="1.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-pricing', cat: 'mf-cards', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-pricing'], w: 256, h: 316,
    text: 'Pro Plan\n$29 / month\nUnlimited boards\nPriority export\nTeam collaboration\nStart Free Trial',
    svg: '<rect x="12" y="3" width="36" height="38" rx="4" fill="#fff"/><rect x="29" y="6" width="15" height="5" rx="2.5" fill="#e0e7ff" stroke="none"/><line x1="17" y1="16" x2="33" y2="16" stroke-width="3"/><line x1="17" y1="23" x2="40" y2="23" stroke-opacity="0.45"/><line x1="17" y1="28" x2="38" y2="28" stroke-opacity="0.45"/><rect x="16" y="33" width="28" height="5" rx="1.5" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-article', cat: 'mf-cards', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-article'], w: 290, h: 250,
    text: 'DESIGN SYSTEMS\nScaling Mid-Fi Wireframes\nPractical patterns for product teams\nMaya Chen • 5 min read',
    svg: '<rect x="8" y="4" width="44" height="36" rx="4" fill="#fff"/><rect x="8" y="4" width="44" height="15" rx="3" fill="#e2e8f0" stroke="none"/><line x1="13" y1="25" x2="40" y2="25" stroke-width="2.2"/><line x1="13" y1="30" x2="46" y2="30" stroke-opacity="0.4"/><circle cx="15" cy="35" r="2.2" fill="#cbd5e1"/><line x1="20" y1="35" x2="34" y2="35" stroke-opacity="0.45"/>'
  },
  {
    id: 'wf-mf-testimonial', cat: 'mf-cards', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-testimonial'], w: 290, h: 170,
    text: '"WireBoard cut our sprint review prep time in half."\nAlex Rivera\nVP Product, Northstar',
    svg: '<rect x="6" y="7" width="48" height="30" rx="4" fill="#fff"/><line x1="12" y1="15" x2="46" y2="15" stroke-width="1.8"/><line x1="12" y1="21" x2="38" y2="21" stroke-opacity="0.5"/><circle cx="15" cy="29" r="3.5" fill="#cbd5e1"/><line x1="22" y1="28" x2="36" y2="28" stroke-width="1.8"/><line x1="22" y1="32" x2="32" y2="32" stroke-opacity="0.4"/>'
  },
  {
    id: 'wf-mf-team', cat: 'mf-cards', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-team'], w: 224, h: 218,
    text: 'Riya Patel\nLead Designer\nOnline\nMessage',
    svg: '<rect x="13" y="4" width="34" height="36" rx="4" fill="#fff"/><circle cx="30" cy="14" r="6" fill="#cbd5e1"/><circle cx="34.5" cy="18" r="2" fill="#10b981" stroke="#fff"/><line x1="20" y1="25" x2="40" y2="25" stroke-width="2"/><line x1="23" y1="30" x2="37" y2="30" stroke-opacity="0.45"/><rect x="18" y="33" width="24" height="4.5" rx="2" fill="#e0e7ff" stroke="none"/>'
  },
  {
    id: 'wf-mf-notif', cat: 'mf-cards', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-notif'], w: 300, h: 86,
    text: 'Comment on Mobile Flow\n"Looks great — ship v2!" • 2m ago',
    svg: '<rect x="4" y="11" width="52" height="22" rx="4" fill="#fff"/><circle cx="13" cy="22" r="4.5" fill="#e0e7ff" stroke="#4f46e5"/><line x1="22" y1="19" x2="44" y2="19" stroke-width="2.2"/><line x1="22" y1="25" x2="49" y2="25" stroke-opacity="0.45"/>'
  },

  // ---- Mid-Fidelity Data & Dashboards (6) ----
  {
    id: 'wf-mf-dashboard', cat: 'mf-data', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-dashboard'], w: 540, h: 310,
    text: 'Product Analytics\nActive Users | Conversion | Revenue\n24,810 | 4.8% | $48.2k',
    svg: '<rect x="4" y="4" width="52" height="36" rx="3" fill="#fff"/><rect x="8" y="10" width="13" height="10" rx="1.5" fill="#f1f5f9"/><rect x="23.5" y="10" width="13" height="10" rx="1.5" fill="#f1f5f9"/><rect x="39" y="10" width="13" height="10" rx="1.5" fill="#f1f5f9"/><rect x="8" y="23" width="29" height="13" rx="1.5" fill="#e0e7ff" stroke="none"/><rect x="39" y="23" width="13" height="13" rx="1.5" fill="#f1f5f9"/>'
  },
  {
    id: 'wf-mf-kpigrid', cat: 'mf-data', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-kpigrid'], w: 540, h: 96,
    text: 'MRR | $42,400 | +18%\nUsers | 18,920 | +12%\nChurn | 1.4% | -0.3%',
    svg: '<rect x="4" y="12" width="16" height="20" rx="2.5" fill="#fff"/><rect x="22" y="12" width="16" height="20" rx="2.5" fill="#fff"/><rect x="40" y="12" width="16" height="20" rx="2.5" fill="#fff"/><line x1="7" y1="22" x2="16" y2="22" stroke-width="2.4"/><line x1="25" y1="22" x2="34" y2="22" stroke-width="2.4"/><line x1="43" y1="22" x2="52" y2="22" stroke-width="2.4"/>'
  },
  {
    id: 'wf-mf-revenue', cat: 'mf-data', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-revenue'], w: 360, h: 220,
    text: 'Monthly Revenue\n$84,250  +22.4%\n7D | 30D | 12M',
    svg: '<rect x="6" y="5" width="48" height="34" rx="4" fill="#fff"/><line x1="12" y1="12" x2="28" y2="12" stroke-width="2.4"/><rect x="35" y="9" width="14" height="5" rx="2" fill="#f1f5f9" stroke="none"/><polyline points="12,31 20,25 28,27 36,18 47,21" stroke="#4f46e5" stroke-width="2.2"/>'
  },
  {
    id: 'wf-mf-kanban', cat: 'mf-data', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-kanban'], w: 236, h: 300,
    text: 'In Progress (3)\nWireframe kit panel\nCanvas element resize\nDark mode contrast',
    svg: '<rect x="12" y="3" width="36" height="38" rx="3" fill="#f1f5f9"/><rect x="16" y="11" width="28" height="8" rx="2" fill="#fff"/><rect x="16" y="21" width="28" height="8" rx="2" fill="#fff"/><rect x="16" y="31" width="28" height="7" rx="2" fill="#fff"/>'
  },
  {
    id: 'wf-mf-leaderboard', cat: 'mf-data', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-leaderboard'], w: 300, h: 220,
    text: 'Top Contributors\nMaya Chen | 142 pts\nAlex Rivera | 128 pts\nSamira Nair | 114 pts',
    svg: '<rect x="7" y="4" width="46" height="36" rx="4" fill="#fff"/><line x1="13" y1="11" x2="32" y2="11" stroke-width="2.2"/><circle cx="15" cy="19" r="2.8" fill="#f59e0b" stroke="none"/><line x1="21" y1="19" x2="46" y2="19"/><circle cx="15" cy="27" r="2.8" fill="#94a3b8" stroke="none"/><line x1="21" y1="27" x2="43" y2="27"/><circle cx="15" cy="34" r="2.8" fill="#d97706" stroke="none"/><line x1="21" y1="34" x2="40" y2="34"/>'
  },
  {
    id: 'wf-mf-ordersummary', cat: 'mf-data', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-ordersummary'], w: 280, h: 230,
    text: 'Order Summary\nPro Annual | $288.00\nTeam Add-on | $60.00\nDiscount | -$48.00\nTotal | $300.00',
    svg: '<rect x="10" y="4" width="40" height="36" rx="4" fill="#fff"/><line x1="15" y1="11" x2="34" y2="11" stroke-width="2.2"/><line x1="15" y1="18" x2="45" y2="18" stroke-opacity="0.45"/><line x1="15" y1="24" x2="45" y2="24" stroke-opacity="0.45"/><line x1="15" y1="30" x2="45" y2="30" stroke-width="1.2"/><line x1="15" y1="35" x2="45" y2="35" stroke-width="2.4"/>'
  },

  // ---- Mid-Fidelity Layouts & Sections (4) ----
  {
    id: 'wf-mf-hero', cat: 'mf-layouts', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-hero'], w: 580, h: 270,
    text: 'Design faster together\nSketch, wireframe, and collaborate on an infinite canvas.\nGet Started | Watch Demo',
    svg: '<rect x="3" y="4" width="54" height="36" rx="3" fill="#fff"/><line x1="8" y1="14" x2="28" y2="14" stroke-width="3"/><line x1="8" y1="20" x2="26" y2="20" stroke-opacity="0.45"/><rect x="8" y="26" width="12" height="6" rx="2" fill="#4f46e5" stroke="none"/><rect x="33" y="10" width="20" height="24" rx="3" fill="#e2e8f0" stroke="none"/>'
  },
  {
    id: 'wf-mf-features', cat: 'mf-layouts', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-features'], w: 560, h: 170,
    text: 'Fast Canvas | Wireframe Kit | Dark Mode',
    svg: '<rect x="4" y="8" width="16" height="28" rx="3" fill="#fff"/><circle cx="12" cy="16" r="3" fill="#e0e7ff" stroke="none"/><line x1="7" y1="25" x2="17" y2="25" stroke-width="1.8"/><rect x="22" y="8" width="16" height="28" rx="3" fill="#fff"/><circle cx="30" cy="16" r="3" fill="#e0e7ff" stroke="none"/><line x1="25" y1="25" x2="35" y2="25" stroke-width="1.8"/><rect x="40" y="8" width="16" height="28" rx="3" fill="#fff"/><circle cx="48" cy="16" r="3" fill="#e0e7ff" stroke="none"/><line x1="43" y1="25" x2="53" y2="25" stroke-width="1.8"/>'
  },
  {
    id: 'wf-mf-pricingrow', cat: 'mf-layouts', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-pricingrow'], w: 580, h: 240,
    text: 'Starter | $0\nPro | $29\nEnterprise | Custom',
    svg: '<rect x="4" y="9" width="16" height="27" rx="2.5" fill="#fff"/><rect x="22" y="5" width="16" height="31" rx="2.5" fill="#fff" stroke="#4f46e5" stroke-width="2"/><rect x="40" y="9" width="16" height="27" rx="2.5" fill="#fff"/><rect x="25" y="29" width="10" height="4" rx="1" fill="#4f46e5" stroke="none"/>'
  },
  {
    id: 'wf-mf-footer', cat: 'mf-layouts', fidelity: 'mid', name: WIREFRAME_NAMES['wf-mf-footer'], w: 580, h: 146,
    text: 'WireBoard Pro | Product | Company | Support\n© 2026 WireBoard Inc.',
    svg: '<rect x="3" y="10" width="54" height="24" rx="3" fill="#0f172a" stroke="none"/><line x1="8" y1="18" x2="18" y2="18" stroke="#fff" stroke-width="2.2"/><line x1="25" y1="18" x2="33" y2="18" stroke="#94a3b8"/><line x1="37" y1="18" x2="45" y2="18" stroke="#94a3b8"/><line x1="8" y1="27" x2="52" y2="27" stroke="#334155"/>'
  },

];
