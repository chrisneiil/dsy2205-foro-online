import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthTokenStore } from '../core/auth-token.store';
import { UsersApi } from '../core/api-clients';
import { UserResponse } from '../models/forum.models';
import { AuthStore } from './auth-store';

describe('AuthStore', () => {
  let api: jasmine.SpyObj<UsersApi>;
  let store: AuthStore;
  const user: UserResponse = {
    id: 12,
    username: 'alex',
    displayName: 'Alex Soto',
    email: 'alex@nexo.cl',
    role: 'ADMIN',
    active: true,
    createdAt: '2026-01-01T10:00:00Z',
  };

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<UsersApi>('UsersApi', [
      'currentUser', 'login', 'register', 'updateUser', 'listUsers', 'requestRecovery', 'resetPassword',
    ]);
    TestBed.configureTestingModule({
      providers: [
        AuthStore,
        AuthTokenStore,
        { provide: UsersApi, useValue: api },
      ],
    });
    store = TestBed.inject(AuthStore);
  });

  it('signs out on restore when there is no token', async () => {
    localStorage.setItem('nexo.currentUser', JSON.stringify(user));

    await store.restore();

    expect(api.currentUser).not.toHaveBeenCalled();
    expect(store.currentUser()).toBeNull();
    expect(localStorage.getItem('nexo.currentUser')).toBeNull();
  });

  it('trims the recovery email and clears the session after a successful reset', async () => {
    api.requestRecovery.and.resolveTo(undefined);
    api.resetPassword.and.resolveTo(undefined);
    TestBed.inject(AuthTokenStore).set('previous-session');
    store.currentUser.set(user);

    await store.requestRecovery('  alex@nexo.cl  ');
    await store.resetPassword('reset-token', 'Secure!234');

    expect(api.requestRecovery).toHaveBeenCalledWith('alex@nexo.cl');
    expect(api.resetPassword).toHaveBeenCalledWith('reset-token', 'Secure!234');
    expect(store.currentUser()).toBeNull();
    expect(TestBed.inject(AuthTokenStore).token()).toBeNull();
  });

  it('restores the user from the server when a token exists', async () => {
    TestBed.inject(AuthTokenStore).set('jwt');
    api.currentUser.and.resolveTo(user);

    await store.restore();

    expect(store.currentUser()).toEqual(user);
    expect(store.isAdmin()).toBeTrue();
    expect(JSON.parse(localStorage.getItem('nexo.currentUser') ?? 'null')).toEqual(user);
  });

  it('clears a stale session when server restoration fails', async () => {
    TestBed.inject(AuthTokenStore).set('expired');
    api.currentUser.and.rejectWith(new Error('expired'));

    await store.restore();

    expect(store.currentUser()).toBeNull();
    expect(TestBed.inject(AuthTokenStore).token()).toBeNull();
  });

  it('trims the login identifier and saves the returned session', async () => {
    api.login.and.resolveTo({ token: 'new-jwt', tokenType: 'Bearer', expiresInSeconds: 3600, user });

    await store.login('  alex  ', 'Secret!234');

    expect(api.login).toHaveBeenCalledWith('alex', 'Secret!234');
    expect(TestBed.inject(AuthTokenStore).token()).toBe('new-jwt');
    expect(store.currentUser()).toEqual(user);
  });

  it('registers with trimmed fields and then logs in', async () => {
    api.register.and.resolveTo(user);
    api.login.and.resolveTo({ token: 'registered-jwt', tokenType: 'Bearer', expiresInSeconds: 3600, user });

    await store.register(' alex ', ' Alex Soto ', ' alex@nexo.cl ', 'Secret!234');

    expect(api.register).toHaveBeenCalledWith({
      username: 'alex', displayName: 'Alex Soto', email: 'alex@nexo.cl', password: 'Secret!234',
    });
    expect(api.login).toHaveBeenCalledWith('alex@nexo.cl', 'Secret!234');
    expect(store.currentUser()).toEqual(user);
  });

  it('does nothing when updating a profile without an active user', async () => {
    await store.updateProfile('Alex', 'alex@nexo.cl');

    expect(api.updateUser).not.toHaveBeenCalled();
  });

  it('updates and persists profile fields for the current user', async () => {
    store.currentUser.set(user);
    const updated = { ...user, displayName: 'Alex Updated', email: 'updated@nexo.cl' };
    api.updateUser.and.resolveTo(updated);

    await store.updateProfile(' Alex Updated ', ' updated@nexo.cl ', '');

    expect(api.updateUser).toHaveBeenCalledWith(user.id, {
      displayName: 'Alex Updated', email: 'updated@nexo.cl', password: undefined,
    });
    expect(store.currentUser()).toEqual(updated);
  });

  it('loads users from the API', async () => {
    api.listUsers.and.resolveTo([user]);

    await store.loadUsers();

    expect(store.users()).toEqual([user]);
  });

  it('maps common HTTP failures to user-facing messages', () => {
    expect(store.errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('No se pudo conectar');
    expect(store.errorMessage(new HttpErrorResponse({ status: 401 }))).toBe('Correo/usuario o contraseña incorrectos.');
    expect(store.errorMessage(new HttpErrorResponse({ status: 409 }))).toBe('Ese nombre de usuario o correo ya está registrado.');
    expect(store.errorMessage(new HttpErrorResponse({ status: 400, error: { detail: 'Detalle' } }))).toBe('Detalle');
    expect(store.errorMessage(new HttpErrorResponse({ status: 400, error: { message: 'Mensaje' } }))).toBe('Mensaje');
    expect(store.errorMessage(new Error('generic'))).toBe('No se pudo completar la operación. Inténtalo nuevamente.');
  });

  it('removes malformed saved profile JSON', () => {
    localStorage.setItem('nexo.currentUser', '{invalid');

    const malformedStore = TestBed.runInInjectionContext(() => new AuthStore());

    expect(malformedStore.currentUser()).toBeNull();
    expect(localStorage.getItem('nexo.currentUser')).toBeNull();
  });

  it('restores no profile when local storage is unavailable', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: undefined });
    try {
      const storeWithoutStorage = TestBed.runInInjectionContext(() => new AuthStore());
      expect(storeWithoutStorage.currentUser()).toBeNull();
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });
});
