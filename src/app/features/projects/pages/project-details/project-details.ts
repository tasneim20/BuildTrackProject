import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProjectService } from '../../../../core/projects/project.service';
import { Project } from '../../../../core/projects/project.models';
import { AuthService } from '../../../../core/auth/auth.service';
import { InvitationService } from '../../../../core/invitations/invitation.service';
import { InvitableUser, ProjectInvitation } from '../../../../core/invitations/invitation.models';
import { DecimalPipe, DatePipe } from '@angular/common';
@Component({
  selector: 'app-project-details',
  standalone: true,
  imports: [DecimalPipe, DatePipe, ReactiveFormsModule],
  templateUrl: './project-details.html',
  styleUrl: './project-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);
  private readonly authService = inject(AuthService);
  private readonly invitationService = inject(InvitationService);
  private readonly fb = inject(FormBuilder);

  readonly project = signal<Project | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  // Only a project manager may send invitations, so the whole team panel is
  // hidden for everyone else.
  readonly canInvite = computed(() => this.authService.session()?.role === 'PROJECT_MANAGER');

  readonly invitations = signal<ProjectInvitation[]>([]);
  readonly invitableUsers = signal<InvitableUser[]>([]);
  readonly isLoadingTeam = signal(false);
  readonly teamError = signal<string | null>(null);

  readonly isInviteFormOpen = signal(false);
  readonly isSendingInvite = signal(false);
  readonly inviteError = signal<string | null>(null);
  readonly inviteSuccess = signal<string | null>(null);

  readonly inviteForm = this.fb.group({
    userId: [null as number | null, Validators.required],
  });

  ngOnInit(): void {
    const projectId = Number(this.route.snapshot.paramMap.get('id'));

    if (!projectId || isNaN(projectId)) {
      this.errorMessage.set('Invalid project ID');
      this.isLoading.set(false);
      return;
    }

    this.loadProject(projectId);

    if (this.canInvite()) {
      this.loadTeam(projectId);
    }
  }

  loadTeam(projectId: number): void {
    this.isLoadingTeam.set(true);
    this.teamError.set(null);

    this.invitationService.getProjectInvitations(projectId).subscribe({
      next: (response) => {
        this.isLoadingTeam.set(false);

        if (!response.success) {
          this.teamError.set('Unable to load invitations. Please try again.');
          return;
        }

        this.invitations.set(response.data ?? []);
      },

      error: () => {
        this.isLoadingTeam.set(false);
        this.teamError.set('Unable to load invitations. Please try again.');
      },
    });

    this.invitationService.getInvitableUsers(projectId).subscribe({
      next: (response) => {
        if (response.success) {
          this.invitableUsers.set(response.data ?? []);
        }
      },

      error: () => {
        this.teamError.set('Unable to load invitations. Please try again.');
      },
    });
  }

  toggleInviteForm(): void {
    this.isInviteFormOpen.update((isOpen) => !isOpen);

    this.inviteError.set(null);
    this.inviteSuccess.set(null);
    this.inviteForm.reset();
  }

  sendInvitation(): void {
    const projectId = this.project()?.id;

    if (projectId === undefined || this.isSendingInvite()) {
      return;
    }

    if (this.inviteForm.invalid) {
      this.inviteForm.markAllAsTouched();
      return;
    }

    const userId = Number(this.inviteForm.controls.userId.value);

    this.isSendingInvite.set(true);
    this.inviteError.set(null);
    this.inviteSuccess.set(null);

    this.invitationService.invite(projectId, { userId }).subscribe({
      next: (response) => {
        this.isSendingInvite.set(false);

        if (!response.success) {
          this.inviteError.set('Unable to send the invitation. Please try again.');
          return;
        }

        this.inviteSuccess.set('Invitation sent. The team member has been notified.');
        this.inviteForm.reset();
        this.isInviteFormOpen.set(false);

        // Both lists change: one invitation more, one invitable user fewer.
        this.loadTeam(projectId);
      },

      error: () => {
        this.isSendingInvite.set(false);
        this.inviteError.set('Unable to send the invitation. Please try again.');
      },
    });
  }

  formatInvitationDate(isoDate: string): string {
    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  loadProject(projectId: number): void {
    this.isLoading.set(true);

    this.projectService.getProjectById(projectId).subscribe({
      next: (response) => {
        this.project.set(response.data);
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading project:', error);
        this.errorMessage.set('Failed to load project details.');
        this.isLoading.set(false);
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/dashboard/projects']);
  }
}
