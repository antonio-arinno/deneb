import { Routes } from '@angular/router';
import { authGuard, adminGuard, welcomeGuard } from '@core/auth/auth.guard';
import { PublicLayoutComponent } from '@layout/public/public-layout.component';
import { PrivateLayoutComponent } from '@layout/private/private-layout.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: PublicLayoutComponent,
    canActivate: [welcomeGuard],
    children: [{
      path: '',
      loadComponent: () => import('@features/home/welcome.component').then(m => m.WelcomeComponent),
    }],
  },
  {
    path: '',
    component: PrivateLayoutComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: 'home',
        loadComponent: () => import('@features/home/home.component').then(m => m.HomeComponent),
      },
      {
        path: 'users',
        canActivate: [adminGuard],
        canActivateChild: [adminGuard],
        loadChildren: () => import('@features/users/users.routes').then(m => m.usersRoutes),
      },
      {
        path: 'contracts',
        canActivate: [adminGuard],
        canActivateChild: [adminGuard],
        loadChildren: () => import('@features/contracts/contracts.routes').then(m => m.contractsRoutes),
      },
      {
        path: 'claims',
        loadChildren: () => import('@features/claims/claims.routes').then(m => m.claimsRoutes),
      },
      {
        path: 'profile',
        loadChildren: () => import('@features/profile/profile.routes').then(m => m.profileRoutes),
      },
    ],
  },
  {
    path: 'auth',
    component: PublicLayoutComponent,
    children: [{ path: '', loadChildren: () => import('@features/auth/auth.routes').then(m => m.authRoutes) }],
  },
  { path: '**', redirectTo: '' }
];
