import { Link } from 'react-router-dom';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  index: number;
}

export default function ProductCard({ product, index }: ProductCardProps) {
  const formatPrice = (price: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(price);

  return (
    <Link
      to={`/product/${product.id}`}
      id={`product-card-${product.id}`}
      className="group block opacity-0 animate-fade-in-up"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <article className="glass-light rounded-2xl overflow-hidden transition-all duration-500 hover:shadow-[0_8px_40px_rgba(212,168,83,0.12)] hover:border-gold-400/20 hover:-translate-y-1">
        {/* Image */}
        <div className="img-zoom relative aspect-[4/3] overflow-hidden">
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          {/* Overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-dark-900/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

          {/* Style badge */}
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-dark-900/60 backdrop-blur-md text-cream-100 border border-white/10">
            {product.style}
          </span>

          {/* Rating badge */}
          <div className="absolute top-4 right-4 flex items-center gap-1 px-2.5 py-1 rounded-full bg-dark-900/60 backdrop-blur-md border border-white/10">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#d4a853" stroke="none">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span className="text-[11px] font-semibold text-cream-100">{product.rating}</span>
          </div>

          {/* Quick view overlay */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500">
            <span className="px-6 py-2.5 rounded-full bg-gold-500/90 backdrop-blur-sm text-white text-sm font-semibold tracking-wide transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500 shadow-lg">
              View Details →
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-5">
          {/* Category */}
          <p className="text-[11px] uppercase tracking-[0.15em] text-gold-400 font-semibold mb-2">
            {product.category}
          </p>

          {/* Name */}
          <h3 className="font-display text-lg font-semibold text-cream-50 mb-2 group-hover:text-gold-400 transition-colors duration-300 line-clamp-1">
            {product.name}
          </h3>

          {/* Description */}
          <p className="text-sm text-cream-300/60 leading-relaxed line-clamp-2 mb-4">
            {product.description}
          </p>

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-white/5">
            <div>
              <span className="text-xl font-bold text-cream-50">{formatPrice(product.price)}</span>
            </div>
            <div className="flex items-center gap-1 text-cream-300/40">
              <span className="text-xs">{product.reviews} reviews</span>
            </div>
          </div>

          {/* Designer */}
          <p className="mt-3 text-xs text-cream-300/40">
            by <span className="text-cream-200/60 font-medium">{product.designer}</span>
          </p>
        </div>
      </article>
    </Link>
  );
}
