import { Page, expect } from '@playwright/test';

export class TestHelpers {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  // ============================================================================
  // Authentication
  // ============================================================================

  async login(email: string, password: string): Promise<void> {
    await this.page.goto('/login');
    await this.page.fill('input[name="email"]', email);
    await this.page.fill('input[name="password"]', password);
    await this.page.click('button[type="submit"]');
    await this.page.waitForURL('/dashboard');
  }

  async register(data: {
    email: string;
    password: string;
    name: string;
    tenantName: string;
  }): Promise<void> {
    await this.page.goto('/register');
    await this.page.fill('input[name="email"]', data.email);
    await this.page.fill('input[name="password"]', data.password);
    await this.page.fill('input[name="name"]', data.name);
    await this.page.fill('input[name="tenantName"]', data.tenantName);
    await this.page.click('button[type="submit"]');
    await this.page.waitForURL('/dashboard');
  }

  async logout(): Promise<void> {
    await this.page.click('[data-testid="user-menu"]');
    await this.page.click('text=Logout');
    await this.page.waitForURL('/login');
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  async navigateTo(page: string): Promise<void> {
    await this.page.click(`[data-testid="nav-${page}"]`);
    await this.page.waitForURL(`/${page}`);
  }

  // ============================================================================
  // Demand Operations
  // ============================================================================

  async scanDemands(): Promise<void> {
    await this.page.click('[data-testid="scan-button"]');
    await this.page.waitForResponse('**/demands/scan');
  }

  async viewDemand(demandId: string): Promise<void> {
    await this.page.click(`[data-testid="demand-${demandId}"]`);
  }

  // ============================================================================
  // Offer Operations
  // ============================================================================

  async generateOffer(data: {
    title: string;
    description: string;
    budgetMin?: number;
    budgetMax?: number;
  }): Promise<void> {
    await this.page.click('[data-testid="generate-offer-button"]');
    await this.page.fill('input[name="title"]', data.title);
    await this.page.fill('textarea[name="description"]', data.description);

    if (data.budgetMin) {
      await this.page.fill('input[name="budgetMin"]', String(data.budgetMin));
    }
    if (data.budgetMax) {
      await this.page.fill('input[name="budgetMax"]', String(data.budgetMax));
    }

    await this.page.click('button[type="submit"]');
    await this.page.waitForResponse('**/offers/generate');
  }

  // ============================================================================
  // Project Operations
  // ============================================================================

  async createProject(data: {
    name: string;
    type: string;
    description?: string;
  }): Promise<void> {
    await this.page.click('[data-testid="create-project-button"]');
    await this.page.fill('input[name="name"]', data.name);
    await this.page.selectOption('select[name="type"]', data.type);

    if (data.description) {
      await this.page.fill('textarea[name="description"]', data.description);
    }

    await this.page.click('button[type="submit"]');
  }

  async startProject(projectId: string): Promise<void> {
    await this.page.click(`[data-testid="start-project-${projectId}"]`);
  }

  // ============================================================================
  // Client Operations
  // ============================================================================

  async createClient(data: {
    name: string;
    email: string;
    company?: string;
  }): Promise<void> {
    await this.page.click('[data-testid="create-client-button"]');
    await this.page.fill('input[name="name"]', data.name);
    await this.page.fill('input[name="email"]', data.email);

    if (data.company) {
      await this.page.fill('input[name="company"]', data.company);
    }

    await this.page.click('button[type="submit"]');
  }

  // ============================================================================
  // Assertions
  // ============================================================================

  async expectSuccess(): Promise<void> {
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
  }

  async expectError(): Promise<void> {
    await expect(this.page.locator('[data-testid="error-message"]')).toBeVisible();
  }

  async expectText(text: string): Promise<void> {
    await expect(this.page.locator(`text=${text}`)).toBeVisible();
  }

  async expectNotText(text: string): Promise<void> {
    await expect(this.page.locator(`text=${text}`)).not.toBeVisible();
  }

  // ============================================================================
  // Wait Helpers
  // ============================================================================

  async waitForLoading(): Promise<void> {
    await this.page.waitForSelector('[data-testid="loading"]', { state: 'hidden' });
  }

  async waitForResponse(url: string): Promise<void> {
    await this.page.waitForResponse(`**${url}**`);
  }
}

export function createHelpers(page: Page): TestHelpers {
  return new TestHelpers(page);
}
