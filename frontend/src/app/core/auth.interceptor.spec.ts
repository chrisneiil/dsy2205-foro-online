import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthTokenStore } from './auth-token.store';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let tokenStore: AuthTokenStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        AuthTokenStore,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    tokenStore = TestBed.inject(AuthTokenStore);
  });

  afterEach(() => http.verify());

  it('adds a bearer token to protected service requests', () => {
    tokenStore.set('access-token');
    TestBed.inject(HttpClient).get('/forum/api/topics').subscribe();
    const request = http.expectOne('/forum/api/topics');

    expect(request.request.headers.get('Authorization')).toBe('Bearer access-token');
    request.flush([]);
  });

  it('leaves requests unchanged when no token exists', () => {
    TestBed.inject(HttpClient).get('/forum/api/topics').subscribe();
    const request = http.expectOne('/forum/api/topics');

    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush([]);
  });

  it('does not attach a token to unrelated URLs', () => {
    tokenStore.set('access-token');
    TestBed.inject(HttpClient).get('/assets/data.json').subscribe();
    const request = http.expectOne('/assets/data.json');

    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });
});
