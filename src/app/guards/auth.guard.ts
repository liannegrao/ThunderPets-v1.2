
import { Injectable } from '@angular/core';

import {
  CanActivate,
  Router,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';

import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean | UrlTree {

    // =====================================
    // VERIFICAR AUTENTICAÇÃO E TOKEN JWT
    // =====================================

    if (!this.authService.isAuthenticated()) {

      return this.router.createUrlTree(
        ['/auth'],
        {
          queryParams: {
            returnUrl: state.url
          }
        }
      );
    }

    const user = this.authService.currentUser;

    if (!user) {
      return this.router.createUrlTree(['/auth']);
    }

    // =====================================
    // VERIFICAR PERMISSÕES DO USUÁRIO
    // =====================================

    const allowedRoles =
      route.data['roles'] as string[] | undefined;

    if (
      allowedRoles &&
      !allowedRoles.includes(user.role)
    ) {

      return this.router.createUrlTree([
        this.authService.getPanelRoute(user.role)
      ]);
    }

    // =====================================
    // ACESSO AUTORIZADO
    // =====================================

    return true;
  }
}
