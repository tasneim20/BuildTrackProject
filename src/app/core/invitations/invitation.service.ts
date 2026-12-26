import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment.local';

import {
  InvitableUsersApiResponse,
  InvitationApiResponse,
  InvitationsApiResponse,
} from './invitation.models';

export interface CreateInvitationRequest {
  userId: number;
}

@Injectable({
  providedIn: 'root',
})
export class InvitationService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = environment.api.invitations;
  private readonly projectsUrl = environment.api.projects;

  // Invite a team member to a project (project manager only)
  invite(projectId: number, request: CreateInvitationRequest): Observable<InvitationApiResponse> {
    return this.http.post<InvitationApiResponse>(
      `${this.projectsUrl}/${projectId}/invitations`,
      request,
      { withCredentials: true },
    );
  }

  // Team members who may still be invited to this project (manager only)
  getInvitableUsers(projectId: number): Observable<InvitableUsersApiResponse> {
    return this.http.get<InvitableUsersApiResponse>(
      `${this.projectsUrl}/${projectId}/invitable-users`,
      { withCredentials: true },
    );
  }

  // Invitations sent for one project (project manager only)
  getProjectInvitations(projectId: number): Observable<InvitationsApiResponse> {
    return this.http.get<InvitationsApiResponse>(`${this.projectsUrl}/${projectId}/invitations`, {
      withCredentials: true,
    });
  }

  // Invitations addressed to the current user
  getMyInvitations(
    status?: 'PENDING' | 'ACCEPTED' | 'DECLINED',
  ): Observable<InvitationsApiResponse> {
    const url = status ? `${this.apiUrl}?status=${status}` : this.apiUrl;

    return this.http.get<InvitationsApiResponse>(url, {
      withCredentials: true,
    });
  }

  // Accept an invitation. This is what grants access to the project.
  accept(invitationId: number): Observable<InvitationApiResponse> {
    return this.http.post<InvitationApiResponse>(
      `${this.apiUrl}/${invitationId}/accept`,
      {},
      { withCredentials: true },
    );
  }

  // Decline an invitation
  decline(invitationId: number): Observable<InvitationApiResponse> {
    return this.http.post<InvitationApiResponse>(
      `${this.apiUrl}/${invitationId}/decline`,
      {},
      { withCredentials: true },
    );
  }
}
