import Stripe from 'stripe';
import { prisma, Plan, SubscriptionStatus } from '@autocash/database';
import { env } from '@autocash/config';
import { logger } from '@autocash/core';
import { SubscriptionManager } from './subscriptions';
import { InvoiceGenerator } from './invoices';
import { BillingConfig, BillingStats } from './types';

export class BillingService {
  private stripe: Stripe;
  private subscriptionManager: SubscriptionManager;
  private invoiceGenerator: InvoiceGenerator;
  private config: BillingConfig;

  constructor(config: BillingConfig) {
    this.config = config;
    this.stripe = new Stripe(env.STRIPE_SECRET_KEY || '', { apiVersion: '2023-10-16' });
    this.subscriptionManager = new SubscriptionManager(config, this.stripe);
    this.invoiceGenerator = new InvoiceGenerator(config, this.stripe);
  }

  // ============================================================================
  // Customer Management
  // ============================================================================

  async createCustomer(email: string, name: string): Promise<string> {
    const customer = await this.stripe.customers.create({
      email,
      name,
      metadata: { tenantId: this.config.tenantId },
    });

    await prisma.tenant.update({
      where: { id: this.config.tenantId },
      data: { stripeCustomerId: customer.id },
    });

    logger.info('Stripe customer created', { customerId: customer.id });
    return customer.id;
  }

