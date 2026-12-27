import { Page, Route } from '@playwright/test';

import type { AuthSession } from '../../src/app/core/auth/auth.models';
import type {
  InvitableUser,
  ProjectInvitation,
} from '../../src/app/core/invitations/invitation.models';
import type { AppNotification } from '../../src/app/core/notifications/notification.models';
import type { Project } from '../../src/app/core/projects/project.models';

const ORIGIN = 'http://localhost:4200';

export const MANAGER: AuthSession = {
  id: 1,
  firstName: 'Lina',
  lastName: 'Haddad',
  email: 'lina@buildtrack.test',
  role: 'PROJECT_MANAGER',
};

export const TEAM_MEMBER: AuthSession = {
  id: 2,
  firstName: 'Omar',
  lastName: 'Nasser',
  email: 'omar@buildtrack.test',
  role: 'TEAM_MEMBER',
};

export const PASSWORD = 'correct-horse';

export function project(overrides: Partial<Project> = {}): Project {
  return {
    id: 1,
    name: 'Riverside Tower',
    description: 'Twelve floors of mixed use.',
    locationName: 'Amman',
    latitude: null,
    longitude: null,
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

export function invitationNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 1,
    type: 'PROJECT_INVITATION_RECEIVED',
    message: 'Lina Haddad invited you to Riverside Tower.',
    projectId: 1,
    projectName: 'Riverside Tower',
    invitationId: 11,
    actionable: true,
    read: false,
    createdAt: '2026-01-11T09:00:00Z',
    ...overrides,
  };
}

export interface ApiState {
  /** Who /auth/me answers with once the login call has succeeded. */
  user: AuthSession;
  /** Set when the session cookie is already there, skipping the login screen. */
  signedIn: boolean;
  /** Makes the login endpoint answer 401. */
  rejectLogin: boolean;
  projects: Project[];
  notifications: AppNotification[];
  invitations: ProjectInvitation[];
  invitableUsers: InvitableUser[];
  /** Every path the page asked for, in order, for traffic assertions. */
  calls: string[];
}

function corsHeaders(): Record<string, string> {
  return {
    'access-control-allow-origin': ORIGIN,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type',
  };
}

