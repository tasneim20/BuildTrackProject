import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment.local';
import { failure, makeSession, ok, okEmpty } from '@testing';

import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('starts with no session', () => {
    expect(service.session()).toBeNull();
  });

  describe('signIn', () => {
    it('posts only the credentials, then loads the user and stores the session', () => {
      const session = makeSession();
      let emitted: unknown = null;

      service
        .signIn({ email: 'lina@buildtrack.test', password: 'correct-horse', rememberMe: true })
        .subscribe((value) => (emitted = value));

      const loginRequest = httpTesting.expectOne(environment.api.auth.login);

      expect(loginRequest.request.method).toBe('POST');
      expect(loginRequest.request.withCredentials).toBe(true);

      // rememberMe is a UI-only field and must not reach the backend.
      expect(loginRequest.request.body).toEqual({
        email: 'lina@buildtrack.test',
        password: 'correct-horse',
      });

      loginRequest.flush(okEmpty());

      const meRequest = httpTesting.expectOne(environment.api.auth.me);

      expect(meRequest.request.method).toBe('GET');
      expect(meRequest.request.withCredentials).toBe(true);

      meRequest.flush(ok(session));

      expect(emitted).toEqual(session);
      expect(service.session()).toEqual(session);
    });

    it('fails with the server message when the envelope reports failure', () => {
      let error!: Error;

      service
        .signIn({ email: 'lina@buildtrack.test', password: 'wrong', rememberMe: false })
        .subscribe({ error: (caught: Error) => (error = caught) });

      httpTesting
        .expectOne(environment.api.auth.login)
        .flush(failure('Incorrect email or password.'));

      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe('Incorrect email or password.');
      expect(service.session()).toBeNull();

      // The user endpoint must not be called after a rejected sign-in.
      httpTesting.expectNone(environment.api.auth.me);
    });
  });

  describe('getCurrentUser', () => {
    it('stores the session it receives', () => {
      const session = makeSession({ role: 'TEAM_MEMBER' });

      service.getCurrentUser().subscribe();
      httpTesting.expectOne(environment.api.auth.me).flush(ok(session));

      expect(service.session()).toEqual(session);
    });

    it('fails when the envelope reports failure', () => {
      let error!: Error;

      service.getCurrentUser().subscribe({ error: (caught: Error) => (error = caught) });
      httpTesting.expectOne(environment.api.auth.me).flush(failure());

      expect(error.message).toBe('Unable to retrieve user information.');
      expect(service.session()).toBeNull();
    });

    it('fails when the envelope succeeds but carries no user', () => {
      let error!: Error;

      service.getCurrentUser().subscribe({ error: (caught: Error) => (error = caught) });
      httpTesting.expectOne(environment.api.auth.me).flush(ok(null));

      expect(error.message).toBe('Unable to retrieve user information.');
      expect(service.session()).toBeNull();
    });

    it('surfaces a transport error and leaves the session alone', () => {
      let status: number | null = null;

      service
        .getCurrentUser()
        .subscribe({ error: (caught: { status: number }) => (status = caught.status) });

      httpTesting
        .expectOne(environment.api.auth.me)
        .flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(status).toBe(401);
      expect(service.session()).toBeNull();
    });
  });

  describe('signOut', () => {
    it('posts to the logout endpoint and clears the session', () => {
      let completed = false;

      service.getCurrentUser().subscribe();
      httpTesting.expectOne(environment.api.auth.me).flush(ok(makeSession()));

      service.signOut().subscribe({ complete: () => (completed = true) });

      const request = httpTesting.expectOne(environment.api.auth.logout);

      expect(request.request.method).toBe('POST');
      expect(request.request.withCredentials).toBe(true);

      request.flush(okEmpty());

      expect(service.session()).toBeNull();
      expect(completed).toBe(true);
    });

    it('keeps the session when the request fails, so the caller can decide', () => {
      const session = makeSession();

      service.getCurrentUser().subscribe();
      httpTesting.expectOne(environment.api.auth.me).flush(ok(session));

      service.signOut().subscribe({ error: () => undefined });

      httpTesting
        .expectOne(environment.api.auth.logout)
        .flush(null, { status: 500, statusText: 'Server Error' });

      expect(service.session()).toEqual(session);
    });
  });
});
