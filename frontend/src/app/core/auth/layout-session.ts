import { InjectionToken } from '@angular/core';

export interface LayoutSession {
  readonly displayName: string;
  readonly administrator: boolean;
  clear(): void;
}

export const LAYOUT_SESSION = new InjectionToken<LayoutSession>('LAYOUT_SESSION');
