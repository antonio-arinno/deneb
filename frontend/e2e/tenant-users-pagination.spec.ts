import { expect, test } from '@playwright/test';
import { accessToken, newAdminAccount, registerAdmin } from './test-helpers';

test('paginación, permisos, aislamiento entre compañías y borrado desde móvil', async ({ page, request }) => {
  const owner = newAdminAccount('Tenant principal');
  await registerAdmin(page, owner);
  const ownerToken = await accessToken(page);
  const createdUserIds: number[] = [];
  const createdUserCredentials: { username: string; password: string }[] = [];

  for (let index = 0; index < 10; index += 1) {
    const suffix = `${owner.username}-${index}`;
    const password = `Member-${crypto.randomUUID()}-Aa8`;
    const response = await request.post('/api/users', {
      headers: { Authorization: `Bearer ${ownerToken}` },
      data: {
        username: suffix,
        email: `${suffix}@example.test`,
        password,
        firstName: `Member${index}`,
        lastName: 'Tenant',
      },
    });
    expect(response.status()).toBe(201);
    createdUserIds.push((await response.json() as { id: number }).id);
    createdUserCredentials.push({ username: suffix, password });
  }

  const memberLogin = await request.post('/api/auth/login', {
    data: createdUserCredentials[0],
  });
  expect(memberLogin.status()).toBe(200);
  const memberToken = (await memberLogin.json() as { accessToken: string }).accessToken;
  const deniedAdministration = await request.get('/api/users', {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  expect(deniedAdministration.status()).toBe(403);

  const tenantTwo = newAdminAccount('Tenant secundario');
  const registration = await request.post('/api/auth/register', { data: tenantTwo });
  expect(registration.status()).toBe(200);
  const tenantTwoToken = (await registration.json() as { accessToken: string }).accessToken;
  const tenantTwoUsers = await request.get('/api/users', {
    headers: { Authorization: `Bearer ${tenantTwoToken}` },
  });
  expect(tenantTwoUsers.status()).toBe(200);
  expect((await tenantTwoUsers.json() as { totalElements: number }).totalElements).toBe(1);
  const crossTenantUser = await request.get(`/api/users/${createdUserIds[0]}`, {
    headers: { Authorization: `Bearer ${tenantTwoToken}` },
  });
  expect(crossTenantUser.status()).toBe(404);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/users');
  const pageSizeSelector = page.locator('mat-paginator mat-select');
  await pageSizeSelector.focus();
  await pageSizeSelector.press('Enter');
  await page.getByRole('option', { name: '10', exact: true }).click();
  await expect(page.getByRole('link', { name: `${owner.username}-0` })).toBeVisible();
  await page.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page.getByRole('link', { name: `${owner.username}-9` })).toBeVisible();
  await expect(page.getByRole('link', { name: owner.username, exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: test.info().outputPath('deneb-users-mobile.png'), fullPage: true });

  await page.getByRole('link', { name: `${owner.username}-9` }).click();
  await expect(page.getByText('Member9', { exact: true })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Deshabilitar usuario' }).click();
  await expect(page).toHaveURL(/\/users$/);
  const deletedUser = await request.get(`/api/users/${createdUserIds[9]}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  expect(deletedUser.status()).toBe(404);
  for (const id of createdUserIds.slice(0, 9)) {
    const cleanup = await request.delete(`/api/users/${id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    expect(cleanup.status()).toBe(204);
  }
});
