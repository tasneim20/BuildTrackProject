import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { AuthSession } from '../../../../core/auth/auth.models';
import { makeSession } from '@testing';

import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let component: LoginPage;
  let router: Router;
  let signIn: (credentials: unknown) => Observable<AuthSession>;

  function setUp(signInBehaviour: () => Observable<AuthSession>) {
    signIn = () => signInBehaviour();

    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        provideRouter([]),
        { provide: AuthService, useValue: { signIn: () => signIn(null) } },
      ],
    });

    fixture = TestBed.createComponent(LoginPage);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.detectChanges();
  }

  function fillValidCredentials() {
    component.form.setValue({
      email: 'lina@buildtrack.test',
      password: 'correct-horse',
      rememberMe: false,
    });
  }

  function message(): string | null {
    return fixture.nativeElement.querySelector('.auth-submit-message')?.textContent?.trim() ?? null;
  }

  describe('validation', () => {
    beforeEach(() => setUp(() => of(makeSession())));

    it('starts invalid and empty', () => {
      expect(component.form.invalid).toBe(true);
      expect(component.hasSubmitted()).toBe(false);
    });

    it('rejects a malformed email and a short password', () => {
      component.form.patchValue({ email: 'not-an-email', password: 'short' });

      expect(component.email.hasError('email')).toBe(true);
      expect(component.password.hasError('minlength')).toBe(true);
    });

    it('accepts an 8 character password', () => {
      component.form.patchValue({ password: '12345678' });

      expect(component.password.valid).toBe(true);
    });

    it('does not call the API when the form is invalid, and shows the errors', async () => {
      const spy = vi.fn();
      signIn = () => {
        spy();
        return of(makeSession());
      };

      component.submit();
      await fixture.whenStable();

      expect(spy).not.toHaveBeenCalled();
      expect(component.hasSubmitted()).toBe(true);
      expect(component.email.touched).toBe(true);
      expect(fixture.nativeElement.textContent).toContain('Email is required.');
      expect(fixture.nativeElement.textContent).toContain('Password is required.');
    });
  });

  describe('submitting', () => {
    it('signs in and goes to the dashboard', async () => {
      setUp(() => of(makeSession()));
      fillValidCredentials();

      component.submit();
      await fixture.whenStable();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
      expect(component.isSubmitting()).toBe(false);
      expect(message()).toBeNull();
    });

    it('reports wrong credentials on a 401', async () => {
      setUp(() => throwError(() => ({ status: 401 })));
      fillValidCredentials();

      component.submit();
      await fixture.whenStable();

      expect(message()).toBe('Incorrect email or password.');
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isSubmitting()).toBe(false);
    });

    it('reports an unreachable server on status 0', async () => {
      setUp(() => throwError(() => ({ status: 0 })));
      fillValidCredentials();

      component.submit();
      await fixture.whenStable();

      expect(message()).toBe('Cannot connect to the server. Please try again.');
    });

    it('prefers the server message on any other failure', async () => {
      setUp(() => throwError(() => ({ status: 500, error: { message: 'Account locked.' } })));
      fillValidCredentials();

      component.submit();
      await fixture.whenStable();

      expect(message()).toBe('Account locked.');
    });

    it('falls back to a generic message when the server sends none', async () => {
      setUp(() => throwError(() => ({ status: 500 })));
      fillValidCredentials();

      component.submit();
      await fixture.whenStable();

      expect(message()).toBe('Unable to sign in. Please try again.');
    });

    it('ignores a second submit while the first is in flight', async () => {
      let calls = 0;

      setUp(() => {
        calls += 1;
        return new Observable<AuthSession>();
      });

      fillValidCredentials();

      component.submit();
      component.submit();
      await fixture.whenStable();

      expect(calls).toBe(1);
      expect(component.isSubmitting()).toBe(true);
    });

    it('clears a previous message when submitting again', async () => {
      setUp(() => throwError(() => ({ status: 401 })));
      fillValidCredentials();

      component.submit();
      await fixture.whenStable();
      expect(message()).toBe('Incorrect email or password.');

      signIn = () => of(makeSession());

      component.submit();
      await fixture.whenStable();

      expect(message()).toBeNull();
    });
  });

  it('says Google sign-in is not available yet', async () => {
    setUp(() => of(makeSession()));

    component.startGoogleSignIn();
    await fixture.whenStable();

    expect(message()).toBe('Google login is not available yet.');
  });

  // The tests above call the component's methods. These press the real controls,
  // so a button bound to the wrong handler fails here and nowhere else.
  describe('the template is wired to the component', () => {
    function press(selector: string) {
      (fixture.nativeElement.querySelector(selector) as HTMLButtonElement).click();
    }

    it('submits the form from the Login button', async () => {
      setUp(() => of(makeSession()));
      fillValidCredentials();

      press('button[type="submit"]');
      await fixture.whenStable();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('answers the Google button', async () => {
      setUp(() => of(makeSession()));

      press('.auth-google-button');
      await fixture.whenStable();

      expect(message()).toBe('Google login is not available yet.');
    });
  });
});
