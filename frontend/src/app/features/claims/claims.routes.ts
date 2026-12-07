import { Routes } from '@angular/router';

export const claimsRoutes: Routes = [
  { path: '', loadComponent: () => import('./list/claim-list.component').then(m => m.ClaimListComponent) },
  { path: 'new', loadComponent: () => import('./form/claim-form.component').then(m => m.ClaimFormComponent) },
  { path: ':id', loadComponent: () => import('./detail/claim-detail.component').then(m => m.ClaimDetailComponent) },
];
