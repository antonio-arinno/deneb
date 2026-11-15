import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { UsersCardComponent } from '@features/users/ui/users-card/users-card.component';
import { UserView } from '@shared/models/identity.models';

describe('UsersCardComponent', () => {
  it('opens the detail from any cell and keyboard; exposes no list deletion', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(UsersCardComponent);
    const user: UserView = { id: 42, username: 'prueba', firstName: 'Nombre', lastName: 'Apellidos', email: 'prueba@example.invalid', accessLevel: 'USER' };
    fixture.componentRef.setInput('users', [user]);
    fixture.componentRef.setInput('administrator', true);
    fixture.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const row: HTMLTableRowElement = fixture.nativeElement.querySelector('tr[role="link"]');
    expect(row.getAttribute('aria-label')).toBe(user.username);
    expect(row.tabIndex).toBe(0);
    expect(fixture.nativeElement.querySelector('.mat-column-actions')).toBeNull();
    expect(fixture.nativeElement.querySelector('button[aria-label^="Eliminar"]')).toBeNull();
    row.querySelector<HTMLTableCellElement>('.mat-column-email')!.click();
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(navigate).toHaveBeenCalledTimes(3);
    expect(navigate).toHaveBeenLastCalledWith(['/users', 42]);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    row.click();
    expect(navigate).toHaveBeenCalledTimes(3);
    expect(row.tabIndex).toBe(-1);
  });
});
