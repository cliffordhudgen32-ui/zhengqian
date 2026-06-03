import { v4 as uuid } from 'uuid';
import Stripe from 'stripe';
import { prisma, InvoiceStatus } from '@autocash/database';
import { logger } from '@autocash/core';
import { BillingConfig, InvoiceItem } from './types';

export class InvoiceGenerator {
  private stripe: Stripe;
  private config: BillingConfig;

  constructor(config: BillingConfig, stripe: Stripe) {
    this.config = config;
    this.stripe = stripe;
  }

  async createInvoice(items: InvoiceItem[]): Promise<string> {
    // Calculate totals
    const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
    const tax = subtotal * 0.1; // 10% tax (simplified)
    const total = subtotal + tax;

    // Generate invoice number
    const invoiceCount = await prisma.invoice.count({
      where: { tenantId: this.config.tenantId },
    });
    const invoiceNumber = `INV-${String(invoiceCount + 1).padStart(4, '0')}`;

    // Create in database
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: this.config.tenantId,
        clientId: this.config.tenantId, // Using tenant as client
        invoiceNumber,
        status: InvoiceStatus.DRAFT,
        subtotal,
        tax,
        total,
        currency: this.config.defaultCurrency,
        items: items as any,
      },
    });

    logger.info('Invoice created', { invoiceId: invoice.id, invoiceNumber });
    return invoice.id;
  }

  async getInvoice(invoiceId: string): Promise<any> {
    return prisma.invoice.findUnique({
      where: { id: invoiceId },
    });
  }

  async getInvoices(): Promise<any[]> {
    return prisma.invoice.findMany({
      where: { tenantId: this.config.tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async sendInvoice(invoiceId: string): Promise<void> {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) throw new Error('Invoice not found');

    // Create Stripe invoice if customer exists
    const tenant = await prisma.tenant.findUnique({
      where: { id: this.config.tenantId },
      select: { stripeCustomerId: true },
    });

    if (tenant?.stripeCustomerId) {
      const stripeInvoice = await this.stripe.invoices.create({
        customer: tenant.stripeCustomerId,
        collection_method: 'send_invoice',
        days_until_due: 30,
        metadata: { invoiceId, invoiceNumber: invoice.invoiceNumber },
      });

      // Add line items
      const items = invoice.items as any[];
      for (const item of items) {
        await this.stripe.invoiceItems.create({
          customer: tenant.stripeCustomerId,
          invoice: stripeInvoice.id,
          amount: Math.round(item.amount * 100), // Convert to cents
          currency: invoice.currency.toLowerCase(),
          description: item.description,
        });
      }

      // Finalize and send
      await this.stripe.invoices.finalizeInvoice(stripeInvoice.id);
      await this.stripe.invoices.sendInvoice(stripeInvoice.id);

      await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status: InvoiceStatus.SENT,
          stripeInvoiceId: stripeInvoice.id,
          paymentLink: stripeInvoice.hosted_invoice_url,
        },
      });
    } else {
      // No Stripe customer, just mark as sent
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { status: InvoiceStatus.SENT },
      });
    }

    logger.info('Invoice sent', { invoiceId });
  }

  async payInvoice(invoiceId: string): Promise<void> {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) throw new Error('Invoice not found');

    if (invoice.stripeInvoiceId) {
      // Pay via Stripe
      const tenant = await prisma.tenant.findUnique({
        where: { id: this.config.tenantId },
        select: { stripeCustomerId: true },
      });

      if (tenant?.stripeCustomerId) {
        const paymentMethods = await this.stripe.paymentMethods.list({
          customer: tenant.stripeCustomerId,
          type: 'card',
        });

        if (paymentMethods.data.length > 0) {
          await this.stripe.invoices.pay(invoice.stripeInvoiceId, {
            payment_method: paymentMethods.data[0].id,
          });
        }
      }
    }

    // Update database
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: InvoiceStatus.PAID,
        paidAt: new Date(),
      },
    });

    // Update tenant credits
    await prisma.tenant.update({
      where: { id: this.config.tenantId },
      data: {
        creditsUsed: { decrement: Number(invoice.total) },
      },
    });

    logger.info('Invoice paid', { invoiceId });
  }

  async getInvoiceStats(): Promise<{
    total: number;
    paid: number;
    pending: number;
    overdue: number;
    totalRevenue: number;
  }> {
    const [total, paid, pending, overdue, revenue] = await Promise.all([
      prisma.invoice.count({ where: { tenantId: this.config.tenantId } }),
      prisma.invoice.count({ where: { tenantId: this.config.tenantId, status: 'PAID' } }),
      prisma.invoice.count({
        where: {
          tenantId: this.config.tenantId,
          status: { in: ['SENT', 'VIEWED'] },
        },
      }),
      prisma.invoice.count({ where: { tenantId: this.config.tenantId, status: 'OVERDUE' } }),
      prisma.invoice.aggregate({
        where: { tenantId: this.config.tenantId, status: 'PAID' },
        _sum: { total: true },
      }),
    ]);

    return {
      total,
      paid,
      pending,
      overdue,
      totalRevenue: Number(revenue._sum.total) || 0,
    };
  }
}
