import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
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
      <article className="gold-ring glass-light rounded-2xl overflow-hidden transition-all duration-500 hover:shadow-[0_12px_48px_rgba(212,168,83,0.12)] hover:-translate-y-1.5 h-full flex flex-col">
        {/* Image */}
        <div className="img-zoom relative aspect-[4/3] overflow-hidden">
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          {/* Subtle overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-dark-900/90 via-dark-900/10 to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-500" />

          {/* Top badges */}
          <div className="absolute top-4 left-4 flex gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-dark-900/80 backdrop-blur-md text-cream-100 border border-white/10 shadow-lg">
              {product.style}
            </span>
          </div>

          <div className="absolute top-4 right-4">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-dark-900/80 backdrop-blur-md border border-white/10 shadow-lg">
              <Star size={12} className="fill-gold-400 text-gold-400" />
              <span className="text-[11px] font-bold text-cream-100">{product.rating}</span>
            </div>
          </div>

          {/* Quick view overlay */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500 pointer-events-none z-10">
            <span className="btn-gold px-6 py-2.5 rounded-full text-sm shadow-xl shadow-gold-500/20 transform translate-y-4 group-hover:translate-y-0 transition-all duration-500">
              View Details →
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col flex-1 relative z-10 bg-gradient-to-b from-transparent to-dark-900/40">
          {/* Category */}
          <p className="text-[10px] uppercase tracking-[0.2em] text-gold-400 font-bold mb-2">
            {product.category}
          </p>

          {/* Name */}
          <h3 className="font-display text-xl font-bold text-cream-50 mb-2 group-hover:text-gold-300 transition-colors duration-300 line-clamp-1">
            {product.name}
          </h3>

          {/* Description */}
          <p className="text-sm text-cream-300/60 leading-relaxed line-clamp-2 mb-6 flex-1">
            {product.description}
          </p>

          <div className="mt-auto">
            {/* Footer */}
            <div className="flex items-end justify-between pt-4 border-t border-white/10">
              <div>
                <p className="text-[10px] text-cream-300/40 uppercase tracking-wider mb-1">Full Package</p>
                <span className="text-xl font-bold text-cream-50">{formatPrice(product.price)}</span>
              </div>
              
              <div className="text-right">
                <p className="text-[10px] text-cream-300/40 uppercase tracking-wider mb-1">Designer</p>
                <p className="text-xs text-cream-100 font-medium">{product.designer}</p>
              </div>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
