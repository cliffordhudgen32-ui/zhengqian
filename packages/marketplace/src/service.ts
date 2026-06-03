import { prisma, ProductStatus, ProductType } from '@autocash/database';
import { logger } from '@autocash/core';
import { Product } from './types';

export class MarketplaceService {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  // ============================================================================
  // Product Management
  // ============================================================================

  async createProduct(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const product = await prisma.product.create({
      data: {
        tenantId: this.tenantId,
        name: data.name,
        description: data.description,
        type: data.type.toUpperCase() as ProductType,
        basePrice: data.price,
        currency: data.currency,
        pricingModel: data.interval ? 'SUBSCRIPTION' : 'FIXED',
        interval: data.interval === 'monthly' ? 'MONTHLY' : data.interval === 'yearly' ? 'YEARLY' : null,
        status: data.status.toUpperCase() as ProductStatus,
        features: data.features,
        isPublic: data.status === 'published',
      },
    });

    logger.info('Product created', { productId: product.id, name: data.name });
    return product.id;
  }

  async updateProduct(productId: string, data: Partial<Product>): Promise<void> {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.description) updateData.description = data.description;
    if (data.price !== undefined) updateData.basePrice = data.price;
    if (data.status) updateData.status = data.status.toUpperCase();
    if (data.features) updateData.features = data.features;

    await prisma.product.update({
      where: { id: productId },
      data: updateData,
    });
  }

  async deleteProduct(productId: string): Promise<void> {
    await prisma.product.delete({ where: { id: productId } });
  }

  async getProduct(productId: string): Promise<any> {
    return prisma.product.findUnique({ where: { id: productId } });
  }

  async listProducts(filters?: {
    type?: string;
    status?: string;
    category?: string;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    const where: any = { tenantId: this.tenantId };
    if (filters?.type) where.type = filters.type.toUpperCase();
    if (filters?.status) where.status = filters.status.toUpperCase();

    return prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 50,
      skip: filters?.offset || 0,
    });
  }

  // ============================================================================
  // Public Marketplace
  // ============================================================================

  async getPublicProducts(filters?: {
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    const where: any = { isPublic: true, status: 'ACTIVE' };

    if (filters?.category) where.category = filters.category;
    if (filters?.minPrice) where.basePrice = { gte: filters.minPrice };
    if (filters?.maxPrice) where.basePrice = { ...where.basePrice, lte: filters.maxPrice };

    return prisma.product.findMany({
      where,
      include: {
        tenant: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 20,
      skip: filters?.offset || 0,
    });
  }

  async getProductStats(): Promise<{
    totalProducts: number;
    activeProducts: number;
    totalSubscriptions: number;
    revenue: number;
  }> {
    const [total, active, subscriptions, revenue] = await Promise.all([
      prisma.product.count({ where: { tenantId: this.tenantId } }),
      prisma.product.count({ where: { tenantId: this.tenantId, status: 'ACTIVE' } }),
      prisma.subscription.count({ where: { tenantId: this.tenantId, status: 'ACTIVE' } }),
      prisma.subscription.aggregate({
        where: { tenantId: this.tenantId, status: 'ACTIVE' },
        _sum: { price: true },
      }),
    ]);

    return {
      totalProducts: total,
      activeProducts: active,
      totalSubscriptions: subscriptions,
      revenue: Number(revenue._sum.price) || 0,
    };
  }
}
