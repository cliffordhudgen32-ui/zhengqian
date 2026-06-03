import { test, expect } from '@playwright/test';
import { TestHelpers, createHelpers } from '../src/helpers';

test.describe('Projects', () => {
  let helpers: TestHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = createHelpers(page);

    // Login
    await helpers.login('test@example.com', 'password123');
    await helpers.navigateTo('projects');
  });

  test('should display projects page', async ({ page }) => {
    await helpers.expectText('Production Projects');
  });

  test('should create a new project', async ({ page }) => {
    await helpers.createProject({
      name: 'Test Project',
      type: 'WEBSITE',
      description: 'A test project',
    });

    await helpers.expectSuccess();
  });
});
