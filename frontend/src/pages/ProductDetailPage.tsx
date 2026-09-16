import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import type { Product } from '../types';
import { api } from '../apiClient';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageZoom, setActiveImageZoom] = useState(false);

  useEffect(() => {
    async function loadProduct() {
      setLoading(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (!id) return;

      const [prod, related] = await Promise.all([
        api.getProductById(id),
        api.getRelatedProducts(id, 3),
      ]);

      setProduct(prod);
      setRelatedProducts(related);
      setLoading(false);
    }
    loadProduct();
  }, [id]);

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
          <h2 className="font-display text-3xl text-cream-100 mb-4">Design Not Found</h2>
          <p className="text-cream-300/40 mb-8">The interior design you're looking for doesn't exist.</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gold-500 text-white font-semibold hover:bg-gold-600 transition-colors"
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
      <section className="max-w-7xl mx-auto px-6 mb-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Image */}
          <div
            className={`relative rounded-2xl overflow-hidden cursor-zoom-in border border-white/5 transition-all duration-500 ${
              activeImageZoom ? 'lg:col-span-2 aspect-[16/9]' : 'aspect-[4/3]'
            }`}
            onClick={() => setActiveImageZoom(!activeImageZoom)}
            id="product-image"
          >
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
            />
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-dark-900/40 via-transparent to-transparent" />

            {/* Zoom hint */}
            <div className="absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-dark-900/60 backdrop-blur-md text-cream-200/60 text-xs flex items-center gap-1.5 border border-white/10">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="11" y1="8" x2="11" y2="14" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
              {activeImageZoom ? 'Click to shrink' : 'Click to expand'}
            </div>

            {/* Style badge */}
            <span className="absolute top-4 left-4 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-dark-900/60 backdrop-blur-md text-cream-100 border border-white/10">
              {product.style}
            </span>
          </div>

          {/* Details */}
          {!activeImageZoom && (
            <div className="flex flex-col animate-fade-in-up">
              {/* Category */}
              <p className="text-gold-400 text-xs uppercase tracking-[0.2em] font-semibold mb-3">
                {product.category}
              </p>

              {/* Name */}
              <h1 className="font-display text-3xl md:text-4xl font-bold text-cream-50 mb-4 leading-tight" id="product-name">
                {product.name}
              </h1>

              {/* Rating */}
              <div className="flex items-center gap-3 mb-6">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <svg
                      key={i}
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill={i < Math.floor(product.rating) ? '#d4a853' : 'none'}
                      stroke="#d4a853"
                      strokeWidth="1.5"
                    >
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  ))}
                </div>
                <span className="text-sm text-cream-200/60">
                  {product.rating} · {product.reviews} reviews
                </span>
              </div>

              {/* Price */}
              <div className="mb-6">
                <span className="text-3xl font-bold text-cream-50" id="product-price">
                  {formatPrice(product.price)}
                </span>
                <span className="text-sm text-cream-300/40 ml-2">full design package</span>
              </div>

              {/* Description */}
              <p className="text-cream-200/60 leading-relaxed mb-8">
                {product.longDescription}
              </p>

              {/* Designer */}
              <div className="glass-light rounded-xl p-4 flex items-center gap-4 mb-8">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center text-white font-bold text-lg">
                  {product.designer.charAt(0)}
                </div>
                <div>
                  <p className="text-xs text-cream-300/40 uppercase tracking-wider">Designed by</p>
                  <p className="text-cream-100 font-semibold">{product.designer}</p>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="flex gap-4">
                <button
                  id="btn-request-quote"
                  className="flex-1 py-4 rounded-xl bg-gradient-to-r from-gold-500 to-gold-600 text-white font-semibold text-sm tracking-wide hover:shadow-lg hover:shadow-gold-500/25 transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0"
                >
                  Request a Quote
                </button>
                <button
                  id="btn-save"
                  className="px-5 py-4 rounded-xl border border-white/10 text-cream-200/70 hover:text-cream-50 hover:border-white/20 hover:bg-white/5 transition-all duration-300"
                  aria-label="Save to favorites"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Details Tabs */}
      <section className="max-w-7xl mx-auto px-6 mb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Features */}
          <div className="glass-light rounded-2xl p-6" id="product-features">
            <h3 className="font-display text-lg font-semibold text-cream-50 mb-4 flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d4a853" strokeWidth="1.5" strokeLinecap="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Key Features
            </h3>
            <ul className="space-y-3">
              {product.features.map((feature, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-cream-200/60">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          {/* Materials */}
          <div className="glass-light rounded-2xl p-6" id="product-materials">
            <h3 className="font-display text-lg font-semibold text-cream-50 mb-4 flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d4a853" strokeWidth="1.5" strokeLinecap="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="9" y1="21" x2="9" y2="9" />
              </svg>
              Materials
            </h3>
            <div className="space-y-3">
              {product.materials.map((material, i) => (
                <div key={i} className="flex items-center gap-3 text-sm text-cream-200/60">
                  <div className="w-8 h-8 rounded-lg bg-dark-600/60 flex items-center justify-center text-[10px] text-gold-400 font-bold">
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  {material}
                </div>
              ))}
            </div>
          </div>

          {/* Specifications */}
          <div className="glass-light rounded-2xl p-6" id="product-specs">
            <h3 className="font-display text-lg font-semibold text-cream-50 mb-4 flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d4a853" strokeWidth="1.5" strokeLinecap="round">
                <line x1="4" y1="9" x2="20" y2="9" />
                <line x1="4" y1="15" x2="20" y2="15" />
                <line x1="10" y1="3" x2="8" y2="21" />
                <line x1="16" y1="3" x2="14" y2="21" />
              </svg>
              Specifications
            </h3>
            <div className="space-y-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-cream-300/30 mb-1">Dimensions</p>
                <p className="text-sm text-cream-200/70">{product.dimensions}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-cream-300/30 mb-1">Style</p>
                <p className="text-sm text-cream-200/70">{product.style}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-cream-300/30 mb-1">Availability</p>
                <p className={`text-sm font-medium ${product.inStock ? 'text-emerald-400' : 'text-red-400'}`}>
                  {product.inStock ? '● Available for consultation' : '● Currently unavailable'}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-cream-300/30 mb-1">Designer</p>
                <p className="text-sm text-cream-200/70">{product.designer}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-gold-400 text-xs uppercase tracking-[0.2em] font-semibold mb-2">
                You May Also Like
              </p>
              <h2 className="font-display text-2xl font-bold text-cream-50">
                Related Designs
              </h2>
            </div>
            <Link
              to="/"
              className="text-sm text-cream-200/40 hover:text-gold-400 transition-colors flex items-center gap-1"
            >
              View all →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.map((p, index) => (
              <ProductCard key={p.id} product={p} index={index} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
