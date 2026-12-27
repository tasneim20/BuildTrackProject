import { provideLocationMocks } from '@angular/common/testing';
import { Type, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';

import { AuthService } from './core/auth/auth.service';
import { AuthSession } from './core/auth/auth.models';
import { InvitationService } from './core/invitations/invitation.service';
import { NotificationService } from './core/notifications/notification.service';
import { ProjectService } from './core/projects/project.service';
import { DashboardHomeComponent } from './features/dashboard/pages/dashboard-home/dashboard-home';
import { LoginPage } from './features/auth/pages/login-page/login-page';
import { ProjectDetailsComponent } from './features/projects/pages/project-details/project-details';
import { ProjectsListComponent } from './features/projects/pages/projects-list/projects-list';
import { DashboardLayoutComponent } from './layouts/dashboard-layout/dashboard-layout';
import { makeProject, makeSession, ok, okEmpty } from '@testing';

import { routes } from './app.routes';

/** Every `title` in the tree, following the lazily loaded children too. */
async function collectTitles(list: Routes): Promise<string[]> {
  const titles: string[] = [];

  for (const route of list) {
    if (typeof route.title === 'string') {
      titles.push(route.title);
    }

    if (route.children) {
      titles.push(...(await collectTitles(route.children)));
    }

    if (route.loadChildren) {
      const loaded = await (route.loadChildren as () => Promise<Routes>)();

      titles.push(...(await collectTitles(loaded)));
    }
  }

  return titles;
}

describe('application routes', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  /**
   * Builds the whole route tree with doubles for everything the lazily loaded
   * pages inject, so a navigation exercises the real guard, the real lazy
   * imports and the real titles.
   */
  async function navigateAs(signedIn: boolean, url: string) {
    const session = signal<AuthSession | null>(signedIn ? makeSession() : null);

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        provideRouter(routes),
        provideLocationMocks(),
        {
          provide: AuthService,
          useValue: {
            session,
            signIn: () => of(makeSession()),
            signOut: () => of(undefined),
            getCurrentUser: () =>
              signedIn ? of(makeSession()) : throwError(() => ({ status: 401 })),
          },
        },
        {
          provide: ProjectService,
          useValue: {
            getAllProjects: () => of(ok([makeProject()])),
            getProjectById: () => of(ok(makeProject({ id: 5 }))),
            createProjectWithImages: () => of(ok(makeProject())),
          },
        },
        {
          provide: NotificationService,
          useValue: {
            getMyNotifications: () => of(ok([])),
            getUnreadCount: () => of(ok(0)),
            markAsRead: () => of(okEmpty()),
            markAllAsRead: () => of(okEmpty()),
          },
        },
        {
          provide: InvitationService,
          useValue: {
            getProjectInvitations: () => of(ok([])),
            getInvitableUsers: () => of(ok([])),
            invite: () => of(ok(null)),
            accept: () => of(ok(null)),
            decline: () => of(ok(null)),
          },
        },
      ],
    });

    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);

    await harness.navigateByUrl(url);
  }

  function title(): string {
    return TestBed.inject(Title).getTitle();
  }

  /** The instance of `type` that actually reached the DOM, if any. */
  function rendered<T>(type: Type<T>): T | null {
    const found = harness.fixture.debugElement.query(By.directive(type));

    return found ? (found.componentInstance as T) : null;
  }

  afterEach(() => {
    harness?.fixture.destroy();
  });

  describe('for a visitor with no session', () => {
    it('sends the empty path to the login page', async () => {
      await navigateAs(false, '/');

      expect(router.url).toBe('/auth/login');
      expect(rendered(LoginPage)).not.toBeNull();
      expect(title()).toBe('Login | BuildTrack');
    });

    it('sends a bare /auth to the login page', async () => {
      await navigateAs(false, '/auth');

      expect(router.url).toBe('/auth/login');
    });

    it('sends an unknown path to the login page', async () => {
      await navigateAs(false, '/does-not-exist');

      expect(router.url).toBe('/auth/login');
    });

    it('is kept out of the dashboard by the guard', async () => {
      await navigateAs(false, '/dashboard');

      expect(router.url).toBe('/auth/login');
      expect(rendered(LoginPage)).not.toBeNull();
      expect(rendered(DashboardLayoutComponent)).toBeNull();
    });

    it('is kept out of a project page too', async () => {
      await navigateAs(false, '/dashboard/projects/5');

      expect(router.url).toBe('/auth/login');
    });
  });

  describe('for a signed-in user', () => {
    it('lazily loads the dashboard inside the shell', async () => {
      await navigateAs(true, '/dashboard');

      expect(router.url).toBe('/dashboard');
      expect(rendered(DashboardHomeComponent)).not.toBeNull();
      expect(title()).toBe('Dashboard | BuildTrack');

      // The dashboard tree renders inside the shell that the guard protects.
      expect(rendered(DashboardLayoutComponent)).not.toBeNull();
    });

    it('lazily loads the projects list', async () => {
      await navigateAs(true, '/dashboard/projects');

      expect(rendered(ProjectsListComponent)).not.toBeNull();
      expect(title()).toBe('Projects | BuildTrack');
    });

    it('lazily loads a project page by id', async () => {
      await navigateAs(true, '/dashboard/projects/5');

      expect(rendered(ProjectDetailsComponent)).not.toBeNull();
      expect(title()).toBe('Project Details | BuildTrack');
    });

    it('still reaches the login page when asked for it', async () => {
      await navigateAs(true, '/auth/login');

      expect(rendered(LoginPage)).not.toBeNull();
      expect(rendered(DashboardLayoutComponent)).toBeNull();
    });
  });

  it('gives every page route a title of the form "<Page> | BuildTrack"', async () => {
    const titles = await collectTitles(routes);

    expect(titles).toEqual([
      'Login | BuildTrack',
      'Dashboard | BuildTrack',
      'Projects | BuildTrack',
      'Project Details | BuildTrack',
    ]);

    for (const pageTitle of titles) {
      expect(pageTitle).toMatch(/^.+ \| BuildTrack$/);
    }
  });

  it('keeps the shell mounted while moving between dashboard pages', async () => {
    await navigateAs(true, '/dashboard');

    const shell = rendered(DashboardLayoutComponent);

    await harness.navigateByUrl('/dashboard/projects');

    expect(rendered(ProjectsListComponent)).not.toBeNull();
    expect(rendered(DashboardLayoutComponent)).toBe(shell);
  });
});
