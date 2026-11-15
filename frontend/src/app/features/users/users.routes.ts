import { Routes } from '@angular/router';

export const usersRoutes: Routes = [
  { path: '', loadComponent: () => import('@features/users/list/user-list.component').then(m => m.UserListComponent) },
  { path: 'new', loadComponent: () => import('@features/users/form/user-form.component').then(m => m.UserFormComponent) },
  { path: ':id', loadComponent: () => import('@features/users/detail/user-detail.component').then(m => m.UserDetailComponent) }
];
