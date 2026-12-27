import { expect, test } from '@playwright/test';

import {
  MANAGER,
  TEAM_MEMBER,
  invitationNotification,
  mockApi,
  project,
  signIn,
} from './support/api';

const INVITABLE = [
  { id: 2, firstName: 'Omar', lastName: 'Nasser', email: 'omar@buildtrack.test' },
  { id: 3, firstName: 'Rana', lastName: 'Saleh', email: 'rana@buildtrack.test' },
];

test.describe('inviting a team member', () => {
  test('sends the invitation and lists it on the project', async ({ page }) => {
    const api = await mockApi(page, {
      user: MANAGER,
      projects: [project({ id: 1 })],
      invitableUsers: INVITABLE,
    });

    await signIn(page);
    await page.goto('/dashboard/projects/1');

    await expect(page.getByRole('heading', { name: 'Team Invitations' })).toBeVisible();

    await page.getByRole('button', { name: 'Invite Team Member' }).click();
    await page.locator('#invite-user').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Send Invitation' }).click();

    await expect(
      page.getByText('Invitation sent. The team member has been notified.'),
    ).toBeVisible();
    await expect(page.locator('.team-card')).toContainText('Omar Nasser');

    expect(api.invitations).toHaveLength(1);
    expect(api.invitations[0].invitedUserId).toBe(2);
    expect(api.invitableUsers.map((user) => user.id)).toEqual([3]);
  });

  test('is hidden from a team member', async ({ page }) => {
    await mockApi(page, { user: TEAM_MEMBER, projects: [project({ id: 1 })] });

    await signIn(page, TEAM_MEMBER.email);
    await page.goto('/dashboard/projects/1');

    await expect(page.getByText('Riverside Tower').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Team Invitations' })).toHaveCount(0);
  });

  test('says when there is nobody left to invite', async ({ page }) => {
    await mockApi(page, { user: MANAGER, projects: [project({ id: 1 })], invitableUsers: [] });

    await signIn(page);
    await page.goto('/dashboard/projects/1');
    await page.getByRole('button', { name: 'Invite Team Member' }).click();

    await expect(
      page.getByText('There is no team member left to invite to this project.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send Invitation' })).toBeDisabled();
  });
});

test.describe('answering an invitation', () => {
  test('counts the unread notifications in the topbar', async ({ page }) => {
    await mockApi(page, {
      user: TEAM_MEMBER,
      projects: [],
      notifications: [
        invitationNotification({ id: 1 }),
        invitationNotification({ id: 2, invitationId: 12, read: false, actionable: false }),
      ],
    });

    await signIn(page, TEAM_MEMBER.email);

    await expect(page.locator('.notification-badge')).toHaveText('2');
  });

  test('accepts the invitation and the action disappears', async ({ page }) => {
    const api = await mockApi(page, {
      user: TEAM_MEMBER,
      projects: [],
      notifications: [invitationNotification({ id: 1, invitationId: 11 })],
      invitations: [
        {
          id: 11,
          projectId: 1,
          projectName: 'Riverside Tower',
          invitedUserId: TEAM_MEMBER.id,
          invitedUserName: 'Omar Nasser',
          invitedUserEmail: TEAM_MEMBER.email,
          invitedByName: 'Lina Haddad',
          status: 'PENDING',
          createdAt: '2026-01-11T09:00:00Z',
          respondedAt: null,
        },
      ],
    });

    await signIn(page, TEAM_MEMBER.email);
    await page.getByRole('button', { name: /^Notifications/ }).click();

    await expect(page.locator('.notification-item')).toContainText(
      'Lina Haddad invited you to Riverside Tower.',
    );

    await page.getByRole('button', { name: 'Accept' }).click();

    await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(0);
    await expect(page.locator('.notification-badge')).toHaveCount(0);

    expect(api.invitations[0].status).toBe('ACCEPTED');
  });

  test('declines the invitation', async ({ page }) => {
    const api = await mockApi(page, {
      user: TEAM_MEMBER,
      projects: [],
      notifications: [invitationNotification({ id: 1, invitationId: 11 })],
      invitations: [
        {
          id: 11,
          projectId: 1,
          projectName: 'Riverside Tower',
          invitedUserId: TEAM_MEMBER.id,
          invitedUserName: 'Omar Nasser',
          invitedUserEmail: TEAM_MEMBER.email,
          invitedByName: 'Lina Haddad',
          status: 'PENDING',
          createdAt: '2026-01-11T09:00:00Z',
          respondedAt: null,
        },
      ],
    });

    await signIn(page, TEAM_MEMBER.email);
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await page.getByRole('button', { name: 'Decline' }).click();

    await expect(page.getByRole('button', { name: 'Decline' })).toHaveCount(0);
    expect(api.invitations[0].status).toBe('DECLINED');
  });

  test('marks everything as read at once', async ({ page }) => {
    await mockApi(page, {
      user: TEAM_MEMBER,
      projects: [],
      notifications: [
        invitationNotification({ id: 1, actionable: false, invitationId: null }),
        invitationNotification({ id: 2, actionable: false, invitationId: null }),
      ],
    });

    await signIn(page, TEAM_MEMBER.email);
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await page.getByRole('button', { name: 'Mark all as read' }).click();

    await expect(page.locator('.notification-badge')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
  });

  test('says when there is nothing to show', async ({ page }) => {
    await mockApi(page, { user: TEAM_MEMBER, projects: [], notifications: [] });

    await signIn(page, TEAM_MEMBER.email);
    await page.getByRole('button', { name: 'Notifications', exact: true }).click();

    await expect(page.getByText('You have no notifications yet.')).toBeVisible();
  });
});
