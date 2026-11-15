import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RequestStateService } from '@core/ui/request-state.service';

describe('RequestStateService', () => {
  it('isolates operations and ignores stale completion', () => {
    const service = TestBed.inject(RequestStateService);
    const users = service.createState();
    const profile = service.createState();

    const stale = users.start();
    const current = users.start();
    users.finish(stale);
    expect(users.loading()).toBe(true);
    users.fail(current, 'No tienes permisos para realizar esta operación.');
    expect(users.loading()).toBe(false);
    expect(users.error()).toContain('permisos');
    expect(profile.loading()).toBe(false);
    expect(profile.error()).toBe('');
  });
});
