import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { ForumComment, ForumTopic, ForumUser } from '../models/forum.models';
import { AuthStore } from '../services/auth-store';
import { ForumStore } from '../services/forum-store';
import { TopicPage } from './topic-page';

describe('TopicPage', () => {
  let forum: jasmine.SpyObj<ForumStore>;
  let auth: jasmine.SpyObj<AuthStore>;
  let topics: ForumTopic[];
  let comments: ForumComment[];
  let page: TopicPage;
  const member: ForumUser = { id: 3, username: 'alex', displayName: 'Alex', email: 'alex@nexo.cl', role: 'USER', active: true };
  const topic: ForumTopic = { id: 5, categoryId: 1, title: 'Angular', excerpt: 'Signals', body: 'Signals', author: 'Ana', createdAt: '', replies: 1, pinned: false, hidden: false };
  const reply: ForumComment = { id: 8, topicId: 5, author: 'Alex', text: 'Respuesta', createdAt: '', hidden: false };

  function setup(id: string, topicList: ForumTopic[] = [topic]): void {
    topics = topicList;
    comments = [reply, { ...reply, id: 9, topicId: 10 }, { ...reply, id: 11, hidden: true }];
    forum = jasmine.createSpyObj<ForumStore>('ForumStore', ['loadComments', 'addComment']);
    Object.defineProperty(forum, 'topics', { value: signal(topics) });
    Object.defineProperty(forum, 'comments', { value: signal(comments) });
    forum.loadComments.and.resolveTo(undefined);
    forum.addComment.and.resolveTo(undefined);
    auth = jasmine.createSpyObj<AuthStore>('AuthStore', ['currentUser', 'errorMessage']);
    auth.currentUser.and.returnValue(member);
    auth.errorMessage.and.returnValue('No se pudo responder.');
    TestBed.configureTestingModule({ providers: [
      { provide: ForumStore, useValue: forum },
      { provide: AuthStore, useValue: auth },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id })) } },
    ] });
    page = TestBed.runInInjectionContext(() => new TopicPage());
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('loads a public topic and its comments from the route', () => {
    setup('5');

    expect(page.topic()).toEqual(topic);
    expect(forum.loadComments).toHaveBeenCalledWith(5);
    expect(page.visibleComments).toEqual([reply]);
    expect(page.initials('Ana María Soto')).toBe('AM');
  });

  it('does not load hidden or missing topics', () => {
    setup('5', [{ ...topic, hidden: true }]);
    expect(page.topic()).toBeUndefined();
    expect(forum.loadComments).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    setup('999');
    expect(page.topic()).toBeUndefined();
    expect(page.visibleComments).toEqual([]);
  });

  it('reports failures when loading comments', async () => {
    setup('5');
    forum.loadComments.and.rejectWith(new Error('offline'));
    page = TestBed.runInInjectionContext(() => new TopicPage());
    await Promise.resolve();

    expect(page.replyError).toBe('No se pudieron cargar las respuestas de esta conversación.');
  });

  it('does not reply without both a topic and an authenticated user', async () => {
    setup('999');
    await page.reply();
    expect(forum.addComment).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    setup('5');
    auth.currentUser.and.returnValue(null);
    await page.reply();
    expect(forum.addComment).not.toHaveBeenCalled();
  });

  it('posts a reply and clears the draft', async () => {
    setup('5');
    page.replyText = ' Nueva respuesta ';

    await page.reply();

    expect(forum.addComment).toHaveBeenCalledWith(5, ' Nueva respuesta ');
    expect(page.replyText).toBe('');
    expect(page.submitting).toBeFalse();
  });

  it('shows reply errors and returns from submitting state', async () => {
    setup('5');
    forum.addComment.and.rejectWith(new Error('forbidden'));

    await page.reply();

    expect(page.replyError).toBe('No se pudo responder.');
    expect(page.submitting).toBeFalse();
  });

  it('copies the current conversation URL when clipboard access exists', () => {
    setup('5');
    const writeText = jasmine.createSpy('writeText').and.resolveTo(undefined);
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    try {
      page.share();
      expect(writeText).toHaveBeenCalledWith(window.location.href);
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  });
});
