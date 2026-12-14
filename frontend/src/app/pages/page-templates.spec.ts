import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Category, ForumComment, ForumTopic, ForumUser, UserResponse } from '../models/forum.models';
import { AuthStore } from '../services/auth-store';
import { ForumStore } from '../services/forum-store';
import { App } from '../app';
import { AdminPage } from './admin-page';
import { LoginPage, RecoverPage, RegisterPage, ResetPasswordPage } from './auth-pages';
import { FeedPage } from './feed-page';
import { ProfilePage } from './profile-page';
import { TopicPage } from './topic-page';

describe('page templates', () => {
  const user: UserResponse = {
    id: 2,
    username: 'ana',
    displayName: 'Ana Soto',
    email: 'ana@nexo.cl',
    role: 'ADMIN',
    active: true,
    createdAt: '2026-01-01T10:00:00Z',
  };
  const category: Category = {
    id: 1, name: 'Frontend', description: 'Angular y experiencia web', color: 'blue', icon: '◉', topics: 1,
  };
  const topic: ForumTopic = {
    id: 5, categoryId: 1, title: 'Angular', excerpt: 'Señales', body: 'Señales en Angular',
    author: 'Ana Soto', createdAt: 'Hoy', replies: 1, pinned: false, hidden: false,
  };
  const reply: ForumComment = {
    id: 8, topicId: 5, author: 'Alex', text: 'Una respuesta', createdAt: 'Hoy', hidden: false,
  };

  function configure(current: ForumUser | null = user) {
    const currentUser = signal<ForumUser | null>(current);
    const categories = signal<Category[]>([category]);
    const topics = signal<ForumTopic[]>([topic]);
    const comments = signal<ForumComment[]>([reply]);
    const authStub = {
      currentUser,
      isAdmin: computed(() => currentUser()?.role === 'ADMIN'),
      users: signal<UserResponse[]>([user]),
      errorMessage: jasmine.createSpy('errorMessage').and.returnValue('Error de prueba.'),
      signOut: jasmine.createSpy('signOut'),
      login: jasmine.createSpy('login').and.resolveTo(undefined),
      register: jasmine.createSpy('register').and.resolveTo(undefined),
      updateProfile: jasmine.createSpy('updateProfile').and.resolveTo(undefined),
      loadUsers: jasmine.createSpy('loadUsers').and.resolveTo(undefined),
    };
    const forumStub = {
      categories,
      topics,
      comments,
      adminTopics: signal<ForumTopic[]>([topic]),
      adminComments: signal<ForumComment[]>([reply]),
      visibleComments: computed(() => comments().filter((item) => !item.hidden)),
      visibleTopics: computed(() => topics().filter((item) => !item.hidden)),
      totalReplies: computed(() => topics().reduce((total, item) => total + item.replies, 0)),
      error: signal(''),
      categoryName: jasmine.createSpy('categoryName').and.returnValue('Frontend'),
      load: jasmine.createSpy('load').and.resolveTo(undefined),
      loadAdmin: jasmine.createSpy('loadAdmin').and.resolveTo(undefined),
      loadComments: jasmine.createSpy('loadComments').and.resolveTo(undefined),
      createTopic: jasmine.createSpy('createTopic').and.resolveTo(undefined),
      addComment: jasmine.createSpy('addComment').and.resolveTo(undefined),
      hideTopic: jasmine.createSpy('hideTopic').and.resolveTo(undefined),
      hideComment: jasmine.createSpy('hideComment').and.resolveTo(undefined),
      restoreTopic: jasmine.createSpy('restoreTopic').and.resolveTo(undefined),
      restoreComment: jasmine.createSpy('restoreComment').and.resolveTo(undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: authStub },
        { provide: ForumStore, useValue: forumStub },
        { provide: ActivatedRoute, useValue: {
          paramMap: of(convertToParamMap({ id: '5' })),
          snapshot: { fragment: 'a'.repeat(43) },
        } },
      ],
    });
    return { currentUser, categories, topics, comments, adminTopics: forumStub.adminTopics, adminComments: forumStub.adminComments, authStub, forumStub };
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('renders the application shell', () => {
    configure();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Explorar');
  });

  it('renders the feed with its categories and discussions', () => {
    configure();
    const fixture = TestBed.createComponent(FeedPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Frontend');
    expect(fixture.nativeElement.textContent).toContain('Angular');
  });

  it('renders login, registration and password recovery screens', async () => {
    configure(null);
    const login = TestBed.createComponent(LoginPage);
    login.detectChanges();
    expect(login.nativeElement.textContent).toContain('Iniciar sesión');

    const register = TestBed.createComponent(RegisterPage);
    register.detectChanges();
    expect(register.nativeElement.textContent).toContain('Crear una cuenta');

    const recover = TestBed.createComponent(RecoverPage);
    recover.detectChanges();
    await recover.whenStable();
    expect(recover.nativeElement.textContent).toContain('¿Olvidaste tu contraseña?');
    recover.componentInstance.sent = true;
    recover.componentInstance.error = 'Error de prueba.';
    recover.detectChanges();
    expect(recover.nativeElement.querySelector('[role="status"]').textContent).toContain('recibirás');
    expect(recover.nativeElement.querySelector('[role="alert"]').textContent).toContain('Error de prueba.');
  });

  it('renders reset form, validation, invalid link and confirmation', async () => {
    configure();
    const fixture = TestBed.createComponent(ResetPasswordPage);
    const render = () => {
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
    };
    render();
    await fixture.whenStable();
    const page = fixture.componentInstance;
    const button = (): HTMLButtonElement => fixture.nativeElement.querySelector('button[type="submit"]');
    const password: HTMLInputElement = fixture.nativeElement.querySelector('#reset-password');
    const confirm: HTMLInputElement = fixture.nativeElement.querySelector('#reset-confirm');
    password.value = 'weak';
    password.dispatchEvent(new Event('input'));
    password.dispatchEvent(new Event('blur'));
    confirm.value = 'different';
    confirm.dispatchEvent(new Event('input'));
    confirm.dispatchEvent(new Event('blur'));
    page.error = 'Error de red';
    render();
    expect(button().disabled).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('no cumple');
    expect(fixture.nativeElement.textContent).toContain('no coinciden');
    expect(fixture.nativeElement.textContent).toContain('Error de red');

    password.value = 'Secure!234';
    password.dispatchEvent(new Event('input'));
    confirm.value = password.value;
    confirm.dispatchEvent(new Event('input'));
    render();
    await fixture.whenStable();
    expect(button().disabled).toBeFalse();
    page.submitting = true;
    render();
    expect(button().disabled).toBeTrue();

    page.validLink = false;
    render();
    expect(fixture.nativeElement.textContent).toContain('El enlace venció');
    page.saved = true;
    render();
    expect(fixture.nativeElement.textContent).toContain('Contraseña actualizada');
  });

  it('renders profile information for an authenticated member', () => {
    configure();
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mi perfil');
    expect(fixture.nativeElement.textContent).toContain('Guardar cambios');
  });

  it('shows the member role in the profile', () => {
    const state = configure();
    state.currentUser.set({ ...user, role: 'USER' });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Miembro');
  });

  it('renders the topic and its responses', () => {
    configure();
    const fixture = TestBed.createComponent(TopicPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Angular');
    expect(fixture.nativeElement.textContent).toContain('Una respuesta');
  });

  it('renders the administration queue', () => {
    configure();
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Panel de comunidad');
    expect(fixture.nativeElement.textContent).toContain('Ana Soto');
  });

  it('renders the anonymous shell, profile prompt, and unavailable topic state', () => {
    const state = configure(null);
    const app = TestBed.createComponent(App);
    app.detectChanges();
    expect(app.nativeElement.textContent).toContain('Iniciar sesión');
    expect(app.nativeElement.textContent).not.toContain('Administración');

    const profile = TestBed.createComponent(ProfilePage);
    profile.detectChanges();
    expect(profile.nativeElement.textContent).toContain('Inicia sesión para ver tu perfil');

    state.topics.set([]);
    const topicPage = TestBed.createComponent(TopicPage);
    topicPage.detectChanges();
    expect(topicPage.nativeElement.textContent).toContain('Esta conversación no está disponible');
  });

  it('renders feed errors, an anonymous composer, and the empty search result', () => {
    const state = configure(null);
    state.categories.set([]);
    state.topics.set([]);
    state.forumStub.error.set('Backend no disponible');
    const fixture = TestBed.createComponent(FeedPage);
    const page = fixture.componentInstance;
    page.composerOpen = true;
    page.publishError = 'No se pudo publicar';
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Backend no disponible');
    expect(fixture.nativeElement.textContent).toContain('Inicia sesión para publicar');
    expect(fixture.nativeElement.textContent).toContain('No se pudo publicar');
    expect(fixture.nativeElement.textContent).toContain('No encontramos conversaciones');
  });

  it('renders moderation errors and both member and moderator status messages', () => {
    const state = configure();
    state.forumStub.error.set('No se pudo cargar moderación');
    state.adminTopics.set([topic, { ...topic, id: 6, hidden: true }]);
    state.adminComments.set([reply, { ...reply, id: 9, hidden: true }]);
    const fixture = TestBed.createComponent(AdminPage);
    fixture.componentInstance.error = 'No se pudieron cargar los miembros';
    fixture.componentInstance.busy = true;
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar moderación');
    expect(fixture.nativeElement.textContent).toContain('No se pudieron cargar los miembros');
    expect(fixture.nativeElement.textContent).toContain('Mostrar');
    expect(fixture.nativeElement.textContent).toContain('Ocultar');
    expect(fixture.nativeElement.querySelector('button[disabled]')).not.toBeNull();
  });

  it('renders topic responses for signed-out visitors and topics without visible comments', () => {
    const state = configure(null);
    state.comments.set([]);
    const fixture = TestBed.createComponent(TopicPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Aún no hay respuestas');
    expect(fixture.nativeElement.textContent).toContain('Inicia sesión para responder');
  });
});
