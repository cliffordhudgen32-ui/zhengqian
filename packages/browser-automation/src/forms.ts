import { Page } from 'playwright';
import { BrowserManager } from './manager';
import { logger } from '@autocash/core';
import { FormField } from './types';

export class FormFiller {
  private browserManager: BrowserManager;

  constructor(browserManager?: BrowserManager) {
    this.browserManager = browserManager || new BrowserManager();
  }

  // ============================================================================
  // Form Filling
  // ============================================================================

  async fillForm(
    url: string,
    fields: FormField[],
    submitSelector?: string,
  ): Promise<{ success: boolean; error?: string }> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);

      // Fill each field
      for (const field of fields) {
        await this.fillField(page, field);
      }

      // Submit if selector provided
      if (submitSelector) {
        await page.click(submitSelector);
        await page.waitForTimeout(2000);
      }

      return { success: true };
    } catch (error) {
      logger.error({ url, error }, 'Form filling failed');
      return { success: false, error: (error as Error).message };
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  private async fillField(page: Page, field: FormField): Promise<void> {
    const { selector, value, type = 'text' } = field;

    try {
      await page.waitForSelector(selector, { timeout: 5000 });

      switch (type) {
        case 'text':
        case 'email':
        case 'password':
          await page.fill(selector, value);
          break;

        case 'select':
          await page.selectOption(selector, value);
          break;

        case 'checkbox':
          if (value === 'true' || value === '1') {
            await page.check(selector);
          } else {
            await page.uncheck(selector);
          }
          break;

        case 'radio':
          await page.check(selector);
          break;

        default:
          await page.fill(selector, value);
      }

      logger.debug({ selector, type }, 'Field filled');
    } catch (error) {
      logger.error({ selector, error }, 'Failed to fill field');
      throw error;
    }
  }

  // ============================================================================
  // Form Detection
  // ============================================================================

  async detectForms(page: Page): Promise<Array<{
    action: string;
    method: string;
    fields: string[];
  }>> {
    return page.evaluate(() => {
      const forms = Array.from(document.querySelectorAll('form'));
      return forms.map((form) => ({
        action: form.action,
        method: form.method,
        fields: Array.from(form.querySelectorAll('input, select, textarea')).map(
          (el) => (el as HTMLInputElement).name || (el as HTMLInputElement).id || 'unknown'
        ),
      }));
    });
  }

  async detectFormFields(page: Page, formSelector?: string): Promise<FormField[]> {
    const selector = formSelector || 'form';
    return page.evaluate((sel) => {
      const form = document.querySelector(sel);
      if (!form) return [];

      const fields = Array.from(form.querySelectorAll('input, select, textarea'));
      return fields.map((el) => {
        const input = el as HTMLInputElement;
        return {
          selector: input.name ? `[name="${input.name}"]` : `#${input.id}`,
          value: input.value || '',
          type: input.type as any || 'text',
        };
      });
    }, selector);
  }

  // ============================================================================
  // Advanced Form Operations
  // ============================================================================

  async fillAndSubmit(
    url: string,
    formData: Record<string, string>,
    submitSelector: string = 'button[type="submit"]',
  ): Promise<{ success: boolean; redirectUrl?: string; error?: string }> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);

      // Fill all fields
      for (const [name, value] of Object.entries(formData)) {
        const selector = `[name="${name}"], #${name}`;
        try {
          await page.fill(selector, value);
        } catch {
          logger.debug({ name }, 'Field not found, skipping');
        }
      }

      // Click submit
      await page.click(submitSelector);

      // Wait for navigation
      await page.waitForNavigation({ timeout: 10000 }).catch(() => {});

      const redirectUrl = page.url();

      return { success: true, redirectUrl };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async fillMultiplePages(
    steps: Array<{
      url: string;
      fields: FormField[];
      submitSelector?: string;
    }>,
  ): Promise<{ success: boolean; finalUrl?: string; error?: string }> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      for (const step of steps) {
        await this.browserManager.navigate(page, step.url);

        for (const field of step.fields) {
          await this.fillField(page, field);
        }

        if (step.submitSelector) {
          await page.click(step.submitSelector);
          await page.waitForTimeout(2000);
        }
      }

      return { success: true, finalUrl: page.url() };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }
}

export const formFiller = new FormFiller();
export default formFiller;
