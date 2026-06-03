import { AgentOrchestrator } from '@autocash/ai';
import { logger } from '@autocash/core';
import { GeneratedOffer, ProposalConfig } from './types';

export class ProposalBuilder {
  private orchestrator: AgentOrchestrator;

  constructor() {
    this.orchestrator = new AgentOrchestrator();
  }

  async buildProposal(config: ProposalConfig): Promise<{
    executiveSummary: string;
    scope: string;
    methodology: string;
    timeline: string;
    budget: string;
    team: string;
    risks: string;
    successMetrics: string;
  }> {
    logger.info('Building proposal', { projectName: config.projectName });

    const result = await this.orchestrator.executeTask('offer-generator', {
      id: `proposal-${Date.now()}`,
      type: 'write-proposal',
      input: {
        projectName: config.projectName,
        clientName: config.clientName,
        requirements: config.requirements,
        budget: config.budget ? `$${config.budget.min} - $${config.budget.max}` : 'Flexible',
        timeline: config.timeline || 'To be determined',
        style: config.style,
        tone: config.tone,
      },
    });

    if (result.status === 'error') {
      throw new Error(`Failed to build proposal: ${result.error}`);
    }

    return result.output as any;
  }

  async generateLandingPage(offer: GeneratedOffer): Promise<string> {
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${offer.title}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        .gradient-bg { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
        .card-shadow { box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
    </style>
</head>
<body class="bg-gray-50">
    <header class="gradient-bg text-white py-16">
        <div class="container mx-auto px-4 text-center">
            <h1 class="text-4xl font-bold mb-4">${offer.title}</h1>
            <p class="text-xl opacity-90 max-w-2xl mx-auto">${offer.description}</p>
        </div>
    </header>

    <main class="container mx-auto px-4 py-12">
        <!-- Value Propositions -->
        <section class="mb-12">
            <h2 class="text-2xl font-bold mb-6">Why Choose Us?</h2>
            <div class="grid md:grid-cols-3 gap-6">
                ${offer.valueProps.map(vp => `
                <div class="bg-white p-6 rounded-lg card-shadow">
                    <div class="text-2xl mb-2">✓</div>
                    <p class="font-medium">${vp}</p>
                </div>
                `).join('')}
            </div>
        </section>

        <!-- Deliverables -->
        <section class="mb-12">
            <h2 class="text-2xl font-bold mb-6">What You'll Get</h2>
            <div class="bg-white rounded-lg card-shadow p-6">
                <ul class="space-y-4">
                    ${offer.deliverables.map(d => `
                    <li class="flex items-start">
                        <span class="text-green-500 mr-3">•</span>
                        <div>
                            <p class="font-medium">${d.name}</p>
                            <p class="text-gray-600">${d.description}</p>
                        </div>
                    </li>
                    `).join('')}
                </ul>
            </div>
        </section>

        <!-- Pricing -->
        <section class="mb-12">
            <h2 class="text-2xl font-bold mb-6">Investment</h2>
            <div class="bg-white rounded-lg card-shadow p-6 text-center">
                ${offer.pricing.discount > 0 ? `
                <p class="text-gray-500 line-through text-xl">$${offer.pricing.base}</p>
                ` : ''}
                <p class="text-4xl font-bold text-primary">$${offer.pricing.final}</p>
                <p class="text-gray-600">${offer.pricing.model} pricing • ${offer.currency}</p>
            </div>
        </section>

        <!-- Timeline -->
        <section class="mb-12">
            <h2 class="text-2xl font-bold mb-6">Timeline</h2>
            <div class="bg-white rounded-lg card-shadow p-6">
                <p class="text-lg">${offer.timeline}</p>
            </div>
        </section>

        <!-- CTA -->
        <section class="text-center">
            <h2 class="text-2xl font-bold mb-6">Ready to Get Started?</h2>
            <div class="space-x-4">
                <a href="#" class="inline-block bg-primary text-white px-8 py-3 rounded-lg font-medium hover:opacity-90">Accept Proposal</a>
                <a href="#" class="inline-block border border-primary text-primary px-8 py-3 rounded-lg font-medium hover:bg-gray-50">Schedule Call</a>
            </div>
        </section>
    </main>

    <footer class="bg-gray-800 text-white py-8 mt-12">
        <div class="container mx-auto px-4 text-center">
            <p>Questions? Contact us anytime</p>
        </div>
    </footer>
</body>
</html>
    `;

    return html;
  }

  async generateEmailSequence(
    offer: GeneratedOffer,
    clientName: string,
  ): Promise<Array<{ subject: string; body: string; delay: number }>> {
    return [
      {
        subject: `Your Custom Proposal: ${offer.title}`,
        body: `Hi ${clientName},\n\nThank you for your interest! I've prepared a custom proposal for your project.\n\n${offer.description}\n\nKey highlights:\n${offer.valueProps.map(vp => `• ${vp}`).join('\n')}\n\nInvestment: $${offer.pricing.final}\nTimeline: ${offer.timeline}\n\nLet me know if you have any questions!\n\nBest regards`,
        delay: 0,
      },
      {
        subject: `Following up on your proposal`,
        body: `Hi ${clientName},\n\nI wanted to follow up on the proposal I sent. Have you had a chance to review it?\n\nI'm happy to answer any questions or discuss adjustments.\n\nBest regards`,
        delay: 2 * 24 * 60 * 60 * 1000, // 2 days
      },
      {
        subject: `Quick question about your project`,
        body: `Hi ${clientName},\n\nI wanted to check in and see if there's anything I can clarify about the proposal.\n\nLooking forward to hearing from you!\n\nBest regards`,
        delay: 5 * 24 * 60 * 60 * 1000, // 5 days
      },
      {
        subject: `Still interested? Special offer inside`,
        body: `Hi ${clientName},\n\nI know you're busy, so I wanted to offer a special 10% discount if you decide to move forward this week.\n\nLet me know if you'd like to proceed!\n\nBest regards`,
        delay: 7 * 24 * 60 * 60 * 1000, // 7 days
      },
    ];
  }
}
