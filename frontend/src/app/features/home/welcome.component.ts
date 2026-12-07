import { Component } from '@angular/core';

@Component({
  standalone: true,
  template: `
    <img class="insurance-logo" src="/assets/insurance-protection.svg"
      alt="Símbolo de protección y seguros">
  `,
  styles: `
    :host { display: block; width: 100%; }
    .insurance-logo { display: block; width: clamp(120px, 18vw, 200px); height: auto; margin: 0 auto; }
  `,
})
export class WelcomeComponent {}
