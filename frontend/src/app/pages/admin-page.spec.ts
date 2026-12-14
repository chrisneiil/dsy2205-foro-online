import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthStore } from '../services/auth-store';
import { ForumStore } from '../services/forum-store';
import { AdminPage } from './admin-page';

describe('AdminPage', () => {
  let forum: jasmine.SpyObj<ForumStore>;
  let auth: jasmine.SpyObj<AuthStore>;
  let page: AdminPage;
  const topic = (id: number, hidden: boolean) => ({
    id, categoryId: 1, title: 'Tema', excerpt: 'Tema', body: 'Tema', author: 'Ana',
    createdAt: '', replies: 0, pinned: false, hidden,
  });
  const comment = (id: number, hidden: boolean) => ({
    id, topicId: 1, author: 'Ana', text: 'Respuesta', createdAt: '', hidden,
  });

  beforeEach(() => {
    forum = jasmine.createSpyObj<ForumStore>('ForumStore', [
      'loadAdmin', 'hideTopic', 'hideComment', 'restoreTopic', 'restoreComment',
    ]);
    Object.defineProperty(forum, 'adminTopics', { value: signal([topic(1, false), topic(2, true)]) });
    Object.defineProperty(forum, 'adminComments', { value: signal([comment(1, false), comment(2, true)]) });
    forum.hideTopic.and.resolveTo(undefined);
    forum.hideComment.and.resolveTo(undefined);
    forum.restoreTopic.and.resolveTo(undefined);
    forum.restoreComment.and.resolveTo(undefined);
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', ['loadUsers', 'errorMessage']);
    auth.loadUsers.and.resolveTo(undefined);
    auth.errorMessage.and.returnValue('Falló moderación.');
    TestBed.configureTestingModule({ providers: [
      { provide: ForumStore, useValue: forum }, { provide: AuthStore, useValue: auth },
    ] });
    page = TestBed.runInInjectionContext(() => new AdminPage());
  });

  it('loads moderation queues and users when opened', async () => {
    page.ngOnInit();
    await Promise.resolve();

    expect(forum.loadAdmin).toHaveBeenCalled();
    expect(auth.loadUsers).toHaveBeenCalled();
  });

  it('shows member loading failures', async () => {
    auth.loadUsers.and.rejectWith(new Error('offline'));
    page.ngOnInit();
    await Promise.resolve();

    expect(page.error).toBe('No se pudo cargar la información de miembros.');
  });

  it('derives active topic and comment lists', () => {
    expect(page.activeTopicCount).toBe(1);
    expect(page.visibleComments).toEqual([comment(1, false)]);
  });

  it('runs hide and restore actions through the busy-state wrapper', async () => {
    await page.hideTopic(1);
    await page.hideComment(2);
    await page.restoreTopic(2);
    await page.restoreComment(1);

    expect(forum.hideTopic).toHaveBeenCalledWith(1);
    expect(forum.hideComment).toHaveBeenCalledWith(2);
    expect(forum.restoreTopic).toHaveBeenCalledWith(2);
    expect(forum.restoreComment).toHaveBeenCalledWith(1);
    expect(page.busy).toBeFalse();
    expect(page.error).toBe('');
  });

  it('shows moderation errors and resets the busy state', async () => {
    forum.hideTopic.and.rejectWith(new Error('forbidden'));

    await page.hideTopic(1);

    expect(auth.errorMessage).toHaveBeenCalled();
    expect(page.error).toBe('Falló moderación.');
    expect(page.busy).toBeFalse();
  });
});
