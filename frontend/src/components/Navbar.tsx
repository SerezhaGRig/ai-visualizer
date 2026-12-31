import { Link, useLocation } from 'react-router-dom';
import { useChatLauncher } from '../chatLauncher';
import { Sparkles, ShoppingBag } from 'lucide-react';

export default function Navbar() {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const { openChat } = useChatLauncher();

  return (
    <nav className="glass fixed top-0 left-0 right-0 z-50 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-4 group" id="nav-logo">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-300 via-gold-500 to-gold-600 p-[1px]">
            <div className="w-full h-full rounded-xl bg-dark-900 flex items-center justify-center transition-colors group-hover:bg-dark-800">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-gold-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:scale-110 transition-transform">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-cream-50 tracking-tight leading-tight group-hover:text-gold-400 transition-colors">
              Luxe Interiors
            </h1>
            <p className="text-[9px] uppercase tracking-[0.25em] text-cream-300/50 font-semibold mt-0.5">
              Premium Designs
            </p>
          </div>
        </Link>

        {/* Navigation Links */}
        <div className="hidden md:flex items-center gap-10">
          <Link
            to="/"
            id="nav-catalog"
            className={`text-sm font-semibold tracking-wide transition-all duration-300 relative ${
              isHome
                ? 'text-gold-400'
                : 'text-cream-200/60 hover:text-cream-50'
            }`}
          >
            Catalog
            {isHome && (
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-gold-400 rounded-full" />
            )}
          </Link>
          <Link
            to="/about"
            id="nav-about"
            className={`text-sm font-semibold tracking-wide transition-all duration-300 relative ${
              location.pathname === '/about'
                ? 'text-gold-400'
                : 'text-cream-200/60 hover:text-cream-50'
            }`}
          >
            About
            {location.pathname === '/about' && (
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-gold-400 rounded-full" />
            )}
          </Link>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-4 lg:gap-6">
          <button
            onClick={openChat}
            className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full glass-light text-sm font-semibold text-gold-400 hover:text-gold-300 hover:bg-white/10 transition-all border border-gold-500/20"
          >
            <Sparkles size={16} />
            <span className="hidden lg:inline">AI Designer</span>
          </button>

          <button
            id="nav-cart"
            className="relative p-2.5 rounded-xl text-cream-200/70 hover:text-gold-400 hover:bg-gold-500/10 transition-all duration-300 group"
            aria-label="Shopping cart"
          >
            <ShoppingBag size={20} className="group-hover:scale-110 transition-transform" />
            <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-gold-500 text-[10px] text-white font-bold flex items-center justify-center ring-2 ring-dark-900">
              0
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
}
