import jwt from 'jsonwebtoken';
import { env } from '@autocash/config';
import { v4 as uuid } from 'uuid';

export interface TokenPayload {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  type: 'access' | 'refresh';
}

export class TokenService {
  private static secret = env.JWT_SECRET;
  private static accessTokenExpiry = '7d';
  private static refreshTokenExpiry = '30d';

  static generateAccessToken(payload: Omit<TokenPayload, 'type'>): string {
    return jwt.sign(
      { ...payload, type: 'access' },
      this.secret,
      { expiresIn: this.accessTokenExpiry }
    );
  }

  static generateRefreshToken(payload: Omit<TokenPayload, 'type'>): string {
    return jwt.sign(
      { ...payload, type: 'refresh', jti: uuid() },
      this.secret,
      { expiresIn: this.refreshTokenExpiry }
    );
  }

  static verifyToken(token: string): TokenPayload {
    return jwt.verify(token, this.secret) as TokenPayload;
  }

  static decodeToken(token: string): TokenPayload | null {
    try {
      return jwt.decode(token) as TokenPayload;
    } catch {
      return null;
    }
  }

  static isExpired(token: string): boolean {
    const decoded = this.decodeToken(token);
    if (!decoded) return true;

    const payload = decoded as any;
    if (!payload.exp) return false;

    return Date.now() >= payload.exp * 1000;
  }

  static getTokenType(token: string): 'access' | 'refresh' | null {
    const decoded = this.decodeToken(token);
    if (!decoded) return null;

    return (decoded as any).type || 'access';
  }
}
