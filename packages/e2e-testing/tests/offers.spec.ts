import { test, expect } from '@playwright/test';
import { TestHelpers, createHelpers } from '../src/helpers';

test.describe('Offer Generator', () => {
  let helpers: TestHelpers;

  test.beforeEach(async ({ page }) => {
    helpers = createHelpers(page);

    // Login
    await helpers.login('test@example.com', 'password123');
    await helpers.navigateTo('offers');
  });

  test('should display offers page', async ({ page }) => {
    await helpers.expectText('AI Offer Generator');
  });

  test('should generate an offer', async ({ page }) => {
    await helpers.generateOffer({
      title: 'Web Development Project',
      description: 'Build a modern website',
      budgetMin: 1000,
      budgetMax: 5000,
    });

    await helpers.expectSuccess();
  });
});
