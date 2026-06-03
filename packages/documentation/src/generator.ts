import { DocSection, DocPage } from './types';
import { logger } from '@autocash/core';

export class DocGenerator {
  private sections: DocSection[] = [];

  constructor() {
    this.registerDefaults();
  }

  // ============================================================================
  // Section Management
  // ============================================================================

  addSection(section: DocSection): void {
    this.sections.push(section);
    this.sections.sort((a, b) => a.order - b.order);
  }

  getSection(id: string): DocSection | undefined {
    return this.sections.find((s) => s.id === id);
  }

  listSections(): DocSection[] {
    return this.sections;
  }

  // ============================================================================
  // Page Generation
  // ============================================================================

  generatePage(sectionId: string, pageId: string): string {
    const section = this.getSection(sectionId);
    if (!section) throw new Error(`Section ${sectionId} not found`);

    const page = section.pages.find((p) => p.id === pageId);
    if (!page) throw new Error(`Page ${pageId} not found`);

    return this.renderPage(page);
  }

  generateAllPages(): Record<string, string> {
    const pages: Record<string, string> = {};

    for (const section of this.sections) {
      for (const page of section.pages) {
        const key = `${section.id}/${page.slug}`;
        pages[key] = this.renderPage(page);
      }
    }

    return pages;
  }

  private renderPage(page: DocPage): string {
    return `# ${page.title}

${page.content}

---
*Last updated: ${new Date().toISOString()}*
`;
  }

  // ============================================================================
  // Default Documentation
  // ============================================================================

  private registerDefaults(): void {
    // Getting Started
    this.addSection({
      id: 'getting-started',
      title: 'Getting Started',
      description: 'Learn how to get started with AutoCash OS',
      order: 1,
      pages: [
        {
          id: 'introduction',
          title: 'Introduction',
          slug: 'introduction',
          order: 1,
          content: `
## What is AutoCash OS?

AutoCash OS is an AI-powered business automation platform that helps you:

- **Discover Opportunities** - Automatically find high-value business opportunities
- **Generate Proposals** - Create compelling offers with AI
- **Manage Clients** - Handle client relationships with AI assistance
- **Deliver Projects** - Automate project delivery workflows
- **Accept Payments** - Integrated billing with Stripe

## Key Features

- Multi-tenant SaaS architecture
- AI-powered automation
- Real-time notifications
- Comprehensive analytics
- Enterprise-grade security
`,
        },
        {
          id: 'installation',
          title: 'Installation',
          slug: 'installation',
          order: 2,
          content: `
## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 7+

## Quick Start

\`\`\`bash
# Clone the repository
git clone https://github.com/autocash/autocash-os.git
cd autocash-os

# Install dependencies
npm install

# Setup environment
cp .env.example .env

# Setup database
npm run db:generate
npm run db:migrate

# Start development
npm run dev
\`\`\`

## Docker Setup

\`\`\`bash
docker-compose up -d
\`\`\`
`,
        },
        {
          id: 'configuration',
          title: 'Configuration',
          slug: 'configuration',
          order: 3,
          content: `
## Environment Variables

### Required

| Variable | Description |
|----------|-------------|
| DATABASE_URL | PostgreSQL connection URL |
| REDIS_URL | Redis connection URL |
| JWT_SECRET | Secret for JWT signing |
| API_URL | Public API URL |
| FRONTEND_URL | Frontend URL |

### AI Providers

| Variable | Description |
|----------|-------------|
| ANTHROPIC_API_KEY | Claude API key |
| OPENAI_API_KEY | OpenAI API key |

### Payments

| Variable | Description |
|----------|-------------|
| STRIPE_SECRET_KEY | Stripe secret key |
| STRIPE_WEBHOOK_SECRET | Stripe webhook secret |
`,
        },
      ],
    });

    // API Reference
    this.addSection({
      id: 'api-reference',
      title: 'API Reference',
      description: 'Complete API documentation',
      order: 2,
      pages: [
        {
          id: 'authentication',
          title: 'Authentication',
          slug: 'authentication',
          order: 1,
          content: `
## Register

\`\`\`
POST /api/v1/auth/register
\`\`\`

**Request Body:**
\`\`\`json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe",
  "tenantName": "My Company"
}
\`\`\`

## Login

\`\`\`
POST /api/v1/auth/login
\`\`\`

**Request Body:**
\`\`\`json
{
  "email": "user@example.com",
  "password": "password123"
}
\`\`\`
`,
        },
        {
          id: 'demands',
          title: 'Demands',
          slug: 'demands',
          order: 2,
          content: `
## List Demands

\`\`\`
GET /api/v1/demands
\`\`\`

## Scan for Demands

\`\`\`
POST /api/v1/demands/scan
\`\`\`

**Request Body:**
\`\`\`json
{
  "sources": ["REDDIT", "TWITTER"],
  "keywords": ["web development"]
}
\`\`\`
`,
        },
      ],
    });

    // Guides
    this.addSection({
      id: 'guides',
      title: 'Guides',
      description: 'Step-by-step guides',
      order: 3,
      pages: [
        {
          id: 'first-automation',
          title: 'Creating Your First Automation',
          slug: 'first-automation',
          order: 1,
          content: `
## Step 1: Define a Trigger

Choose when your automation should run:
- Schedule (cron)
- Webhook
- Event

## Step 2: Add Actions

Define what should happen:
- Send email
- Run AI agent
- Update database
- Send notification

## Step 3: Test and Deploy

Test your automation and deploy it to production.
`,
        },
      ],
    });
  }

  // ============================================================================
  // Export
  // ============================================================================

  toJSON(): string {
    return JSON.stringify(this.sections, null, 2);
  }

  generateIndex(): string {
    let index = '# AutoCash OS Documentation\n\n';

    for (const section of this.sections) {
      index += `## ${section.title}\n\n`;
      index += `${section.description}\n\n`;

      for (const page of section.pages) {
        index += `- [${page.title}](/${section.id}/${page.slug})\n`;
      }

      index += '\n';
    }

    return index;
  }
}

export const docGenerator = new DocGenerator();
export default docGenerator;
