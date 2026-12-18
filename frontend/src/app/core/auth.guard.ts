import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { User } from './models';
import { AuthService, homeForRole } from './auth.service';

/** Exige une connexion ; sinon renvoie vers Connexion puis revient à la page demandée. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn()
    ? true
    : router.createUrlTree(['/connexion'], { queryParams: { redirect: state.url } });
};

/** Exige l'un des rôles indiqués ; un autre rôle est renvoyé vers son propre espace. */
export const roleGuard = (...roles: User['role'][]): CanActivateFn => (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/connexion'], { queryParams: { redirect: state.url } });
  }

  const role = auth.user()?.role;
  return role && roles.includes(role) ? true : router.createUrlTree([homeForRole(role)]);
};

export const studentGuard = roleGuard('etudiant');
export const companyGuard = roleGuard('entreprise');
export const adminGuard = roleGuard('admin');

/** Administration de la plateforme uniquement (une école est renvoyée vers son espace). */
export const platformGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isPlatformAdmin() ? true : inject(Router).createUrlTree(['/ecole']);
};
