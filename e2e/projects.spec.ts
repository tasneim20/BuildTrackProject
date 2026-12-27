import { expect, test } from '@playwright/test';

import { TEAM_MEMBER, mockApi, project, signIn } from './support/api';

const PROJECTS = [
  project({ id: 1, name: 'Riverside Tower', locationName: 'Amman', status: 'IN_PROGRESS' }),
  project({ id: 2, name: 'Desert Villas', locationName: 'Aqaba', status: 'COMPLETED' }),
  project({ id: 3, name: 'Airport Annex', locationName: 'Zarqa', status: 'ON_HOLD' }),
  project({ id: 4, name: 'Harbour Depot', locationName: 'Aqaba', status: 'IN_PROGRESS' }),
  project({ id: 5, name: 'Hillside Clinic', locationName: 'Irbid', status: 'PLANNING' }),
];

test.describe('the projects list', () => {
  test('shows every project with its statistics', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);

    await page.goto('/dashboard/projects');

    await expect(page.locator('.project-card')).toHaveCount(4);
    await expect(page.getByText('Showing 5 of 5 projects')).toBeVisible();
    await expect(page.locator('.stat-card').filter({ hasText: 'Total Projects' })).toContainText(
      '5',
    );
    await expect(page.locator('.stat-card').filter({ hasText: 'In Progress' })).toContainText('2');
  });

  test('filters by status', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    await page.getByRole('button', { name: /^Completed/ }).click();

    await expect(page.locator('.project-card')).toHaveCount(1);
    await expect(page.locator('.project-card')).toContainText('Desert Villas');
  });

  test('searches by name and by location', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    const search = page.getByPlaceholder('Search for a project...');

    await search.fill('riverside');
    await expect(page.locator('.project-card')).toHaveCount(1);

    await search.fill('aqaba');
    await expect(page.locator('.project-card')).toHaveCount(2);

    await search.fill('nothing like this');
    await expect(page.getByText('No projects found.')).toBeVisible();
  });

  test('pages through the list four at a time', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    await expect(page.locator('.project-card')).toHaveCount(4);

    await page.locator('.pagination button', { hasText: '2' }).click();

    await expect(page.locator('.project-card')).toHaveCount(1);
  });

  test('opens a project and shows its details', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    await page
      .locator('.project-card')
      .filter({ hasText: 'Riverside Tower' })
      .getByRole('button', { name: 'View Details' })
      .click();

    await expect(page).toHaveURL(/\/dashboard\/projects\/1$/);
    await expect(page.locator('.breadcrumb')).toContainText('Riverside Tower');
  });

  test('says so when the projects cannot be loaded', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);

    await page.route('**/api/projects', (route) => route.abort('failed'));
    await page.goto('/dashboard/projects');

    await expect(page.getByText('Unable to load projects. Please try again.')).toBeVisible();
  });
});

test.describe('creating a project', () => {
  test('is offered to a project manager only', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS, user: TEAM_MEMBER });
    await signIn(page, TEAM_MEMBER.email);
    await page.goto('/dashboard/projects');

    await expect(page.locator('.project-card').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add New Project' })).toHaveCount(0);
  });

  test('adds the new project to the list', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    await page.getByRole('button', { name: 'Add New Project' }).click();

    await expect(page.locator('.project-modal')).toBeVisible();

    await page.locator('#projectName').fill('Marina Bridge');
    await page.locator('#locationName').fill('Aqaba');
    await page.locator('#budget').fill('900000');

    await page.getByRole('button', { name: 'Create Project' }).click();

    await expect(page.locator('.project-modal')).toHaveCount(0);
    await expect(page.locator('.project-card').first()).toContainText('Marina Bridge');
    await expect(page.getByText('Showing 6 of 6 projects')).toBeVisible();
  });

  test('will not submit without a name', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    await page.getByRole('button', { name: 'Add New Project' }).click();

    await expect(page.getByRole('button', { name: 'Create Project' })).toBeDisabled();
  });

  test('reports a rejected creation and keeps the form open', async ({ page }) => {
    await mockApi(page, { projects: PROJECTS });
    await signIn(page);
    await page.goto('/dashboard/projects');

    await page.route('**/api/projects/with-images', (route) =>
      route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': 'http://localhost:4200',
          'access-control-allow-credentials': 'true',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          success: false,
          message: 'A project with that name exists.',
          data: null,
        }),
      }),
    );

    await page.getByRole('button', { name: 'Add New Project' }).click();
    await page.locator('#projectName').fill('Riverside Tower');
    await page.getByRole('button', { name: 'Create Project' }).click();

    await expect(page.getByText('A project with that name exists.')).toBeVisible();
    await expect(page.locator('.project-modal')).toBeVisible();
  });
});
