import { v4 as uuid } from 'uuid';
import { logger } from '@autocash/core';
import { Template } from './types';

export class TemplateManager {
  private templates: Map<string, Template> = new Map();

  constructor() {
    this.registerDefaults();
  }

  // ============================================================================
  // Template Management
  // ============================================================================

  registerTemplate(template: Omit<Template, 'id' | 'downloads' | 'rating'>): string {
    const id = uuid();
    const fullTemplate: Template = {
      ...template,
      id,
      downloads: 0,
      rating: 0,
    };
    this.templates.set(id, fullTemplate);
    return id;
  }

  getTemplate(id: string): Template | undefined {
    return this.templates.get(id);
  }

  listTemplates(filters?: {
    category?: string;
    search?: string;
  }): Template[] {
    let templates = Array.from(this.templates.values());

    if (filters?.category) {
      templates = templates.filter((t) => t.category === filters.category);
    }

    if (filters?.search) {
      const search = filters.search.toLowerCase();
      templates = templates.filter(
        (t) =>
          t.name.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search)
      );
    }

    return templates.sort((a, b) => b.downloads - a.downloads);
  }

  incrementDownloads(id: string): void {
    const template = this.templates.get(id);
    if (template) {
      template.downloads++;
    }
  }

  // ============================================================================
  // Default Templates
  // ============================================================================

  private registerDefaults(): void {
    // SaaS Landing Page
    this.registerTemplate({
      name: 'SaaS Landing Page',
      description: 'High-converting landing page for SaaS products',
      category: 'landing-page',
      content: {
        sections: [
          { type: 'hero', title: '{{productName}}', subtitle: '{{tagline}}' },
          { type: 'features', items: '{{features}}' },
          { type: 'pricing', plans: '{{pricingPlans}}' },
          { type: 'testimonials', items: '{{testimonials}}' },
          { type: 'cta', text: 'Get Started', url: '{{signupUrl}}' },
        ],
      },
      author: 'AutoCash',
      tags: ['saas', 'landing-page', 'conversion'],
      price: 0,
      isPublished: true,
    });

    // Cold Email Sequence
    this.registerTemplate({
      name: 'Cold Email Sequence',
      description: '5-email cold outreach sequence for B2B',
      category: 'email-sequence',
      content: {
        emails: [
          { subject: 'Quick question about {{company}}', delay: 0 },
          { subject: 'Following up', delay: 3 },
          { subject: 'Case study: How we helped {{company}}', delay: 7 },
          { subject: 'Last question', delay: 14 },
          { subject: 'Breaking up', delay: 21 },
        ],
      },
      author: 'AutoCash',
      tags: ['email', 'cold-outreach', 'b2b'],
      price: 0,
      isPublished: true,
    });

    // Proposal Template
    this.registerTemplate({
      name: 'Professional Proposal',
      description: 'Detailed project proposal template',
      category: 'proposal',
      content: {
        sections: [
          { type: 'executive-summary' },
          { type: 'project-understanding' },
          { type: 'proposed-solution' },
          { type: 'timeline' },
          { type: 'pricing' },
          { type: 'about-us' },
          { type: 'next-steps' },
        ],
      },
      author: 'AutoCash',
      tags: ['proposal', 'business', 'freelance'],
      price: 0,
      isPublished: true,
    });

    // Invoice Template
    this.registerTemplate({
      name: 'Professional Invoice',
      description: 'Clean invoice template with payment links',
      category: 'invoice',
      content: {
        layout: 'professional',
        sections: [
          { type: 'header', logo: '{{logo}}', company: '{{companyName}}' },
          { type: 'invoice-details', number: '{{invoiceNumber}}', date: '{{date}}' },
          { type: 'bill-to', client: '{{clientName}}' },
          { type: 'line-items', items: '{{items}}' },
          { type: 'totals', subtotal: '{{subtotal}}', tax: '{{tax}}', total: '{{total}}' },
          { type: 'payment-terms' },
        ],
      },
      author: 'AutoCash',
      tags: ['invoice', 'billing', 'payment'],
      price: 0,
      isPublished: true,
    });

    // Social Media Content Calendar
    this.registerTemplate({
      name: '30-Day Content Calendar',
      description: 'Monthly social media content plan',
      category: 'content-calendar',
      content: {
        platforms: ['twitter', 'linkedin', 'instagram'],
        themes: [
          'Motivation Monday',
          'Tutorial Tuesday',
          'Behind-the-scenes Wednesday',
          'Throwback Thursday',
          'Feature Friday',
          'Community Saturday',
          'Self-care Sunday',
        ],
      },
      author: 'AutoCash',
      tags: ['social-media', 'content', 'calendar'],
      price: 0,
      isPublished: true,
    });
  }
}
