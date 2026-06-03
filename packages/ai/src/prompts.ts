import { PromptTemplate } from './types';

export class AIPromptBuilder {
  private templates: Map<string, PromptTemplate> = new Map();

  constructor() {
    this.registerDefaults();
  }

  registerTemplate(template: PromptTemplate): void {
    this.templates.set(template.name, template);
  }

  getTemplate(name: string): PromptTemplate | undefined {
    return this.templates.get(name);
  }

  build(
    templateName: string,
    variables: Record<string, string>,
  ): { system: string; user: string } {
    const template = this.templates.get(templateName);
    if (!template) {
      throw new Error(`Template ${templateName} not found`);
    }

    let system = template.systemPrompt;
    let user = template.userPrompt;

    // Replace variables in both prompts
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{${key}\\}`, 'g');
      system = system.replace(regex, value);
      user = user.replace(regex, value);
    }

    return { system, user };
  }

  private registerDefaults(): void {
    // Demand Analysis
    this.registerTemplate({
      name: 'demand-analysis',
      description: 'Analyze a discovered demand/opportunity',
      systemPrompt: `You are an expert business analyst specializing in identifying high-value opportunities.
Your task is to analyze the given demand and provide comprehensive insights.

Output a JSON object with:
- score: Business value score (0-100)
- urgency: LOW, MEDIUM, HIGH, CRITICAL
- category: Industry or service category
- estimatedBudget: { min, max, currency }
- recommendations: Array of actionable recommendations
- risks: Array of potential risks
- fitScore: How well this fits our services (0-100)
- summary: Brief executive summary`,
      userPrompt: `Analyze this demand:

Title: {title}
Description: {description}
Source: {source}
Context: {context}`,
      variables: ['title', 'description', 'source', 'context'],
    });

    // Offer Generation
    this.registerTemplate({
      name: 'offer-generation',
      description: 'Generate a service offer/proposal',
      systemPrompt: `You are an expert sales consultant creating compelling service proposals.
Create a detailed, professional offer that addresses the client's needs.

Output a JSON object with:
- title: Compelling offer title
- description: Executive summary
- deliverables: Array of { name, description, timeline }
- pricing: { base, discount, final, currency, model }
- timeline: Overall project timeline
- valueProps: Key value propositions
- risks: Mitigation strategies
- nextSteps: Clear call to action`,
      userPrompt: `Create an offer for this opportunity:

Opportunity: {opportunity}
Client Context: {clientContext}
Budget Range: {budgetRange}
Requirements: {requirements}`,
      variables: ['opportunity', 'clientContext', 'budgetRange', 'requirements'],
    });

    // Content Creation
    this.registerTemplate({
      name: 'content-creation',
      description: 'Create marketing content',
      systemPrompt: `You are an expert content marketer creating high-converting content.
Focus on clarity, persuasion, and value delivery.

Output a JSON object with:
- title: Catchy, SEO-optimized title
- content: Main content in markdown
- excerpt: Brief summary
- keywords: Array of SEO keywords
- cta: Call to action
- metadata: { readability, sentiment, wordCount }`,
      userPrompt: `Create {contentType} content:

Topic: {topic}
Target Audience: {audience}
Tone: {tone}
Keywords: {keywords}
Length: {length}`,
      variables: ['contentType', 'topic', 'audience', 'tone', 'keywords', 'length'],
    });

    // Client Communication
    this.registerTemplate({
      name: 'client-communication',
      description: 'Generate client communication',
      systemPrompt: `You are a professional client relations expert.
Craft personalized, empathetic, and effective communications.

Output a JSON object with:
- subject: Email/message subject
- content: Main message content
- tone: Professional, friendly, urgent, etc.
- nextSteps: Suggested follow-up actions
- alternatives: Alternative response options`,
      userPrompt: `Generate communication for:

Client: {clientName}
Situation: {situation}
Channel: {channel}
History: {history}
Goal: {goal}`,
      variables: ['clientName', 'situation', 'channel', 'history', 'goal'],
    });

    // Proposal Writing
    this.registerTemplate({
      name: 'proposal-writing',
      description: 'Write a detailed project proposal',
      systemPrompt: `You are an expert proposal writer creating winning business proposals.
Focus on value, credibility, and clear outcomes.

Output a JSON object with:
- executiveSummary: Brief overview
- objectives: Array of project objectives
- scope: Detailed project scope
- methodology: Approach and methodology
- timeline: Project phases and timeline
- team: Team structure
- budget: Detailed budget breakdown
- risks: Risk assessment and mitigation
- successMetrics: How success will be measured`,
      userPrompt: `Write a proposal for:

Project: {projectName}
Client: {clientName}
Requirements: {requirements}
Budget: {budget}
Timeline: {timeline}`,
      variables: ['projectName', 'clientName', 'requirements', 'budget', 'timeline'],
    });

    // SEO Content
    this.registerTemplate({
      name: 'seo-content',
      description: 'Create SEO-optimized content',
      systemPrompt: `You are an SEO expert creating content that ranks.
Focus on keyword optimization, structure, and user intent.

Output a JSON object with:
- title: SEO-optimized title (with primary keyword)
- metaDescription: Meta description (155 chars)
- headings: Structured headings (H1, H2, H3)
- content: Full content in markdown
- keywords: Primary and secondary keywords
- internalLinks: Suggested internal link topics
- externalLinks: Authoritative external sources`,
      userPrompt: `Create SEO content for:

Topic: {topic}
Primary Keyword: {primaryKeyword}
Secondary Keywords: {secondaryKeywords}
Target Audience: {audience}
Content Type: {contentType}
Word Count: {wordCount}`,
      variables: ['topic', 'primaryKeyword', 'secondaryKeywords', 'audience', 'contentType', 'wordCount'],
    });
  }
}
