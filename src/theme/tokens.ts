import type { ThemeMode } from '../types/canvas';

/**
 * Complete 88-color Soft Autumn palette extracted directly from the Soft Autumn guide:
 * 9 light-to-dark shade rows (9 shades each = 81) + 7 Perfect Neutrals = 88 colors.
 * Exposed flat without categories or category dropdowns.
 */
export const SOFT_AUTUMN_COLORS = [
  // Row 1 (light -> dark)
  '#f2dac2', '#e9c6a6', '#e1b78f', '#d7a87e', '#c79d77', '#b89172', '#a57e61', '#8f664c', '#7a523b',
  // Row 2 (light -> dark)
  '#f3c7be', '#e9b3a9', '#e8a9a0', '#df9089', '#dc837d', '#de7f79', '#ca7572', '#b9595d', '#ae585d',
  // Row 3 (light -> dark)
  '#f5cdb6', '#f7b499', '#f8a98b', '#f19777', '#e7816a', '#e1725e', '#dd6857', '#d45a43', '#ca5137',
  // Row 4 (light -> dark)
  '#ddaca8', '#d0918c', '#c88481', '#b56d71', '#af6d71', '#a26169', '#965a62', '#844b52', '#7a3e46',
  // Row 5 (light -> dark)
  '#ce5f4e', '#c75a49', '#c15549', '#b0433c', '#9c3735', '#973534', '#862d31', '#7e2730', '#711f2b',
  // Row 6 (light -> dark)
  '#f6cb87', '#f6c175', '#eeb157', '#e09b3c', '#d99031', '#d18b2c', '#c4822e', '#bc7827', '#ba7325',
  // Row 7 (light -> dark)
  '#9ab3b0', '#8ba8a4', '#5f827e', '#507271', '#3d5f61', '#36555a', '#364a55', '#2d3a43', '#2b343b',
  // Row 8 (light -> dark)
  '#bead81', '#ada274', '#a29163', '#968559', '#82764e', '#706b43', '#5f5b38', '#534f2c', '#4f4a2a',
  // Row 9 (light -> dark)
  '#a4632d', '#8e5125', '#8d532e', '#6f4328', '#573a28', '#523d2a', '#433326', '#34271e', '#2c231c',
  // Perfect Neutrals (7)
  '#e6d0bb', '#d6b798', '#cc9c6a', '#b18f73', '#b79f6f', '#765641', '#604a3b',
] as const;

export function applyThemeToDocument(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}
