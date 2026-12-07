import { afterNextRender, Injector } from '@angular/core';

export function focusFormField(injector: Injector, host: HTMLElement, fieldName: string): void {
  afterNextRender(() => {
    const field = Array.from(host.querySelectorAll<HTMLElement>('[name], [formControlName]'))
      .find(element => element.getAttribute('name') === fieldName
        || element.getAttribute('formControlName') === fieldName);
    if (!field) return;
    field.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    field.focus({ preventScroll: true });
  }, { injector });
}
