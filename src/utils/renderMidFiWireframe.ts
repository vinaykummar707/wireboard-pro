import type { CanvasElement } from '../types/canvas';
import { getContrastTextColor } from '../theme/tokens';
import { buildWfFont, resolveWireframePalette } from '../theme/wireframeTheme';
import { drawWrappedText, roundRectPath, strokeWithSketch, type DrawingContext } from './renderer';

export function drawMidFiWireframe(
  c: DrawingContext,
  el: CanvasElement,
  b: { x: number; y: number; w: number; h: number },
  stroke: string,
  fill: string,
  sw: number,
  dash: number[],
  hideText: boolean,
  isDark: boolean,
  ACTIVE_FONT: string,
  bg: string,
  soft: string,
  muted: string,
  fg: string,
  fgMuted: string,
  trackBg: string,
  borderSub: string,
  rad: (def: number) => number,
  fsz: (def: number) => number,
  applyStroke: () => void,
  hasCustomFill: boolean
) {
  const pal = resolveWireframePalette(el, isDark, c.renderOptions?.wireframeTheme ?? 'indigo');
  const accent = pal.accent;
  const accentSoft = pal.accentSoft;
  const onAccent = pal.onAccent;
  const surfaceBg = hasCustomFill ? fill : pal.surface;
  const surfaceSoft = pal.surfaceSoft;
  const surfaceMuted = pal.surfaceMuted;
  const textFg = pal.fg;
  const textMuted = pal.fgMuted;
  const subBorder = pal.borderSubtle;
  const track = pal.track;
  const isSketch = Boolean(c.renderOptions?.sketchMode);

  const wfFont = (size: number, weight: number | string) => buildWfFont(el, fsz(size), weight, ACTIVE_FONT);

  const cardShadow = () => {
    if (c.renderOptions?.fastRender || isSketch) return;
    c.shadowColor = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.09)';
    c.shadowBlur = 14;
    c.shadowOffsetY = 4;
  };
  const noShadow = () => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; };
  const surfaceCard = (r = 12) => {
    cardShadow();
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(r));
    c.fillStyle = surfaceBg; c.fill();
    noShadow();
    applyStroke();
  };
  const innerStroke = (col = subBorder, width = 1) => {
    c.strokeStyle = col;
    c.lineWidth = width;
    strokeWithSketch(c);
  };
  const drawInputBox = (x: number, y: number, w: number, h: number, label: string) => {
    roundRectPath(c, x, y, w, h, Math.min(8, rad(8)));
    c.fillStyle = surfaceSoft; c.fill();
    innerStroke(subBorder, 1);
    if (!hideText && label) {
      c.fillStyle = textMuted; c.font = wfFont(11.5, 500);
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(label, x + 10, y + h / 2, w - 20);
    }
  };
  const drawBtn = (x: number, y: number, w: number, h: number, label: string, col = accent, textCol?: string) => {
    roundRectPath(c, x, y, w, h, Math.min(8, rad(8)));
    c.fillStyle = col; c.fill();
    if (isSketch) innerStroke(col === surfaceSoft ? subBorder : col, 1);
    if (!hideText && label) {
      c.fillStyle = textCol ?? getContrastTextColor(col, '#ffffff', '#0f172a');
      c.font = wfFont(12, 700);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, x + w / 2, y + h / 2, w - 12);
    }
  };
  const lines = (el.text || '').split('\n');
  const pipes = (s: string) => s.split('|').map((p) => p.trim()).filter(Boolean);

  // Suppress unused legacy params while keeping signature backward-compatible
  void bg; void soft; void muted; void fg; void fgMuted; void trackBg; void borderSub;

  if (el.type === 'wf-mf-appheader') {
    surfaceCard(12);
    const items = pipes(el.text || 'Brand | Dashboard | Projects | Billing | New');
    roundRectPath(c, b.x + 16, b.y + (b.h - 28) / 2, 28, 28, 8);
    c.fillStyle = accent; c.fill();
    c.fillStyle = onAccent; c.font = wfFont(12, 700); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText((items[0] || 'A')[0].toUpperCase(), b.x + 30, b.y + b.h / 2);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(14, 700); c.textAlign = 'left';
      c.fillText(items[0] || 'Acme Studio', b.x + 54, b.y + b.h / 2, 140);
      const navs = items.slice(1, Math.max(1, items.length - 1));
      navs.forEach((n, i) => {
        c.fillStyle = i === 0 ? pal.accentText : textMuted;
        c.font = wfFont(12, i === 0 ? 700 : 500);
        c.fillText(n, b.x + 190 + i * 78, b.y + b.h / 2, 70);
      });
    }
    const cta = items.length > 2 ? items[items.length - 1] : 'New';
    drawBtn(b.x + b.w - 102, b.y + (b.h - 32) / 2, 86, 32, `+ ${cta}`);
  } else if (el.type === 'wf-mf-meganav') {
    const headerH = 40;
    cardShadow();
    roundRectPath(c, b.x, b.y, b.w, headerH, rad(10)); c.fillStyle = surfaceBg; c.fill(); noShadow(); applyStroke();
    const topItems = pipes(lines[0] || 'Product | Solutions | Pricing');
    if (!hideText) {
      topItems.forEach((it, i) => {
        c.fillStyle = i === 0 ? pal.accentText : textMuted;
        c.font = wfFont(12, i === 0 ? 700 : 500);
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(it, b.x + 20 + i * 86, b.y + headerH / 2);
      });
    }
    cardShadow();
    roundRectPath(c, b.x, b.y + headerH + 8, b.w, b.h - headerH - 8, rad(12)); c.fillStyle = surfaceBg; c.fill(); noShadow(); applyStroke();
    const menuItems = lines.slice(1).length ? lines.slice(1) : ['Analytics', 'Automations', 'Integrations', 'Security'];
    menuItems.slice(0, 4).forEach((m, i) => {
      const my = b.y + headerH + 26 + i * 32;
      if (my > b.y + b.h - 20) return;
      roundRectPath(c, b.x + 16, my - 9, 20, 20, 6); c.fillStyle = i === 0 ? accentSoft : surfaceSoft; c.fill();
      if (!hideText) {
        c.fillStyle = textFg; c.font = wfFont(12, 600); c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(m, b.x + 44, my + 1, b.w * 0.48);
      }
    });
    roundRectPath(c, b.x + b.w * 0.56, b.y + headerH + 22, b.w * 0.4, b.h - headerH - 44, 10);
    c.fillStyle = hasCustomFill ? fill : accentSoft; c.fill();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(12, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText('Featured Guide', b.x + b.w * 0.56 + 14, b.y + headerH + 38);
      c.fillStyle = textMuted; c.font = wfFont(10.5, 500);
      c.fillText('Mid-fi patterns ready to drop', b.x + b.w * 0.56 + 14, b.y + headerH + 58, b.w * 0.34);
    }
  } else if (el.type === 'wf-mf-cmdbar') {
    surfaceCard(14);
    c.beginPath(); c.moveTo(b.x, b.y + 46); c.lineTo(b.x + b.w, b.y + 46); innerStroke(subBorder, 1);
    c.beginPath(); c.arc(b.x + 24, b.y + 23, 6, 0, Math.PI * 2); c.strokeStyle = textMuted; c.lineWidth = 1.6; c.stroke();
    c.beginPath(); c.moveTo(b.x + 28, b.y + 27); c.lineTo(b.x + 32, b.y + 31); c.stroke();
    if (!hideText) {
      c.fillStyle = textMuted; c.font = wfFont(12.5, 500); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[0] || 'Search commands...', b.x + 42, b.y + 23, b.w - 88);
    }
    roundRectPath(c, b.x + b.w - 44, b.y + 13, 30, 20, 5); c.fillStyle = surfaceSoft; c.fill();
    c.fillStyle = textMuted; c.font = wfFont(9.5, 700); c.textAlign = 'center'; c.fillText('ESC', b.x + b.w - 29, b.y + 23);
    const cmds = lines.slice(1).length ? lines.slice(1) : ['Create new board', 'Open Wireframe Kit', 'Export SVG', 'Toggle Dark Mode'];
    cmds.slice(0, 5).forEach((cmd, i) => {
      const cy = b.y + 56 + i * 34;
      if (cy + 28 > b.y + b.h - 6) return;
      if (i === 0) { roundRectPath(c, b.x + 10, cy, b.w - 20, 30, 8); c.fillStyle = accentSoft; c.fill(); }
      if (!hideText) {
        c.fillStyle = i === 0 ? pal.accentText : textFg; c.font = wfFont(12, i === 0 ? 700 : 500);
        c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(cmd, b.x + 22, cy + 15, b.w - 76);
      }
      c.fillStyle = textMuted; c.font = wfFont(10, 600); c.textAlign = 'right';
      c.fillText(i === 0 ? '↵' : `⌘${i}`, b.x + b.w - 22, cy + 15);
    });
  } else if (el.type === 'wf-mf-bottomsheet') {
    surfaceCard(18);
    roundRectPath(c, b.x + b.w / 2 - 22, b.y + 10, 44, 5, 2.5); c.fillStyle = subBorder; c.fill();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(14, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Share Board', b.x + 18, b.y + 26, b.w - 36);
    }
    const opts = lines.slice(1).length ? lines.slice(1) : ['Copy link', 'Export SVG', 'Invite team', 'Cancel'];
    opts.slice(0, 4).forEach((o, i) => {
      const oy = b.y + 56 + i * 34;
      if (oy + 26 > b.y + b.h - 8) return;
      roundRectPath(c, b.x + 14, oy, b.w - 28, 28, 8); c.fillStyle = i === opts.length - 1 ? 'transparent' : surfaceSoft; c.fill();
      if (!hideText) {
        c.fillStyle = i === opts.length - 1 ? textMuted : textFg;
        c.font = wfFont(12, 600); c.textAlign = i === opts.length - 1 ? 'center' : 'left'; c.textBaseline = 'middle';
        c.fillText(o, i === opts.length - 1 ? b.x + b.w / 2 : b.x + 26, oy + 14, b.w - 52);
      }
    });
  } else if (el.type === 'wf-mf-login') {
    surfaceCard(14);
    const pad = 22;
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(18, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Welcome Back', b.x + pad, b.y + 22, b.w - pad * 2);
      c.fillStyle = textMuted; c.font = wfFont(11.5, 500);
      c.fillText(lines[1] || 'Sign in to your workspace', b.x + pad, b.y + 48, b.w - pad * 2);
    }
    drawInputBox(b.x + pad, b.y + 82, b.w - pad * 2, 38, lines[2] || 'Work email');
    drawInputBox(b.x + pad, b.y + 132, b.w - pad * 2, 38, lines[3] || '••••••••');
    drawBtn(b.x + pad, b.y + 188, b.w - pad * 2, 40, lines[4] || 'Sign In');
    if (!hideText) {
      c.fillStyle = pal.accentText; c.font = wfFont(11, 600); c.textAlign = 'center'; c.textBaseline = 'top';
      c.fillText('Forgot password?', b.x + b.w / 2, b.y + 244);
    }
  } else if (el.type === 'wf-mf-signup') {
    surfaceCard(14);
    const pad = 22;
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(17, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Create Account', b.x + pad, b.y + 20, b.w - pad * 2);
    }
    const half = (b.w - pad * 2 - 10) / 2;
    drawInputBox(b.x + pad, b.y + 56, half, 36, 'First name');
    drawInputBox(b.x + pad + half + 10, b.y + 56, half, 36, 'Last name');
    drawInputBox(b.x + pad, b.y + 104, b.w - pad * 2, 36, lines[2] || 'Email address');
    drawInputBox(b.x + pad, b.y + 152, b.w - pad * 2, 36, lines[3] || 'Create password');
    roundRectPath(c, b.x + pad, b.y + 202, 16, 16, 4); c.fillStyle = accent; c.fill();
    if (!hideText) {
      c.fillStyle = textMuted; c.font = wfFont(10.5, 500); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText('I agree to Terms & Privacy', b.x + pad + 24, b.y + 210);
    }
    drawBtn(b.x + pad, b.y + 236, b.w - pad * 2, 40, lines[4] || 'Create Free Account');
    roundRectPath(c, b.x + pad, b.y + 286, b.w - pad * 2, 28, 8); c.fillStyle = surfaceSoft; c.fill();
    if (!hideText) {
      c.fillStyle = textMuted; c.font = wfFont(11, 600); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Continue with Google', b.x + b.w / 2, b.y + 300);
    }
  } else if (el.type === 'wf-mf-checkout') {
    surfaceCard(14);
    const pad = 22;
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(16, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Payment Details', b.x + pad, b.y + 20);
    }
    drawInputBox(b.x + pad, b.y + 56, b.w - pad * 2, 38, lines[1] || 'Card number •••• 4242');
    const half = (b.w - pad * 2 - 10) / 2;
    drawInputBox(b.x + pad, b.y + 106, half, 38, 'MM / YY');
    drawInputBox(b.x + pad + half + 10, b.y + 106, half, 38, 'CVC');
    drawInputBox(b.x + pad, b.y + 156, b.w - pad * 2, 38, 'Name on card');
    drawBtn(b.x + pad, b.y + 212, b.w - pad * 2, 42, lines[3] || 'Pay $49.00', pal.success);
  } else if (el.type === 'wf-mf-settings') {
    surfaceCard(14);
    const pad = 20;
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(15, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Profile Settings', b.x + pad, b.y + 16);
    }
    c.beginPath(); c.arc(b.x + pad + 22, b.y + 68, 22, 0, Math.PI * 2); c.fillStyle = track; c.fill();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(13, 700); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[1] || 'Alex Rivera', b.x + pad + 56, b.y + 60);
      c.fillStyle = textMuted; c.font = wfFont(11, 500);
      c.fillText(lines[2] || 'alex@acme.co', b.x + pad + 56, b.y + 78);
    }
    drawInputBox(b.x + pad, b.y + 108, b.w - pad * 2, 34, lines[2] || 'alex@acme.co');
    roundRectPath(c, b.x + b.w - pad - 42, b.y + 156, 42, 22, 11); c.fillStyle = accent; c.fill();
    c.beginPath(); c.arc(b.x + b.w - pad - 11, b.y + 167, 8, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(12, 600); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[3] || 'Email notifications', b.x + pad, b.y + 167);
    }
    drawBtn(b.x + b.w - pad - 116, b.y + b.h - 48, 116, 34, lines[4] || 'Save Changes');
  } else if (el.type === 'wf-mf-filterbar') {
    surfaceCard(12);
    const items = pipes(el.text || 'Search... | Status: Active | Sort: Latest | Reset');
    drawInputBox(b.x + 12, b.y + (b.h - 34) / 2, Math.min(200, b.w * 0.36), 34, items[0] || 'Search...');
    let cx = b.x + Math.min(200, b.w * 0.36) + 22;
    items.slice(1, -1).forEach((chip, i) => {
      const cw = Math.min(118, Math.max(76, chip.length * 7.2 + 22));
      if (cx + cw > b.x + b.w - 64) return;
      roundRectPath(c, cx, b.y + (b.h - 30) / 2, cw, 30, 15);
      c.fillStyle = i === 0 ? accentSoft : surfaceSoft; c.fill();
      if (!hideText) {
        c.fillStyle = i === 0 ? pal.accentText : textFg; c.font = wfFont(11, 600);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(chip, cx + cw / 2, b.y + b.h / 2, cw - 12);
      }
      cx += cw + 8;
    });
    if (!hideText) {
      c.fillStyle = textMuted; c.font = wfFont(11.5, 600); c.textAlign = 'right'; c.textBaseline = 'middle';
      c.fillText(items[items.length - 1] || 'Reset', b.x + b.w - 16, b.y + b.h / 2);
    }
  } else if (el.type === 'wf-mf-product') {
    surfaceCard(14);
    const ih = Math.max(96, b.h * 0.44);
    roundRectPath(c, b.x + 10, b.y + 10, b.w - 20, ih, 10); c.fillStyle = track; c.fill();
    c.strokeStyle = subBorder; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(b.x + 16, b.y + 16); c.lineTo(b.x + b.w - 16, b.y + 4 + ih);
    c.moveTo(b.x + b.w - 16, b.y + 16); c.lineTo(b.x + 16, b.y + 4 + ih); c.stroke();
    roundRectPath(c, b.x + 18, b.y + 18, 42, 18, 9); c.fillStyle = pal.warningSoft; c.fill();
    c.fillStyle = pal.warning; c.font = wfFont(9.5, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SALE', b.x + 39, b.y + 27);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(14.5, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Wireless Headset', b.x + 14, b.y + ih + 22, b.w - 28);
      c.fillStyle = pal.accentText; c.font = wfFont(17, 700);
      c.fillText(lines[1] || '$129.00', b.x + 14, b.y + ih + 46);
      c.fillStyle = textMuted; c.font = wfFont(11, 500);
      c.fillText(`★ ${lines[2] || '4.8 (240)'}`, b.x + 14, b.y + ih + 72, b.w - 28);
    }
    drawBtn(b.x + 14, b.y + b.h - 48, b.w - 28, 36, lines[3] || 'Add to Cart');
  } else if (el.type === 'wf-mf-pricing') {
    surfaceCard(16);
    roundRectPath(c, b.x + b.w - 86, b.y + 16, 70, 20, 10); c.fillStyle = accentSoft; c.fill();
    c.fillStyle = pal.accentText; c.font = wfFont(9.5, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POPULAR', b.x + b.w - 51, b.y + 26);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(16, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Pro Plan', b.x + 20, b.y + 18);
      c.fillStyle = textFg; c.font = wfFont(24, 700);
      c.fillText(lines[1] || '$29 / month', b.x + 20, b.y + 48, b.w - 40);
    }
    c.beginPath(); c.moveTo(b.x + 20, b.y + 92); c.lineTo(b.x + b.w - 20, b.y + 92); innerStroke(subBorder, 1);
    const feats = lines.slice(2, -1).length ? lines.slice(2, -1) : ['Unlimited boards', 'Priority export', 'Team collaboration'];
    feats.slice(0, 4).forEach((ft, i) => {
      const fy = b.y + 114 + i * 28;
      if (fy > b.y + b.h - 62) return;
      c.beginPath(); c.arc(b.x + 27, fy, 7, 0, Math.PI * 2); c.fillStyle = accentSoft; c.fill();
      c.fillStyle = pal.accentText; c.font = wfFont(9, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✓', b.x + 27, fy);
      if (!hideText) {
        c.fillStyle = textMuted; c.font = wfFont(12, 500); c.textAlign = 'left';
        c.fillText(ft, b.x + 42, fy, b.w - 60);
      }
    });
    drawBtn(b.x + 18, b.y + b.h - 52, b.w - 36, 38, lines[lines.length - 1] || 'Start Free Trial');
  } else if (el.type === 'wf-mf-article') {
    surfaceCard(14);
    const ih = Math.max(82, b.h * 0.42);
    roundRectPath(c, b.x + 1, b.y + 1, b.w - 2, ih, rad(13)); c.fillStyle = track; c.fill();
    if (!hideText) {
      c.fillStyle = pal.accentText; c.font = wfFont(10, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText((lines[0] || 'CATEGORY').toUpperCase(), b.x + 16, b.y + ih + 14);
      c.fillStyle = textFg; c.font = wfFont(15, 700);
      c.fillText(lines[1] || 'Article Headline', b.x + 16, b.y + ih + 34, b.w - 32);
      c.fillStyle = textMuted; c.font = wfFont(11.5, 500);
      drawWrappedText(c, lines[2] || 'Summary excerpt goes here.', b.x + 16, b.y + ih + 60, b.w - 32, 16);
    }
    c.beginPath(); c.arc(b.x + 26, b.y + b.h - 24, 11, 0, Math.PI * 2); c.fillStyle = track; c.fill();
    if (!hideText) {
      c.fillStyle = textMuted; c.font = wfFont(11, 600); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[3] || 'Author • 5 min read', b.x + 44, b.y + b.h - 24, b.w - 60);
    }
  } else if (el.type === 'wf-mf-testimonial') {
    surfaceCard(14);
    c.fillStyle = pal.warning; c.font = wfFont(12, 700); c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText('★★★★★', b.x + 18, b.y + 14);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(13, 500);
      drawWrappedText(c, lines[0] || '"Loved using this product."', b.x + 18, b.y + 38, b.w - 36, 18);
    }
    c.beginPath(); c.arc(b.x + 32, b.y + b.h - 30, 15, 0, Math.PI * 2); c.fillStyle = track; c.fill();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(12, 700); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[1] || 'Alex Rivera', b.x + 56, b.y + b.h - 36);
      c.fillStyle = textMuted; c.font = wfFont(10.5, 500);
      c.fillText(lines[2] || 'VP Product', b.x + 56, b.y + b.h - 20);
    }
  } else if (el.type === 'wf-mf-team') {
    surfaceCard(14);
    const cx = b.x + b.w / 2;
    c.beginPath(); c.arc(cx, b.y + 52, 28, 0, Math.PI * 2); c.fillStyle = track; c.fill();
    c.beginPath(); c.arc(cx + 20, b.y + 72, 7, 0, Math.PI * 2); c.fillStyle = pal.success; c.fill();
    c.strokeStyle = surfaceBg; c.lineWidth = 2; c.stroke();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(14.5, 700); c.textAlign = 'center'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Team Member', cx, b.y + 92, b.w - 24);
      c.fillStyle = textMuted; c.font = wfFont(11.5, 500);
      c.fillText(lines[1] || 'Role', cx, b.y + 114, b.w - 24);
    }
    roundRectPath(c, cx - 32, b.y + 136, 64, 20, 10); c.fillStyle = pal.successSoft; c.fill();
    c.fillStyle = pal.success; c.font = wfFont(10, 700); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(lines[2] || 'Online', cx, b.y + 146);
    drawBtn(b.x + 22, b.y + b.h - 46, b.w - 44, 32, lines[3] || 'Message', accentSoft, pal.accentText);
  } else if (el.type === 'wf-mf-notif') {
    surfaceCard(12);
    c.beginPath(); c.arc(b.x + 28, b.y + b.h / 2, 16, 0, Math.PI * 2); c.fillStyle = accentSoft; c.fill();
    c.beginPath(); c.arc(b.x + 28, b.y + b.h / 2, 5, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(13, 700); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[0] || 'New Notification', b.x + 56, b.y + b.h / 2 - 10, b.w - 72);
      c.fillStyle = textMuted; c.font = wfFont(11.5, 500);
      c.fillText(lines[1] || 'Just now', b.x + 56, b.y + b.h / 2 + 10, b.w - 72);
    }
  } else if (el.type === 'wf-mf-dashboard') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(15, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Product Analytics', b.x + 18, b.y + 16);
    }
    const labels = pipes(lines[1] || 'Active Users | Conversion | Revenue');
    const vals = pipes(lines[2] || '24,810 | 4.8% | $48.2k');
    const kw = (b.w - 52) / 3;
    for (let i = 0; i < 3; i++) {
      const kx = b.x + 18 + i * (kw + 8);
      roundRectPath(c, kx, b.y + 46, kw, 64, 10); c.fillStyle = surfaceSoft; c.fill();
      if (isSketch) innerStroke(subBorder, 1);
      if (!hideText) {
        c.fillStyle = textMuted; c.font = wfFont(10.5, 600); c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(labels[i] || `Metric ${i + 1}`, kx + 12, b.y + 58, kw - 20);
        c.fillStyle = textFg; c.font = wfFont(17, 700);
        c.fillText(vals[i] || '—', kx + 12, b.y + 78, kw - 20);
      }
    }
    const cw = (b.w - 44) * 0.66;
    const ch = b.h - 140;
    roundRectPath(c, b.x + 18, b.y + 124, cw, ch, 10); c.fillStyle = surfaceSoft; c.fill();
    if (isSketch) innerStroke(subBorder, 1);
    const bars = [0.35, 0.55, 0.45, 0.72, 0.62, 0.88, 0.76];
    const bw = (cw - 36) / bars.length - 6;
    bars.forEach((h, i) => {
      const bh = Math.max(12, (ch - 32) * h);
      roundRectPath(c, b.x + 36 + i * (bw + 6), b.y + 124 + ch - 14 - bh, bw, bh, 4);
      c.fillStyle = i === bars.length - 2 ? accent : subBorder; c.fill();
    });
    const rx = b.x + 26 + cw, rw = b.w - 44 - cw;
    roundRectPath(c, rx, b.y + 124, rw, ch, 10); c.fillStyle = surfaceSoft; c.fill();
    if (isSketch) innerStroke(subBorder, 1);
    const rcx = rx + rw / 2, rcy = b.y + 124 + ch / 2;
    const rr = Math.max(18, Math.min(rw, ch) * 0.3);
    c.beginPath(); c.arc(rcx, rcy, rr, 0, Math.PI * 2); c.strokeStyle = track; c.lineWidth = 10; c.stroke();
    c.beginPath(); c.arc(rcx, rcy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.4); c.strokeStyle = accent; c.lineWidth = 10; c.lineCap = 'round'; c.stroke();
  } else if (el.type === 'wf-mf-kpigrid') {
    const rows = lines.length ? lines : ['MRR | $42,400 | +18%', 'Users | 18,920 | +12%', 'Churn | 1.4% | -0.3%'];
    const cw = (b.w - 16 * (rows.length - 1)) / Math.max(1, rows.length);
    rows.slice(0, 4).forEach((r, i) => {
      const parts = pipes(r);
      const kx = b.x + i * (cw + 16);
      cardShadow();
      roundRectPath(c, kx, b.y, cw, b.h, rad(12)); c.fillStyle = surfaceBg; c.fill(); noShadow();
      if (stroke !== 'transparent') { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = Math.max(1, sw); strokeWithSketch(c); c.setLineDash([]); }
      if (!hideText) {
        c.fillStyle = textMuted; c.font = wfFont(11, 600); c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(parts[0] || 'Metric', kx + 14, b.y + 14, cw - 28);
        c.fillStyle = textFg; c.font = wfFont(20, 700);
        c.fillText(parts[1] || '0', kx + 14, b.y + 36, cw - 28);
        if (parts[2]) {
          c.fillStyle = parts[2].startsWith('-') ? pal.danger : pal.success;
          c.font = wfFont(11, 700);
          c.fillText(parts[2], kx + 14, b.y + b.h - 24);
        }
      }
    });
  } else if (el.type === 'wf-mf-revenue') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = textMuted; c.font = wfFont(11.5, 600); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Monthly Revenue', b.x + 18, b.y + 16);
      c.fillStyle = textFg; c.font = wfFont(20, 700);
      c.fillText(lines[1] || '$84,250  +22.4%', b.x + 18, b.y + 36, b.w - 140);
    }
    roundRectPath(c, b.x + b.w - 118, b.y + 16, 100, 26, 8); c.fillStyle = surfaceSoft; c.fill();
    pipes(lines[2] || '7D | 30D | 12M').slice(0, 3).forEach((t, i) => {
      if (i === 1) { roundRectPath(c, b.x + b.w - 115 + i * 32, b.y + 19, 30, 20, 6); c.fillStyle = surfaceBg; c.fill(); }
      c.fillStyle = i === 1 ? textFg : textMuted; c.font = wfFont(9.5, 700); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(t, b.x + b.w - 100 + i * 32, b.y + 29);
    });
    const gx = b.x + 18, gy = b.y + 82, gw = b.w - 36, gh = b.h - 102;
    [0, 0.5, 1].forEach((t) => {
      c.beginPath(); c.moveTo(gx, gy + gh * t); c.lineTo(gx + gw, gy + gh * t);
      c.strokeStyle = subBorder; c.lineWidth = 0.8; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
    });
    const pts = [0.76, 0.58, 0.64, 0.38, 0.46, 0.22, 0.3];
    c.beginPath();
    pts.forEach((p, i) => {
      const px = gx + (gw / (pts.length - 1)) * i, py = gy + gh * p;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    });
    c.strokeStyle = accent; c.lineWidth = 2.6; c.stroke();
    c.lineTo(gx + gw, gy + gh); c.lineTo(gx, gy + gh); c.closePath();
    c.save();
    c.globalAlpha *= 0.14;
    c.fillStyle = accent; c.fill();
    c.restore();
  } else if (el.type === 'wf-mf-kanban') {
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(12)); c.fillStyle = hasCustomFill ? fill : surfaceSoft; c.fill(); applyStroke();
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(13, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'In Progress (3)', b.x + 14, b.y + 14, b.w - 28);
    }
    const cards = lines.slice(1).length ? lines.slice(1) : ['Task A', 'Task B', 'Task C'];
    cards.slice(0, 4).forEach((ct, i) => {
      const cy = b.y + 44 + i * 74;
      if (cy + 62 > b.y + b.h - 10) return;
      cardShadow();
      roundRectPath(c, b.x + 10, cy, b.w - 20, 64, 10); c.fillStyle = pal.surface; c.fill(); noShadow();
      innerStroke(subBorder, 1);
      roundRectPath(c, b.x + 20, cy + 10, 44, 14, 7); c.fillStyle = i === 0 ? accentSoft : pal.warningSoft; c.fill();
      c.fillStyle = i === 0 ? pal.accentText : pal.warning; c.font = wfFont(8.5, 700); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(i === 0 ? 'UI KIT' : 'HIGH', b.x + 42, cy + 17);
      if (!hideText) {
        c.fillStyle = textFg; c.font = wfFont(12, 600); c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(ct, b.x + 20, cy + 32, b.w - 40);
      }
    });
  } else if (el.type === 'wf-mf-leaderboard') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(14.5, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Top Contributors', b.x + 18, b.y + 16);
    }
    const items = lines.slice(1).length ? lines.slice(1) : ['Maya | 142 pts', 'Alex | 128 pts', 'Sam | 114 pts'];
    const medals = pal.isMono ? [accent, textMuted, subBorder] : ['#f59e0b', '#94a3b8', '#d97706'];
    items.slice(0, 4).forEach((row, i) => {
      const parts = pipes(row);
      const ry = b.y + 52 + i * 44;
      if (ry + 32 > b.y + b.h - 10) return;
      roundRectPath(c, b.x + 14, ry, b.w - 28, 36, 9); c.fillStyle = surfaceSoft; c.fill();
      const medalCol = medals[i] || subBorder;
      c.beginPath(); c.arc(b.x + 34, ry + 18, 10, 0, Math.PI * 2); c.fillStyle = medalCol; c.fill();
      c.fillStyle = getContrastTextColor(medalCol, '#ffffff', '#0f172a'); c.font = wfFont(10, 700); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(i + 1), b.x + 34, ry + 18);
      if (!hideText) {
        c.fillStyle = textFg; c.font = wfFont(12, 600); c.textAlign = 'left';
        c.fillText(parts[0] || 'User', b.x + 54, ry + 18, b.w - 138);
        c.fillStyle = pal.accentText; c.font = wfFont(11.5, 700); c.textAlign = 'right';
        c.fillText(parts[1] || '', b.x + b.w - 24, ry + 18);
      }
    });
  } else if (el.type === 'wf-mf-ordersummary') {
    surfaceCard(14);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(15, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(lines[0] || 'Order Summary', b.x + 18, b.y + 16);
    }
    const items = lines.slice(1).length ? lines.slice(1) : ['Subtotal | $288.00', 'Total | $288.00'];
    items.forEach((row, i) => {
      const isLast = i === items.length - 1;
      const parts = pipes(row);
      const ry = b.y + (isLast ? b.h - 32 : 58 + i * 32);
      if (isLast) { c.beginPath(); c.moveTo(b.x + 18, ry - 18); c.lineTo(b.x + b.w - 18, ry - 18); innerStroke(subBorder, 1); }
      if (!hideText) {
        c.fillStyle = isLast ? textFg : textMuted; c.font = wfFont(isLast ? 14 : 12, isLast ? 700 : 500);
        c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(parts[0] || '', b.x + 18, ry, b.w * 0.6);
        c.fillStyle = isLast ? pal.accentText : textFg; c.textAlign = 'right'; c.fillText(parts[1] || '', b.x + b.w - 18, ry);
      }
    });
  } else if (el.type === 'wf-mf-hero') {
    surfaceCard(16);
    const pad = 28;
    const lw = b.w * 0.5;
    roundRectPath(c, b.x + pad, b.y + 30, 88, 22, 11); c.fillStyle = accentSoft; c.fill();
    c.fillStyle = pal.accentText; c.font = wfFont(10, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NEW RELEASE', b.x + pad + 44, b.y + 41);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(24, 700); c.textAlign = 'left'; c.textBaseline = 'top';
      drawWrappedText(c, lines[0] || 'Design faster together', b.x + pad, b.y + 66, lw, 30);
      c.fillStyle = textMuted; c.font = wfFont(12.5, 500);
      drawWrappedText(c, lines[1] || 'Sketch, wireframe, and collaborate on one infinite canvas.', b.x + pad, b.y + 132, lw, 18);
    }
    const ctas = pipes(lines[2] || 'Get Started | Watch Demo');
    drawBtn(b.x + pad, b.y + b.h - 62, 116, 38, ctas[0] || 'Get Started');
    roundRectPath(c, b.x + pad + 128, b.y + b.h - 62, 112, 38, 8); c.fillStyle = surfaceSoft; c.fill();
    if (isSketch) innerStroke(subBorder, 1);
    if (!hideText) {
      c.fillStyle = textFg; c.font = wfFont(12, 700); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(ctas[1] || 'Watch Demo', b.x + pad + 184, b.y + b.h - 43);
    }
    roundRectPath(c, b.x + lw + 44, b.y + 28, b.w - lw - 72, b.h - 56, 14); c.fillStyle = track; c.fill();
    c.strokeStyle = subBorder; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(b.x + lw + 52, b.y + 36); c.lineTo(b.x + b.w - 36, b.y + b.h - 36);
    c.moveTo(b.x + b.w - 36, b.y + 36); c.lineTo(b.x + lw + 52, b.y + b.h - 36); c.stroke();
  } else if (el.type === 'wf-mf-features') {
    const items = pipes(el.text || 'Fast Canvas | Wireframe Kit | Dark Mode');
    const cw = (b.w - 16 * (items.length - 1)) / Math.max(1, items.length);
    items.slice(0, 4).forEach((ft, i) => {
      const fx = b.x + i * (cw + 16);
      cardShadow();
      roundRectPath(c, fx, b.y, cw, b.h, rad(14)); c.fillStyle = surfaceBg; c.fill(); noShadow();
      if (stroke !== 'transparent') { c.setLineDash(dash); c.strokeStyle = stroke; c.lineWidth = Math.max(1, sw); strokeWithSketch(c); c.setLineDash([]); }
      roundRectPath(c, fx + 18, b.y + 20, 34, 34, 10); c.fillStyle = accentSoft; c.fill();
      c.beginPath(); c.arc(fx + 35, b.y + 37, 7, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
      if (!hideText) {
        c.fillStyle = textFg; c.font = wfFont(14, 700); c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(ft, fx + 18, b.y + 70, cw - 36);
        c.fillStyle = textMuted; c.font = wfFont(11, 500);
        drawWrappedText(c, 'Crisp mid-fi component ready to customize.', fx + 18, b.y + 96, cw - 36, 16);
      }
    });
  } else if (el.type === 'wf-mf-pricingrow') {
    const tiers = lines.length >= 2 ? lines : ['Starter | $0', 'Pro | $29', 'Enterprise | Custom'];
    const cw = (b.w - 16 * (tiers.length - 1)) / Math.max(1, tiers.length);
    tiers.slice(0, 4).forEach((tr, i) => {
      const parts = pipes(tr);
      const isMid = i === 1;
      const tx = b.x + i * (cw + 16);
      const ty = b.y + (isMid ? 0 : 12);
      const th = b.h - (isMid ? 0 : 24);
      cardShadow();
      roundRectPath(c, tx, ty, cw, th, rad(14)); c.fillStyle = surfaceBg; c.fill(); noShadow();
      c.strokeStyle = isMid ? accent : (stroke !== 'transparent' ? stroke : subBorder);
      c.lineWidth = isMid ? 2.2 : Math.max(1, sw); strokeWithSketch(c);
      if (!hideText) {
        c.fillStyle = isMid ? pal.accentText : textMuted; c.font = wfFont(13, 700); c.textAlign = 'center'; c.textBaseline = 'top';
        c.fillText(parts[0] || 'Plan', tx + cw / 2, ty + 20);
        c.fillStyle = textFg; c.font = wfFont(24, 700);
        c.fillText(parts[1] || '$0', tx + cw / 2, ty + 48);
        c.fillStyle = textMuted; c.font = wfFont(11, 500);
        c.fillText('All core features included', tx + cw / 2, ty + 92, cw - 20);
      }
      drawBtn(tx + 18, ty + th - 48, cw - 36, 34, isMid ? 'Start Trial' : 'Choose', isMid ? accent : surfaceMuted, isMid ? onAccent : textFg);
    });
  } else if (el.type === 'wf-mf-footer') {
    cardShadow();
    const footerBg = hasCustomFill ? fill : (isDark ? '#18181d' : '#0f172a');
    roundRectPath(c, b.x, b.y, b.w, b.h, rad(14)); c.fillStyle = footerBg; c.fill(); noShadow();
    if (isSketch) innerStroke(subBorder, 1);
    const cols = pipes(lines[0] || 'WireBoard Pro | Product | Company | Support');
    const cw = (b.w - 40) / Math.max(1, cols.length);
    const footerText = getContrastTextColor(footerBg, '#f8fafc', '#0f172a');
    const footerMuted = footerText === '#f8fafc' ? '#94a3b8' : '#475569';
    cols.forEach((col, i) => {
      if (!hideText) {
        c.fillStyle = footerText; c.font = wfFont(i === 0 ? 15 : 12, 700); c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(col, b.x + 22 + i * cw, b.y + 24, cw - 12);
        if (i > 0) {
          c.fillStyle = footerMuted; c.font = wfFont(10.5, 500);
          c.fillText('Overview', b.x + 22 + i * cw, b.y + 48);
          c.fillText('Changelog', b.x + 22 + i * cw, b.y + 66);
        }
      }
    });
    c.beginPath(); c.moveTo(b.x + 22, b.y + b.h - 38); c.lineTo(b.x + b.w - 22, b.y + b.h - 38);
    c.strokeStyle = isDark ? '#34343f' : '#334155'; c.lineWidth = 1; c.stroke();
    if (!hideText) {
      c.fillStyle = footerMuted; c.font = wfFont(11, 500); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(lines[1] || '© 2026 WireBoard Inc.', b.x + 22, b.y + b.h - 19);
    }
  }
}
