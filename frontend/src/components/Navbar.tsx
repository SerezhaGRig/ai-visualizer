import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <nav className="glass fixed top-0 left-0 right-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 group" id="nav-logo">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-cream-50 tracking-tight">
              Luxe Interiors
            </h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-cream-300/60 font-medium">
              Premium Designs
            </p>
          </div>
        </Link>

        {/* Navigation Links */}
        <div className="hidden md:flex items-center gap-8">
          <Link
            to="/"
            id="nav-catalog"
            className={`text-sm font-medium transition-colors duration-300 ${
              isHome
                ? 'text-gold-400'
                : 'text-cream-200/70 hover:text-cream-50'
            }`}
          >
            Catalog
          </Link>
          <span className="text-sm text-cream-200/30 cursor-default">Designers</span>
          <span className="text-sm text-cream-200/30 cursor-default">About</span>
          <span className="text-sm text-cream-200/30 cursor-default">Contact</span>
        </div>

        {/* CTA */}
        <div className="flex items-center gap-4">
          <button
            id="nav-cart"
            className="relative p-2 rounded-lg text-cream-200/60 hover:text-cream-50 hover:bg-white/5 transition-all duration-300"
            aria-label="Shopping cart"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-gold-500 text-[9px] text-white font-bold flex items-center justify-center">
              0
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
}
