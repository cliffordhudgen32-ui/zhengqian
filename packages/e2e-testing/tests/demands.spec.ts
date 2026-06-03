import { test, expect } from '@playwright/test';
import { TestHelpers, createHelpers } from '../src/helpers';

test.describe('Demand Hunter', () => {
  let helpers: TestHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = createHelpers(page);

    // Login
    await helpers.login('test@example.com', 'password123');
    await helpers.navigateTo('demands');
  });

  test('should display demands page', async ({ page }) => {
    await helpers.expectText('AI Demand Hunter');
  });

  test('should scan for demands', async ({ page }) => {
    await helpers.scanDemands();
    await helpers.expectSuccess();
  });

  test('should filter demands by status', async ({ page }) => {
    await page.selectOption('select[name="status"]', 'QUALIFIED');
    await page.waitForResponse('**/demands**');
  });

  test('should filter demands by source', async ({ page }) => {
    await page.selectOption('select[name="source"]', 'REDDIT');
    await page.waitForResponse('**/demands**');
  });
});
