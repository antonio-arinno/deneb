import { Component } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthSession } from '@core/auth/auth-session.service';
import { apiErrorInterceptor } from '@core/http/api-error.interceptor';
import { authInterceptor } from '@core/http/auth.interceptor';
import { AuthCardComponent } from '@features/auth/ui/auth-card/auth-card.component';
import { LoginComponent } from '@features/auth/login/login.component';
import { RegisterComponent } from '@features/auth/register/register.component';
import { ProfileComponent } from '@features/profile/detail/profile.component';
import { UserFormComponent } from '@features/users/form/user-form.component';
import { UserListComponent } from '@features/users/list/user-list.component';
import { UsersCardComponent } from '@features/users/ui/users-card/users-card.component';
import { IdentityFormComponent } from '@shared/ui/identity-form/identity-form.component';
import { PasswordFormComponent } from '@shared/ui/password-form/password-form.component';
import { UserCardComponent } from '@shared/ui/user-card/user-card.component';
import { UserView } from '@shared/models/identity.models';

@Component({ standalone: true, template: '' })
class RouteStubComponent {}

const profileUser: UserView = {
  id: 7,
  username: 'flow-user',
  email: 'flow@example.test',
  firstName: 'Flow',
  lastName: 'User',
  accessLevel: 'USER',
};

