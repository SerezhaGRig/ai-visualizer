/**
 * REST API Adapter (Template)
 * 
 * Uncomment and configure this adapter when your backend is ready.
 * Swap it into apiClient.ts to switch from mock to live data.
 * 
 * Example:
 *   import { RestApiAdapter } from './adapters/RestApiAdapter';
 *   export const api = new RestApiAdapter('https://your-api.com/api');
 */

// import type { IProductApiAdapter } from '../api';
// import type { Product, Category, Style, FilterState } from '../types';
//
// export class RestApiAdapter implements IProductApiAdapter {
//   private readonly baseUrl: string;
//
//   constructor(baseUrl: string) {
//     this.baseUrl = baseUrl;
//   }
//
//   private async request<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
//     const url = new URL(`${this.baseUrl}${endpoint}`);
//     if (params) {
//       Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
//     }
//     const response = await fetch(url.toString());
//     if (!response.ok) throw new Error(`API Error: ${response.status}`);
//     return response.json();
//   }
//
//   async getProducts(filters?: Partial<FilterState>): Promise<Product[]> {
//     const params: Record<string, string> = {};
//     if (filters?.categories?.length) params.categories = filters.categories.join(',');
//     if (filters?.styles?.length) params.styles = filters.styles.join(',');
//     if (filters?.priceRange) {
//       params.minPrice = String(filters.priceRange[0]);
//       params.maxPrice = String(filters.priceRange[1]);
//     }
//     if (filters?.searchQuery) params.q = filters.searchQuery;
//     if (filters?.sortBy) params.sort = filters.sortBy;
//     return this.request<Product[]>('/products', params);
//   }
//
//   async getProductById(id: string): Promise<Product | null> {
//     return this.request<Product | null>(`/products/${id}`);
//   }
//
//   async getCategories(): Promise<Category[]> {
//     return this.request<Category[]>('/categories');
//   }
//
//   async getStyles(): Promise<Style[]> {
//     return this.request<Style[]>('/styles');
//   }
//
//   async getPriceRange(): Promise<[number, number]> {
//     return this.request<[number, number]>('/products/price-range');
//   }
//
//   async getRelatedProducts(productId: string, limit: number = 3): Promise<Product[]> {
//     return this.request<Product[]>(`/products/${productId}/related`, { limit: String(limit) });
//   }
// }
