import { expect, test } from '@playwright/test';

test.describe('WireBoard Pro PWA', () => {
  test('serves a valid production web app manifest and icon assets', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBe(true);
    const manifest = await res.json();

    expect(manifest.short_name).toBe('WireBoard Pro');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.shortcuts?.length).toBeGreaterThanOrEqual(2);
    expect(manifest.file_handlers?.length).toBeGreaterThanOrEqual(1);

    const sizes = (manifest.icons as Array<{ sizes: string; purpose?: string }>).map((i) => `${i.sizes}:${i.purpose ?? 'any'}`);
    expect(sizes).toContain('192x192:any');
    expect(sizes).toContain('512x512:any');
    expect(sizes).toContain('192x192:maskable');
    expect(sizes).toContain('512x512:maskable');

    for (const icon of manifest.icons as Array<{ src: string; type?: string }>) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.ok(), `Icon ${icon.src} should be reachable`).toBe(true);
      if (icon.type) {
        expect(iconRes.headers()['content-type'], `Icon ${icon.src} should serve ${icon.type}`).toContain(icon.type);
      }
    }
  });

  test('syncs theme-color meta tag when toggling light and dark mode', async ({ page }) => {
    await page.goto('/');
    await page.locator('canvas').first().waitFor({ state: 'visible' });

    const initialThemeColor = await page.locator('meta[name="theme-color"]').getAttribute('content');
    expect(initialThemeColor).toBe('#f8f9fa');

    await page.getByRole('button', { name: 'Switch to Dark Mode' }).click();
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#121215');

    await page.getByRole('button', { name: 'Switch to Light Mode' }).click();
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f8f9fa');
  });

  test('handles app shortcut query actions cleanly', async ({ page }) => {
    await page.goto('/?action=export');
    await page.locator('canvas').first().waitFor({ state: 'visible' });

    await expect(page.getByRole('heading', { name: 'Export or restore board' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});
