import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ForumApi, UsersApi } from './api-clients';

describe('API clients', () => {
  let http: HttpTestingController;
  let users: UsersApi;
  let forum: ForumApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), UsersApi, ForumApi],
    });
    http = TestBed.inject(HttpTestingController);
    users = TestBed.inject(UsersApi);
    forum = TestBed.inject(ForumApi);
  });

  afterEach(() => http.verify());

  it('requests and confirms password recovery through the users service', async () => {
    const email = 'ana@example.test';
    const recovery = users.requestRecovery(email);
    const request = http.expectOne({ method: 'POST', url: '/users/api/auth/recover' });
    expect(request.request.body).toEqual({ email });
    request.flush(null, { status: 202, statusText: 'Accepted' });
    await expectAsync(recovery).toBeResolved();

    const reset = { token: 'a'.repeat(43), password: 'Secure!234' };
    const confirmation = users.resetPassword(reset.token, reset.password);
    const confirm = http.expectOne({ method: 'POST', url: '/users/api/auth/reset-password' });
    expect(confirm.request.body).toEqual(reset);
    confirm.flush(null, { status: 204, statusText: 'No Content' });
    await expectAsync(confirmation).toBeResolved();
  });

  it('registers and logs in through the users API', async () => {
    const registration = { username: 'ana', email: 'ana@nexo.cl', displayName: 'Ana', password: 'Secure!234' };
    const user = { id: 1, username: 'ana', email: 'ana@nexo.cl', displayName: 'Ana', role: 'USER' as const, active: true, createdAt: '2026-01-01' };
    const register = users.register(registration);
    const registerRequest = http.expectOne('/users/api/auth/register');
    expect(registerRequest.request.method).toBe('POST');
    expect(registerRequest.request.body).toEqual(registration);
    registerRequest.flush(user);
    await expectAsync(register).toBeResolvedTo(user);

    const response = { token: 'jwt', tokenType: 'Bearer', expiresInSeconds: 3600, user };
    const login = users.login('ana', 'Secure!234');
    const loginRequest = http.expectOne('/users/api/auth/login');
    expect(loginRequest.request.method).toBe('POST');
    expect(loginRequest.request.body).toEqual({ username: 'ana', password: 'Secure!234' });
    loginRequest.flush(response);
    await expectAsync(login).toBeResolvedTo(response);
  });

  it('loads the current user, updates a profile and lists users', async () => {
    const user = { id: 7, username: 'alex', email: 'alex@nexo.cl', displayName: 'Alex', role: 'ADMIN' as const, active: true, createdAt: '2026-01-01' };
    const current = users.currentUser();
    http.expectOne({ method: 'GET', url: '/users/api/auth/me' }).flush(user);
    await expectAsync(current).toBeResolvedTo(user);

    const updateBody = { displayName: 'Alex Nexo', email: 'alex2@nexo.cl', password: 'Changed!234' };
    const update = users.updateUser(7, updateBody);
    const updateRequest = http.expectOne({ method: 'PUT', url: '/users/api/users/7' });
    expect(updateRequest.request.body).toEqual(updateBody);
    updateRequest.flush({ ...user, ...updateBody });
    await expectAsync(update).toBeResolved();

    const list = users.listUsers();
    http.expectOne({ method: 'GET', url: '/users/api/users' }).flush([user]);
    await expectAsync(list).toBeResolvedTo([user]);
  });

  it('reads categories, topics, a topic and its comments', async () => {
    const category = { id: 2, name: 'Frontend', description: 'Angular y UI' };
    const topic = { id: 3, title: 'Angular signals', body: 'Aprendamos señales', status: 'ACTIVE' as const, categoryId: 2, category: 'Frontend', authorId: 9, author: 'Alex', createdAt: '2026-01-01', updatedAt: '2026-01-01', replies: 1 };
    const comment = { id: 4, body: 'Buena idea', status: 'ACTIVE' as const, author: 'Ana', topicId: 3, createdAt: '2026-01-02' };

    const categories = forum.categories();
    http.expectOne({ method: 'GET', url: '/forum/api/categories' }).flush([category]);
    await expectAsync(categories).toBeResolvedTo([category]);

    const topics = forum.topics();
    http.expectOne({ method: 'GET', url: '/forum/api/topics' }).flush([topic]);
    await expectAsync(topics).toBeResolvedTo([topic]);

    const oneTopic = forum.topic(3);
    http.expectOne({ method: 'GET', url: '/forum/api/topics/3' }).flush(topic);
    await expectAsync(oneTopic).toBeResolvedTo(topic);

    const comments = forum.comments(3);
    http.expectOne({ method: 'GET', url: '/forum/api/topics/3/comments' }).flush([comment]);
    await expectAsync(comments).toBeResolvedTo([comment]);
  });

  it('creates topics and comments using the forum API', async () => {
    const topicBody = { title: 'Nueva conversación', body: 'Un texto suficientemente largo', categoryId: 1 };
    const topic = { id: 8, ...topicBody, status: 'ACTIVE' as const, category: 'Java y Spring', authorId: 2, author: 'Ana', createdAt: '2026-01-03', updatedAt: '2026-01-03', replies: 0 };
    const createTopic = forum.createTopic(topicBody);
    const topicRequest = http.expectOne('/forum/api/topics');
    expect(topicRequest.request.method).toBe('POST');
    expect(topicRequest.request.body).toEqual(topicBody);
    topicRequest.flush(topic);
    await expectAsync(createTopic).toBeResolvedTo(topic);

    const createComment = forum.createComment(8, 'Mi respuesta');
    const commentRequest = http.expectOne('/forum/api/topics/8/comments');
    expect(commentRequest.request.method).toBe('POST');
    expect(commentRequest.request.body).toEqual({ body: 'Mi respuesta' });
    commentRequest.flush({ id: 11, body: 'Mi respuesta', status: 'ACTIVE', author: 'Ana', topicId: 8, createdAt: '2026-01-03' });
    await expectAsync(createComment).toBeResolved();
  });

  it('loads moderation queues and hides or restores topics and comments', async () => {
    const topic = { id: 4, title: 'Consulta', body: 'Texto', status: 'HIDDEN' as const, categoryId: 2, category: 'Frontend', authorId: 8, author: 'Alex', createdAt: '2026-01-01', updatedAt: '2026-01-01', replies: 2 };
    const comment = { id: 5, body: 'Respuesta', status: 'HIDDEN' as const, author: 'Ana', topicId: 4, createdAt: '2026-01-02' };

    const topics = forum.adminTopics();
    http.expectOne({ method: 'GET', url: '/admin/api/admin/topics' }).flush([topic]);
    await expectAsync(topics).toBeResolvedTo([topic]);

    const comments = forum.adminComments();
    http.expectOne({ method: 'GET', url: '/admin/api/admin/comments' }).flush([comment]);
    await expectAsync(comments).toBeResolvedTo([comment]);

    const hideTopic = forum.hideTopic(4);
    const hideTopicRequest = http.expectOne({ method: 'PUT', url: '/admin/api/admin/topics/4/hide' });
    expect(hideTopicRequest.request.body).toEqual({});
    hideTopicRequest.flush(topic);
    await expectAsync(hideTopic).toBeResolvedTo(topic);

    const restoreTopic = forum.restoreTopic(4);
    http.expectOne({ method: 'PUT', url: '/admin/api/admin/topics/4/restore' }).flush(topic);
    await expectAsync(restoreTopic).toBeResolvedTo(topic);

    const hideComment = forum.hideComment(5);
    http.expectOne({ method: 'PUT', url: '/admin/api/admin/comments/5/hide' }).flush(null);
    await expectAsync(hideComment).toBeResolved();

    const restoreComment = forum.restoreComment(5);
    http.expectOne({ method: 'PUT', url: '/admin/api/admin/comments/5/restore' }).flush(null);
    await expectAsync(restoreComment).toBeResolved();
  });
});