  async getCustomer(): Promise<Stripe.Customer | null> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: this.config.tenantId },
      select: { stripeCustomerId: true },
    });

    if (!tenant?.stripeCustomerId) return null;

    const customer = await this.stripe.customers.retrieve(tenant.stripeCustomerId);
    return customer as Stripe.Customer;
  }

  // ============================================================================
  // Subscription Management
  // ============================================================================

  async createSubscription(priceId: string): Promise<string> {
    return this.subscriptionManager.createSubscription(priceId);
  }

  async cancelSubscription(): Promise<void> {
    return this.subscriptionManager.cancelSubscription();
  }

  async updateSubscription(priceId: string): Promise<void> {
    return this.subscriptionManager.updateSubscription(priceId);
  }

  async getSubscription(): Promise<any> {
    return this.subscriptionManager.getSubscription();
  }

  // ============================================================================
  // Invoice Management
  // ============================================================================

  async createInvoice(items: Array<{ description: string; quantity: number; unitPrice: number }>): Promise<string> {
    return this.invoiceGenerator.createInvoice(items);
  }

  async getInvoice(invoiceId: string): Promise<any> {
    return this.invoiceGenerator.getInvoice(invoiceId);
  }

  async getInvoices(): Promise<any[]> {
    return this.invoiceGenerator.getInvoices();
  }

  async payInvoice(invoiceId: string): Promise<void> {
    return this.invoiceGenerator.payInvoice(invoiceId);
  }

  // ============================================================================
  // Payment Methods
  // ============================================================================

  async addPaymentMethod(paymentMethodId: string): Promise<void> {
    const customer = await this.getCustomer();
    if (!customer) throw new Error('No customer found');

    await this.stripe.paymentMethods.attach(paymentMethodId, {
      customer: customer.id,
    });

    await this.stripe.customers.update(customer.id, {
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    logger.info('Payment method added', { paymentMethodId });
  }

  async getPaymentMethods(): Promise<any[]> {
    const customer = await this.getCustomer();
    if (!customer) return [];

    const paymentMethods = await this.stripe.paymentMethods.list({
      customer: customer.id,
      type: 'card',
    });

    return paymentMethods.data.map((pm) => ({
      id: pm.id,
      type: pm.type,
      last4: pm.card?.last4,
      brand: pm.card?.brand,
      expiryMonth: pm.card?.exp_month,
      expiryYear: pm.card?.exp_year,
      isDefault: customer.invoice_settings?.default_payment_method === pm.id,
    }));
  }

  async removePaymentMethod(paymentMethodId: string): Promise<void> {
    await this.stripe.paymentMethods.detach(paymentMethodId);
    logger.info('Payment method removed', { paymentMethodId });
  }

  // ============================================================================
  // Credits
  // ============================================================================

  async useCredits(amount: number): Promise<boolean> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: this.config.tenantId },
      select: { creditsUsed: true, creditsLimit: true },
    });

    if (!tenant) return false;

    if (tenant.creditsUsed + amount > tenant.creditsLimit) {
      return false;
    }

    await prisma.tenant.update({
      where: { id: this.config.tenantId },
      data: { creditsUsed: { increment: amount } },
    });

    return true;
  }

  async getCreditBalance(): Promise<{ used: number; limit: number; remaining: number }> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: this.config.tenantId },
      select: { creditsUsed: true, creditsLimit: true },
    });

    if (!tenant) {
      return { used: 0, limit: 0, remaining: 0 };
    }

    return {
      used: tenant.creditsUsed,
      limit: tenant.creditsLimit,
      remaining: tenant.creditsLimit - tenant.creditsUsed,
    };
  }

  // ============================================================================
  // Stats
  // ============================================================================

  async getStats(): Promise<BillingStats> {
    const [invoices, subscriptions] = await Promise.all([
      prisma.invoice.findMany({
        where: { tenantId: this.config.tenantId },
      }),
      prisma.subscription.findMany({
        where: { tenantId: this.config.tenantId },
      }),
    ]);

    const totalRevenue = invoices
      .filter((inv) => inv.status === 'PAID')
      .reduce((sum, inv) => sum + Number(inv.total), 0);

    const pendingPayments = invoices
      .filter((inv) => inv.status === 'SENT' || inv.status === 'VIEWED')
      .reduce((sum, inv) => sum + Number(inv.total), 0);

    const activeSubscriptions = subscriptions.filter(
      (sub) => sub.status === 'ACTIVE'
    ).length;

    // Calculate MRR
    const mrr = subscriptions
      .filter((sub) => sub.status === 'ACTIVE')
      .reduce((sum, sub) => {
        const price = Number(sub.price);
        return sub.interval === 'YEARLY' ? sum + price / 12 : sum + price;
      }, 0);

    return {
      mrr,
      arr: mrr * 12,
      totalRevenue,
      pendingPayments,
      activeSubscriptions,
      churnRate: 0, // Would need historical data
    };
  }

  // ============================================================================
  // Webhook Handling
  // ============================================================================

  async handleWebhook(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdate(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.payment_succeeded':
        await this.handlePaymentSuccess(event.data.object as Stripe.Invoice);
        break;

      case 'invoice.payment_failed':
        await this.handlePaymentFailure(event.data.object as Stripe.Invoice);
        break;
    }
  }

  private async handleSubscriptionUpdate(subscription: Stripe.Subscription): Promise<void> {
    const tenant = await prisma.tenant.findFirst({
      where: { stripeCustomerId: subscription.customer as string },
    });

    if (!tenant) return;

    const status = this.mapSubscriptionStatus(subscription.status);

    await prisma.subscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      update: { status },
      create: {
        tenantId: tenant.id,
        clientId: tenant.id, // Using tenant as client for simplicity
        productId: subscription.items.data[0]?.price?.id || '',
        stripeSubscriptionId: subscription.id,
        status,
        price: subscription.items.data[0]?.price?.unit_amount || 0,
        currency: subscription.items.data[0]?.price?.currency || 'usd',
        interval: subscription.items.data[0]?.plan?.interval === 'year' ? 'YEARLY' : 'MONTHLY',
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
    });

    // Update tenant plan
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { plan: this.mapPlan(subscription) },
    });

    logger.info('Subscription updated', { tenantId: tenant.id, status });
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    await prisma.subscription.update({
      where: { stripeSubscriptionId: subscription.id },
      data: { status: 'CANCELED' },
    });

    logger.info('Subscription canceled', { subscriptionId: subscription.id });
  }

  private async handlePaymentSuccess(invoice: Stripe.Invoice): Promise<void> {
    await prisma.invoice.updateMany({
      where: { stripeInvoiceId: invoice.id },
      data: { status: 'PAID', paidAt: new Date() },
    });

    logger.info('Payment succeeded', { invoiceId: invoice.id });
  }

  private async handlePaymentFailure(invoice: Stripe.Invoice): Promise<void> {
    await prisma.invoice.updateMany({
      where: { stripeInvoiceId: invoice.id },
      data: { status: 'OVERDUE' },
    });

    logger.warn('Payment failed', { invoiceId: invoice.id });
  }

  private mapSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
    switch (status) {
      case 'active': return 'ACTIVE';
      case 'past_due': return 'PAST_DUE';
      case 'canceled': return 'CANCELED';
      case 'trialing': return 'TRIALING';
      case 'incomplete': return 'INCOMPLETE';
      default: return 'ACTIVE';
    }
  }

  private mapPlan(subscription: Stripe.Subscription): Plan {
    // Map based on price or metadata
    const price = subscription.items.data[0]?.price?.unit_amount || 0;
    if (price >= 10000) return 'ENTERPRISE';
    if (price >= 5000) return 'PRO';
    if (price >= 2000) return 'STARTER';
    return 'FREE';
  }
}
