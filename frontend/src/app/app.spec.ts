import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthStore } from './services/auth-store';
import { App } from './app';

describe('App', () => {
  let auth: jasmine.SpyObj<AuthStore>;
  let router: jasmine.SpyObj<Router>;
  let app: App;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', ['signOut']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    TestBed.configureTestingModule({ providers: [
      { provide: AuthStore, useValue: auth }, { provide: Router, useValue: router },
    ] });
    app = TestBed.runInInjectionContext(() => new App());
  });

  it('builds initials from the first two words', () => {
    expect(app.initials('alex maría soto')).toBe('AM');
    expect(app.initials('alex')).toBe('A');
  });

  it('signs out and returns to the home page', () => {
    app.signOut();

    expect(auth.signOut).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('navigates to categories from another route', () => {
    Object.defineProperty(router, 'url', { value: '/profile', configurable: true });
    const event = jasmine.createSpyObj<Event>('Event', ['preventDefault']);

    app.goCategories(event);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/'], { fragment: 'categorias' });
  });

  it('scrolls to the categories section when already on the home page', () => {
    Object.defineProperty(router, 'url', { value: '/', configurable: true });
    const scrollIntoView = jasmine.createSpy('scrollIntoView');
    spyOn(document, 'getElementById').and.returnValue({ scrollIntoView } as unknown as HTMLElement);

    app.goCategories({ preventDefault: jasmine.createSpy() } as unknown as Event);

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
  });
});
