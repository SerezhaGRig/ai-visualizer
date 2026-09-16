/**
 * Mock API Adapter
 * 
 * Uses local mock data to fulfill the IProductApiAdapter contract.
 * Simulates network delay for realistic UX during development.
 * 
 * To switch to a real backend, create a new adapter class (e.g., RestApiAdapter)
 * that implements IProductApiAdapter, then swap it in apiClient.ts.
 */

import type { IProductApiAdapter } from '../api';
import type { Product, Category, Style, FilterState } from '../types';
import { products } from '../data';

export class MockApiAdapter implements IProductApiAdapter {
  private readonly delay: number;

  constructor(delay: number = 300) {
    this.delay = delay;
  }

  private async simulateDelay(ms?: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms ?? this.delay));
  }

  async getProducts(filters?: Partial<FilterState>): Promise<Product[]> {
    await this.simulateDelay();

    let result = [...products];

    if (!filters) return result;

    // Category filter
    if (filters.categories && filters.categories.length > 0) {
      result = result.filter((p) => filters.categories!.includes(p.category));
    }

    // Style filter
    if (filters.styles && filters.styles.length > 0) {
      result = result.filter((p) => filters.styles!.includes(p.style));
    }

    // Price range filter
    if (filters.priceRange) {
      const [min, max] = filters.priceRange;
      result = result.filter((p) => p.price >= min && p.price <= max);
    }

    // Search query
    if (filters.searchQuery && filters.searchQuery.trim()) {
      const query = filters.searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query) ||
          p.style.toLowerCase().includes(query) ||
          p.designer.toLowerCase().includes(query)
      );
    }

    // Sorting
    if (filters.sortBy) {
      switch (filters.sortBy) {
        case 'price-asc':
          result.sort((a, b) => a.price - b.price);
          break;
        case 'price-desc':
          result.sort((a, b) => b.price - a.price);
          break;
        case 'rating':
          result.sort((a, b) => b.rating - a.rating);
          break;
        case 'name':
          result.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case 'featured':
        default:
          break;
      }
    }

    return result;
  }

  async getProductById(id: string): Promise<Product | null> {
    await this.simulateDelay(200);
    return products.find((p) => p.id === id) ?? null;
  }

  async getCategories(): Promise<Category[]> {
    await this.simulateDelay(100);
    return [...new Set(products.map((p) => p.category))];
  }

  async getStyles(): Promise<Style[]> {
    await this.simulateDelay(100);
    return [...new Set(products.map((p) => p.style))];
  }

  async getPriceRange(): Promise<[number, number]> {
    await this.simulateDelay(100);
    const prices = products.map((p) => p.price);
    return [Math.min(...prices), Math.max(...prices)];
  }

  async getRelatedProducts(productId: string, limit: number = 3): Promise<Product[]> {
    await this.simulateDelay(200);
    const product = products.find((p) => p.id === productId);
    if (!product) return [];

    return products
      .filter((p) => p.id !== productId && (p.category === product.category || p.style === product.style))
      .slice(0, limit);
  }
}
