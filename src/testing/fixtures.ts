/**
 * Factories for the shapes the API returns. Each one builds a complete,
 * valid object; pass overrides for the fields a test actually cares about.
 */

import { AuthSession } from '../app/core/auth/auth.models';
import { InvitableUser, ProjectInvitation } from '../app/core/invitations/invitation.models';
import { AppNotification } from '../app/core/notifications/notification.models';
import { Project, ProjectImage } from '../app/core/projects/project.models';

export function makeSession(overrides: Partial<AuthSession> = {}): AuthSession {
  return {
    id: 1,
    firstName: 'Lina',
    lastName: 'Haddad',
    email: 'lina@buildtrack.test',
    role: 'PROJECT_MANAGER',
    ...overrides,
  };
}

export function makeProjectImage(overrides: Partial<ProjectImage> = {}): ProjectImage {
  return {
    id: 1,
    imageUrl: 'https://cdn.buildtrack.test/images/1.jpg',
    createdAt: '2026-01-10T09:00:00Z',
    cover: false,
    ...overrides,
  };
}

export function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 1,
    name: 'Riverside Tower',
    description: 'Twelve floors of mixed use.',
    locationName: 'Amman',
    latitude: 31.95,
    longitude: 35.93,
    locationUrl: null,
    status: 'IN_PROGRESS',
    startDate: '2026-02-01',
    endDate: '2026-11-30',
    budget: 250000,
    createdAt: '2026-01-10T09:00:00Z',
    images: [],
    ...overrides,
  };
}

export function makeInvitation(overrides: Partial<ProjectInvitation> = {}): ProjectInvitation {
  return {
    id: 1,
    projectId: 1,
    projectName: 'Riverside Tower',
    invitedUserId: 2,
    invitedUserName: 'Omar Nasser',
    invitedUserEmail: 'omar@buildtrack.test',
    invitedByName: 'Lina Haddad',
    status: 'PENDING',
    createdAt: '2026-01-11T09:00:00Z',
    respondedAt: null,
    ...overrides,
  };
}

export function makeInvitableUser(overrides: Partial<InvitableUser> = {}): InvitableUser {
  return {
    id: 2,
    firstName: 'Omar',
    lastName: 'Nasser',
    email: 'omar@buildtrack.test',
    ...overrides,
  };
}

export function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 1,
    type: 'PROJECT_INVITATION_RECEIVED',
    message: 'Lina Haddad invited you to Riverside Tower.',
    projectId: 1,
    projectName: 'Riverside Tower',
    invitationId: 1,
    actionable: true,
    read: false,
    createdAt: '2026-01-11T09:00:00Z',
    ...overrides,
  };
}
