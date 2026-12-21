import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';

import { filter } from 'rxjs';

import { ProjectService } from '../../core/projects/project.service';
import { AuthService } from '../../core/auth/auth.service';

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

  readonly currentUser = this.authService.session;

  readonly isSidebarOpen = signal(false);
  readonly isLoggingOut = signal(false);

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
