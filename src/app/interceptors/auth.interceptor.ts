import { inject } from '@angular/core';
import {
  HttpInterceptorFn,
  HttpErrorResponse
} from '@angular/common/http';

import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {

  const API_URL = environment.apiUrl.endsWith('/')
    ? environment.apiUrl
    : `${environment.apiUrl}/`;

  if (!req.url.startsWith(API_URL)) {
    return next(req);
  }

  const url = req.url.toLowerCase();

  if (
    url.includes('/auth/login') ||
    url.includes('/auth/cadastro')
  ) {
    return next(req);
  }

  const authService = inject(AuthService);
  const token = authService.getToken();

  if (!token) {
    return next(req);
  }

  const authReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {

      if (
        error.status === 401 &&
        authService.getToken() === token
      ) {
        authService.logout();
      }

      return throwError(() => error);
    })
  );
};
