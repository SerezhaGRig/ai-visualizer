import { Link } from 'react-router-dom';
import type { Product, Category, Style } from '../types';

interface ProductListHeroProps {
  products: Product[];
  categories: Category[];
  styles: Style[];
}

export default function ProductListHero({ products, categories, styles }: ProductListHeroProps) {
  return (
    <section className="max-w-7xl mx-auto px-6 mb-16">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-dark-800 p-10 md:p-16 lg:p-20 border border-white/5 shadow-2xl glass-light flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
        {/* Decorative ambient glows */}
        <div className="absolute -top-[50%] -right-[20%] w-[80%] h-[150%] bg-gold-400/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute -bottom-[50%] -left-[20%] w-[60%] h-[120%] bg-accent-emerald/5 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 lg:w-1/2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/20 mb-8">
            <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
            <p className="text-gold-400 text-[10px] uppercase tracking-[0.2em] font-bold">
              Curated Collection
            </p>
          </div>
          
          <h1 className="font-display text-5xl md:text-6xl lg:text-7xl font-bold text-cream-50 mb-6 leading-[1.1] tracking-tight">
            Exquisite House
            <br />
            <span className="text-gold-gradient relative inline-block mt-2">
              Interior Designs
              <svg className="absolute w-full h-3 -bottom-1 left-0 text-gold-500/30" viewBox="0 0 100 10" preserveAspectRatio="none">
                <path d="M0 5 Q 50 10 100 5" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </span>
          </h1>
          
          <p className="text-cream-200/60 text-lg md:text-xl max-w-xl leading-relaxed font-light">
            Discover handpicked interior concepts from world-renowned designers.
            Each space is crafted to inspire and transform your home.
          </p>

          {/* Stats */}
          <div className="flex flex-wrap gap-8 md:gap-16 mt-8 pt-8 border-t border-white/10">
            <div>
              <p className="text-4xl font-display font-bold text-cream-50">{products.length}</p>
              <p className="text-[10px] text-gold-400/80 uppercase tracking-widest mt-2 font-semibold">Designs</p>
            </div>
            <div>
              <p className="text-4xl font-display font-bold text-cream-50">{categories.length}</p>
              <p className="text-[10px] text-gold-400/80 uppercase tracking-widest mt-2 font-semibold">Room Types</p>
            </div>
            <div>
              <p className="text-4xl font-display font-bold text-cream-50">{styles.length}</p>
              <p className="text-[10px] text-gold-400/80 uppercase tracking-widest mt-2 font-semibold">Styles</p>
            </div>
          </div>
        </div>

        {/* Animated Card Stack */}
        <div className="relative z-10 lg:w-1/2 w-full hidden lg:flex justify-center items-center min-h-[450px]">
          <div className="relative w-[300px] xl:w-[320px] h-[380px] perspective-[2000px]">
            {products.slice(0, 3).map((p, i) => {
              if (!p) return null;
              
              const isCenter = i === 0;
              const positionClasses = isCenter 
                ? 'z-30 translate-y-0 scale-100 hover:shadow-[0_20px_60px_rgba(212,168,83,0.25)] cursor-pointer' 
                : i === 1
                ? 'z-20 translate-y-8 -translate-x-16 -rotate-6 scale-[0.85] opacity-60 pointer-events-none'
                : 'z-10 -translate-y-4 translate-x-20 rotate-6 scale-[0.85] opacity-60 pointer-events-none';

              const commonClasses = `absolute inset-0 rounded-3xl overflow-hidden shadow-2xl border border-white/10 transition-all duration-500 origin-bottom block group ${positionClasses}`;
              const innerContent = (
                <>
                  <img 
                    src={p.image} 
                    alt={p.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                  />
                  {isCenter && (
                    <>
                      <div className="absolute inset-0 bg-gradient-to-t from-dark-900 via-dark-900/40 to-transparent pointer-events-none" />
                      
                      <div className="relative z-10 h-full p-6 flex flex-col justify-end">
                        <div className="mb-3">
                          <span className="px-3 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-widest bg-dark-900/60 text-gold-400 border border-white/10 backdrop-blur-md">
                            Featured Design
                          </span>
                        </div>
                        <h3 className="text-xl font-display font-bold text-cream-50 line-clamp-1 mb-1">{p.name}</h3>
                        <p className="text-xs text-cream-300/60 uppercase tracking-widest">{p.category}</p>
                      </div>
                    </>
                  )}
                </>
              );

              return isCenter ? (
                <Link to={`/product/${p.id}`} key={`stack-${i}`} className={commonClasses}>
                  {innerContent}
                </Link>
              ) : (
                <div key={`stack-${i}`} className={commonClasses}>
                  {innerContent}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
