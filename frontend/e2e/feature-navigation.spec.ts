import { expect, test } from '@playwright/test';
import { accessToken, newAdminAccount, registerAdmin } from './test-helpers';

test('rutas lazy de alta, detalle, listado y perfil conservan el flujo real', async ({ page, request }) => {
  const owner = newAdminAccount('Rutas');
  const member = newAdminAccount('Miembro');
  await registerAdmin(page, owner);
  const token = await accessToken(page);
  let memberId: number | undefined;
  try {
    await page.goto('/users/new');
    await page.getByLabel('Usuario', { exact: true }).fill(member.username);
    await page.getByLabel('Nombre', { exact: true }).fill(member.firstName);
    await page.getByLabel('Apellidos').fill(member.lastName);
    await page.getByLabel('Email').fill(member.email);
    await page.getByLabel('Contraseña inicial', { exact: true }).fill(member.password);
    const created = page.waitForResponse(response =>
      response.url().endsWith('/api/users') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    memberId = (await response.json() as { id: number }).id;
    await expect(page).toHaveURL(new RegExp(`/users/${memberId}$`));
    await expect(page.locator('app-user-card').getByText(member.username, { exact: true })).toBeVisible();
    await page.goto('/users');
    await expect(page.getByRole('link', { name: member.username, exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Acciones' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Eliminar / })).toHaveCount(0);
    const row = page.getByRole('link', { name: member.username, exact: true });
    await row.hover();
    await expect(row).toHaveCSS('cursor', 'pointer');
    const background = await row.evaluate(element => getComputedStyle(element).backgroundColor);
    expect(background).not.toBe('rgba(0, 0, 0, 0)');
    await row.getByText(member.email, { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/users/${memberId}$`));
    await page.goto('/users');
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/users/${memberId}$`));
    await page.goto('/profile');
    await expect(page.getByLabel('Usuario', { exact: true })).toHaveValue(owner.username);
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue(owner.firstName);
  } finally {
    if (memberId !== undefined) {
      const cleanup = await request.delete(`/api/users/${memberId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(cleanup.status()).toBe(204);
    }
  }
});
