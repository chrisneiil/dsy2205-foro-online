import { TestBed } from '@angular/core/testing';
import { AuthTokenStore } from './auth-token.store';

describe('AuthTokenStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [AuthTokenStore] });
  });

  it('restores the saved token', () => {
    localStorage.setItem('nexo.accessToken', 'saved-token');

    const store = TestBed.inject(AuthTokenStore);

    expect(store.token()).toBe('saved-token');
  });

  it('stores a new token in the signal and local storage', () => {
    const store = TestBed.inject(AuthTokenStore);

    store.set('fresh-token');

    expect(store.token()).toBe('fresh-token');
    expect(localStorage.getItem('nexo.accessToken')).toBe('fresh-token');
  });

  it('clears the token from the signal and local storage', () => {
    localStorage.setItem('nexo.accessToken', 'old-token');
    const store = TestBed.inject(AuthTokenStore);

    store.clear();

    expect(store.token()).toBeNull();
    expect(localStorage.getItem('nexo.accessToken')).toBeNull();
  });
});
