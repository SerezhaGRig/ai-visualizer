import { useState, useEffect, useCallback } from 'react';
import type { Product, Category, Style, FilterState } from '../types';
import { api } from '../apiClient';

export function useProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [styles, setStyles] = useState<Style[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 100000]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<FilterState>({
    categories: [],
    styles: [],
    priceRange: [0, 100000],
    searchQuery: '',
    sortBy: 'featured',
  });

  // Load initial metadata
  useEffect(() => {
    async function loadMeta() {
      try {
        const [cats, stls, range] = await Promise.all([
          api.getCategories(),
          api.getStyles(),
          api.getPriceRange(),
        ]);
        setCategories(cats);
        setStyles(stls);
        setPriceRange(range);
        setFilters((prev) => ({ ...prev, priceRange: range }));
      } catch (error) {
        console.error("Failed to load metadata", error);
      }
    }
    loadMeta();
  }, []);

  // Fetch products when filters change
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.getProducts(filters);
      setProducts(result);
    } catch (error) {
      console.error("Failed to load products", error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return {
    products,
    categories,
    styles,
    priceRange,
    loading,
    filters,
    setFilters,
  };
}
