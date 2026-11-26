import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, Clock } from 'lucide-react';
import { getProducts } from '../services/productService';
import { getImageUrl } from '../utils/getImageUrl';

const SearchBar = ({
  onSearchCallback,
  placeholder = 'Search for Products, Brands and More',
  className = '',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('recentSearches') || '[]');
    } catch {
      return [];
    }
  });
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    const fetchSuggestions = async () => {
      setLoading(true);
      try {
        const response = await getProducts(searchQuery, 1);
        setSuggestions(response.products.slice(0, 6));
        setShowDropdown(true);
      } catch (error) {
        console.error('Error fetching suggestions', error);
      } finally {
        setLoading(false);
      }
    };

    const debounceTimer = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(debounceTimer);
  }, [searchQuery]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      const updated = [trimmed, ...recentSearches.filter((s) => s !== trimmed)].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('recentSearches', JSON.stringify(updated));
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
      setShowDropdown(false);
      if (onSearchCallback) onSearchCallback();
    }
  };

  const handleSuggestionClick = () => {
    setShowDropdown(false);
    if (onSearchCallback) onSearchCallback();
  };

  return (
    <div className={`relative w-full ${className}`} ref={dropdownRef}>
      <form onSubmit={handleSearch} className="w-full relative">
        <Search
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
          size={18}
        />
        <input
          type="text"
          placeholder={placeholder}
          className="w-full pl-10 pr-4 py-2.5 text-sm bg-indigo-50/70 dark:bg-slate-800 text-text border border-indigo-200 dark:border-slate-600 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all outline-none placeholder-text-muted"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0 || recentSearches.length > 0) setShowDropdown(true);
          }}
        />
      </form>

      {showDropdown && searchQuery.trim() === '' && recentSearches.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-surface rounded-xl shadow-xl border border-border z-50 p-3">
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Recent Searches
            </span>
            <button
              type="button"
              onClick={() => {
                setRecentSearches([]);
                localStorage.removeItem('recentSearches');
              }}
              className="text-xs text-primary hover:underline font-medium"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-col divide-y divide-border/50">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setSearchQuery(term);
                  navigate(`/search?q=${encodeURIComponent(term)}`);
                  setShowDropdown(false);
                }}
                className="flex items-center gap-2.5 px-2 py-2 hover:bg-background text-sm text-text text-left rounded-lg"
              >
                <Clock size={14} className="text-text-muted" />
                <span className="truncate">{term}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {showDropdown && searchQuery.trim() !== '' && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-surface rounded-xl shadow-xl border border-border z-50 overflow-hidden">
          {loading ? (
            <div className="p-4 text-center text-sm text-text-muted flex items-center justify-center space-x-2">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              <span>Searching...</span>
            </div>
          ) : suggestions.length > 0 ? (
            <ul className="max-h-96 overflow-y-auto divide-y divide-border/50">
              {suggestions.map((product) => (
                <li key={product._id} className="hover:bg-background transition-colors">
                  <Link
                    to={`/products/${product._id}`}
                    className="flex items-center p-2.5"
                    onClick={handleSuggestionClick}
                  >
                    <div className="w-10 h-10 flex-shrink-0 bg-white rounded-lg overflow-hidden mr-3 border border-border">
                      <img
                        src={getImageUrl(product.images?.[0])}
                        alt={product.name}
                        className="w-full h-full object-contain p-0.5"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{product.name}</p>
                      {product.category && (
                        <p className="text-xs text-primary truncate">
                          in {typeof product.category === 'object' ? product.category.name : product.category}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 text-center text-sm text-text-muted">
              No results found for "{searchQuery}"
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchBar;
