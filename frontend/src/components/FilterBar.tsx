import { useState } from 'react';
import type { Category, Style, SortOption, FilterState } from '../types';

interface FilterBarProps {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  categories: Category[];
  styles: Style[];
  priceRange: [number, number];
  totalResults: number;
}

export default function FilterBar({
  filters,
  onFiltersChange,
  categories,
  styles,
  priceRange,
  totalResults,
}: FilterBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(price);

  const toggleCategory = (category: Category) => {
    const updated = filters.categories.includes(category)
      ? filters.categories.filter((c) => c !== category)
      : [...filters.categories, category];
    onFiltersChange({ ...filters, categories: updated });
  };

  const toggleStyle = (style: Style) => {
    const updated = filters.styles.includes(style)
      ? filters.styles.filter((s) => s !== style)
      : [...filters.styles, style];
    onFiltersChange({ ...filters, styles: updated });
  };

  const activeFilterCount =
    filters.categories.length +
    filters.styles.length +
    (filters.searchQuery ? 1 : 0) +
    (filters.priceRange[0] > priceRange[0] || filters.priceRange[1] < priceRange[1] ? 1 : 0);

  const clearAllFilters = () => {
    onFiltersChange({
      categories: [],
      styles: [],
      priceRange,
      searchQuery: '',
      sortBy: 'featured',
    });
  };

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'featured', label: 'Featured' },
    { value: 'price-asc', label: 'Price: Low → High' },
    { value: 'price-desc', label: 'Price: High → Low' },
    { value: 'rating', label: 'Top Rated' },
    { value: 'name', label: 'Alphabetical' },
  ];

  return (
    <div className="space-y-4" id="filter-bar">
      {/* Search & Sort Row */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <svg
            className="absolute left-4 top-1/2 -translate-y-1/2 text-cream-300/40"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            id="search-input"
            type="text"
            placeholder="Search interiors, styles, designers..."
            value={filters.searchQuery}
            onChange={(e) => onFiltersChange({ ...filters, searchQuery: e.target.value })}
            className="w-full pl-12 pr-4 py-3 rounded-xl bg-dark-700/50 border border-white/8 text-cream-50 text-sm placeholder:text-cream-300/30 focus:outline-none focus:border-gold-500/50 focus:ring-1 focus:ring-gold-500/20 transition-all duration-300"
          />
          {filters.searchQuery && (
            <button
              onClick={() => onFiltersChange({ ...filters, searchQuery: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-cream-300/40 hover:text-cream-50 hover:bg-white/10 transition-all"
              aria-label="Clear search"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {/* Sort */}
        <select
          id="sort-select"
          value={filters.sortBy}
          onChange={(e) => onFiltersChange({ ...filters, sortBy: e.target.value as SortOption })}
          className="px-4 py-3 rounded-xl bg-dark-700/50 border border-white/8 text-cream-50 text-sm focus:outline-none focus:border-gold-500/50 cursor-pointer appearance-none min-w-[180px]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23a8a29e' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
            backgroundPosition: 'right 12px center',
            backgroundRepeat: 'no-repeat',
            backgroundSize: '20px',
          }}
        >
          {sortOptions.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-dark-800 text-cream-50">
              {opt.label}
            </option>
          ))}
        </select>

        {/* Toggle Filters */}
        <button
          id="toggle-filters"
          onClick={() => setIsExpanded(!isExpanded)}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl border text-sm font-medium transition-all duration-300 ${
            isExpanded || activeFilterCount > 0
              ? 'bg-gold-500/10 border-gold-500/30 text-gold-400'
              : 'bg-dark-700/50 border-white/8 text-cream-200/70 hover:border-white/15'
          }`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
          Filters
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-gold-500 text-white text-[10px] font-bold flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Expanded Filters */}
      <div
        className={`overflow-hidden transition-all duration-500 ease-in-out ${
          isExpanded ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="glass-light rounded-2xl p-6 space-y-6">
          {/* Categories */}
          <div>
            <h4 className="text-xs uppercase tracking-[0.15em] text-cream-300/50 font-semibold mb-3">
              Room Type
            </h4>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  id={`filter-category-${cat.toLowerCase().replace(/\s/g, '-')}`}
                  onClick={() => toggleCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all duration-300 ${
                    filters.categories.includes(cat)
                      ? 'bg-gold-500 text-white shadow-lg shadow-gold-500/20'
                      : 'bg-dark-600/50 text-cream-200/60 hover:bg-dark-500/50 hover:text-cream-50 border border-white/5'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Styles */}
          <div>
            <h4 className="text-xs uppercase tracking-[0.15em] text-cream-300/50 font-semibold mb-3">
              Design Style
            </h4>
            <div className="flex flex-wrap gap-2">
              {styles.map((style) => (
                <button
                  key={style}
                  id={`filter-style-${style.toLowerCase()}`}
                  onClick={() => toggleStyle(style)}
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all duration-300 ${
                    filters.styles.includes(style)
                      ? 'bg-gold-500 text-white shadow-lg shadow-gold-500/20'
                      : 'bg-dark-600/50 text-cream-200/60 hover:bg-dark-500/50 hover:text-cream-50 border border-white/5'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div>
            <h4 className="text-xs uppercase tracking-[0.15em] text-cream-300/50 font-semibold mb-3">
              Price Range
            </h4>
            <div className="flex items-center gap-4">
              <span className="text-sm text-cream-200/60">{formatPrice(filters.priceRange[0])}</span>
              <input
                id="price-range-min"
                type="range"
                min={priceRange[0]}
                max={priceRange[1]}
                value={filters.priceRange[0]}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    priceRange: [Number(e.target.value), filters.priceRange[1]],
                  })
                }
                className="flex-1 accent-gold-500 h-1"
              />
              <input
                id="price-range-max"
                type="range"
                min={priceRange[0]}
                max={priceRange[1]}
                value={filters.priceRange[1]}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    priceRange: [filters.priceRange[0], Number(e.target.value)],
                  })
                }
                className="flex-1 accent-gold-500 h-1"
              />
              <span className="text-sm text-cream-200/60">{formatPrice(filters.priceRange[1])}</span>
            </div>
          </div>

          {/* Clear All */}
          {activeFilterCount > 0 && (
            <button
              id="clear-filters"
              onClick={clearAllFilters}
              className="text-sm text-gold-400 hover:text-gold-500 font-medium transition-colors"
            >
              ✕ Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-sm">
        <p className="text-cream-300/40">
          Showing <span className="text-cream-100 font-medium">{totalResults}</span> interior{totalResults !== 1 ? 's' : ''}
        </p>
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap gap-2">
            {filters.categories.map((cat) => (
              <span
                key={cat}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/10 text-gold-400 text-xs font-medium border border-gold-500/20"
              >
                {cat}
                <button onClick={() => toggleCategory(cat)} className="hover:text-gold-300">×</button>
              </span>
            ))}
            {filters.styles.map((style) => (
              <span
                key={style}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/10 text-gold-400 text-xs font-medium border border-gold-500/20"
              >
                {style}
                <button onClick={() => toggleStyle(style)} className="hover:text-gold-300">×</button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
