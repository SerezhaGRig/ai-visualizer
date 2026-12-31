import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import ProductHero from '../components/ProductHero';
import ProductTabs from '../components/ProductTabs';
import { useProductDetail } from '../hooks/useProductDetail';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { product, relatedProducts, loading } = useProductDetail(id);
  const [activeImageZoom, setActiveImageZoom] = useState(false);

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(price);

  if (loading) {
    return (
      <main className="min-h-screen bg-dark-900 pt-24 pb-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="aspect-[4/3] shimmer rounded-2xl" />
            <div className="space-y-6 pt-4">
              <div className="h-4 w-32 shimmer rounded-full" />
              <div className="h-10 w-3/4 shimmer rounded-full" />
              <div className="h-4 w-full shimmer rounded-full" />
              <div className="h-4 w-2/3 shimmer rounded-full" />
              <div className="h-12 w-40 shimmer rounded-xl mt-6" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="min-h-screen bg-dark-900 pt-24 pb-20 flex items-center justify-center">
        <div className="text-center">
          <h2 className="font-display text-4xl text-cream-100 mb-4">Design Not Found</h2>
          <p className="text-cream-300/40 mb-8 max-w-md mx-auto">The interior design you're looking for doesn't exist or may have been moved.</p>
          <Link
            to="/"
            className="btn-gold px-8 py-4 rounded-full text-sm shadow-xl shadow-gold-500/20 inline-flex items-center gap-2"
          >
            ← Back to Catalog
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-dark-900 pt-24 pb-20">
      {/* Breadcrumbs */}
      <div className="max-w-7xl mx-auto px-6 mb-8">
        <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb" id="breadcrumb">
          <Link to="/" className="text-cream-300/40 hover:text-gold-400 transition-colors">
            Catalog
          </Link>
          <span className="text-cream-300/20">/</span>
          <span className="text-cream-300/40">{product.category}</span>
          <span className="text-cream-300/20">/</span>
          <span className="text-cream-100">{product.name}</span>
        </nav>
      </div>

      {/* Product Hero */}
      <ProductHero
        product={product}
        activeImageZoom={activeImageZoom}
        setActiveImageZoom={setActiveImageZoom}
        formatPrice={formatPrice}
      />

      {/* Details Tabs */}
      <ProductTabs product={product} />

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between mb-10">
            <div>
              <p className="text-gold-400 text-[10px] uppercase tracking-[0.2em] font-bold mb-3">
                You May Also Like
              </p>
              <h2 className="font-display text-3xl font-bold text-cream-50">
                Related Designs
              </h2>
            </div>
            <Link
              to="/"
              className="text-sm font-semibold tracking-wide text-cream-200/60 hover:text-gold-400 transition-colors flex items-center gap-1 group"
            >
              View all
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {relatedProducts.map((p, index) => (
              <ProductCard key={p.id} product={p} index={index} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
