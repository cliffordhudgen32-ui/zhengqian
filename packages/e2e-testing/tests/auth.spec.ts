import { test, expect } from '@playwright/test';
import { TestHelpers, createHelpers } from '../src/helpers';

test.describe('Authentication', () => {
  let helpers: TestHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = createHelpers(page);
  });

  test('should register a new user', async ({ page }) => {
    await helpers.register({
      email: `test-${Date.now()}@example.com`,
      password: 'password123',
      name: 'Test User',
      tenantName: 'Test Company',
    });

    await helpers.expectText('Dashboard');
  });

  test('should login with valid credentials', async ({ page }) => {
    // First register
    const email = `test-${Date.now()}@example.com`;
    await helpers.register({
      email,
      password: 'password123',
      name: 'Test User',
      tenantName: 'Test Company',
    });

    // Logout
    await helpers.logout();

    // Login
    await helpers.login(email, 'password123');
    await helpers.expectText('Dashboard');
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await helpers.login('nonexistent@example.com', 'wrongpassword');
    await helpers.expectError();
  });
});
