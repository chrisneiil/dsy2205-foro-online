import { Router, UrlTree } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { AuthStore } from './auth-store';
import { adminGuard } from './guards';

describe('adminGuard', () => {
  let auth: jasmine.SpyObj<AuthStore>;
  let router: jasmine.SpyObj<Router>;
  const routeContext = {} as never;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', ['isAdmin']);
    router = jasmine.createSpyObj<Router>('Router', ['createUrlTree']);
    TestBed.configureTestingModule({ providers: [
      { provide: AuthStore, useValue: auth }, { provide: Router, useValue: router },
    ] });
  });

  it('allows an administrator', () => {
    auth.isAdmin.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() => adminGuard(routeContext, routeContext));

    expect(result).toBeTrue();
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('redirects other users to login', () => {
    const loginUrl = {} as UrlTree;
    auth.isAdmin.and.returnValue(false);
    router.createUrlTree.and.returnValue(loginUrl);

    const result = TestBed.runInInjectionContext(() => adminGuard(routeContext, routeContext));

    expect(router.createUrlTree).toHaveBeenCalledWith(['/login']);
    expect(result).toBe(loginUrl);
  });
});
