import { expect, test } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`public welcome menu, gradients and keyboard navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/auth/login');
    const welcome = page.getByRole('button', { name: 'Bienvenido, opciones de usuario' });
    await expect(welcome).toBeVisible();
    await expect(page.locator('.header-actions a')).toHaveCount(0);
    await expect(page.locator('.public-toolbar')).toHaveCSS('background-image', /linear-gradient/);
    await expect(page.locator('.public-layout')).toHaveCSS('background-image', /linear-gradient/);
    const submit = page.locator('app-auth-card mat-card-footer button[type="submit"]');
    await expect(submit).toHaveCount(1);
    await expect(submit).toHaveCSS('border-radius', '999px');
    await expect(page.locator('app-auth-card mat-card-footer a')).toHaveCount(0);
    const toolbar = page.locator('.public-toolbar');
    expect(await toolbar.evaluate(element =>
      getComputedStyle(element, '::after').content)).toBe('none');
    await expect(toolbar).toHaveCSS('border-bottom-width', '0px');
    expect(await toolbar.evaluate(element => getComputedStyle(element).boxShadow))
      .toContain('0px 8px 24px 0px');
    await welcome.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Registrarse' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Iniciar sesión' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(welcome).toBeFocused();
    await welcome.click();
    await page.getByRole('menuitem', { name: 'Registrarse' }).click();
    await expect(page).toHaveURL(/\/auth\/register$/);
    await expect(submit).toHaveCount(1);
    await expect(submit).toHaveCSS('border-radius', '999px');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await welcome.click();
    await page.getByRole('menuitem', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/auth\/login$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: test.info().outputPath(`deneb-login-${width}.png`), fullPage: true });
  });
}
