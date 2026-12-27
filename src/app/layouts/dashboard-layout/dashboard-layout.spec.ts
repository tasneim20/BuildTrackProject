import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { AuthSession } from '../../core/auth/auth.models';
import { InvitationService } from '../../core/invitations/invitation.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { ProjectService } from '../../core/projects/project.service';
import {
  failure,
  makeInvitation,
  makeNotification,
  makeProject,
  makeSession,
  ok,
  okEmpty,
} from '@testing';

import { DashboardLayoutComponent } from './dashboard-layout';

@Component({ selector: 'app-stub-page', standalone: true, template: '' })
class StubPageComponent {}

const STUB_ROUTES = [
  { path: 'dashboard', component: StubPageComponent },
  { path: 'dashboard/projects', component: StubPageComponent },
  { path: 'dashboard/projects/:id', component: StubPageComponent },
  { path: 'dashboard/settings', component: StubPageComponent },
  { path: 'auth/login', component: StubPageComponent },
];

describe('DashboardLayoutComponent', () => {
  let fixture: ComponentFixture<DashboardLayoutComponent>;
  let component: DashboardLayoutComponent;
  let router: Router;
  let session: ReturnType<typeof signal<AuthSession | null>>;

  let signOut: ReturnType<typeof vi.fn>;
  let getProjectById: ReturnType<typeof vi.fn>;
  let getMyNotifications: ReturnType<typeof vi.fn>;
  let getUnreadCount: ReturnType<typeof vi.fn>;
  let markAsRead: ReturnType<typeof vi.fn>;
  let markAllAsRead: ReturnType<typeof vi.fn>;
  let accept: ReturnType<typeof vi.fn>;
  let decline: ReturnType<typeof vi.fn>;

  function configure(options: { role?: string; signedIn?: boolean } = {}) {
    const { role = 'PROJECT_MANAGER', signedIn = true } = options;

    session = signal<AuthSession | null>(signedIn ? makeSession({ role }) : null);

    signOut = vi.fn(() => of(undefined));
    getProjectById = vi.fn(() => of(ok(makeProject({ id: 5, name: 'Riverside Tower' }))));
    getMyNotifications = vi.fn(() => of(ok([makeNotification()])));
    getUnreadCount = vi.fn(() => of(ok(0)));
    markAsRead = vi.fn(() => of(okEmpty()));
    markAllAsRead = vi.fn(() => of(okEmpty()));
    accept = vi.fn(() => of(ok(makeInvitation({ status: 'ACCEPTED' }))));
    decline = vi.fn(() => of(ok(makeInvitation({ status: 'DECLINED' }))));

    TestBed.configureTestingModule({
      imports: [DashboardLayoutComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(STUB_ROUTES),
        { provide: AuthService, useValue: { session, signOut } },
        { provide: ProjectService, useValue: { getProjectById } },
        {
          provide: NotificationService,
          useValue: { getMyNotifications, getUnreadCount, markAsRead, markAllAsRead },
        },
        { provide: InvitationService, useValue: { accept, decline } },
      ],
    });
  }

  /** Creating the component starts the unread poll, so mocks are set first. */
  function create() {
    fixture = TestBed.createComponent(DashboardLayoutComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
  }

  function setUp(options: { role?: string; signedIn?: boolean } = {}) {
    configure(options);
    create();
  }

  async function render() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function goTo(url: string) {
    await router.navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  afterEach(() => {
    fixture?.destroy();
  });

  describe('who is signed in', () => {
    it('shows the full name, initials and a readable role', async () => {
      setUp({ role: 'PROJECT_MANAGER' });
      await render();

      expect(component.fullName()).toBe('Lina Haddad');
      expect(component.userInitials()).toBe('LH');
      expect(component.userRole()).toBe('Project Manager');
    });

    it('reads a single-word role too', async () => {
      setUp({ role: 'ADMIN' });
      await render();

      expect(component.userRole()).toBe('Admin');
    });

    it('falls back when there is no session yet', async () => {
      setUp({ signedIn: false });
      await render();

      expect(component.fullName()).toBe('User');
      expect(component.userInitials()).toBe('U');
      expect(component.userRole()).toBe('User');
    });

    it('follows the session as it changes', async () => {
      setUp({ signedIn: false });
      await render();

      session.set(makeSession({ firstName: 'Omar', lastName: 'Nasser', role: 'TEAM_MEMBER' }));

      expect(component.fullName()).toBe('Omar Nasser');
      expect(component.userInitials()).toBe('ON');
      expect(component.userRole()).toBe('Team Member');
    });
  });

  describe('the page header', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('welcomes the user on the dashboard', async () => {
      await goTo('/dashboard');

      expect(component.pageHeader()).toEqual({
        title: 'Dashboard',
        breadcrumbs: [],
        showWelcome: true,
        showSearch: true,
      });
    });

    it('titles the projects list and keeps the search', async () => {
      await goTo('/dashboard/projects');

      expect(component.pageHeader()).toEqual({
        title: 'Projects',
        breadcrumbs: [],
        showWelcome: false,
        showSearch: true,
      });
    });

    it('names the project in the breadcrumb once it loads', async () => {
      await goTo('/dashboard/projects/5');

      expect(getProjectById).toHaveBeenCalledWith(5);
      expect(component.pageHeader().title).toBe('Project Details');
      expect(component.pageHeader().showSearch).toBe(false);
      expect(component.pageHeader().breadcrumbs).toEqual([
        { label: 'Projects', link: '/dashboard/projects' },
        { label: 'Riverside Tower' },
      ]);
    });

    it('shows a placeholder while the project name is loading', async () => {
      getProjectById.mockReturnValue(new Observable());

      await goTo('/dashboard/projects/5');

      expect(component.pageHeader().breadcrumbs[1]).toEqual({ label: 'Loading...' });
    });

    it('keeps a generic breadcrumb when the project cannot be read', async () => {
      getProjectById.mockReturnValue(throwError(() => ({ status: 404 })));

      await goTo('/dashboard/projects/5');

      expect(component.pageHeader().breadcrumbs[1]).toEqual({ label: 'Project Details' });
    });

    it('keeps a generic breadcrumb when the project has no name', async () => {
      getProjectById.mockReturnValue(of(ok(makeProject({ name: '' }))));

      await goTo('/dashboard/projects/5');

      expect(component.pageHeader().breadcrumbs[1]).toEqual({ label: 'Project Details' });
    });

    it('falls back to a bare dashboard header on any other page', async () => {
      await goTo('/dashboard/settings');

      expect(component.pageHeader()).toEqual({
        title: 'Dashboard',
        breadcrumbs: [],
        showWelcome: false,
        showSearch: false,
      });
    });

    it('closes the notifications panel when the route changes', async () => {
      component.toggleNotifications();
      expect(component.isNotificationsOpen()).toBe(true);

      await goTo('/dashboard/projects');

      expect(component.isNotificationsOpen()).toBe(false);
    });
  });

  describe('the unread badge', () => {
    it('is polled once as soon as the shell is created', async () => {
      configure();
      getUnreadCount.mockReturnValue(of(ok(4)));
      create();
      await render();

      expect(getUnreadCount).toHaveBeenCalledTimes(1);
      expect(component.unreadCount()).toBe(4);
      expect(component.hasUnread()).toBe(true);
      expect(fixture.nativeElement.querySelector('.notification-badge')?.textContent?.trim()).toBe(
        '4',
      );
    });

    it('caps the badge at 9+', async () => {
      configure();
      getUnreadCount.mockReturnValue(of(ok(12)));
      create();
      await render();

      expect(fixture.nativeElement.querySelector('.notification-badge')?.textContent?.trim()).toBe(
        '9+',
      );
    });

    it('hides the badge when nothing is unread', async () => {
      setUp();
      await render();

      expect(component.hasUnread()).toBe(false);
      expect(fixture.nativeElement.querySelector('.notification-badge')).toBeNull();
    });

    it('treats a missing count as zero', async () => {
      configure();
      getUnreadCount.mockReturnValue(of(ok(null)));
      create();
      await render();

      expect(component.unreadCount()).toBe(0);
    });

    it('ignores a failing envelope and a failing request', async () => {
      configure();
      getUnreadCount.mockReturnValue(of(failure()));
      create();
      await render();

      expect(component.unreadCount()).toBe(0);
      expect(component.notificationsError()).toBeNull();

      TestBed.resetTestingModule();

      configure();
      getUnreadCount.mockReturnValue(throwError(() => ({ status: 500 })));
      create();
      await render();

      expect(component.unreadCount()).toBe(0);
      expect(component.notificationsError()).toBeNull();
    });

    it('polls again every 30 seconds', () => {
      vi.useFakeTimers();

      try {
        configure();
        getUnreadCount.mockReturnValue(of(ok(1)));
        create();

        expect(getUnreadCount).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(29_999);
        expect(getUnreadCount).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(1);
        expect(getUnreadCount).toHaveBeenCalledTimes(2);

        vi.advanceTimersByTime(60_000);
        expect(getUnreadCount).toHaveBeenCalledTimes(4);
      } finally {
        vi.useRealTimers();
      }
    });

    it('stops polling once the shell is destroyed', () => {
      vi.useFakeTimers();

      try {
        configure();
        getUnreadCount.mockReturnValue(of(ok(1)));
        create();

        fixture.destroy();
        vi.advanceTimersByTime(120_000);

        expect(getUnreadCount).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('the notifications panel', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('loads the list the first time it is opened', async () => {
      component.toggleNotifications();
      await fixture.whenStable();

      expect(component.isNotificationsOpen()).toBe(true);
      expect(getMyNotifications).toHaveBeenCalledTimes(1);
      expect(component.notifications()).toHaveLength(1);
      expect(component.isLoadingNotifications()).toBe(false);
    });

    it('does not reload when it is closed again', async () => {
      component.toggleNotifications();
      await fixture.whenStable();

      component.toggleNotifications();
      await fixture.whenStable();

      expect(component.isNotificationsOpen()).toBe(false);
      expect(getMyNotifications).toHaveBeenCalledTimes(1);
    });

    it('recounts the unread items from the list it loaded', async () => {
      getMyNotifications.mockReturnValue(
        of(
          ok([
            makeNotification({ id: 1, read: false }),
            makeNotification({ id: 2, read: true }),
            makeNotification({ id: 3, read: false }),
          ]),
        ),
      );

      component.loadNotifications();
      await fixture.whenStable();

      expect(component.unreadCount()).toBe(2);
    });

    it('reports a failing envelope', async () => {
      getMyNotifications.mockReturnValue(of(failure()));

      component.loadNotifications();
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to load notifications. Please try again.',
      );
      expect(component.isLoadingNotifications()).toBe(false);
    });

    it('reports a transport error', async () => {
      getMyNotifications.mockReturnValue(throwError(() => ({ status: 500 })));

      component.loadNotifications();
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to load notifications. Please try again.',
      );
      expect(component.isLoadingNotifications()).toBe(false);
    });
  });

  describe('marking notifications read', () => {
    beforeEach(async () => {
      setUp();
      await render();

      component.notifications.set([
        makeNotification({ id: 1, read: false }),
        makeNotification({ id: 2, read: true }),
      ]);
      component.unreadCount.set(1);
    });

    it('marks one item and decrements the badge', async () => {
      component.markAsRead(makeNotification({ id: 1, read: false }));
      await fixture.whenStable();

      expect(markAsRead).toHaveBeenCalledWith(1);
      expect(component.notifications()[0].read).toBe(true);
      expect(component.unreadCount()).toBe(0);
    });

    it('does nothing for an item that is already read', () => {
      component.markAsRead(makeNotification({ id: 2, read: true }));

      expect(markAsRead).not.toHaveBeenCalled();
      expect(component.unreadCount()).toBe(1);
    });

    it('never lets the badge go negative', async () => {
      component.unreadCount.set(0);

      component.markAsRead(makeNotification({ id: 1, read: false }));
      await fixture.whenStable();

      expect(component.unreadCount()).toBe(0);
    });

    it('reports a failure and leaves the item unread', async () => {
      markAsRead.mockReturnValue(throwError(() => ({ status: 500 })));

      component.markAsRead(makeNotification({ id: 1, read: false }));
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to update the notification. Please try again.',
      );
      expect(component.notifications()[0].read).toBe(false);
      expect(component.unreadCount()).toBe(1);
    });

    it('marks everything read in one call', async () => {
      component.markAllAsRead();
      await fixture.whenStable();

      expect(markAllAsRead).toHaveBeenCalledTimes(1);
      expect(component.notifications().every((item) => item.read)).toBe(true);
      expect(component.unreadCount()).toBe(0);
    });

    it('does not call mark-all when nothing is unread', () => {
      component.unreadCount.set(0);

      component.markAllAsRead();

      expect(markAllAsRead).not.toHaveBeenCalled();
    });

    it('reports a failure of mark-all', async () => {
      markAllAsRead.mockReturnValue(throwError(() => ({ status: 500 })));

      component.markAllAsRead();
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to update the notifications. Please try again.',
      );
      expect(component.notifications()[0].read).toBe(false);
    });
  });

  describe('answering an invitation', () => {
    beforeEach(async () => {
      setUp();
      await render();
      getMyNotifications.mockClear();
    });

    it('accepts it, marks the notification read, then reloads the list', async () => {
      component.acceptInvitation(makeNotification({ id: 1, invitationId: 11, read: false }));
      await fixture.whenStable();

      expect(accept).toHaveBeenCalledWith(11);
      expect(markAsRead).toHaveBeenCalledWith(1);
      expect(getMyNotifications).toHaveBeenCalledTimes(1);
      expect(component.respondingInvitationId()).toBeNull();
    });

    it('skips the mark-read step when the notification was read already', async () => {
      component.acceptInvitation(makeNotification({ id: 1, invitationId: 11, read: true }));
      await fixture.whenStable();

      expect(accept).toHaveBeenCalledWith(11);
      expect(markAsRead).not.toHaveBeenCalled();
      expect(getMyNotifications).toHaveBeenCalledTimes(1);
    });

    it('still reloads when marking read fails', async () => {
      markAsRead.mockReturnValue(throwError(() => ({ status: 500 })));

      component.acceptInvitation(makeNotification({ id: 1, invitationId: 11, read: false }));
      await fixture.whenStable();

      expect(getMyNotifications).toHaveBeenCalledTimes(1);
    });

    it('declines it the same way', async () => {
      component.declineInvitation(makeNotification({ id: 1, invitationId: 11, read: false }));
      await fixture.whenStable();

      expect(decline).toHaveBeenCalledWith(11);
      expect(markAsRead).toHaveBeenCalledWith(1);
      expect(getMyNotifications).toHaveBeenCalledTimes(1);
    });

    it('ignores a notification that carries no invitation', () => {
      component.acceptInvitation(makeNotification({ invitationId: null }));
      component.declineInvitation(makeNotification({ invitationId: null }));

      expect(accept).not.toHaveBeenCalled();
      expect(decline).not.toHaveBeenCalled();
    });

    it('ignores a second answer while one is in flight', () => {
      accept.mockReturnValue(new Observable());

      component.acceptInvitation(makeNotification({ id: 1, invitationId: 11 }));
      expect(component.respondingInvitationId()).toBe(11);

      component.acceptInvitation(makeNotification({ id: 2, invitationId: 12 }));
      component.declineInvitation(makeNotification({ id: 2, invitationId: 12 }));

      expect(accept).toHaveBeenCalledTimes(1);
      expect(decline).not.toHaveBeenCalled();
    });

    it('reports a failing accept envelope and does not reload', async () => {
      accept.mockReturnValue(of(failure()));

      component.acceptInvitation(makeNotification({ id: 1, invitationId: 11 }));
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to accept the invitation. Please try again.',
      );
      expect(component.respondingInvitationId()).toBeNull();
      expect(getMyNotifications).not.toHaveBeenCalled();
    });

    it('reports a failing accept request', async () => {
      accept.mockReturnValue(throwError(() => ({ status: 500 })));

      component.acceptInvitation(makeNotification({ id: 1, invitationId: 11 }));
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to accept the invitation. Please try again.',
      );
      expect(component.respondingInvitationId()).toBeNull();
    });

    it('reports a failing decline request', async () => {
      decline.mockReturnValue(throwError(() => ({ status: 500 })));

      component.declineInvitation(makeNotification({ id: 1, invitationId: 11 }));
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to decline the invitation. Please try again.',
      );
      expect(component.respondingInvitationId()).toBeNull();
      expect(getMyNotifications).not.toHaveBeenCalled();
    });

    it('reports a failing decline', async () => {
      decline.mockReturnValue(of(failure()));

      component.declineInvitation(makeNotification({ id: 1, invitationId: 11 }));
      await fixture.whenStable();

      expect(component.notificationsError()).toBe(
        'Unable to decline the invitation. Please try again.',
      );
      expect(getMyNotifications).not.toHaveBeenCalled();
    });
  });

  describe('opening a notification', () => {
    beforeEach(async () => {
      setUp();
      await render();
      vi.spyOn(router, 'navigate').mockResolvedValue(true);
    });

    it('marks it read, closes the panel and opens the project', async () => {
      component.toggleNotifications();
      await fixture.whenStable();

      component.openNotificationProject(makeNotification({ id: 1, projectId: 7, read: false }));
      await fixture.whenStable();

      expect(markAsRead).toHaveBeenCalledWith(1);
      expect(component.isNotificationsOpen()).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/dashboard/projects', 7]);
    });

    it('stays put when the notification points at no project', async () => {
      component.openNotificationProject(makeNotification({ id: 1, projectId: null, read: false }));
      await fixture.whenStable();

      expect(markAsRead).toHaveBeenCalledWith(1);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('the sidebar', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('opens and closes', async () => {
      expect(component.isSidebarOpen()).toBe(false);

      component.toggleSidebar();
      await fixture.whenStable();

      expect(component.isSidebarOpen()).toBe(true);
      expect(fixture.nativeElement.querySelector('.sidebar-overlay')).not.toBeNull();

      component.closeSidebar();
      await fixture.whenStable();

      expect(component.isSidebarOpen()).toBe(false);
      expect(fixture.nativeElement.querySelector('.sidebar-overlay')).toBeNull();
    });
  });

  describe('logging out', () => {
    beforeEach(async () => {
      setUp();
      await render();
      vi.spyOn(router, 'navigate').mockResolvedValue(true);
    });

    it('signs out and returns to the login page', async () => {
      component.toggleSidebar();

      component.logout();
      await fixture.whenStable();

      expect(signOut).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
      expect(component.isSidebarOpen()).toBe(false);
      expect(component.isLoggingOut()).toBe(false);
    });

    it('drops the session locally and leaves anyway when the call fails', async () => {
      signOut.mockReturnValue(throwError(() => ({ status: 500 })));

      component.logout();
      await fixture.whenStable();

      expect(session()).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
      expect(component.isLoggingOut()).toBe(false);
    });

    it('ignores a second click while signing out', () => {
      signOut.mockReturnValue(new Observable());

      component.logout();
      component.logout();

      expect(signOut).toHaveBeenCalledTimes(1);
      expect(component.isLoggingOut()).toBe(true);
    });
  });

  describe('formatNotificationDate', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('formats day, month and time', () => {
      // The time is rendered in the runner's timezone, so only the shape is checked.
      expect(component.formatNotificationDate('2026-01-11T09:05:00Z')).toMatch(
        /^11 Jan, \d{2}:\d{2}$/,
      );
    });

    it('returns nothing for an unusable date', () => {
      expect(component.formatNotificationDate('not a date')).toBe('');
      expect(component.formatNotificationDate('')).toBe('');
    });
  });

  // The tests above call the component's methods. These press the real controls,
  // so a button bound to the wrong handler fails here and nowhere else.
  describe('the template is wired to the component', () => {
    function press(selector: string) {
      (fixture.nativeElement.querySelector(selector) as HTMLElement).click();
    }

    async function settle() {
      fixture.detectChanges();
      await fixture.whenStable();
    }

    async function openPanel() {
      press('.notifications .topbar-icon');
      await settle();
    }

    it('opens the sidebar from the menu button and closes it from the overlay', async () => {
      setUp();
      await render();

      press('.menu-toggle');
      await settle();
      expect(component.isSidebarOpen()).toBe(true);

      press('.sidebar-overlay');
      await settle();
      expect(component.isSidebarOpen()).toBe(false);
    });

    it('closes the sidebar when a navigation link is followed', async () => {
      setUp();
      await render();

      press('.menu-toggle');
      await settle();

      const links = [...fixture.nativeElement.querySelectorAll('a.nav-item[href]')];

      expect(links.length).toBeGreaterThan(1);

      for (const link of links) {
        component.isSidebarOpen.set(true);
        await settle();

        (link as HTMLElement).click();
        await settle();

        expect(component.isSidebarOpen()).toBe(false);
      }
    });

    it('opens the notifications panel from the bell', async () => {
      configure();
      getMyNotifications.mockReturnValue(of(ok([makeNotification({ id: 1 })])));
      create();
      await render();

      await openPanel();

      expect(component.isNotificationsOpen()).toBe(true);
      expect(fixture.nativeElement.querySelector('.notifications-panel')).not.toBeNull();
      expect(getMyNotifications).toHaveBeenCalledTimes(1);
    });

    it('closes the panel from the backdrop', async () => {
      setUp();
      await render();
      await openPanel();

      press('.notifications-backdrop');
      await settle();

      expect(component.isNotificationsOpen()).toBe(false);
    });

    it('accepts an invitation from its button', async () => {
      configure();
      getMyNotifications.mockReturnValue(
        of(ok([makeNotification({ id: 1, invitationId: 11, actionable: true })])),
      );
      create();
      await render();
      await openPanel();

      press('.accept-button');
      await settle();

      expect(accept).toHaveBeenCalledWith(11);
    });

    it('declines an invitation from its button', async () => {
      configure();
      getMyNotifications.mockReturnValue(
        of(ok([makeNotification({ id: 1, invitationId: 11, actionable: true })])),
      );
      create();
      await render();
      await openPanel();

      press('.decline-button');
      await settle();

      expect(decline).toHaveBeenCalledWith(11);
    });

    it('opens the project of a notification that is no longer answerable', async () => {
      configure();
      getMyNotifications.mockReturnValue(
        of(ok([makeNotification({ id: 1, projectId: 7, actionable: false, read: true })])),
      );
      create();
      await render();
      await openPanel();

      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      press('.notification-actions .link-button');
      await settle();

      expect(navigate).toHaveBeenCalledWith(['/dashboard/projects', 7]);
    });

    it('marks one notification read from its link', async () => {
      configure();
      getMyNotifications.mockReturnValue(
        of(ok([makeNotification({ id: 1, projectId: null, actionable: false, read: false })])),
      );
      create();
      await render();
      await openPanel();

      press('.notification-actions .link-button');
      await settle();

      expect(markAsRead).toHaveBeenCalledWith(1);
    });

    it('marks everything read from the panel header', async () => {
      configure();
      getMyNotifications.mockReturnValue(
        of(ok([makeNotification({ id: 1, actionable: false, read: false })])),
      );
      create();
      await render();
      await openPanel();

      press('.notifications-header .link-button');
      await settle();

      expect(markAllAsRead).toHaveBeenCalledTimes(1);
    });

    it('signs out from the Logout button', async () => {
      setUp();
      await render();

      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      const logout = [...fixture.nativeElement.querySelectorAll('.sidebar-bottom .nav-item')].find(
        (item) => (item as HTMLElement).textContent?.includes('Logout'),
      ) as HTMLElement;

      logout.click();
      await settle();

      expect(signOut).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith(['/auth/login']);
    });
  });
});
