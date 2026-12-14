import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../services/auth-store';
import { LoginPage, RecoverPage, RegisterPage, ResetPasswordPage } from './auth-pages';

describe('authentication pages', () => {
  let auth: jasmine.SpyObj<AuthStore>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', [
      'login', 'register', 'isAdmin', 'errorMessage', 'requestRecovery', 'resetPassword',
    ]);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    auth.errorMessage.and.returnValue('No se pudo completar.');
    TestBed.configureTestingModule({ providers: [
      { provide: AuthStore, useValue: auth }, { provide: Router, useValue: router },
      { provide: ChangeDetectorRef, useValue: { markForCheck: () => undefined } },
      { provide: ActivatedRoute, useValue: { snapshot: { fragment: 'a'.repeat(43) } } },
    ] });
  });

  it('redirects administrators and members after successful login', async () => {
    const page = TestBed.runInInjectionContext(() => new LoginPage());
    page.email = 'alex@nexo.cl';
    page.password = 'Secure!234';
    auth.login.and.resolveTo(undefined);
    auth.isAdmin.and.returnValue(true);

    await page.submit();

    expect(router.navigate).toHaveBeenCalledWith(['/admin']);
    expect(page.submitting).toBeFalse();
    expect(page.error).toBe('');
  });

  it('redirects a member to the home page', async () => {
    const page = TestBed.runInInjectionContext(() => new LoginPage());
    auth.login.and.resolveTo(undefined);
    auth.isAdmin.and.returnValue(false);

    await page.submit();

    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('shows login errors and clears the busy state', async () => {
    const page = TestBed.runInInjectionContext(() => new LoginPage());
    auth.login.and.rejectWith(new Error('unauthorized'));

    await page.submit();

    expect(page.error).toBe('No se pudo completar.');
    expect(auth.errorMessage).toHaveBeenCalled();
    expect(page.submitting).toBeFalse();
  });

  it('checks all four password characteristics during registration', () => {
    const page = TestBed.runInInjectionContext(() => new RegisterPage());
    page.password = 'Secure!234';
    expect(page.hasLower()).toBeTrue();
    expect(page.hasUpper()).toBeTrue();
    expect(page.hasNumber()).toBeTrue();
    expect(page.hasSymbol()).toBeTrue();
    page.password = 'plain';
    expect(page.hasUpper()).toBeFalse();
    expect(page.hasNumber()).toBeFalse();
    expect(page.hasSymbol()).toBeFalse();
  });

  it('registers then navigates to profile', async () => {
    const page = TestBed.runInInjectionContext(() => new RegisterPage());
    page.username = 'alex';
    page.name = 'Alex Soto';
    page.email = 'alex@nexo.cl';
    page.password = 'Secure!234';
    page.confirm = page.password;
    auth.register.and.resolveTo(undefined);

    await page.submit();

    expect(auth.register).toHaveBeenCalledWith('alex', 'Alex Soto', 'alex@nexo.cl', 'Secure!234');
    expect(router.navigate).toHaveBeenCalledWith(['/profile']);
    expect(page.submitting).toBeFalse();
  });

  it('shows registration errors and resets the busy state', async () => {
    const page = TestBed.runInInjectionContext(() => new RegisterPage());
    auth.register.and.rejectWith(new Error('duplicate'));

    await page.submit();

    expect(page.error).toBe('No se pudo completar.');
    expect(page.submitting).toBeFalse();
  });

  it('confirms the recovery request after the API accepts it', async () => {
    const page = TestBed.runInInjectionContext(() => new RecoverPage());
    page.email = 'alex@nexo.cl';
    auth.requestRecovery.and.resolveTo(undefined);

    await page.submit();

    expect(auth.requestRecovery).toHaveBeenCalledWith('alex@nexo.cl');
    expect(page.sent).toBeTrue();
    expect(page.submitting).toBeFalse();
  });

  it('reports unavailable recovery mail', async () => {
    const page = TestBed.runInInjectionContext(() => new RecoverPage());
    auth.requestRecovery.and.rejectWith(new HttpErrorResponse({ status: 503 }));

    await page.submit();

    expect(page.error).toContain('no está disponible');
    expect(page.sent).toBeFalse();
    expect(page.submitting).toBeFalse();
  });

  it('uses the token from the link and clears the password after saving', async () => {
    const page = TestBed.runInInjectionContext(() => new ResetPasswordPage());
    page.password = 'Secure!234';
    page.confirm = page.password;
    auth.resetPassword.and.resolveTo(undefined);

    await page.submit();

    expect(auth.resetPassword).toHaveBeenCalledWith('a'.repeat(43), 'Secure!234');
    expect(page.saved).toBeTrue();
    expect(page.password).toBe('');
    expect(page.confirm).toBe('');
  });

  it('blocks the reset when the passwords differ', async () => {
    const page = TestBed.runInInjectionContext(() => new ResetPasswordPage());
    page.password = 'Secure!234';
    page.confirm = 'Secure!567';

    await page.submit();

    expect(auth.resetPassword).not.toHaveBeenCalled();
  });

  it('rejects password values beyond the BCrypt byte limit', async () => {
    const page = TestBed.runInInjectionContext(() => new ResetPasswordPage());
    page.password = 'Secure!234' + 'é'.repeat(40);
    page.confirm = page.password;

    await page.submit();

    expect(auth.resetPassword).not.toHaveBeenCalled();
    expect(page.error).toContain('72 bytes');
  });

  it('rejects an expired or consumed link', async () => {
    const page = TestBed.runInInjectionContext(() => new ResetPasswordPage());
    page.password = 'Secure!234';
    page.confirm = page.password;
    auth.resetPassword.and.rejectWith(new HttpErrorResponse({ status: 400 }));

    await page.submit();

    expect(page.validLink).toBeFalse();
    expect(page.submitting).toBeFalse();
  });

  it('allows retrying the reset after a network failure', async () => {
    const page = TestBed.runInInjectionContext(() => new ResetPasswordPage());
    page.password = 'Secure!234';
    page.confirm = page.password;
    auth.resetPassword.and.rejectWith(new Error('offline'));

    await page.submit();

    expect(page.validLink).toBeTrue();
    expect(page.error).toBe('No se pudo completar.');
  });
});