describe('container form and request state flows', () => {
  let http: HttpTestingController;
  let snackbar: { open: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    sessionStorage.clear();
    snackbar = { open: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: RouteStubComponent }]),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: snackbar },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('keeps login and registration errors local, maps server fields, and reports success once', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const login = TestBed.createComponent(LoginComponent);
    login.detectChanges();
    const loginCard = login.debugElement.query(By.directive(AuthCardComponent)).componentInstance as AuthCardComponent;
    loginCard.loginRequested.emit({ username: 'flow-user', password: 'Bad-Password1!' });
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(login.componentInstance['formState'].error()).toBe('Usuario o contraseña incorrectos.');
    expect(snackbar.open).not.toHaveBeenCalled();

    snackbar.open.mockClear();
    const registration = TestBed.createComponent(RegisterComponent);
    registration.detectChanges();
    const registrationCard = registration.debugElement.query(By.directive(AuthCardComponent)).componentInstance as AuthCardComponent;
    registrationCard.registrationRequested.emit({
      companyName: 'Flow Ltd', firstName: 'Flow', lastName: 'User',
      email: 'flow@example.test', username: 'flow-user', password: 'Strong-Password12!',
    });
    http.expectOne('/api/auth/register').flush({
      message: 'El email ya está registrado.',
      fieldErrors: [{ field: 'email', message: 'El email ya está registrado.' }],
    }, { status: 409, statusText: 'Conflict' });
    registration.detectChanges();
    await registration.whenStable();
    registration.detectChanges();
    expect(registration.componentInstance['formState'].fieldErrors()).toEqual({
      email: 'El email ya está registrado.',
    });
    expect(registration.componentInstance['formState'].error()).toBe('');
    expect(document.activeElement)
      .toBe(registration.nativeElement.querySelector('[formControlName="email"]'));
    expect(snackbar.open).not.toHaveBeenCalled();

    snackbar.open.mockClear();
    registrationCard.registrationRequested.emit({
      companyName: 'Flow Ltd', firstName: 'Flow', lastName: 'User',
      email: 'new@example.test', username: 'new-user', password: 'Strong-Password12!',
    });
    http.expectOne('/api/auth/register').flush({
      accessToken: 'runtime-flow-token', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: { ...profileUser, email: 'new@example.test', accessLevel: 'ADMIN' }, roles: ['ROLE_ADMIN'],
    });
    expect(registration.componentInstance['formState'].pending()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/home');
    expect(snackbar.open).toHaveBeenCalledOnce();
    expect(snackbar.open).toHaveBeenLastCalledWith('Registro completado. Ya puedes iniciar sesión.', 'Cerrar', {
      duration: 3500, horizontalPosition: 'center', verticalPosition: 'bottom',
      panelClass: ['app-snackbar-success'],
    });

  });

  it('takes a successful login to Inicio instead of the profile by default', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const card = fixture.debugElement.query(By.directive(AuthCardComponent)).componentInstance as AuthCardComponent;
    card.loginRequested.emit({ username: 'flow-user', password: 'Strong-Password12!' });
    http.expectOne('/api/auth/login').flush({
      accessToken: 'runtime-flow-token', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: profileUser, roles: ['ROLE_USER'],
    });
    expect(navigate).toHaveBeenCalledWith('/home');
  });

  it('keeps user creation errors local, focuses the field, and reports successful creation globally', async () => {
    const fixture = TestBed.createComponent(UserFormComponent);
    fixture.detectChanges();
    const card = fixture.debugElement.query(By.directive(IdentityFormComponent)).componentInstance as IdentityFormComponent;
    card.form.patchValue({
      username: 'new-user', firstName: 'New', lastName: 'User',
      email: 'new@example.test', password: 'Strong-Password12!',
    });
    card.submit();
    expect(fixture.componentInstance['formState'].pending()).toBe(true);
    http.expectOne('/api/users').flush({
      message: 'Ese usuario ya existe.',
      fieldErrors: [{ field: 'username', message: 'Ese usuario ya existe.' }],
    }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance['formState'].error()).toBe('');
    expect(fixture.componentInstance['formState'].fieldErrors()['username']).toBe('Ese usuario ya existe.');
    expect(fixture.nativeElement.querySelector('mat-error')?.textContent).toContain('Ese usuario ya existe.');
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('[formControlName="username"]'));
    expect(snackbar.open).not.toHaveBeenCalled();

    card.form.controls.username.setValue('new-user-2');
    card.submit();
    http.expectOne('/api/users').flush({ ...profileUser, id: 44, username: 'new-user-2' });
    expect(fixture.componentInstance['formState'].pending()).toBe(false);
    expect(snackbar.open).toHaveBeenCalledOnce();
    expect(snackbar.open).toHaveBeenLastCalledWith('Usuario creado correctamente.', 'Cerrar', expect.any(Object));
  });

  it('allows profile and password requests concurrently with isolated success/error feedback', async () => {
    const auth = TestBed.inject(AuthSession);
    auth.accept({
      accessToken: 'runtime-profile-token', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: profileUser, roles: ['ROLE_USER'],
    });

    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    http.expectOne('/api/profile').flush(profileUser);
    http.expectOne('/api/attendance/history?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 });
    fixture.detectChanges();

    const identity = fixture.debugElement.query(By.directive(IdentityFormComponent)).componentInstance as IdentityFormComponent;
    const password = fixture.debugElement.query(By.directive(PasswordFormComponent)).componentInstance as PasswordFormComponent;
    identity.form.patchValue({ firstName: 'Updated' });
    identity.submit();
    password.form.setValue({ currentPassword: 'Current-Password1!', newPassword: 'New-Password12!' });
    password.submit();

    expect(fixture.componentInstance['profileState'].pending()).toBe(true);
    expect(fixture.componentInstance['passwordState'].pending()).toBe(true);
    http.expectOne('/api/profile').flush({ ...profileUser, firstName: 'Updated' });
    expect(fixture.componentInstance['profileState'].pending()).toBe(false);
    expect(fixture.componentInstance['passwordState'].pending()).toBe(true);
    http.expectOne('/api/profile/password').flush({
      message: 'La contraseña actual no es correcta.',
      fieldErrors: [{ field: 'currentPassword', message: 'Verifica la contraseña actual.' }],
    }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance['passwordState'].fieldErrors()).toEqual({
      currentPassword: 'Verifica la contraseña actual.',
    });
    expect(fixture.componentInstance['passwordState'].error()).toBe('');
    expect(document.activeElement)
      .toBe(fixture.nativeElement.querySelector('[formControlName="currentPassword"]'));
    expect(fixture.nativeElement.querySelector('mat-error')?.textContent)
      .toContain('Verifica la contraseña actual.');
    expect(snackbar.open).toHaveBeenCalledOnce();

    identity.submit();
    http.expectOne('/api/profile').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(fixture.componentInstance['profileState'].error()).toBe(
      'No tienes permisos para realizar esta operación.',
    );
    expect(auth.token).toBe('runtime-profile-token');
    expect(snackbar.open).toHaveBeenCalledOnce();

    password.form.controls.currentPassword.setValue('Updated-Current-Password1!');
    password.submit();
    http.expectOne('/api/profile/password').flush(null);
    expect(fixture.componentInstance['passwordState'].pending()).toBe(false);
    expect(password.form.controls.currentPassword.value).toBe('');
    expect(snackbar.open).toHaveBeenCalledTimes(2);
  });

  it('keeps the profile available when its attendance-history request fails and retries independently', () => {
    TestBed.inject(AuthSession).accept({
      accessToken: 'runtime-profile-token', tokenType: 'Bearer', expiresInSeconds: 1800,
      user: profileUser, roles: ['ROLE_USER'],
    });
    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    http.expectOne('/api/profile').flush(profileUser);
    http.expectOne('/api/attendance/history?page=0&size=20')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.componentInstance['user']()?.id).toBe(profileUser.id);
    expect(fixture.componentInstance['attendanceState'].error())
      .toBe('Se produjo un error en el servidor. Vuelve a intentarlo.');
    fixture.nativeElement.querySelector('.attendance-history [role="alert"] button').click();
    http.expectOne('/api/attendance/history?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 });
    fixture.detectChanges();
    expect(fixture.componentInstance['attendanceState'].error()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('No hay fichajes para mostrar.');
  });

  it('defaults administrative creation to USER and allows an explicit ADMIN choice', () => {
    const fixture = TestBed.createComponent(UserFormComponent);
    fixture.detectChanges();
    const form = fixture.debugElement.query(By.directive(IdentityFormComponent)).componentInstance as IdentityFormComponent;
    expect(form.form.controls.accessLevel.value).toBe('USER');
    expect(fixture.nativeElement.textContent).toContain('Nivel de acceso');
    expect(fixture.nativeElement.textContent).toContain('Acceso a las funciones habituales de la aplicación.');
    form.form.patchValue({ username: 'new-admin', firstName: 'New', lastName: 'Admin',
      email: 'admin@example.test', password: 'Strong-Password12!', accessLevel: 'ADMIN' });
    form.submit();
    const request = http.expectOne('/api/users');
    expect(request.request.body.accessLevel).toBe('ADMIN');
    request.flush({ ...profileUser, id: 44, accessLevel: 'ADMIN' });
  });

  it('keeps the latest list page when earlier concurrent requests finish later', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    fixture.detectChanges();
    const card = fixture.debugElement.query(By.directive(UsersCardComponent)).componentInstance as UsersCardComponent;
    const oldPage = http.expectOne((request) => request.url === '/api/users' && request.params.get('page') === '0');
    card.pageChanged.emit({ pageIndex: 1, pageSize: 10, length: 0 });
    const newPage = http.expectOne((request) => request.url === '/api/users' && request.params.get('page') === '1');

    oldPage.flush({ content: [], totalElements: 40, totalPages: 2, size: 20, number: 0 });
    expect(fixture.componentInstance['requestState'].loading()).toBe(true);
    expect(fixture.componentInstance['pageData']()).toBeNull();
    newPage.flush({ content: [profileUser], totalElements: 21, totalPages: 3, size: 10, number: 1 });
    expect(fixture.componentInstance['requestState'].loading()).toBe(false);
    expect(fixture.componentInstance['pageData']()?.content).toHaveLength(1);
    expect(fixture.componentInstance['pageData']()?.number).toBe(1);
  });
});
