import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export interface AdminAccount {
  companyName: string;
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export function newAdminAccount(prefix: string): AdminAccount {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  return {
    companyName: `${prefix} ${suffix}`,
    username: `e2e-${suffix}`,
    email: `e2e-${suffix}@example.test`,
    password: `Deneb-${randomUUID()}-Aa7`,
    firstName: 'Ada',
    lastName: 'Lovelace',
  };
}

export async function registerAdmin(page: Page, account: AdminAccount): Promise<void> {
  await page.goto('/auth/register');
  await page.getByLabel('Compañía').fill(account.companyName);
  await page.getByLabel('Nombre', { exact: true }).fill(account.firstName);
  await page.getByLabel('Apellidos').fill(account.lastName);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Usuario', { exact: true }).fill(account.username);
  await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
  const registrationResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/auth/register') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  const response = await registrationResponse;
  if (response.status() !== 200) {
    const contentType = response.headers()['content-type'] ?? '';
    const body = contentType.includes('application/json')
      ? await response.json() as { status?: number; error?: string; message?: string }
      : null;
    throw new Error(`El registro respondió ${body?.status ?? response.status()}: ${body?.error ?? body?.message ?? 'error sin detalle'}`);
  }
  await expect(page).toHaveURL(/\/home$/);
}

export async function logOut(page: Page, account: AdminAccount): Promise<void> {
  await page.getByRole('button', { name: `Cuenta de ${account.firstName} ${account.lastName}` }).click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión sin registrar salida', exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/login$/);
}

export async function login(page: Page, account: Pick<AdminAccount, 'username' | 'password'>): Promise<void> {
  await page.goto('/auth/login');
  await page.getByLabel('Usuario', { exact: true }).fill(account.username);
  await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/home$/);
}

export async function accessToken(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = sessionStorage.getItem('deneb.session');
    if (!session) throw new Error('No hay sesión autenticada en el navegador.');
    return (JSON.parse(session) as { accessToken: string }).accessToken;
  });
}

export async function apiProfile(request: APIRequestContext, token: string) {
  const response = await request.get('/api/profile', {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.status()).toBe(200);
  return response.json() as Promise<{ id: number; username: string; email: string; firstName: string; lastName: string }>;
}
