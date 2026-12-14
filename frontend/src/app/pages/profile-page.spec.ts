import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ForumUser } from '../models/forum.models';
import { AuthStore } from '../services/auth-store';
import { ProfilePage } from './profile-page';

describe('ProfilePage', () => {
  let auth: jasmine.SpyObj<AuthStore>;
  let router: jasmine.SpyObj<Router>;
  let page: ProfilePage;
  const user: ForumUser = {
    id: 2, username: 'ana', displayName: 'Ana Soto', email: 'ana@nexo.cl', role: 'USER', active: true,
  };

  function setup(current: ForumUser | null): void {
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', ['currentUser', 'updateProfile', 'errorMessage']);
    auth.currentUser.and.returnValue(current);
    auth.updateProfile.and.resolveTo(undefined);
    auth.errorMessage.and.returnValue('No se pudo guardar.');
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    TestBed.configureTestingModule({ providers: [
      { provide: AuthStore, useValue: auth }, { provide: Router, useValue: router },
    ] });
    page = TestBed.runInInjectionContext(() => new ProfilePage());
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('loads profile values and builds initials', () => {
    setup(user);

    expect(page.displayName).toBe('Ana Soto');
    expect(page.email).toBe('ana@nexo.cl');
    expect(page.initials('Ana María Soto')).toBe('AM');
  });

  it('redirects visitors without an active session', () => {
    setup(null);
    page.ngOnInit();

    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(page.displayName).toBe('');
  });

  it('resets the form to the supplied profile values', () => {
    setup(user);
    page.password = 'temporary';
    page.saved = true;

    page.reset('Ana Updated', 'updated@nexo.cl');

    expect(page.displayName).toBe('Ana Updated');
    expect(page.email).toBe('updated@nexo.cl');
    expect(page.password).toBe('');
    expect(page.saved).toBeFalse();
  });

  it('saves profile data and clears the password after success', async () => {
    setup(user);
    page.displayName = 'Ana Updated';
    page.email = 'updated@nexo.cl';
    page.password = 'New!Password123';

    await page.save();

    expect(auth.updateProfile).toHaveBeenCalledWith('Ana Updated', 'updated@nexo.cl', 'New!Password123');
    expect(page.password).toBe('');
    expect(page.saved).toBeTrue();
    expect(page.saving).toBeFalse();
  });

  it('shows profile update failures and resets the saving state', async () => {
    setup(user);
    auth.updateProfile.and.rejectWith(new Error('offline'));

    await page.save();

    expect(page.error).toBe('No se pudo guardar.');
    expect(page.saved).toBeFalse();
    expect(page.saving).toBeFalse();
  });
});
