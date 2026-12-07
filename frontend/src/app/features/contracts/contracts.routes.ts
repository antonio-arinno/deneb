import { Routes } from '@angular/router';

export const contractsRoutes: Routes = [
  { path: '', loadComponent: () => import('./list/contract-list.component').then(m => m.ContractListComponent) },
  { path: 'new', loadComponent: () => import('./form/contract-form.component').then(m => m.ContractFormComponent) },
  { path: ':id', loadComponent: () => import('./form/contract-form.component').then(m => m.ContractFormComponent) },
];
