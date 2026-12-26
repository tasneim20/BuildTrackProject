import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';

import { filter, interval, startWith, switchMap } from 'rxjs';

import { ProjectService } from '../../core/projects/project.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { AppNotification } from '../../core/notifications/notification.models';
import { InvitationService } from '../../core/invitations/invitation.service';

interface BreadcrumbItem {
  label: string;
  link?: string;
}

interface PageHeader {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  showWelcome: boolean;
  showSearch: boolean;
}

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);
  private readonly notificationService = inject(NotificationService);
  private readonly invitationService = inject(InvitationService);

  /** How often the unread badge is refreshed, in milliseconds. */
  private static readonly UNREAD_POLL_INTERVAL = 30_000;

  readonly currentUser = this.authService.session;

  readonly isSidebarOpen = signal(false);
  readonly isLoggingOut = signal(false);

  readonly isNotificationsOpen = signal(false);
  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = signal(0);
  readonly isLoadingNotifications = signal(false);
  readonly notificationsError = signal<string | null>(null);

  /** Id of the invitation currently being answered, so its buttons disable. */
  readonly respondingInvitationId = signal<number | null>(null);

  readonly hasUnread = computed(() => this.unreadCount() > 0);

  readonly pageHeader = signal<PageHeader>({
    title: 'Dashboard',
    breadcrumbs: [],
    showWelcome: true,
    showSearch: true,
  });

  readonly fullName = computed(() => {
    const user = this.currentUser();

    if (!user) {
      return 'User';
    }

    return `${user.firstName} ${user.lastName}`.trim();
  });

  readonly userInitials = computed(() => {
    const user = this.currentUser();

    if (!user) {
      return 'U';
    }

    const firstInitial = user.firstName?.charAt(0) ?? '';
    const lastInitial = user.lastName?.charAt(0) ?? '';

    return `${firstInitial}${lastInitial}`.toUpperCase() || 'U';
  });

  readonly userRole = computed(() => {
    const role = this.currentUser()?.role;

    if (!role) {
      return 'User';
    }

    return role
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  });

  constructor() {
    this.updatePageHeader();

    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      this.updatePageHeader();
      this.closeNotifications();
    });

    // The backend has no push channel, so the badge is polled. Only the count
    // is polled - the full list is fetched when the panel is opened.
    interval(DashboardLayoutComponent.UNREAD_POLL_INTERVAL)
      .pipe(
        startWith(0),
        switchMap(() => this.notificationService.getUnreadCount()),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.unreadCount.set(response.data ?? 0);
          }
        },

        error: () => {
          // A failed poll is not worth surfacing: the next tick retries and
          // opening the panel reports any real problem.
        },
      });
  }

  private updatePageHeader(): void {
    const url = this.router.url.split('?')[0];

    // Dashboard
    if (url === '/dashboard') {
      this.pageHeader.set({
        title: 'Dashboard',
        breadcrumbs: [],
        showWelcome: true,
        showSearch: true,
      });
      return;
    }

    // Projects List
    if (url === '/dashboard/projects') {
      this.pageHeader.set({
        title: 'Projects',
        breadcrumbs: [],
        showWelcome: false,
        showSearch: true,
      });
      return;
    }

    // Project Details
    const projectMatch = url.match(/^\/dashboard\/projects\/(\d+)$/);

    if (projectMatch) {
      const projectId = Number(projectMatch[1]);

      this.pageHeader.set({
        title: 'Project Details',
        breadcrumbs: [
          {
            label: 'Projects',
            link: '/dashboard/projects',
          },
          {
            label: 'Loading...',
          },
        ],
        showWelcome: false,
        showSearch: false,
      });

      this.projectService.getProjectById(projectId).subscribe({
        next: (response) => {
          if (this.router.url.split('?')[0] !== url) {
            return;
          }

          this.pageHeader.update((header) => ({
            ...header,
            breadcrumbs: [
              {
                label: 'Projects',
                link: '/dashboard/projects',
              },
              {
                label: response.data?.name || 'Project Details',
              },
            ],
          }));
        },

        error: () => {
          if (this.router.url.split('?')[0] !== url) {
            return;
          }

          this.pageHeader.update((header) => ({
            ...header,
            breadcrumbs: [
              {
                label: 'Projects',
                link: '/dashboard/projects',
              },
              {
                label: 'Project Details',
              },
            ],
          }));
        },
      });

      return;
    }

    // Other Pages
    this.pageHeader.set({
      title: 'Dashboard',
      breadcrumbs: [],
      showWelcome: false,
      showSearch: false,
    });
  }

  toggleNotifications(): void {
    const willOpen = !this.isNotificationsOpen();

    this.isNotificationsOpen.set(willOpen);

    if (willOpen) {
      this.loadNotifications();
    }
  }

  closeNotifications(): void {
    this.isNotificationsOpen.set(false);
  }

  loadNotifications(): void {
    this.isLoadingNotifications.set(true);
    this.notificationsError.set(null);

    this.notificationService.getMyNotifications().subscribe({
      next: (response) => {
        this.isLoadingNotifications.set(false);

        if (!response.success) {
          this.notificationsError.set('Unable to load notifications. Please try again.');
          return;
        }

        this.notifications.set(response.data ?? []);
        this.unreadCount.set((response.data ?? []).filter((item) => !item.read).length);
      },

      error: () => {
        this.isLoadingNotifications.set(false);
        this.notificationsError.set('Unable to load notifications. Please try again.');
      },
    });
  }

  acceptInvitation(notification: AppNotification): void {
    if (notification.invitationId === null || this.respondingInvitationId() !== null) {
      return;
    }

    const invitationId = notification.invitationId;

    this.respondingInvitationId.set(invitationId);
    this.notificationsError.set(null);

    this.invitationService.accept(invitationId).subscribe({
      next: (response) => {
        this.respondingInvitationId.set(null);

        if (!response.success) {
          this.notificationsError.set('Unable to accept the invitation. Please try again.');
          return;
        }

        // The project is now reachable, so the cached list is stale.
        this.refreshAfterResponse(notification);
      },

      error: () => {
        this.respondingInvitationId.set(null);
        this.notificationsError.set('Unable to accept the invitation. Please try again.');
      },
    });
  }

  declineInvitation(notification: AppNotification): void {
    if (notification.invitationId === null || this.respondingInvitationId() !== null) {
      return;
    }

    const invitationId = notification.invitationId;

    this.respondingInvitationId.set(invitationId);
    this.notificationsError.set(null);

    this.invitationService.decline(invitationId).subscribe({
      next: (response) => {
        this.respondingInvitationId.set(null);

        if (!response.success) {
          this.notificationsError.set('Unable to decline the invitation. Please try again.');
          return;
        }

        this.refreshAfterResponse(notification);
      },

      error: () => {
        this.respondingInvitationId.set(null);
        this.notificationsError.set('Unable to decline the invitation. Please try again.');
      },
    });
  }

  // After an invitation is answered the notification is no longer actionable,
  // so it is marked read first and the list reloaded once that lands - running
  // both at once raced on the unread count.
  private refreshAfterResponse(notification: AppNotification): void {
    if (notification.read) {
      this.loadNotifications();
      return;
    }

    this.notificationService.markAsRead(notification.id).subscribe({
      next: () => this.loadNotifications(),
      error: () => this.loadNotifications(),
    });
  }

  markAsRead(notification: AppNotification): void {
    if (notification.read) {
      return;
    }

    this.notificationService.markAsRead(notification.id).subscribe({
      next: () => {
        this.notifications.update((items) =>
          items.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
        );

        this.unreadCount.update((count) => (count > 0 ? count - 1 : 0));
      },

      error: () => {
        this.notificationsError.set('Unable to update the notification. Please try again.');
      },
    });
  }

  markAllAsRead(): void {
    if (this.unreadCount() === 0) {
      return;
    }

    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update((items) => items.map((item) => ({ ...item, read: true })));
        this.unreadCount.set(0);
      },

      error: () => {
        this.notificationsError.set('Unable to update the notifications. Please try again.');
      },
    });
  }

  openNotificationProject(notification: AppNotification): void {
    this.markAsRead(notification);

    if (notification.projectId === null) {
      return;
    }

    this.closeNotifications();
    this.router.navigate(['/dashboard/projects', notification.projectId]);
  }

  formatNotificationDate(isoDate: string): string {
    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  toggleSidebar(): void {
    this.isSidebarOpen.update((isOpen) => !isOpen);
  }

  closeSidebar(): void {
    this.isSidebarOpen.set(false);
  }

  logout(): void {
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);

    this.authService.signOut().subscribe({
      next: () => {
        this.isLoggingOut.set(false);
        this.closeSidebar();
        this.router.navigate(['/auth/login']);
      },

      error: () => {
        this.authService.session.set(null);

        this.isLoggingOut.set(false);
        this.closeSidebar();
        this.router.navigate(['/auth/login']);
      },
    });
  }
}
