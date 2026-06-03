import { test, expect } from '@playwright/test';
import { TestHelpers, createHelpers } from '../src/helpers';

test.describe('Clients', () => {
  let helpers: TestHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = createHelpers(page);

    // Login
    await helpers.login('test@example.com', 'password123');
    await helpers.navigateTo('clients');
  });

  test('should display clients page', async ({ page }) => {
    await helpers.expectText('Client Management');
  });

  test('should create a new client', async ({ page }) => {
    await helpers.createClient({
      name: 'Test Client',
      email: 'client@test.com',
      company: 'Test Corp',
    });

    await helpers.expectSuccess();
  });
});
