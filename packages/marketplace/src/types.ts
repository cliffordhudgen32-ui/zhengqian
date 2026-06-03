export interface Product {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  type: 'service' | 'template' | 'agent' | 'integration';
  price: number;
  currency: string;
  interval?: 'one_time' | 'monthly' | 'yearly';
  features: string[];
  category: string;
  tags: string[];
  status: 'draft' | 'published' | 'archived';
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  content: Record<string, unknown>;
  preview?: string;
  downloads: number;
  rating: number;
  author: string;
  tags: string[];
  price: number;
  isPublished: boolean;
}

export interface AgentListing {
  id: string;
  name: string;
  description: string;
  role: string;
  capabilities: string[];
  pricing: {
    model: 'free' | 'per_use' | 'subscription';
    amount?: number;
  };
  rating: number;
  usageCount: number;
  author: string;
  status: 'draft' | 'published' | 'archived';
}