function json(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    headers: { ...corsHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const ok = (data: unknown, message = 'Request completed.') => ({ success: true, message, data });
const failed = (message: string) => ({ success: false, message, data: null });

/**
 * The part of the path after `/api`, whatever the configured base URL is: a
 * fresh checkout seeds `environment.local.ts` from the example, whose
 * placeholder URL makes Angular resolve the calls against its own origin.
 */
function apiPathOf(url: string): string {
  const { pathname } = new URL(url);
  const marker = pathname.lastIndexOf('/api/');

  return marker === -1 ? pathname : pathname.slice(marker + '/api'.length);
}

/** Pulls the `project` JSON part out of a multipart upload body. */
function projectPartOf(body: string | null): Record<string, unknown> {
  if (!body) {
    return {};
  }

  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');

  if (start === -1 || end === -1) {
    return {};
  }

  try {
    return JSON.parse(body.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Answers every `/api/**` call the page makes from in-memory state. The
 * returned state object is live: a test can read what was asked for, or change
 * what the next call will see.
 */
export async function mockApi(page: Page, overrides: Partial<ApiState> = {}): Promise<ApiState> {
  const state: ApiState = {
    user: MANAGER,
    signedIn: false,
    rejectLogin: false,
    projects: [],
    notifications: [],
    invitations: [],
    invitableUsers: [],
    calls: [],
    ...overrides,
  };

  let nextProjectId = Math.max(0, ...state.projects.map((item) => item.id)) + 1;
  let nextInvitationId = Math.max(10, ...state.invitations.map((item) => item.id)) + 1;

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const method = request.method();

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders() });
      return;
    }

    const path = apiPathOf(request.url());

    state.calls.push(`${method} ${path}`);

    // Authentication
    if (path === '/auth/login' && method === 'POST') {
      if (state.rejectLogin) {
        await json(route, 401, failed('Incorrect email or password.'));
        return;
      }

      state.signedIn = true;
      await json(route, 200, ok(null, 'Signed in.'));
      return;
    }

    if (path === '/auth/me' && method === 'GET') {
      if (!state.signedIn) {
        await json(route, 401, failed('Not signed in.'));
        return;
      }

      await json(route, 200, ok(state.user));
      return;
    }

    if (path === '/auth/logout' && method === 'POST') {
      state.signedIn = false;
      await json(route, 200, ok(null, 'Signed out.'));
      return;
    }

    // Projects
    if (path === '/projects' && method === 'GET') {
      await json(route, 200, ok(state.projects));
      return;
    }

    if (path === '/projects/with-images' && method === 'POST') {
      const submitted = projectPartOf(request.postData());

      const created = project({
        ...submitted,
        id: nextProjectId++,
        status: 'PLANNING',
        createdAt: new Date().toISOString(),
        images: [],
      } as Partial<Project>);

      state.projects = [created, ...state.projects];
      await json(route, 200, ok(created, 'Project created.'));
      return;
    }

    const invitationsOfProject = path.match(/^\/projects\/(\d+)\/invitations$/);

    if (invitationsOfProject) {
      if (method === 'GET') {
        await json(route, 200, ok(state.invitations));
        return;
      }

      const userId = (request.postDataJSON() as { userId: number }).userId;
      const invited = state.invitableUsers.find((user) => user.id === userId);

      const invitation: ProjectInvitation = {
        id: nextInvitationId++,
        projectId: Number(invitationsOfProject[1]),
        projectName: state.projects[0]?.name ?? 'Project',
        invitedUserId: userId,
        invitedUserName: invited ? `${invited.firstName} ${invited.lastName}` : 'Unknown',
        invitedUserEmail: invited?.email ?? 'unknown@buildtrack.test',
        invitedByName: `${state.user.firstName} ${state.user.lastName}`,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
        respondedAt: null,
      };

      state.invitations = [...state.invitations, invitation];
      state.invitableUsers = state.invitableUsers.filter((user) => user.id !== userId);

      await json(route, 200, ok(invitation, 'Invitation sent.'));
      return;
    }

    if (/^\/projects\/\d+\/invitable-users$/.test(path)) {
      await json(route, 200, ok(state.invitableUsers));
      return;
    }

    const oneProject = path.match(/^\/projects\/(\d+)$/);

    if (oneProject && method === 'GET') {
      const found = state.projects.find((item) => item.id === Number(oneProject[1]));

      if (!found) {
        await json(route, 404, failed('Project not found.'));
        return;
      }

      await json(route, 200, ok(found));
      return;
    }

    // Notifications
    if (path === '/notifications' && method === 'GET') {
      await json(route, 200, ok(state.notifications));
      return;
    }

    if (path === '/notifications/unread-count' && method === 'GET') {
      await json(route, 200, ok(state.notifications.filter((item) => !item.read).length));
      return;
    }

    if (path === '/notifications/read-all' && method === 'PATCH') {
      state.notifications = state.notifications.map((item) => ({ ...item, read: true }));
      await json(route, 200, ok(null, 'All read.'));
      return;
    }

    const readOne = path.match(/^\/notifications\/(\d+)\/read$/);

    if (readOne && method === 'PATCH') {
      const id = Number(readOne[1]);

      state.notifications = state.notifications.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      );

      await json(route, 200, ok(null, 'Read.'));
      return;
    }

    // Invitations addressed to the signed-in user
    const answer = path.match(/^\/invitations\/(\d+)\/(accept|decline)$/);

    if (answer && method === 'POST') {
      const id = Number(answer[1]);
      const status = answer[2] === 'accept' ? 'ACCEPTED' : 'DECLINED';

      state.invitations = state.invitations.map((item) =>
        item.id === id ? { ...item, status, respondedAt: new Date().toISOString() } : item,
      );

      // The notification stops being answerable once it has been answered.
      state.notifications = state.notifications.map((item) =>
        item.invitationId === id ? { ...item, actionable: false, invitationId: null } : item,
      );

      await json(route, 200, ok(state.invitations.find((item) => item.id === id) ?? null));
      return;
    }

    await json(route, 404, failed(`No mock for ${method} ${path}.`));
  });

  return state;
}

/** Signs in through the real login form and waits for the dashboard. */
export async function signIn(page: Page, email = MANAGER.email) {
  await page.goto('/auth/login');

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Login', exact: true }).click();

  await page.waitForURL('**/dashboard');
}
