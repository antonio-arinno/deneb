import { expect, test } from '@playwright/test';
import { accessToken, apiProfile, login, newAdminAccount, registerAdmin } from './test-helpers';

test('actualiza datos y contraseña con persistencia comprobada por API y recarga', async ({ page, request }) => {
  const account = newAdminAccount('Perfil');
  await registerAdmin(page, account);
  await page.goto('/profile');
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue(account.firstName);

  const updatedFirstName = 'Grace';
  const updatedLastName = 'Hopper';
  const updatedEmail = `updated-${account.email}`;
  await page.getByLabel('Nombre', { exact: true }).fill(updatedFirstName);
  await page.getByLabel('Apellidos').fill(updatedLastName);
  await page.getByLabel('Email').fill(updatedEmail);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Perfil actualizado.')).toBeVisible();

  const token = await accessToken(page);
  const persistedProfile = await apiProfile(request, token);
  expect(persistedProfile).toMatchObject({
    email: updatedEmail,
    firstName: updatedFirstName,
    lastName: updatedLastName,
  });
  await page.reload();
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue(updatedFirstName);
  await expect(page.getByLabel('Apellidos')).toHaveValue(updatedLastName);

  const newPassword = `Changed-${crypto.randomUUID()}-Aa8`;
  await page.getByLabel('Contraseña actual').fill(account.password);
  await page.getByLabel('Nueva contraseña').fill(newPassword);
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(page.getByText('Contraseña actualizada.')).toBeVisible();

  const rejectedOldPassword = await request.post('/api/auth/login', {
    data: { username: account.username, password: account.password },
  });
  expect(rejectedOldPassword.status()).toBe(401);
  const acceptedNewPassword = await request.post('/api/auth/login', {
    data: { username: account.username, password: newPassword },
  });
  expect(acceptedNewPassword.status()).toBe(200);
});
