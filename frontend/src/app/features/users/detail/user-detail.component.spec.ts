import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatPaginator } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UserDetailComponent } from './user-detail.component';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { AuthSession } from '@core/auth/auth-session.service';

const user = {
  id: 42, username: 'prueba', firstName: 'Nombre', lastName: 'Apellidos',
  email: 'prueba@example.invalid',
  accessLevel: 'USER',
};
const emptyHistory = { content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 };

function flushHistory(http: HttpTestingController): void {
  http.expectOne('/api/users/42/attendance?page=0&size=20').flush(emptyHistory);
}

describe('UserDetailComponent', () => {
  let http: HttpTestingController;
  let dialogOpen: ReturnType<typeof vi.fn>;
  let snackbarOpen: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    dialogOpen = vi.fn();
    snackbarOpen = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '42' }) } } },
        { provide: MatSnackBar, useValue: { open: snackbarOpen } },
        { provide: MatDialog, useValue: { open: dialogOpen } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('groups identity and access in separate panels and keeps actions inside the card', () => {
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('button[color="warn"]')).toBeNull();
    http.expectOne('/api/users/42').flush(user);
    flushHistory(http);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(Array.from(element.querySelectorAll('dt'), field => field.textContent?.trim()))
      .toEqual(['Usuario', 'Nombre', 'Apellidos', 'Email', 'Nivel de acceso']);
    expect(Array.from(element.querySelectorAll('dd'), field => field.textContent?.trim()))
      .toEqual([user.username, user.firstName, user.lastName, user.email, 'Usuario']);
    expect(element.querySelectorAll('.detail-section')).toHaveLength(2);
    expect(element.querySelector('section[aria-label="Acceso"] dd')?.textContent?.trim()).toBe('Usuario');
    expect(element.querySelector('.detail-toolbar a')?.getAttribute('href')).toBe('/users');
    expect(element.querySelector('mat-card .detail-actions button[color="warn"]')?.textContent).toContain('Deshabilitar usuario');
    expect(element.querySelector('.detail-actions a')).toBeNull();
  });

  it('shows loading errors and retries the query', () => {
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/users/42').flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    fixture.nativeElement.querySelector('[role="alert"] button').click();
    http.expectOne('/api/users/42').flush(user);
    flushHistory(http);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('dd')).toHaveLength(5);
  });

  it('keeps deletion confirmation, pending state and errors, and returns to the list after success', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/users/42').flush(user);
    flushHistory(http);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[color="warn"]');
    button.click();
    expect(confirm).toHaveBeenCalledWith('¿Deshabilitar al usuario prueba? Perderá el acceso, pero se conservarán sus datos.');
    http.expectNone('/api/users/42');

    confirm.mockReturnValue(true);
    button.click();
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    http.expectOne({ method: 'DELETE', url: '/api/users/42' })
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('mat-card .detail-actions [role="alert"]')).not.toBeNull();
    expect(snackbarOpen).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    button.click();
    http.expectOne({ method: 'DELETE', url: '/api/users/42' }).flush(null);
    expect(navigate).toHaveBeenCalledWith('/users');
  });

  it('confirms changes, sends the expected level, keeps errors local and reloads stale data', () => {
    const dialog = dialogOpen;
    const close = vi.fn();
    dialog.mockReturnValue({ afterClosed: () => of('ADMIN'), close });
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/users/42').flush(user);
    flushHistory(http);
    fixture.detectChanges();
    fixture.componentInstance['changeLevel']();
    const request = http.expectOne('/api/users/42/access-level');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ accessLevel: 'ADMIN', expectedAccessLevel: 'USER' });
    fixture.componentInstance['changeLevel']();
    expect(dialog).toHaveBeenCalledTimes(1);
    request.flush({ message: 'El nivel ha cambiado.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('El nivel ha cambiado.');
    expect(snackbarOpen).not.toHaveBeenCalled();
    fixture.nativeElement.querySelector('[role="alert"] button').click();
    http.expectOne('/api/users/42').flush({ ...user, accessLevel: 'ADMIN' });
    flushHistory(http);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Administrador');
  });

  it('does not send changes after cancellation or for the current account', () => {
    const dialog = dialogOpen;
    dialog.mockReturnValue({ afterClosed: () => of(undefined), close: vi.fn() });
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/users/42').flush(user);
    flushHistory(http);
    fixture.componentInstance['changeLevel']();
    http.expectNone('/api/users/42/access-level');
    TestBed.inject(AuthSession).accept({
      accessToken: 'test-ui-token', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: { ...user, accessLevel: 'ADMIN' }, roles: ['ROLE_ADMIN'],
    });
    fixture.componentInstance['changeLevel']();
    expect(dialog).toHaveBeenCalledTimes(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button[color="warn"]').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('No puedes cambiar tu propio nivel de acceso ni deshabilitar tu cuenta.');
    TestBed.inject(AuthSession).clear();
  });

  it('keeps the user detail available when attendance history fails and supports retry', () => {
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/users/42').flush(user);
    http.expectOne('/api/users/42/attendance?page=0&size=20')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('dd')).toHaveLength(5);
    expect(fixture.nativeElement.textContent).toContain('Se produjo un error en el servidor. Vuelve a intentarlo.');
    const retry: HTMLButtonElement = fixture.nativeElement
      .querySelector('.attendance-history [role="alert"] button');
    retry.click();
    http.expectOne('/api/users/42/attendance?page=0&size=20').flush(emptyHistory);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay fichajes para mostrar.');
    expect(fixture.nativeElement.textContent).not.toContain('No se pudo cargar el historial de fichajes.');
  });

  it('requests the selected server page from the history paginator', () => {
    const fixture = TestBed.createComponent(UserDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/users/42').flush(user);
    http.expectOne('/api/users/42/attendance?page=0&size=20')
      .flush({ ...emptyHistory, totalElements: 30, totalPages: 2 });
    fixture.detectChanges();
    const paginator = fixture.debugElement.query(By.directive(MatPaginator)).componentInstance as MatPaginator;

    paginator.page.emit({ pageIndex: 1, pageSize: 10, length: 30, previousPageIndex: 0 });
    const request = http.expectOne('/api/users/42/attendance?page=1&size=10');
    request.flush({ content: [], totalElements: 30, totalPages: 3, size: 10, number: 1 });
    fixture.detectChanges();
    expect(fixture.componentInstance['attendancePageIndex']()).toBe(1);
    expect(fixture.componentInstance['attendancePageSize']()).toBe(10);
  });
});
