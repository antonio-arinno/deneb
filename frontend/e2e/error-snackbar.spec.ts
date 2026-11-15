import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`authentication error snackbar at ${viewport.width}px without inline duplication`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/api/auth/login', route => route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Authentication is required' })
    }));
    await page.goto('/auth/login');
    await page.getByLabel('Usuario', { exact: true }).fill('nonexistent-snackbar-check');
    await page.getByLabel('Contraseña', { exact: true }).fill('invalid-test-password');
    const submit = page.getByRole('button', { name: 'Entrar', exact: true });
    await submit.click();
    const snackbar = page.locator('.app-snackbar-error');
    await expect(snackbar).toHaveCount(1);
    await expect(snackbar).toContainText('Error en la autenticación: usuario o contraseña incorrectos.');
    await expect(page.locator('app-auth-card')).not.toContainText('Authentication is required');
    await expect(submit).toBeEnabled();
    await expect(page).toHaveURL(/\/auth\/login$/);
    const surface = snackbar.locator('.mdc-snackbar__surface');
    await expect(surface).toHaveCSS('background-color', 'rgb(254, 242, 242)');
    await expect(surface).toHaveCSS('border-radius', '12px');
    const bounds = await snackbar.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    expect(Math.abs(bounds!.x + bounds!.width / 2 - viewport.width / 2)).toBeLessThan(3);
    expect(bounds!.y + bounds!.height).toBeGreaterThan(viewport.height - 40);
    await snackbar.getByRole('button', { name: 'Cerrar' }).click();
    await expect(snackbar).toHaveCount(0);
  });
}
