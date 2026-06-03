import { Plan, SubscriptionStatus, InvoiceStatus } from '@prisma/client';

export interface BillingConfig {
  tenantId: string;
  stripeCustomerId?: string;
  defaultCurrency: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  interval: 'monthly' | 'yearly';
  features: string[];
  limits: {
    credits: number;
    projects: number;
    clients: number;
    teamMembers: number;
  };
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank_account';
  last4: string;
  brand?: string;
  expiryMonth?: number;
  expiryYear?: number;
  isDefault: boolean;
}

export interface BillingStats {
  mrr: number;
  arr: number;
  totalRevenue: number;
  pendingPayments: number;
  activeSubscriptions: number;
  churnRate: number;
}
