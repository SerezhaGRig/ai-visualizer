import { useState, useEffect, useCallback } from 'react';
import type { Product, Category, Style, FilterState } from '../types';
import { api } from '../apiClient';
import FilterBar from '../components/FilterBar';
import ProductCard from '../components/ProductCard';

export default function ProductListPage() {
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
      const [cats, stls, range] = await Promise.all([
        api.getCategories(),
        api.getStyles(),
        api.getPriceRange(),
      ]);
      setCategories(cats);
      setStyles(stls);
      setPriceRange(range);
      setFilters((prev) => ({ ...prev, priceRange: range }));
    }
    loadMeta();
  }, []);

  // Fetch products when filters change
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const result = await api.getProducts(filters);
    setProducts(result);
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return (
    <main className="min-h-screen bg-dark-900 pt-24 pb-20">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 mb-12">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-dark-700 via-dark-800 to-dark-900 p-10 md:p-16 border border-white/5">
          {/* Decorative elements */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-gold-500/5 rounded-full blur-[100px]" />
          <div className="absolute bottom-0 left-0 w-60 h-60 bg-gold-400/5 rounded-full blur-[80px]" />

          <div className="relative z-10">
            <p className="text-gold-400 text-xs uppercase tracking-[0.25em] font-semibold mb-4">
              Curated Collection
            </p>
            <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold text-cream-50 mb-4 leading-tight">
              Exquisite House
              <br />
              <span className="text-gold-gradient">Interior Designs</span>
            </h1>
            <p className="text-cream-300/50 text-lg max-w-xl leading-relaxed">
              Discover handpicked interior concepts from world-renowned designers.
              Each space is crafted to inspire and transform your home.
            </p>

            {/* Stats */}
            <div className="flex gap-10 mt-10">
              <div>
                <p className="text-3xl font-bold text-cream-50">{products.length}</p>
                <p className="text-xs text-cream-300/40 uppercase tracking-wider mt-1">Designs</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-cream-50">{categories.length}</p>
                <p className="text-xs text-cream-300/40 uppercase tracking-wider mt-1">Room Types</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-cream-50">{styles.length}</p>
                <p className="text-xs text-cream-300/40 uppercase tracking-wider mt-1">Styles</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Section */}
      <section className="max-w-7xl mx-auto px-6 mb-8">
        <FilterBar
          filters={filters}
          onFiltersChange={setFilters}
          categories={categories}
          styles={styles}
          priceRange={priceRange}
          totalResults={products.length}
        />
      </section>

      {/* Product Grid */}
      <section className="max-w-7xl mx-auto px-6">
        {loading ? (
          /* Skeleton Loading Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="glass-light rounded-2xl overflow-hidden">
                <div className="aspect-[4/3] shimmer" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-20 shimmer rounded-full" />
                  <div className="h-5 w-3/4 shimmer rounded-full" />
                  <div className="h-3 w-full shimmer rounded-full" />
                  <div className="h-3 w-2/3 shimmer rounded-full" />
                  <div className="h-px bg-white/5 mt-4" />
                  <div className="h-5 w-24 shimmer rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          /* Empty State */
          <div className="text-center py-20">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-dark-700 flex items-center justify-center">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-cream-300/30">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <h3 className="font-display text-xl text-cream-100 mb-2">No designs found</h3>
            <p className="text-cream-300/40 text-sm">
              Try adjusting your filters or search query.
            </p>
          </div>
        ) : (
          /* Product Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
