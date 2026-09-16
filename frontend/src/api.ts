/**
 * API Adapter Pattern
 * 
 * Interface defining the contract for all API adapters.
 * Implement this interface to create new adapters (e.g., REST, GraphQL, Firebase).
 */

import type { Product, Category, Style, FilterState } from './types';

export interface IProductApiAdapter {
  getProducts(filters?: Partial<FilterState>): Promise<Product[]>;
  getProductById(id: string): Promise<Product | null>;
  getCategories(): Promise<Category[]>;
  getStyles(): Promise<Style[]>;
  getPriceRange(): Promise<[number, number]>;
  getRelatedProducts(productId: string, limit?: number): Promise<Product[]>;
}
