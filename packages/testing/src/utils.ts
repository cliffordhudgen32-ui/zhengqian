import { v4 as uuid } from 'uuid';

export class TestUtils {
  static generateId(): string {
    return uuid();
  }

  static generateEmail(): string {
    return `test-${Date.now()}@example.com`;
  }

  static generateSlug(): string {
    return `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  static generateString(length: number = 10): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  static generateNumber(min: number = 0, max: number = 100): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  static generateEmail(): string {
    return `test-${this.generateString(8)}@example.com`;
  }

  static generateString(length: number = 10): string {
    return Math.random().toString(36).substring(2, 2 + length);
  }

  static generateUrl(): string {
    return `https://example.com/${this.generateString(8)}`;
  }

  static async wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  static expectToContain(array: unknown[], item: unknown): void {
    if (!array.includes(item)) {
      throw new Error(`Expected array to contain ${item}`);
    }
  }

  static expectToHaveLength(array: unknown[], length: number): void {
    if (array.length !== length) {
      throw new Error(`Expected array to have length ${length}, got ${array.length}`);
    }
  }

  static expectToBeDefined(value: unknown): void {
    if (value === undefined || value === null) {
      throw new Error('Expected value to be defined');
    }
  }
}

export const testUtils = new TestUtils();
export default testUtils;
