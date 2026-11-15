import { expect, test, type BrowserContext, type Page } from '@playwright/test';

type Level = 'USER' | 'ADMIN';
const admin = { id: 1, username: 'admin-ui', email: 'admin@example.invalid',
  firstName: 'Admin', lastName: 'Prueba', accessLevel: 'ADMIN' as Level };
const initialMember = { id: 42, username: 'nuevo-ui', email: 'nuevo@example.invalid',
  firstName: 'Nuevo', lastName: 'Usuario', accessLevel: 'USER' as Level };

async function mockApi(context: BrowserContext, initialLevel: Level = 'USER') {
  let member = { ...initialMember, accessLevel: initialLevel };
  let creations = 0;
  let changes = 0;
  await context.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const actor = request.headers()['authorization'] === 'Bearer second-ui-session' ? member : admin;
    if (path === '/api/profile') return route.fulfill({ json: actor });
    if (path === '/api/attendance/today/access') {
      return route.fulfill({ json: { result: 'OPEN', workDate: '2026-11-07', clockInAt: '2026-11-07T08:00:00Z' } });
    }
    if (actor.accessLevel !== 'ADMIN') return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
    if (path === '/api/users' && request.method() === 'POST') {
      const body: typeof initialMember = request.postDataJSON();
      member = { ...member, ...body };
      creations++;
      return route.fulfill({ status: 201, json: member });
    }
    if (path === '/api/users/42/access-level') {
      const body: { accessLevel: Level; expectedAccessLevel: Level } = request.postDataJSON();
      expect(body.expectedAccessLevel).toBe(member.accessLevel);
      member = { ...member, accessLevel: body.accessLevel };
      changes++;
      return route.fulfill({ json: member });
    }
    if (path === '/api/users/42') return route.fulfill({ json: member });
    if (path === '/api/users/1') return route.fulfill({ json: admin });
    if (path === '/api/users') return route.fulfill({
      json: { content: [admin, member], totalElements: 2, totalPages: 1, size: 20, number: 0 },
    });
    throw new Error(`Unexpected mock endpoint: ${request.method()} ${path}`);
  });
  return { counts: () => ({ creations, changes }) };
}

async function seedSession(page: Page, user = admin, token = 'first-ui-session') {
  await page.addInitScript(({ user, token }) => {
    sessionStorage.setItem('deneb.session', JSON.stringify({
      accessToken: token, user, roles: [`ROLE_${user.accessLevel}`], expiresAt: Date.now() + 3600000,
    }));
  }, { user, token });
}

test('alta y cambio confirmado con cancelación: UI con API simulada, sin escritura en BD', async ({ page, context }) => {
  const api = await mockApi(context);
  await seedSession(page);
  await page.goto('/users/new');
  const level = page.getByRole('combobox', { name: 'Nivel de acceso' });
  await expect(level).toContainText('Usuario');
  await page.getByRole('textbox', { name: 'Usuario', exact: true }).fill(initialMember.username);
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill(initialMember.firstName);
  await page.getByRole('textbox', { name: 'Apellidos', exact: true }).fill(initialMember.lastName);
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(initialMember.email);
  await page.getByRole('textbox', { name: 'Contraseña inicial' }).fill('Ui-test-password-2026');
  await level.click();
  await page.getByRole('option', { name: 'Administrador', exact: true }).click();
  await expect(page.getByText('Acceso a las funciones habituales y a las funciones de administración de su empresa.'))
    .toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(/\/users\/42$/);
  await expect(page.locator('dt').filter({ hasText: 'Nivel de acceso' }).locator('..').locator('dd')).toHaveText('Administrador');
  await page.getByRole('button', { name: 'Cambiar nivel de acceso' }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  expect(api.counts().changes).toBe(0);
  await page.getByRole('button', { name: 'Cambiar nivel de acceso' }).click();
  await page.getByRole('combobox', { name: 'Nuevo nivel de acceso' }).click();
  await page.getByRole('option', { name: 'Usuario', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
  await expect(page.locator('dt').filter({ hasText: 'Nivel de acceso' }).locator('..').locator('dd')).toHaveText('Usuario');
  expect(api.counts()).toEqual({ creations: 1, changes: 1 });
  await page.getByRole('link', { name: 'Volver a usuarios' }).click();
  await expect(page).toHaveURL(/\/users$/);
});

test('ficha y diálogo móvil sin desbordamiento, y autocambio bloqueado', async ({ page, context }) => {
  await mockApi(context);
  await seedSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/users/42');
  await page.getByRole('button', { name: 'Cambiar nivel de acceso' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('link', { name: 'Volver a usuarios' }).click();
  await expect(page).toHaveURL(/\/users$/);
  await page.goto('/users/1');
  await expect(page.getByRole('button', { name: 'Cambiar nivel de acceso' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Deshabilitar usuario' })).toBeDisabled();
});

test('dos sesiones: retirada de ADMIN actualiza navegación sin cerrar la sesión', async ({ page, context }) => {
  await mockApi(context, 'ADMIN');
  await seedSession(page);
  const second = await context.newPage();
  await seedSession(second, { ...initialMember, accessLevel: 'ADMIN' }, 'second-ui-session');
  await page.goto('/users/42');
  await second.goto('/users');
  await expect(second.getByRole('link', { name: 'Nuevo usuario' })).toBeVisible();
  await page.getByRole('button', { name: 'Cambiar nivel de acceso' }).click();
  await page.getByRole('combobox', { name: 'Nuevo nivel de acceso' }).click();
  await page.getByRole('option', { name: 'Usuario', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
  await expect(page.locator('dt').filter({ hasText: 'Nivel de acceso' }).locator('..').locator('dd')).toHaveText('Usuario');
  await second.getByRole('link', { name: 'Nuevo usuario' }).click();
  await expect(second).toHaveURL(/\/home$/);
  await expect(second.locator('nav a[href="/users"]')).toHaveCount(0);
  expect(await second.evaluate(() => {
    const session = JSON.parse(sessionStorage.getItem('deneb.session')!);
    return { level: session.user.accessLevel, roles: session.roles, token: session.accessToken };
  })).toEqual({ level: 'USER', roles: ['ROLE_USER'], token: 'second-ui-session' });
  await second.close();
});
