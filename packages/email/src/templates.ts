import { EmailTemplate } from './types';

export class EmailTemplates {
  private templates: Map<string, EmailTemplate> = new Map();

  constructor() {
    this.registerDefaults();
  }

  getTemplate(name: string): EmailTemplate | undefined {
    return this.templates.get(name);
  }

  render(templateName: string, variables: Record<string, string>): { subject: string; html: string } {
    const template = this.templates.get(templateName);
    if (!template) {
      throw new Error(`Template ${templateName} not found`);
    }

    let subject = template.subject;
    let html = template.html;

    for (const [key, value] of Object.entries(variables)) {
      subject = subject.replace(new RegExp(`{{${key}}}`, 'g'), value);
      html = html.replace(new RegExp(`{{${key}}}`, 'g'), value);
    }

    return { subject, html };
  }

  private registerDefaults(): void {
    this.templates.set('welcome', {
      name: 'welcome',
      subject: 'Welcome to AutoCash OS, {{name}}!',
      html: `
        <h1>Welcome to AutoCash OS, {{name}}!</h1>
        <p>We're excited to have you on board.</p>
        <p>Get started by exploring the dashboard.</p>
      `,
    });

    this.templates.set('invoice', {
      name: 'invoice',
      subject: 'Invoice {{invoiceNumber}} - ${{amount}}',
      html: `
        <h1>Invoice {{invoiceNumber}}</h1>
        <p><strong>Amount Due:</strong> ${{amount}}</p>
        <p><a href="{{paymentLink}}">Pay Now</a></p>
      `,
    });

    this.templates.set('project-update', {
      name: 'project-update',
      subject: 'Project Update: {{projectName}}',
      html: `
        <h1>Project Update</h1>
        <p><strong>Project:</strong> {{projectName}}</p>
        <p><strong>Status:</strong> {{status}}</p>
        <p><strong>Progress:</strong> {{progress}}%</p>
      `,
    });

    this.templates.set('password-reset', {
      name: 'password-reset',
      subject: 'Password Reset Request',
      html: `
        <h1>Password Reset Request</h1>
        <p><a href="{{resetLink}}">Click here to reset your password</a></p>
        <p>This link expires in 24 hours.</p>
      `,
    });
  }
}
