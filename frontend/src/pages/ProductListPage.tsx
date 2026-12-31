import FilterBar from '../components/FilterBar';
import ProductCard from '../components/ProductCard';
import ProductListHero from '../components/ProductListHero';
import { useProductList } from '../hooks/useProductList';

export default function ProductListPage() {
  const {
    products,
    categories,
    styles,
    priceRange,
    loading,
    filters,
    setFilters,
  } = useProductList();

  return (
    <main className="min-h-screen bg-dark-900 pt-24 pb-20">
      {/* Hero Section */}
      <ProductListHero products={products} categories={categories} styles={styles} />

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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {products.map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
