import { type Product } from '../types';

interface ProductHeroProps {
  product: Product;
  activeImageZoom: boolean;
  setActiveImageZoom: (active: boolean) => void;
  formatPrice: (price: number) => string;
}

export default function ProductHero({
  product,
  activeImageZoom,
  setActiveImageZoom,
  formatPrice,
}: ProductHeroProps) {
  return (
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
            <div className="flex items-center gap-2 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-gold-400" />
              <p className="text-gold-400 text-[10px] uppercase tracking-[0.2em] font-bold">
                {product.category}
              </p>
            </div>

            {/* Name */}
            <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold text-cream-50 mb-6 leading-[1.1]" id="product-name">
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
            <div className="mb-8 p-6 rounded-2xl glass-light border-gold-500/10">
              <p className="text-[10px] uppercase tracking-[0.2em] text-cream-300/40 font-bold mb-2">Investment</p>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-bold text-cream-50" id="product-price">
                  {formatPrice(product.price)}
                </span>
                <span className="text-sm text-cream-300/40">full design package</span>
              </div>
            </div>

            {/* Description */}
            <p className="text-cream-200/70 text-lg leading-relaxed font-light mb-10">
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
                className="btn-gold flex-1 py-4 rounded-xl text-[13px] uppercase tracking-widest shadow-xl shadow-gold-500/20"
              >
                Request a Quote
              </button>
              <button
                id="btn-save"
                className="btn-ghost px-6 py-4 rounded-xl"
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
  );
}
