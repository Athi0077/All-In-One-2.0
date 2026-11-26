import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Truck,
  ShieldCheck,
  RefreshCw,
  Package,
  Zap,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Shirt,
  Smartphone,
  Laptop,
  Sparkles,
  Lamp,
  Tv,
  Gift,
  Baby,
  ArrowRight,
  Scale,
  Tag,
} from 'lucide-react';
import api from '../services/api';
import { getFeaturedProducts, getProducts } from '../services/productService';
import { getCategories } from '../services/categoryService';
import ProductCard from '../components/ProductCard';
import { ProductSkeleton } from '../components/Skeleton';

const CATEGORY_ICON_MAP = {
  general: ShoppingBag,
  'kitchen-and-dining': Lamp,
  combo: Gift,
  'home-accessories': Lamp,
  'electronics-gadgets': Laptop,
  'personal-care': Sparkles,
  'health-and-wellness': ShieldCheck,
  'outdoor-and-travel': Truck,
  'yalli-products': Package,
  fashion: Shirt,
  mobiles: Smartphone,
  electronics: Laptop,
  beauty: Sparkles,
  home: Lamp,
  'home-appliance': Tv,
  mens: Shirt,
  womens: Sparkles,
  kids: Baby,
  gifts: Gift,
};

const spotlightSlides = [
  {
    id: 1,
    badge: 'SEASON SPOTLIGHT',
    title: 'Next-Gen Smartphones & Tech',
    subtitle: 'Up to 40% Off + Instant Bank Savings',
    cta: 'Shop Electronics',
    gradient: 'from-[#312E81] via-[#4F46E5] to-[#6366F1]',
    image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&q=80&w=900',
    link: '/products?category=electronics-gadgets',
  },
  {
    id: 2,
    badge: 'NEW ARRIVALS 2026',
    title: 'Curated Home & Lifestyle',
    subtitle: 'Min. 50% Off on Top Picks',
    cta: 'Explore Home',
    gradient: 'from-slate-900 via-indigo-950 to-violet-900',
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&q=80&w=900',
    link: '/products?category=home-accessories',
  },
  {
    id: 3,
    badge: 'SMART LIVING',
    title: 'Kitchen & Dining Essentials',
    subtitle: 'Upgrade Your Space Starting ₹99',
    cta: 'View Collection',
    gradient: 'from-emerald-900 via-teal-800 to-cyan-900',
    image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&q=80&w=900',
    link: '/products?category=kitchen-and-dining',
  },
];

const promoCards = [
  {
    title: 'Beauty & Grooming',
    subtitle: 'Up to 50% Off',
    tag: 'TRENDING',
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&q=80&w=700',
    link: '/products?category=womens',
  },
  {
    title: 'Footwear & Casuals',
    subtitle: 'Min. 40% Off',
    tag: 'TOP PICKS',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&q=80&w=700',
    link: '/products?category=mens',
  },
  {
    title: 'Audio & Accessories',
    subtitle: 'Best Value Deals',
    tag: 'BESTSELLER',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=700',
    link: '/products?sort=price_asc',
  },
];

