import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Category, ForumTopic } from '../models/forum.models';
import { AuthStore } from '../services/auth-store';
import { ForumStore } from '../services/forum-store';
import { FeedPage } from './feed-page';

describe('FeedPage', () => {
  let auth: jasmine.SpyObj<AuthStore>;
  let router: jasmine.SpyObj<Router>;
  let forum: {
    categories: ReturnType<typeof signal<Category[]>>;
    visibleTopics: jasmine.Spy<() => ForumTopic[]>;
    categoryName: jasmine.Spy<(id: number) => string>;
    createTopic: jasmine.Spy<(title: string, categoryId: number, body: string) => Promise<void>>;
  };
  let topics: ForumTopic[];
  let page: FeedPage;
  const member = { id: 1, username: 'alex', displayName: 'Alex', email: 'alex@nexo.cl', role: 'USER' as const, active: true };

  beforeEach(() => {
    topics = [
      { id: 1, categoryId: 1, title: 'Angular signals', excerpt: 'State', body: 'State', author: 'Ana Soto', createdAt: '', replies: 1, pinned: false, hidden: false },
      { id: 2, categoryId: 2, title: 'Java APIs', excerpt: 'REST', body: 'REST', author: 'Alex Mora', createdAt: '', replies: 7, pinned: false, hidden: false },
      { id: 3, categoryId: 1, title: 'Angular forms', excerpt: 'Validación', body: 'Validación', author: 'Bea', createdAt: '', replies: 3, pinned: false, hidden: true },
    ];
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', ['currentUser', 'errorMessage']);
    auth.currentUser.and.returnValue(null);
    auth.errorMessage.and.returnValue('No se pudo publicar.');
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    forum = {
      categories: signal([{ id: 1, name: 'Frontend', description: '', color: 'blue', icon: 'x', topics: 2 }]),
      visibleTopics: jasmine.createSpy('visibleTopics').and.callFake(() => topics.filter((item) => !item.hidden)),
      categoryName: jasmine.createSpy('categoryName').and.returnValue('Frontend'),
      createTopic: jasmine.createSpy('createTopic').and.resolveTo(undefined),
    };
    TestBed.configureTestingModule({ providers: [
      { provide: AuthStore, useValue: auth }, { provide: ForumStore, useValue: forum },
      { provide: Router, useValue: router },
    ] });
    page = TestBed.runInInjectionContext(() => new FeedPage());
  });

  it('filters conversations by query and category', () => {
    page.query = ' ANGULAR ';
    expect(page.filteredTopics.map((item) => item.id)).toEqual([1]);

    page.toggleCategory(2);
    expect(page.filteredTopics).toEqual([]);
    page.toggleCategory(2);
    expect(page.activeCategory).toBeNull();
  });

  it('sorts popular topics and limits the default list to five', () => {
    topics = Array.from({ length: 7 }, (_, index) => ({
      id: index + 1, categoryId: 1, title: `Tema ${index}`, excerpt: '', body: '', author: 'Ana',
      createdAt: '', replies: index, pinned: false, hidden: false,
    }));
    page.sortMode = 'popular';

    expect(page.filteredTopics.map((item) => item.replies)).toEqual([6, 5, 4, 3, 2]);
    page.showAll = true;
    expect(page.filteredTopics.length).toBe(7);
  });

  it('clears search and category filters and builds author initials', () => {
    page.query = ' java ';
    page.activeCategory = 2;

    page.clearFilters();

    expect(page.query).toBe('');
    expect(page.activeCategory).toBeNull();
    expect(page.initials('Alex Mora Soto')).toBe('AM');
  });

  it('redirects signed-out visitors to login and toggles the composer for members', () => {
    page.openComposer();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(page.composerOpen).toBeFalse();

    auth.currentUser.and.returnValue(member);
    page.openComposer();
    expect(page.composerOpen).toBeTrue();
    page.openComposer();
    expect(page.composerOpen).toBeFalse();
  });

  it('does not publish without a user or a category', async () => {
    page.draftCategory = 1;
    await page.publish();
    expect(forum.createTopic).not.toHaveBeenCalled();

    auth.currentUser.and.returnValue(member);
    page.draftCategory = null;
    await page.publish();
    expect(forum.createTopic).not.toHaveBeenCalled();
  });

  it('publishes a conversation and clears the draft', async () => {
    auth.currentUser.and.returnValue(member);
    page.composerOpen = true;
    page.draftTitle = 'Nueva consulta';
    page.draftBody = 'Contenido de la consulta';
    page.draftCategory = 1;

    await page.publish();

    expect(forum.createTopic).toHaveBeenCalledWith('Nueva consulta', 1, 'Contenido de la consulta');
    expect(page.draftTitle).toBe('');
    expect(page.draftBody).toBe('');
    expect(page.draftCategory).toBeNull();
    expect(page.composerOpen).toBeFalse();
    expect(page.publishing).toBeFalse();
  });

  it('shows a publishing error and clears the busy state', async () => {
    auth.currentUser.and.returnValue(member);
    page.draftCategory = 1;
    forum.createTopic.and.rejectWith(new Error('offline'));

    await page.publish();

    expect(page.publishError).toBe('No se pudo publicar.');
    expect(page.publishing).toBeFalse();
  });
});
