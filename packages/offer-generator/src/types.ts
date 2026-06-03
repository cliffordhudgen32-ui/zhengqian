export interface GeneratedOffer {
  title: string;
  description: string;
  deliverables: Deliverable[];
  pricing: Pricing;
  timeline: string;
  valueProps: string[];
  risks: Risk[];
  nextSteps: string[];
  variant?: string;
}

export interface Deliverable {
  name: string;
  description: string;
  timeline: string;
  dependencies?: string[];
}

export interface Pricing {
  base: number;
  discount: number;
  final: number;
  currency: string;
  model: 'FIXED' | 'HOURLY' | 'SUBSCRIPTION' | 'USAGE_BASED';
  breakdown?: PriceBreakdown[];
}

export interface PriceBreakdown {
  item: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Risk {
  description: string;
  impact: 'LOW' | 'MEDIUM' | 'HIGH';
  mitigation: string;
}

export interface OfferTemplate {
  id: string;
  name: string;
  category: string;
  industry?: string;
  config: OfferTemplateConfig;
}

export interface OfferTemplateConfig {
  deliverables: Deliverable[];
  pricingModel: string;
  baseMultiplier: number;
  timelineMultiplier: number;
  customizationPoints: string[];
}

export interface ProposalConfig {
  projectName: string;
  clientName: string;
  requirements: string;
  budget?: {
    min: number;
    max: number;
    currency: string;
  };
  timeline?: string;
  style: 'professional' | 'casual' | 'technical' | 'executive';
  tone: 'confident' | 'collaborative' | 'consultative';
}
