import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '@autocash/database';
import { AuthenticationError, ConflictError, ValidationError } from '@autocash/core';
import bcrypt from 'bcryptjs';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  tenantName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function authRoutes(server: FastifyInstance): Promise<void> {
  // Register
  server.post('/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);

    // Check if user exists
    const existing = await prisma.user.findUnique({
      where: { email: body.email },
    });

    if (existing) {
      throw new ConflictError('Email already registered');
    }

    // Create tenant
    const tenant = await prisma.tenant.create({
      data: {
        name: body.tenantName,
        slug: body.tenantName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      },
    });

    // Create user
    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: body.email,
        name: body.name,
        passwordHash,
        role: 'OWNER',
      },
    });

    // Generate tokens
    const token = server.jwt.sign(
      { id: user.id, tenantId: tenant.id, email: user.email, role: user.role },
      { expiresIn: '7d' },
    );

    const refreshToken = server.jwt.sign(
      { id: user.id, type: 'refresh' },
      { expiresIn: '30d' },
    );

    return { user: { id: user.id, email: user.email, name: user.name }, token, refreshToken };
  });

  // Login
  server.post('/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({
      where: { email: body.email },
      include: { tenant: true },
    });

    if (!user || !user.passwordHash) {
      throw new AuthenticationError('Invalid credentials');
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new AuthenticationError('Invalid credentials');
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = server.jwt.sign(
      { id: user.id, tenantId: user.tenantId, email: user.email, role: user.role },
      { expiresIn: '7d' },
    );

    const refreshToken = server.jwt.sign(
      { id: user.id, type: 'refresh' },
      { expiresIn: '30d' },
    );

    return {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      token,
      refreshToken,
      tenant: { id: user.tenant.id, name: user.tenant.name, plan: user.tenant.plan },
    };
  });

  // Refresh token
  server.post('/refresh', async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken: string };

    try {
      const decoded = server.jwt.verify(refreshToken) as { id: string; type: string };
      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const token = server.jwt.sign(
        { id: user.id, tenantId: user.tenantId, email: user.email, role: user.role },
        { expiresIn: '7d' },
      );

      const newRefreshToken = server.jwt.sign(
        { id: user.id, type: 'refresh' },
        { expiresIn: '30d' },
      );

      return { token, refreshToken: newRefreshToken };
    } catch {
      throw new AuthenticationError('Invalid refresh token');
    }
  });

  // Get current user
  server.get('/me', {
    preHandler: [async (req) => { /* auth middleware */ }],
  }, async (request, reply) => {
    const userId = (request.user as any)?.id;
    if (!userId) {
      throw new AuthenticationError();
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { tenant: true },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tenant: {
          select: { id: true, name: true, plan: true, slug: true },
        },
      },
    });

    return user;
  });
}
