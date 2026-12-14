import { TestBed } from '@angular/core/testing';
import { ForumApi } from '../core/api-clients';
import { CategoryResponse, CommentResponse, TopicResponse } from '../models/forum.models';
import { ForumStore } from './forum-store';

describe('ForumStore', () => {
  let api: jasmine.SpyObj<ForumApi>;
  let store: ForumStore;
  const categories: CategoryResponse[] = [
    { id: 1, name: 'Java y Spring', description: 'Backend' },
    { id: 2, name: 'Otra categoría', description: 'General' },
  ];
  const topic = (overrides: Partial<TopicResponse> = {}): TopicResponse => ({
    id: 5,
    title: 'Señales en Angular',
    body: 'x'.repeat(190),
    status: 'ACTIVE',
    categoryId: 1,
    category: 'Java y Spring',
    authorId: 9,
    author: 'Alex Soto',
    createdAt: '2026-11-20T12:00:00Z',
    updatedAt: '2026-11-20T12:00:00Z',
    replies: 3,
    ...overrides,
  });
  const comment = (overrides: Partial<CommentResponse> = {}): CommentResponse => ({
    id: 8,
    body: 'Respuesta útil',
    status: 'ACTIVE',
    author: 'Ana',
    topicId: 5,
    createdAt: '2026-11-21T12:00:00Z',
    ...overrides,
  });

  beforeEach(() => {
    api = jasmine.createSpyObj<ForumApi>('ForumApi', [
      'categories', 'topics', 'comments', 'createTopic', 'createComment',
      'adminTopics', 'adminComments', 'hideTopic', 'restoreTopic', 'hideComment', 'restoreComment',
    ]);
    TestBed.configureTestingModule({ providers: [ForumStore, { provide: ForumApi, useValue: api }] });
    store = TestBed.inject(ForumStore);
  });

  it('loads categories and topics, derives styles and counts, and hides hidden topics from totals', async () => {
    api.categories.and.resolveTo(categories);
    api.topics.and.resolveTo([topic(), topic({ id: 6, categoryId: 2, status: 'HIDDEN', replies: 99 })]);

    await store.load();

    expect(store.categories()).toEqual([
      { ...categories[0], color: 'coral', icon: '⌘', topics: 1 },
      { ...categories[1], color: 'pink', icon: '✳', topics: 1 },
    ]);
    expect(store.topics()[0].excerpt).toBe(`${'x'.repeat(177)}…`);
    expect(store.topics()[1].hidden).toBeTrue();
    expect(store.visibleTopics().map((item) => item.id)).toEqual([5]);
    expect(store.totalReplies()).toBe(3);
    expect(store.error()).toBe('');
  });

  it('reports a forum loading error', async () => {
    api.categories.and.rejectWith(new Error('offline'));
    api.topics.and.resolveTo([]);

    await store.load();

    expect(store.error()).toContain('No se pudo cargar el foro');
  });

  it('loads moderation data and maps hidden topics and comments', async () => {
    api.adminTopics.and.resolveTo([topic({ status: 'HIDDEN' })]);
    api.adminComments.and.resolveTo([comment({ status: 'HIDDEN' })]);

    await store.loadAdmin();

    expect(store.adminTopics()[0].hidden).toBeTrue();
    expect(store.adminComments()[0].hidden).toBeTrue();
  });

  it('reports a moderation loading error', async () => {
    api.adminTopics.and.rejectWith(new Error('forbidden'));
    api.adminComments.and.resolveTo([]);

    await store.loadAdmin();

    expect(store.error()).toBe('No se pudo cargar la información de moderación.');
  });

  it('replaces only the comments loaded for one topic', async () => {
    store.comments.set([
      { id: 1, topicId: 2, author: 'B', text: 'Conservado', createdAt: '', hidden: false },
      { id: 2, topicId: 5, author: 'C', text: 'Anterior', createdAt: '', hidden: false },
    ]);
    api.comments.and.resolveTo([comment()]);

    await store.loadComments(5);

    expect(store.comments().map((item) => item.id)).toEqual([1, 8]);
    expect(store.visibleComments().length).toBe(2);
  });

  it('returns the matching category name or a fallback', () => {
    store.categories.set([{ ...categories[0], color: 'coral', icon: '⌘', topics: 0 }]);

    expect(store.categoryName(1)).toBe('Java y Spring');
    expect(store.categoryName(999)).toBe('Categoría');
  });

  it('creates a topic and updates the category count', async () => {
    store.categories.set([{ ...categories[0], color: 'coral', icon: '⌘', topics: 2 }]);
    api.createTopic.and.resolveTo(topic({ id: 10, title: 'Nueva consulta', body: 'Texto nuevo' }));

    await store.createTopic(' Nueva consulta ', 1, ' Texto nuevo ');

    expect(api.createTopic).toHaveBeenCalledWith({ title: 'Nueva consulta', categoryId: 1, body: 'Texto nuevo' });
    expect(store.topics()[0].id).toBe(10);
    expect(store.categories()[0].topics).toBe(3);
  });

  it('adds a comment and increments its topic reply count', async () => {
    store.topics.set([{ id: 5, categoryId: 1, title: 'Tema', excerpt: 'Tema', body: 'Tema', author: 'Alex', createdAt: '', replies: 0, pinned: false, hidden: false }]);
    api.createComment.and.resolveTo(comment({ body: 'Nueva respuesta' }));

    await store.addComment(5, ' Nueva respuesta ');

    expect(api.createComment).toHaveBeenCalledWith(5, 'Nueva respuesta');
    expect(store.comments()[0].text).toBe('Nueva respuesta');
    expect(store.topics()[0].replies).toBe(1);
  });

  it('hides and restores topics in both public and moderation lists', async () => {
    const item = { id: 5, categoryId: 1, title: 'Tema', excerpt: 'Tema', body: 'Tema', author: 'Alex', createdAt: '', replies: 1, pinned: false, hidden: false };
    store.topics.set([item]);
    store.adminTopics.set([item]);
    api.hideTopic.and.resolveTo(topic({ status: 'HIDDEN' }));
    api.restoreTopic.and.resolveTo(topic({ status: 'ACTIVE' }));

    await store.hideTopic(5);
    expect(store.topics()[0].hidden).toBeTrue();
    expect(store.adminTopics()[0].hidden).toBeTrue();
    expect(store.visibleTopics()).toEqual([]);

    await store.restoreTopic(5);
    expect(store.topics()[0].hidden).toBeFalse();
    expect(store.adminTopics()[0].hidden).toBeFalse();
  });

  it('hides and restores comments in public and moderation lists', async () => {
    const item = { id: 8, topicId: 5, author: 'Ana', text: 'Respuesta', createdAt: '', hidden: false };
    store.comments.set([item]);
    store.adminComments.set([item]);
    api.hideComment.and.resolveTo(undefined);
    api.restoreComment.and.resolveTo(undefined);

    await store.hideComment(8);
    expect(store.comments()[0].hidden).toBeTrue();
    expect(store.adminComments()[0].hidden).toBeTrue();
    expect(store.visibleComments()).toEqual([]);

    await store.restoreComment(8);
    expect(store.comments()[0].hidden).toBeFalse();
    expect(store.adminComments()[0].hidden).toBeFalse();
  });

  it('leaves unrelated records unchanged when mutation targets are absent', async () => {
    const otherTopic = { id: 20, categoryId: 2, title: 'Otro', excerpt: 'Otro', body: 'Otro', author: 'Bea', createdAt: '', replies: 4, pinned: false, hidden: false };
    const otherComment = { id: 30, topicId: 20, author: 'Bea', text: 'Otra respuesta', createdAt: '', hidden: false };
    store.topics.set([otherTopic]);
    store.adminTopics.set([otherTopic]);
    store.comments.set([otherComment]);
    store.adminComments.set([otherComment]);
    store.categories.set([{ ...categories[1], color: 'pink', icon: '✳', topics: 1 }]);
    api.createTopic.and.resolveTo(topic({ id: 10, categoryId: 1 }));
    api.createComment.and.resolveTo(comment({ id: 11, topicId: 5 }));
    api.hideTopic.and.resolveTo(topic({ status: 'HIDDEN' }));
    api.restoreTopic.and.resolveTo(topic());
    api.hideComment.and.resolveTo(undefined);
    api.restoreComment.and.resolveTo(undefined);

    await store.createTopic('Nuevo', 1, 'Contenido');
    await store.addComment(5, 'Respuesta');
    await store.hideTopic(5);
    await store.restoreTopic(5);
    await store.hideComment(8);
    await store.restoreComment(8);

    expect(store.categories()[0].topics).toBe(1);
    expect(store.topics().find((item) => item.id === 20)).toEqual(otherTopic);
    expect(store.adminTopics()).toEqual([otherTopic]);
    expect(store.comments().find((item) => item.id === 30)).toEqual(otherComment);
    expect(store.adminComments()).toEqual([otherComment]);
  });
});
