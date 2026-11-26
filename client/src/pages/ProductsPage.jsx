import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getProducts, getProductFacets } from '../services/productService';
import { getCategories } from '../services/categoryService';
import ProductCard from '../components/ProductCard';
import { ProductSkeleton } from '../components/Skeleton';
import { Filter, Search, X, Star } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import { Search as SearchIcon } from 'lucide-react';
import { Helmet } from 'react-helmet-async';

const COLORS = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Black', hex: '#000000' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Gray', hex: '#6b7280' },
  { name: 'Brown', hex: '#8b4513' },
  { name: 'Cyan', hex: '#06b6d4' }
];

const PRICE_PRESETS = [
  { label: 'Under ₹200', min: '', max: '200' },
  { label: '₹200 – ₹500', min: '200', max: '500' },
  { label: '₹500 – ₹1000', min: '500', max: '1000' },
  { label: '₹1000+', min: '1000', max: '' },
];

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [facets, setFacets] = useState({ brands: [], sizes: [] });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  
  const keyword = searchParams.get('keyword') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || '';
  const color = searchParams.get('color') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const rating = searchParams.get('rating') || '';
  const inStock = searchParams.get('inStock') === 'true';
  const deals = searchParams.get('deals') === 'true';
  const freeShipping = searchParams.get('freeShipping') === 'true';
  const size = searchParams.get('size') || '';
  const refreshKey = searchParams.get('t') || '';

  const [priceMinInput, setPriceMinInput] = useState(minPrice);
  const [priceMaxInput, setPriceMaxInput] = useState(maxPrice);

  useEffect(() => {
    setPriceMinInput(minPrice);
    setPriceMaxInput(maxPrice);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    getProductFacets()
      .then((data) => setFacets({ brands: data.brands || [], sizes: data.sizes || [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const [data, categoriesData] = await Promise.all([
          getProducts(keyword, page, category, minPrice, maxPrice, color, sort, {
            rating,
            inStock,
            deals,
            freeShipping,
            size,
          }),
          getCategories()
        ]);
        setProducts(data.products);
        setPages(data.pages);
        setTotal(data.total);
        setCategoriesList(categoriesData.filter((cat) => cat.slug !== 'yalli-products'));
      } catch (error) {
        console.error('Error fetching products', error);
      }
      setLoading(false);
    };

    fetchProducts();
    window.scrollTo(0, 0);
  }, [keyword, page, category, sort, color, minPrice, maxPrice, rating, inStock, deals, freeShipping, size, refreshKey]);

  const handleSortChange = (e) => {
    const newSort = e.target.value;
    const params = new URLSearchParams(location.search);
    if (newSort) params.set('sort', newSort);
    else params.delete('sort');
    params.set('page', '1');
    setPage(1);
    navigate(`/products?${params.toString()}`);
  };

  const handleFilterChange = (type, value) => {
    const params = new URLSearchParams(location.search);
    if (value) params.set(type, value);
    else params.delete(type);
    params.set('page', '1');
    setPage(1);
    navigate(`/products?${params.toString()}`);
  };

  const handlePriceRangeApply = (minVal, maxVal) => {
    const params = new URLSearchParams(location.search);
    if (minVal !== '' && minVal !== null && minVal !== undefined) params.set('minPrice', String(minVal));
    else params.delete('minPrice');
    if (maxVal !== '' && maxVal !== null && maxVal !== undefined) params.set('maxPrice', String(maxVal));
    else params.delete('maxPrice');
    params.set('page', '1');
    setPage(1);
    navigate(`/products?${params.toString()}`);
  };

  const hasActiveFilters = Boolean(
    category || color || minPrice || maxPrice || rating || inStock || deals || freeShipping || size
  );

  const activeCategoryName = categoriesList.find((c) => c.slug === category)?.name || category;

  const activeChips = [
    category && { key: 'category', label: `Category: ${activeCategoryName}`, onRemove: () => handleFilterChange('category', '') },
    (minPrice || maxPrice) && {
      key: 'price',
      label: `Price: ${minPrice ? `₹${minPrice}` : '₹0'} – ${maxPrice ? `₹${maxPrice}` : 'Any'}`,
      onRemove: () => handlePriceRangeApply('', ''),
    },
    rating && { key: 'rating', label: `${rating}★ & above`, onRemove: () => handleFilterChange('rating', '') },
    color && { key: 'color', label: `Color: ${color}`, onRemove: () => handleFilterChange('color', '') },
    size && { key: 'size', label: `Size: ${size}`, onRemove: () => handleFilterChange('size', '') },
    inStock && { key: 'inStock', label: 'In Stock Only', onRemove: () => handleFilterChange('inStock', '') },
    deals && { key: 'deals', label: 'Deals Only', onRemove: () => handleFilterChange('deals', '') },
    freeShipping && { key: 'freeShipping', label: 'Free Delivery', onRemove: () => handleFilterChange('freeShipping', '') },
  ].filter(Boolean);

  const clearFilters = () => {
    setPage(1);
    navigate('/products');
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pages) {
      setPage(newPage);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Helmet>
        <title>{keyword ? `Search: ${keyword}` : category ? `${category.charAt(0).toUpperCase() + category.slice(1)}` : 'All Products'} - AllinOne Store</title>
        <meta name="description" content="Browse our wide selection of premium products." />
      </Helmet>
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900">
            {keyword ? `Search Results for "${keyword}"` : category ? `${category.charAt(0).toUpperCase() + category.slice(1)}` : 'All Products'}
          </h1>
          <p className="text-gray-500 mt-1">Showing {products.length} of {total} products</p>
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          <button 
            className="md:hidden flex items-center justify-center gap-2 flex-1 border border-gray-300 rounded-lg py-2 px-4 font-medium"
            onClick={() => setShowMobileFilters(true)}
          >
            <Filter size={20} /> Filters
          </button>
          
          <select 
            value={sort} 
            onChange={handleSortChange}
            className="flex-1 md:w-48 border border-gray-300 rounded-lg py-2 px-4 focus:ring-primary focus:border-primary outline-none"
          >
            <option value="">Sort By: Default</option>
            <option value="random">Random / Shuffle</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="top_rated">Top Rated</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Desktop Sidebar Filters */}
        <aside className={`w-full md:w-64 flex-shrink-0 ${showMobileFilters ? 'fixed inset-0 z-50 bg-white p-6 overflow-y-auto' : 'hidden md:block'}`}>
          {showMobileFilters && (
            <div className="flex justify-between items-center mb-6 md:hidden">
              <h2 className="text-xl font-bold">Filters</h2>
              <button onClick={() => setShowMobileFilters(false)}><X size={24} /></button>
            </div>
          )}

          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-gray-900">Filters</h3>
              {hasActiveFilters && (
                <button onClick={clearFilters} className="text-sm text-primary hover:underline">Clear All</button>
              )}
            </div>

            {/* Category Filter */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Categories</h4>
              <div className="space-y-2">
                {categoriesList.map((cat) => (
                  <label key={cat._id} className="flex items-center gap-3 cursor-pointer">
                    <input 
                      type="radio" 
                      name="category"
                      checked={category === cat.slug}
                      onChange={() => handleFilterChange('category', cat.slug)}
                      className="w-4 h-4 text-primary focus:ring-primary border-gray-300" 
                    />
                    <span className={`text-sm ${category === cat.slug ? 'font-semibold text-primary' : 'text-gray-600'}`}>
                      {cat.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Price Range Filter */}
            <div className="border-t border-gray-100 pt-5">
              <h4 className="font-semibold text-gray-900 mb-3">Price Range</h4>
              <div className="flex flex-wrap gap-2 mb-3">
                {PRICE_PRESETS.map((preset) => {
                  const isActive = minPrice === preset.min && maxPrice === preset.max;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handlePriceRangeApply(isActive ? '' : preset.min, isActive ? '' : preset.max)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
                        isActive
                          ? 'bg-primary text-white border-primary font-semibold'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-primary'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePriceRangeApply(priceMinInput, priceMaxInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="number"
                  min="0"
                  placeholder="Min"
                  value={priceMinInput}
                  onChange={(e) => setPriceMinInput(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                />
                <span className="text-gray-400 text-sm">–</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Max"
                  value={priceMaxInput}
                  onChange={(e) => setPriceMaxInput(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-gray-900 text-white text-xs font-semibold rounded-lg hover:bg-primary transition-colors"
                >
                  Go
                </button>
              </form>
            </div>

            {/* Customer Rating Filter */}
            <div className="border-t border-gray-100 pt-5">
              <h4 className="font-semibold text-gray-900 mb-3">Customer Rating</h4>
              <div className="space-y-2">
                {['4', '3', '2'].map((r) => {
                  const isActive = rating === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleFilterChange('rating', isActive ? '' : r)}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                        isActive ? 'bg-indigo-50 text-primary font-semibold' : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span className="flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: Number(r) }).map((_, idx) => (
                          <Star key={idx} size={14} className="fill-current" />
                        ))}
                      </span>
                      <span>{r}★ & above</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Availability, Deals & Delivery */}
            <div className="border-t border-gray-100 pt-5 space-y-2.5">
              <h4 className="font-semibold text-gray-900 mb-2">Availability & Offers</h4>
              <label className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => handleFilterChange('inStock', e.target.checked ? 'true' : '')}
                  className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300"
                />
                <span>In Stock Only</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={deals}
                  onChange={(e) => handleFilterChange('deals', e.target.checked ? 'true' : '')}
                  className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300"
                />
                <span>Deals & Discounts Only</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={freeShipping}
                  onChange={(e) => handleFilterChange('freeShipping', e.target.checked ? 'true' : '')}
                  className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300"
                />
                <span>Free Delivery</span>
              </label>
            </div>

            {/* Size Filter */}
            {facets.sizes.length > 0 && (
              <div className="border-t border-gray-100 pt-5">
                <h4 className="font-semibold text-gray-900 mb-3">Size</h4>
                <div className="flex flex-wrap gap-2">
                  {facets.sizes.map((s) => {
                    const isActive = size === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleFilterChange('size', isActive ? '' : s)}
                        className={`px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-primary'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Color Filter */}
            <div className="border-t border-gray-100 pt-5">
              <h4 className="font-semibold text-gray-900 mb-3">Color</h4>
              <div className="grid grid-cols-6 gap-3">
                {COLORS.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => handleFilterChange('color', color === c.name ? '' : c.name)}
                    className={`w-8 h-8 rounded-full border-2 focus:outline-none transition-all ${color === c.name ? 'border-primary scale-110 shadow-md' : 'border-gray-200 hover:scale-110'}`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                    aria-label={`Filter by ${c.name}`}
                  />
                ))}
              </div>
            </div>

            {showMobileFilters && (
              <button 
                onClick={() => setShowMobileFilters(false)}
                className="w-full bg-primary text-white py-3 rounded-xl font-bold mt-8"
              >
                Apply Filters
              </button>
            )}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="flex-1 min-w-0">
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-primary text-xs font-semibold hover:bg-indigo-100 transition-colors"
                >
                  <span>{chip.label}</span>
                  <X size={13} />
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-gray-500 hover:text-primary underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map(n => <ProductSkeleton key={n} />)}
            </div>
          ) : products.length === 0 ? (
            <EmptyState 
              icon={SearchIcon}
              title="No products found"
              description="Try adjusting your search or filters to find what you're looking for."
              actionLabel="Clear Filters"
              actionLink="/products"
            />
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {products.map(product => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {pages > 1 && (
                <div className="flex flex-wrap justify-center items-center mt-12 gap-2">
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page === 1}
                    className="px-3 sm:px-4 py-2 border rounded-lg disabled:opacity-50 hover:bg-gray-50 transition-colors text-sm"
                  >
                    Previous
                  </button>
                  <div className="flex flex-wrap justify-center gap-1">
                    {Array.from({ length: pages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2)
                      .reduce((acc, p, idx, arr) => {
                        if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((item, idx) =>
                        item === '...' ? (
                          <span key={`dots-${idx}`} className="w-8 h-10 flex items-center justify-center text-gray-400">
                            ...
                          </span>
                        ) : (
                          <button
                            key={item}
                            onClick={() => handlePageChange(item)}
                            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg font-medium text-sm transition-colors ${
                              page === item ? 'bg-primary text-white' : 'border hover:bg-gray-50'
                            }`}
                          >
                            {item}
                          </button>
                        )
                      )}
                  </div>
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page === pages}
                    className="px-3 sm:px-4 py-2 border rounded-lg disabled:opacity-50 hover:bg-gray-50 transition-colors text-sm"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductsPage;
