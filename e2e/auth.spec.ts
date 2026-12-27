import { expect, test } from '@playwright/test';

import { MANAGER, PASSWORD, mockApi, project, signIn } from './support/api';

test.describe('signing in', () => {
  test('sends an unknown visitor to the login page', async ({ page }) => {
    await mockApi(page, { signedIn: false });

    await page.goto('/dashboard/projects');

    await expect(page).toHaveURL(/\/auth\/login$/);
    await expect(page.getByText('Login to your account')).toBeVisible();
  });

  test('asks for the missing fields instead of calling the API', async ({ page }) => {
    const api = await mockApi(page);

    await page.goto('/auth/login');
    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByText('Email is required.')).toBeVisible();
    await expect(page.getByText('Password is required.')).toBeVisible();
    expect(api.calls.filter((call) => call.includes('/auth/login'))).toEqual([]);
  });

  test('rejects a wrong password with a message', async ({ page }) => {
    await mockApi(page, { rejectLogin: true });

    await page.goto('/auth/login');
    await page.getByLabel('Email').fill(MANAGER.email);
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByText('Incorrect email or password.')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login$/);
  });

  test('lands on the dashboard and greets the signed-in user', async ({ page }) => {
    await mockApi(page, { projects: [project()] });

    await signIn(page);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('Lina Haddad')).toBeVisible();
    await expect(page.getByText('Project Manager')).toBeVisible();
  });

  test('signs out and will not let the user back in', async ({ page }) => {
    await mockApi(page, { projects: [project()] });

    await signIn(page);
    await page.getByRole('button', { name: 'Logout' }).click();

    await expect(page).toHaveURL(/\/auth\/login$/);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/login$/);
  });

  test('tells the user when the backend cannot be reached', async ({ page }) => {
    await page.route('**/api/**', (route) => route.abort('connectionrefused'));

    await page.goto('/auth/login');
    await page.getByLabel('Email').fill(MANAGER.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByText('Cannot connect to the server. Please try again.')).toBeVisible();
  });
});
