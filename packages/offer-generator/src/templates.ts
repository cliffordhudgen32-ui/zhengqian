import { OfferTemplate, OfferTemplateConfig } from './types';

export class OfferTemplateEngine {
  private templates: Map<string, OfferTemplate> = new Map();

  constructor() {
    this.registerDefaults();
  }

  registerTemplate(template: OfferTemplate): void {
    this.templates.set(template.id, template);
  }

  getTemplate(id: string): OfferTemplate | undefined {
    return this.templates.get(id);
  }

  getTemplatesByCategory(category: string): OfferTemplate[] {
    return Array.from(this.templates.values()).filter(
      (t) => t.category === category,
    );
  }

  getTemplatesByIndustry(industry: string): OfferTemplate[] {
    return Array.from(this.templates.values()).filter(
      (t) => !t.industry || t.industry === industry,
    );
  }

  private registerDefaults(): void {
    // Website Development Template
    this.registerTemplate({
      id: 'website-dev',
      name: 'Website Development',
      category: 'web',
      config: {
        deliverables: [
          {
            name: 'Custom Website Design',
            description: 'Professional, responsive website design tailored to your brand',
            timeline: '1 week',
          },
          {
            name: 'Frontend Development',
            description: 'Clean, optimized code with modern frameworks',
            timeline: '1 week',
          },
          {
            name: 'Content Integration',
            description: 'Integration of all provided content and assets',
            timeline: '3 days',
          },
          {
            name: 'SEO Optimization',
            description: 'Basic SEO setup and meta tags',
            timeline: '2 days',
          },
          {
            name: 'Testing & Launch',
            description: 'Cross-browser testing and deployment',
            timeline: '2 days',
          },
        ],
        pricingModel: 'FIXED',
        baseMultiplier: 1.0,
        timelineMultiplier: 1.5,
        customizationPoints: ['pages', 'features', 'content'],
      },
    });

    // SaaS Application Template
    this.registerTemplate({
      id: 'saas-app',
      name: 'SaaS Application',
      category: 'web',
      industry: 'technology',
      config: {
        deliverables: [
          {
            name: 'UI/UX Design',
            description: 'Complete design system and UI mockups',
            timeline: '2 weeks',
          },
          {
            name: 'Backend API',
            description: 'RESTful API with authentication and database',
            timeline: '2 weeks',
          },
          {
            name: 'Frontend Application',
            description: 'Responsive web application with real-time features',
            timeline: '2 weeks',
          },
          {
            name: 'Payment Integration',
            description: 'Stripe integration with subscription billing',
            timeline: '1 week',
          },
          {
            name: 'Admin Dashboard',
            description: 'Analytics and user management interface',
            timeline: '1 week',
          },
          {
            name: 'Deployment & DevOps',
            description: 'CI/CD pipeline and cloud deployment',
            timeline: '3 days',
          },
        ],
        pricingModel: 'FIXED',
        baseMultiplier: 2.5,
        timelineMultiplier: 3,
        customizationPoints: ['features', 'integrations', 'scale'],
      },
    });

    // AI Agent Template
    this.registerTemplate({
      id: 'ai-agent',
      name: 'AI Agent Development',
      category: 'ai',
      config: {
        deliverables: [
          {
            name: 'Agent Architecture',
            description: 'System design and capability planning',
            timeline: '3 days',
          },
          {
            name: 'Core Agent Logic',
            description: 'AI agent with tool use and memory',
            timeline: '1 week',
          },
          {
            name: 'Integration Layer',
            description: 'API integrations and data sources',
            timeline: '1 week',
          },
          {
            name: 'Testing & Optimization',
            description: 'Prompt optimization and reliability testing',
            timeline: '3 days',
          },
          {
            name: 'Deployment',
            description: 'Production deployment and monitoring',
            timeline: '2 days',
          },
        ],
        pricingModel: 'FIXED',
        baseMultiplier: 2.0,
        timelineMultiplier: 1.5,
        customizationPoints: ['capabilities', 'integrations', 'model'],
      },
    });

    // Chrome Extension Template
    this.registerTemplate({
      id: 'chrome-extension',
      name: 'Chrome Extension',
      category: 'browser',
      config: {
        deliverables: [
          {
            name: 'Extension Design',
            description: 'UI design and user flow',
            timeline: '2 days',
          },
          {
            name: 'Core Functionality',
            description: 'Main extension features',
            timeline: '1 week',
          },
          {
            name: 'Chrome Web Store Listing',
            description: 'Store assets and submission',
            timeline: '2 days',
          },
        ],
        pricingModel: 'FIXED',
        baseMultiplier: 0.8,
        timelineMultiplier: 1,
        customizationPoints: ['features', 'permissions'],
      },
    });

    // Discord Bot Template
    this.registerTemplate({
      id: 'discord-bot',
      name: 'Discord Bot',
      category: 'bot',
      config: {
        deliverables: [
          {
            name: 'Bot Design',
            description: 'Command structure and permissions',
            timeline: '2 days',
          },
          {
            name: 'Core Bot Logic',
            description: 'Commands and event handling',
            timeline: '1 week',
          },
          {
            name: 'Dashboard',
            description: 'Web-based configuration panel',
            timeline: '3 days',
          },
          {
            name: 'Deployment',
            description: '24/7 hosting setup',
            timeline: '1 day',
          },
        ],
        pricingModel: 'FIXED',
        baseMultiplier: 0.6,
        timelineMultiplier: 1,
        customizationPoints: ['commands', 'features', 'servers'],
      },
    });

    // Content Creation Template
    this.registerTemplate({
      id: 'content-creation',
      name: 'Content Creation Package',
      category: 'content',
      config: {
        deliverables: [
          {
            name: 'Content Strategy',
            description: 'Topic research and content calendar',
            timeline: '2 days',
          },
          {
            name: 'Blog Posts (5)',
            description: 'SEO-optimized blog articles',
            timeline: '1 week',
          },
          {
            name: 'Social Media Content',
            description: '15 social media posts with graphics',
            timeline: '3 days',
          },
          {
            name: 'Email Sequence',
            description: '5-email nurture sequence',
            timeline: '2 days',
          },
        ],
        pricingModel: 'FIXED',
        baseMultiplier: 0.7,
        timelineMultiplier: 1.5,
        customizationPoints: ['topics', 'tone', 'volume'],
      },
    });
  }
}
