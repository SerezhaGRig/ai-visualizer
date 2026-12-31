import { type Product } from '../types';

export default function ProductTabs({ product }: { product: Product }) {
  return (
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
  );
}
