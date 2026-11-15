import { expect, test } from '@playwright/test';
import { accessToken, apiProfile, logOut, login, newAdminAccount, registerAdmin } from './test-helpers';

test('registro real de compañía, rechazo de credenciales inválidas e inicio de sesión', async ({ page, request }) => {
  const account = newAdminAccount('Registro');
  await registerAdmin(page, account);
  await page.goto('/users');
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  expect(await page.evaluate(() => document.fonts.check('16px Roboto'))).toBe(true);
  await page.screenshot({ path: test.info().outputPath('deneb-users-desktop.png'), fullPage: true });
  await expect(page.getByRole('cell', { name: `${account.firstName} ${account.lastName}` })).toBeVisible();

  const rejected = await request.post('/api/auth/login', {
    data: { username: account.username, password: `${account.password}-invalid` },
  });
  expect(rejected.status()).toBe(401);

  await logOut(page, account);
  await page.getByLabel('Usuario', { exact: true }).fill(account.username);
  await page.getByLabel('Contraseña', { exact: true }).fill(`${account.password}-invalid`);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.locator('.app-snackbar-error')).toContainText(
    'Error en la autenticación: usuario o contraseña incorrectos.');

  await login(page, account);
  const profile = await apiProfile(request, await accessToken(page));
  expect(profile.username).toBe(account.username);
  expect(profile.firstName).toBe(account.firstName);
  expect(profile.lastName).toBe(account.lastName);
});
