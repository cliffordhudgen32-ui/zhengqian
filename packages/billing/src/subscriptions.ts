import Stripe from 'stripe';
import { prisma, SubscriptionStatus, Plan } from '@autocash/database';
import { logger } from '@autocash/core';
import { BillingConfig } from './types';

export class SubscriptionManager {
  private stripe: Stripe;
  private config: BillingConfig;

  constructor(config: BillingConfig, stripe: Stripe) {
    this.config = config;
    this.stripe = stripe;
  }

  async createSubscription(priceId: string): Promise<string> {
    // Get or create Stripe customer
    let customerId = this.config.stripeCustomerId;
    if (!customerId) {
      const customer = await this.stripe.customers.create({
        metadata: { tenantId: this.config.tenantId },
      });
      customerId = customer.id;

      await prisma.tenant.update({
        where: { id: this.config.tenantId },
        data: { stripeCustomerId: customerId },
      });
    }

    // Create Stripe subscription
    const subscription = await this.stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
    });

    // Save to database
    const price = await this.stripe.prices.retrieve(priceId);
    const product = await this.stripe.products.retrieve(price.product as string);

    await prisma.subscription.create({
      data: {
        tenantId: this.config.tenantId,
        clientId: this.config.tenantId,
        productId: product.id,
        stripeSubscriptionId: subscription.id,
        status: 'ACTIVE',
        price: price.unit_amount || 0,
        currency: price.currency,
        interval: price.recurring?.interval === 'year' ? 'YEARLY' : 'MONTHLY',
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
    });

    // Update tenant plan
    const plan = this.mapPriceToPlan(price.unit_amount || 0);
    await prisma.tenant.update({
      where: { id: this.config.tenantId },
      data: { plan },
    });

    logger.info('Subscription created', { subscriptionId: subscription.id });
    return subscription.id;
  }

  async cancelSubscription(): Promise<void> {
    const subscription = await this.getActiveSubscription();
    if (!subscription?.stripeSubscriptionId) {
      throw new Error('No active subscription found');
    }

    await this.stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });

    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { cancelAt: subscription.currentPeriodEnd },
    });

    logger.info('Subscription cancellation scheduled', {
      subscriptionId: subscription.stripeSubscriptionId,
      cancelAt: subscription.currentPeriodEnd,
    });
  }

  async updateSubscription(newPriceId: string): Promise<void> {
    const subscription = await this.getActiveSubscription();
    if (!subscription?.stripeSubscriptionId) {
      throw new Error('No active subscription found');
    }

    const stripeSubscription = await this.stripe.subscriptions.retrieve(
      subscription.stripeSubscriptionId
    );

    await this.stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      items: [
        {
          id: stripeSubscription.items.data[0].id,
          price: newPriceId,
        },
      ],
      proration_behavior: 'create_prorations',
    });

    // Update database
    const price = await this.stripe.prices.retrieve(newPriceId);
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        price: price.unit_amount || 0,
        currency: price.currency,
        interval: price.recurring?.interval === 'year' ? 'YEARLY' : 'MONTHLY',
      },
    });

    // Update tenant plan
    const plan = this.mapPriceToPlan(price.unit_amount || 0);
    await prisma.tenant.update({
      where: { id: this.config.tenantId },
      data: { plan },
    });

    logger.info('Subscription updated', {
      subscriptionId: subscription.stripeSubscriptionId,
      newPriceId,
    });
  }

  async getSubscription(): Promise<any> {
    return this.getActiveSubscription();
  }

  async getUpcomingInvoice(): Promise<Stripe.Invoice | null> {
    const subscription = await this.getActiveSubscription();
    if (!subscription?.stripeSubscriptionId) return null;

    try {
      const invoice = await this.stripe.invoices.retrieveUpcoming({
        subscription: subscription.stripeSubscriptionId,
      });
      return invoice;
    } catch (error) {
      logger.error('Failed to get upcoming invoice', { error });
      return null;
    }
  }

  private async getActiveSubscription(): Promise<any> {
    return prisma.subscription.findFirst({
      where: {
        tenantId: this.config.tenantId,
        status: 'ACTIVE',
      },
    });
  }

  private mapPriceToPlan(priceInCents: number): Plan {
    if (priceInCents >= 10000) return 'ENTERPRISE';
    if (priceInCents >= 5000) return 'PRO';
    if (priceInCents >= 2000) return 'STARTER';
    return 'FREE';
  }
}
