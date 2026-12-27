import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { AuthSession } from '../../../../core/auth/auth.models';
import { InvitationService } from '../../../../core/invitations/invitation.service';
import { ProjectService } from '../../../../core/projects/project.service';
import { failure, makeInvitableUser, makeInvitation, makeProject, makeSession, ok } from '@testing';

import { ProjectDetailsComponent } from './project-details';

describe('ProjectDetailsComponent', () => {
  let fixture: ComponentFixture<ProjectDetailsComponent>;
  let component: ProjectDetailsComponent;
  let router: Router;
  let getProjectById: ReturnType<typeof vi.fn>;
  let getProjectInvitations: ReturnType<typeof vi.fn>;
  let getInvitableUsers: ReturnType<typeof vi.fn>;
  let invite: ReturnType<typeof vi.fn>;

  function setUp(options: { id?: string | null; role?: string } = {}) {
    const { id = '5', role = 'PROJECT_MANAGER' } = options;

    const session = signal<AuthSession | null>(makeSession({ role }));

    getProjectById = vi.fn(() => of(ok(makeProject({ id: 5 }))));
    getProjectInvitations = vi.fn(() => of(ok([makeInvitation()])));
    getInvitableUsers = vi.fn(() => of(ok([makeInvitableUser()])));
    invite = vi.fn(() => of(ok(makeInvitation())));

    TestBed.configureTestingModule({
      imports: [ProjectDetailsComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AuthService, useValue: { session } },
        { provide: ProjectService, useValue: { getProjectById } },
        {
          provide: InvitationService,
          useValue: { getProjectInvitations, getInvitableUsers, invite },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap(id === null ? {} : { id }) },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(ProjectDetailsComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  }

  async function render() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  describe('the project id in the URL', () => {
    it('loads the project when the id is a number', async () => {
      setUp({ id: '5' });
      await render();

      expect(getProjectById).toHaveBeenCalledWith(5);
      expect(component.project()?.id).toBe(5);
      expect(component.isLoading()).toBe(false);
      expect(component.errorMessage()).toBe('');
    });

    it('rejects an id that is not a number, without calling the API', async () => {
      setUp({ id: 'abc' });
      await render();

      expect(getProjectById).not.toHaveBeenCalled();
      expect(component.errorMessage()).toBe('Invalid project ID');
      expect(component.isLoading()).toBe(false);
    });

    it('rejects a missing id', async () => {
      setUp({ id: null });
      await render();

      expect(getProjectById).not.toHaveBeenCalled();
      expect(component.errorMessage()).toBe('Invalid project ID');
    });

    it('rejects project zero', async () => {
      setUp({ id: '0' });
      await render();

      expect(getProjectById).not.toHaveBeenCalled();
      expect(component.errorMessage()).toBe('Invalid project ID');
    });

    it('reports a failed load', async () => {
      setUp();
      getProjectById.mockReturnValue(throwError(() => ({ status: 404 })));
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await render();

      expect(component.errorMessage()).toBe('Failed to load project details.');
      expect(component.isLoading()).toBe(false);
      expect(component.project()).toBeNull();
    });
  });

  describe('the team panel', () => {
    it('is loaded for a project manager', async () => {
      setUp({ role: 'PROJECT_MANAGER' });
      await render();

      expect(component.canInvite()).toBe(true);
      expect(getProjectInvitations).toHaveBeenCalledWith(5);
      expect(getInvitableUsers).toHaveBeenCalledWith(5);
      expect(component.invitations()).toHaveLength(1);
      expect(component.invitableUsers()).toHaveLength(1);
      expect(component.isLoadingTeam()).toBe(false);
      expect(component.teamError()).toBeNull();
    });

    it('is not even requested for a team member', async () => {
      setUp({ role: 'TEAM_MEMBER' });
      await render();

      expect(component.canInvite()).toBe(false);
      expect(getProjectInvitations).not.toHaveBeenCalled();
      expect(getInvitableUsers).not.toHaveBeenCalled();
    });

    it('reports a failing invitations envelope', async () => {
      setUp();
      getProjectInvitations.mockReturnValue(of(failure()));

      await render();

      expect(component.teamError()).toBe('Unable to load invitations. Please try again.');
      expect(component.invitations()).toEqual([]);
      expect(component.isLoadingTeam()).toBe(false);
    });

    it('reports a transport error on the invitations call', async () => {
      setUp();
      getProjectInvitations.mockReturnValue(throwError(() => ({ status: 500 })));

      await render();

      expect(component.teamError()).toBe('Unable to load invitations. Please try again.');
      expect(component.isLoadingTeam()).toBe(false);
    });

    it('reports a transport error on the invitable users call', async () => {
      setUp();
      getInvitableUsers.mockReturnValue(throwError(() => ({ status: 500 })));

      await render();

      expect(component.teamError()).toBe('Unable to load invitations. Please try again.');
    });

    it('keeps the list empty when the invitable users envelope fails', async () => {
      setUp();
      getInvitableUsers.mockReturnValue(of(failure()));

      await render();

      expect(component.invitableUsers()).toEqual([]);
    });
  });

  describe('sending an invitation', () => {
    beforeEach(async () => {
      setUp();
      await render();
      component.toggleInviteForm();
    });

    it('opens and closes the form, clearing its messages', () => {
      expect(component.isInviteFormOpen()).toBe(true);

      component.inviteError.set('Old error.');
      component.inviteSuccess.set('Old success.');

      component.toggleInviteForm();

      expect(component.isInviteFormOpen()).toBe(false);
      expect(component.inviteError()).toBeNull();
      expect(component.inviteSuccess()).toBeNull();
    });

    it('does not send without a chosen user', () => {
      component.sendInvitation();

      expect(invite).not.toHaveBeenCalled();
      expect(component.inviteForm.controls.userId.touched).toBe(true);
    });

    it('sends the chosen user as a number', async () => {
      component.inviteForm.setValue({ userId: 2 });

      component.sendInvitation();
      await fixture.whenStable();

      expect(invite).toHaveBeenCalledWith(5, { userId: 2 });
    });

    it('confirms, closes the form and reloads both lists on success', async () => {
      component.inviteForm.setValue({ userId: 2 });

      component.sendInvitation();
      await fixture.whenStable();

      expect(component.inviteSuccess()).toBe('Invitation sent. The team member has been notified.');
      expect(component.inviteError()).toBeNull();
      expect(component.isInviteFormOpen()).toBe(false);
      expect(component.isSendingInvite()).toBe(false);
      expect(component.inviteForm.value.userId).toBeNull();
      expect(getProjectInvitations).toHaveBeenCalledTimes(2);
      expect(getInvitableUsers).toHaveBeenCalledTimes(2);
    });

    it('reports a failing envelope and keeps the form open', async () => {
      invite.mockReturnValue(of(failure('Already invited.')));
      component.inviteForm.setValue({ userId: 2 });

      component.sendInvitation();
      await fixture.whenStable();

      expect(component.inviteError()).toBe('Unable to send the invitation. Please try again.');
      expect(component.inviteSuccess()).toBeNull();
      expect(component.isInviteFormOpen()).toBe(true);
      expect(component.isSendingInvite()).toBe(false);
    });

    it('reports a transport error', async () => {
      invite.mockReturnValue(throwError(() => ({ status: 500 })));
      component.inviteForm.setValue({ userId: 2 });

      component.sendInvitation();
      await fixture.whenStable();

      expect(component.inviteError()).toBe('Unable to send the invitation. Please try again.');
      expect(component.isSendingInvite()).toBe(false);
    });

    it('ignores a second send while the first is in flight', async () => {
      invite.mockReturnValue(of(ok(makeInvitation())).pipe());
      component.inviteForm.setValue({ userId: 2 });
      component.isSendingInvite.set(true);

      component.sendInvitation();
      await fixture.whenStable();

      expect(invite).not.toHaveBeenCalled();
    });
  });

  it('does not send an invitation before the project has loaded', async () => {
    setUp();
    getProjectById.mockReturnValue(of(ok(null)));
    await render();

    component.inviteForm.setValue({ userId: 2 });
    component.sendInvitation();

    expect(invite).not.toHaveBeenCalled();
  });

  describe('presentation helpers', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('formats an invitation date', () => {
      expect(component.formatInvitationDate('2026-01-11T09:00:00Z')).toBe('11 Jan 2026');
    });

    it('returns nothing for an unusable date', () => {
      expect(component.formatInvitationDate('not a date')).toBe('');
      expect(component.formatInvitationDate('')).toBe('');
    });

    it('goes back to the projects list', () => {
      component.goBack();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard/projects']);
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

    it('goes back from the Back to Projects button on the error state', async () => {
      setUp({ id: 'abc' });
      await render();

      press('button');
      await settle();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard/projects']);
    });

    it('opens the invite form from its button and sends from the form', async () => {
      setUp();
      await render();

      press('.invite-toggle');
      await settle();

      expect(component.isInviteFormOpen()).toBe(true);

      const select = fixture.nativeElement.querySelector('#invite-user') as HTMLSelectElement;

      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change'));
      await settle();

      press('.invite-submit');
      await settle();

      expect(invite).toHaveBeenCalledWith(5, { userId: 2 });
      expect(component.inviteSuccess()).toBe('Invitation sent. The team member has been notified.');
    });
  });
});
