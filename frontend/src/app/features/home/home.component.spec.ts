import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { HomeComponent } from './home.component';
import { WelcomeComponent } from './welcome.component';

describe('home pages', () => {
  it('offers login from a public welcome page without showing the login form', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(WelcomeComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Bienvenido a Deneb');
    expect(fixture.nativeElement.querySelector('a')?.getAttribute('href')).toBe('/auth/login');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('renders an Inicio page for regular users without an administration-only dependency', () => {
    TestBed.configureTestingModule({ providers: [
      { provide: LAYOUT_SESSION, useValue: { displayName: 'Test User', administrator: false } },
    ] });
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Inicio');
    expect(fixture.nativeElement.textContent).toContain('Bienvenido, Test User.');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
});