const HomePage = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('for-you');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [storefrontConfig, setStorefrontConfig] = useState({ banners: [], flashSale: null });
  const [recentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
    } catch {
      return [];
    }
  });
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [featuredRes, categoriesRes, trendingRes, configRes] = await Promise.all([
          getFeaturedProducts(),
          getCategories(),
          getProducts('', 1, '', '', '', '', 'top_rated'),
          api.get('/orders/shipping-config').catch(() => ({ data: {} })),
        ]);
        setFeaturedProducts(featuredRes);
        setCategories(categoriesRes.filter((cat) => cat.slug !== 'yalli-products'));
        setTrendingProducts(trendingRes.products.slice(0, 8));
        if (configRes?.data) {
          setStorefrontConfig({
            banners: configRes.data.banners || [],
            flashSale: configRes.data.flashSale || null,
          });
        }
      } catch (error) {
        console.error('Error fetching home data', error);
      }
      setLoading(false);
    };

    fetchData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCarouselIndex((prev) => (prev + 1) % spotlightSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const handleCategoryClick = (item) => {
    setActiveCategory(item.id);
    if (item.id === 'all') {
      navigate(`/products?sort=random&t=${Date.now()}`);
      return;
    }
    if (item.slug) {
      navigate(`/products?category=${item.slug}`);
    }
  };

  const categoryStripItems = [
    { id: 'for-you', label: 'For You', slug: '', icon: ShoppingBag },
    { id: 'all', label: 'All', slug: 'all', icon: Sparkles },
    ...categories.map((cat) => ({
      id: cat.slug || cat._id,
      label: cat.name,
      slug: cat.slug,
      icon: CATEGORY_ICON_MAP[cat.slug] || Tag,
    })),
  ];

  const activeSlide = spotlightSlides[carouselIndex];

  return (
    <div className="flex flex-col min-h-screen bg-background pb-10">
      {/* Category Icon Strip */}
      <section className="bg-surface border-b border-border shadow-2xs">
        <div className="max-w-[1400px] mx-auto px-2 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-4 overflow-x-auto no-scrollbar py-2.5">
            {categoryStripItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCategoryClick(item)}
                  className={`group flex flex-col items-center min-w-[68px] sm:min-w-[78px] pb-1.5 border-b-2 transition-all cursor-pointer ${
                    isActive
                      ? 'border-primary text-primary'
                      : 'border-transparent text-text hover:text-primary'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center mb-1 transition-colors ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-primary'
                        : 'bg-background group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/40 text-text'
                    }`}
                  >
                    <Icon size={20} strokeWidth={1.8} />
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Flash Sale Banner (from Admin CMS) */}
      {storefrontConfig.flashSale?.isActive && (
        <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white py-2 px-4">
          <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-bold">
            <Zap size={16} className="fill-current" />
            <span>
              {storefrontConfig.flashSale.title} — {storefrontConfig.flashSale.discountPercent}% OFF!
            </span>
            {storefrontConfig.flashSale.endTime && (
              <span className="bg-black/25 px-2.5 py-0.5 rounded-full text-xs">
                Ends {new Date(storefrontConfig.flashSale.endTime).toLocaleDateString()}
              </span>
            )}
            <Link to="/products" className="underline ml-1">
              Shop Now →
            </Link>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="max-w-[1400px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 space-y-5">
        {/* Upgraded Hero Section: 1 Large Spotlight + 2 Side Deal Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Main Spotlight Carousel */}
          <div
            className={`lg:col-span-8 relative overflow-hidden rounded-3xl bg-gradient-to-r ${activeSlide.gradient} text-white min-h-[250px] sm:min-h-[300px] flex items-center justify-between p-6 sm:p-10 shadow-md`}
          >
            <div className="relative z-10 max-w-md">
              <span className="inline-block text-[11px] font-extrabold tracking-widest uppercase bg-amber-400 text-slate-950 px-2.5 py-1 rounded-full mb-3">
                {activeSlide.badge}
              </span>
              <h1 className="text-2xl sm:text-4xl font-black leading-tight mb-2">
                {activeSlide.title}
              </h1>
              <p className="text-sm sm:text-base text-white/85 mb-5">{activeSlide.subtitle}</p>
              <Link
                to={activeSlide.link}
                className="inline-flex items-center gap-2 bg-white text-slate-900 hover:bg-amber-300 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-sm transition-colors"
              >
                <span>{activeSlide.cta}</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="hidden sm:block relative z-10 w-48 md:w-60 h-48 md:h-56 rounded-2xl overflow-hidden shadow-2xl border border-white/15 flex-shrink-0">
              <img
                src={activeSlide.image}
                alt={activeSlide.title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Carousel Arrows */}
            <button
              type="button"
              onClick={() =>
                setCarouselIndex((prev) => (prev - 1 + spotlightSlides.length) % spotlightSlides.length)
              }
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors z-20"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => setCarouselIndex((prev) => (prev + 1) % spotlightSlides.length)}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors z-20"
            >
              <ChevronRight size={18} />
            </button>

            {/* Pagination Dots */}
            <div className="absolute bottom-4 left-6 sm:left-10 flex items-center gap-1.5 z-20">
              {spotlightSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCarouselIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === carouselIndex ? 'w-6 bg-amber-400' : 'w-2 bg-white/40'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* 2 Right Side Feature Cards */}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4">
            <Link
              to="/price-comparison"
              className="group relative overflow-hidden rounded-3xl bg-surface border border-border p-5 flex items-center justify-between shadow-xs hover:shadow-md transition-all"
            >
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-full mb-2">
                  <Scale size={11} /> Smart Tool
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-text group-hover:text-primary transition-colors">
                  Compare Prices
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Find the lowest price across stores
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-primary flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                <Scale size={24} />
              </div>
            </Link>

            <Link
              to="/products?sort=price_asc"
              className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 p-5 flex items-center justify-between shadow-xs hover:shadow-md transition-all"
            >
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-slate-950/15 px-2 py-0.5 rounded-full mb-2">
                  <Tag size={11} /> Limited Time
                </span>
                <h3 className="text-base sm:text-lg font-extrabold">Flash Value Deals</h3>
                <p className="text-xs text-slate-900/80 mt-0.5 font-medium">
                  Save up to 60% on top picks →
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/30 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                <Zap size={24} />
              </div>
            </Link>
          </div>
        </section>

        {/* 3-Card Promo Trio */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {promoCards.map((card) => (
            <Link
              key={card.title}
              to={card.link}
              className="group relative overflow-hidden rounded-2xl bg-surface border border-border h-44 sm:h-48 shadow-2xs hover:shadow-md transition-all"
            >
              <img
                src={card.image}
                alt={card.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
              <span className="absolute top-3 right-3 bg-white/90 text-slate-900 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                {card.tag}
              </span>
              <div className="absolute bottom-3.5 left-4 right-4 text-white">
                <p className="text-xs font-bold text-amber-300">{card.subtitle}</p>
                <h3 className="text-base sm:text-lg font-extrabold leading-snug">{card.title}</h3>
              </div>
            </Link>
          ))}
        </section>

        {/* Featured Products Section */}
        <section className="bg-surface rounded-2xl border border-border shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-text">
                Best Deals on Top Products
              </h2>
              <p className="text-xs text-text-muted mt-0.5">Hand-picked featured items for you</p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
            >
              <span>View All</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {loading
              ? [1, 2, 3, 4].map((n) => <ProductSkeleton key={n} />)
              : featuredProducts.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
          </div>
        </section>

        {/* Dynamic Categories Strip */}
        {categories.length > 0 && (
          <section className="bg-surface rounded-2xl border border-border shadow-2xs p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-xl font-extrabold text-text">Shop by Category</h2>
              <Link to="/products" className="text-xs sm:text-sm font-semibold text-primary hover:underline">
                Explore All →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat._id}
                  to={`/products?category=${cat.slug}`}
                  className="group flex flex-col items-center p-2.5 rounded-xl border border-border/70 hover:border-primary hover:shadow-sm transition-all text-center bg-background/50"
                >
                  <div className="w-16 h-16 rounded-lg overflow-hidden mb-2 bg-white">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-primary">
                        <Package size={24} />
                      </div>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-text group-hover:text-primary line-clamp-1">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed Products */}
        {recentlyViewed.length > 0 && (
          <section className="bg-surface rounded-2xl border border-border shadow-2xs p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-text">Recently Viewed</h2>
                <p className="text-xs text-text-muted mt-0.5">Pick up right where you left off</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {recentlyViewed.slice(0, 4).map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          </section>
        )}

        {/* Trending Now */}
        <section className="bg-surface rounded-2xl border border-border shadow-2xs p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-text">Trending & Top Rated</h2>
              <p className="text-xs text-text-muted mt-0.5">Most loved products by our shoppers</p>
            </div>
            <Link
              to="/products?sort=top_rated"
              className="inline-flex items-center gap-1.5 bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
            >
              <span>See More</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {loading
              ? [1, 2, 3, 4].map((n) => <ProductSkeleton key={n} />)
              : trendingProducts.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
          </div>
        </section>

        {/* Value Proposition Strip */}
        <section className="bg-surface rounded-2xl border border-border shadow-2xs p-4 sm:p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-primary flex items-center justify-center flex-shrink-0">
                <Package size={22} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-text">Wide Collection</h4>
                <p className="text-xs text-text-muted">Top brands & categories</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-green-50 dark:bg-green-950/50 text-green-600 flex items-center justify-center flex-shrink-0">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-text">100% Secure</h4>
                <p className="text-xs text-text-muted">Verified safe payments</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center flex-shrink-0">
                <Truck size={22} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-text">Fast Delivery</h4>
                <p className="text-xs text-text-muted">Quick doorstep shipping</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center flex-shrink-0">
                <RefreshCw size={22} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-text">Easy Returns</h4>
                <p className="text-xs text-text-muted">Hassle-free 30-day policy</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default HomePage;
