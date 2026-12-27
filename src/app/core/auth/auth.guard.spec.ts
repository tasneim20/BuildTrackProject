import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { makeSession } from '@testing';

import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { AuthSession } from './auth.models';

function runGuard(getCurrentUser: () => Observable<AuthSession>) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { getCurrentUser } }],
  });

  return TestBed.runInInjectionContext(() =>
    authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  ) as Observable<boolean | UrlTree>;
}

describe('authGuard', () => {
  it('allows the route when the session endpoint answers', () => {
    let result!: boolean | UrlTree;

    runGuard(() => of(makeSession())).subscribe((value) => (result = value));

    expect(result).toBe(true);
  });

  it('redirects to the login page when the session cannot be read', () => {
    let result!: boolean | UrlTree;

    runGuard(() => throwError(() => new Error('401'))).subscribe((value) => (result = value));

    const router = TestBed.inject(Router);

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/auth/login');
  });
});
