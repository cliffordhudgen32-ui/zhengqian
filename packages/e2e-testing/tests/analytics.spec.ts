import { test, expect } from '@playwright/test';
import { TestHelpers, createHelpers } from '../src/helpers';

test.describe('Analytics', () => {
  let helpers: TestHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = createHelpers(page);

    // Login
    await helpers.login('test@example.com', 'password123');
    await helpers.navigateTo('analytics');
  });

  test('should display analytics page', async ({ page }) => {
    await helpers.expectText('Analytics Dashboard');
  });

  test('should show page views metric', async ({ page }) => {
    await helpers.expectText('Page Views');
  });

  test('should show traffic sources', async ({ page }) => {
    await helpers.expectText('Traffic Sources');
  });
});
