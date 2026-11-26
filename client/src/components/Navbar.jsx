import React, { useContext, useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Heart,
  User,
  Menu,
  X,
  LogOut,
  Package,
  Settings,
  Sun,
  Moon,
  MapPin,
  ChevronDown,
  ChevronRight,
  ShoppingBag,
  Sparkles,
  Scale,
} from 'lucide-react';
import { CartContext } from '../context/CartContext';
import { WishlistContext } from '../context/WishlistContext';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import SearchBar from './SearchBar';

const Navbar = () => {
  const { cartCount } = useContext(CartContext);
  const { wishlist } = useContext(WishlistContext);
  const { user, logout } = useContext(AuthContext);
  const { darkMode, toggleDarkMode } = useContext(ThemeContext);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isLocationOpen, setIsLocationOpen] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState(() => {
    return localStorage.getItem('deliveryLocation') || '';
  });
  const [locationInput, setLocationInput] = useState(deliveryLocation);

  const profileRef = useRef(null);
  const moreRef = useRef(null);
  const locationRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setIsProfileOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target)) setIsMoreOpen(false);
      if (locationRef.current && !locationRef.current.contains(e.target)) setIsLocationOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    setIsProfileOpen(false);
    navigate('/');
  };

  const handleSaveLocation = (e) => {
    e.preventDefault();
    const trimmed = locationInput.trim();
    setDeliveryLocation(trimmed);
    if (trimmed) {
      localStorage.setItem('deliveryLocation', trimmed);
    } else {
      localStorage.removeItem('deliveryLocation');
    }
    setIsLocationOpen(false);
  };

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-50 shadow-xs">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8">
        {/* Top Utility Strip (AllinOne Brand + Quick Pills + Delivery Location) */}
        <div className="hidden md:flex items-center justify-between pt-2.5 pb-1.5">
          <div className="flex items-center gap-2.5">
            {/* Custom AllinOne Gradient Brand Badge */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-[#4F46E5] to-[#6366F1] hover:from-[#4338CA] hover:to-[#4F46E5] text-white px-3.5 py-1.5 rounded-xl font-extrabold text-sm tracking-tight shadow-xs transition-all"
            >
              <span className="w-5 h-5 rounded-md bg-amber-400 text-slate-900 flex items-center justify-center">
                <ShoppingBag size={13} />
              </span>
              <span>
                AllinOne<span className="text-amber-300">.</span>
              </span>
            </Link>

            {/* Quick Feature Pills */}
            <Link
              to="/products?sort=price_asc"
              className="inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-xl font-semibold text-xs border border-amber-200/70 dark:border-amber-800/50 transition-colors"
            >
              <Sparkles size={13} className="text-amber-500" />
              <span>Top Deals</span>
            </Link>

            <Link
              to="/price-comparison"
              className="inline-flex items-center gap-1.5 bg-background hover:bg-indigo-50 dark:hover:bg-slate-700 text-text px-3 py-1.5 rounded-xl font-semibold text-xs border border-border/70 transition-colors"
            >
              <Scale size={13} className="text-primary" />
              <span>Price Compare</span>
            </Link>
          </div>

          {/* Delivery Location */}
          <div className="relative" ref={locationRef}>
            <button
              type="button"
              onClick={() => setIsLocationOpen(!isLocationOpen)}
              className="flex items-center gap-1 text-xs text-text hover:text-primary transition-colors"
            >
              <MapPin size={14} className="text-primary" />
              <span className="font-semibold">
                {deliveryLocation ? `Deliver to ${deliveryLocation}` : 'Location not set'}
              </span>
              <span className="text-primary font-medium flex items-center ml-0.5">
                {deliveryLocation ? 'Change' : 'Select delivery location'}
                <ChevronRight size={13} />
              </span>
            </button>

            {isLocationOpen && (
              <form
                onSubmit={handleSaveLocation}
                className="absolute right-0 mt-2 w-72 bg-surface rounded-xl shadow-xl border border-border p-3.5 z-50"
              >
                <p className="text-xs font-bold text-text mb-2">Enter City or Pincode</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    placeholder="e.g. Chennai - 600001"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-border rounded-lg bg-background text-text outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-primary text-white text-xs font-semibold rounded-lg hover:bg-primary-hover"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Main Header Row */}
        <div className="flex items-center justify-between gap-3 sm:gap-6 py-2.5 md:pb-3 md:pt-1">
          {/* Mobile Brand Badge */}
          <div className="flex md:hidden items-center flex-shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white px-2.5 py-1 rounded-lg font-extrabold text-sm tracking-tight"
            >
              <span className="w-4 h-4 rounded bg-amber-400 text-slate-900 flex items-center justify-center">
                <ShoppingBag size={11} />
              </span>
              <span>
                AllinOne<span className="text-amber-300">.</span>
              </span>
            </Link>
          </div>

          {/* Search Bar */}
          <div className="hidden md:block flex-1 max-w-3xl">
            <SearchBar />
          </div>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-5 flex-shrink-0">
            {user ? (
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-1.5 text-sm font-medium text-text hover:text-primary transition-colors py-1.5 px-2.5 rounded-xl hover:bg-background"
                >
                  <div className="w-6 h-6 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-bold">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
                  <ChevronDown size={15} className={`transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 bg-surface rounded-xl shadow-xl border border-border py-2 z-50">
                    <div className="px-4 py-2 border-b border-border mb-1">
                      <p className="text-sm font-bold text-text truncate">{user.name}</p>
                      <p className="text-xs text-text-muted truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                    >
                      <User size={15} className="mr-2.5 text-primary" /> My Profile
                    </Link>
                    <Link
                      to="/orders"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                    >
                      <Package size={15} className="mr-2.5 text-primary" /> Orders
                    </Link>
                    <Link
                      to="/wishlist"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center justify-between px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                    >
                      <span className="flex items-center">
                        <Heart size={15} className="mr-2.5 text-primary" /> Wishlist
                      </span>
                      {wishlist?.length > 0 && (
                        <span className="text-xs bg-primary/10 text-primary font-bold px-1.5 py-0.5 rounded-full">
                          {wishlist.length}
                        </span>
                      )}
                    </Link>
                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                      >
                        <Settings size={15} className="mr-2.5 text-primary" /> Admin Panel
                      </Link>
                    )}
                    <div className="border-t border-border mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors text-left"
                      >
                        <LogOut size={15} className="mr-2.5" /> Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 text-sm font-semibold text-primary hover:bg-primary hover:text-white border border-primary/30 px-3.5 py-1.5 rounded-xl transition-colors"
              >
                <User size={16} />
                <span>Login</span>
              </Link>
            )}

            {/* More Dropdown */}
            <div className="relative" ref={moreRef}>
              <button
                onClick={() => setIsMoreOpen(!isMoreOpen)}
                className="flex items-center gap-1 text-sm font-medium text-text hover:text-primary px-2 py-1.5 rounded-xl hover:bg-background transition-colors"
              >
                <span>More</span>
                <ChevronDown size={15} className={`transition-transform ${isMoreOpen ? 'rotate-180' : ''}`} />
              </button>

              {isMoreOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-surface rounded-xl shadow-xl border border-border py-2 z-50">
                  <Link
                    to="/products"
                    onClick={() => setIsMoreOpen(false)}
                    className="flex items-center px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                  >
                    <ShoppingBag size={15} className="mr-2.5 text-primary" /> All Products
                  </Link>
                  <Link
                    to="/wishlist"
                    onClick={() => setIsMoreOpen(false)}
                    className="flex items-center justify-between px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                  >
                    <span className="flex items-center">
                      <Heart size={15} className="mr-2.5 text-primary" /> Wishlist
                    </span>
                    {wishlist?.length > 0 && (
                      <span className="text-xs font-bold text-primary">{wishlist.length}</span>
                    )}
                  </Link>
                  <Link
                    to="/price-comparison"
                    onClick={() => setIsMoreOpen(false)}
                    className="flex items-center px-4 py-2 text-sm text-text hover:bg-background transition-colors"
                  >
                    <Scale size={15} className="mr-2.5 text-primary" /> Compare Prices
                  </Link>
                  <button
                    onClick={() => {
                      toggleDarkMode();
                      setIsMoreOpen(false);
                    }}
                    className="w-full flex items-center px-4 py-2 text-sm text-text hover:bg-background transition-colors text-left"
                  >
                    {darkMode ? (
                      <>
                        <Sun size={15} className="mr-2.5 text-amber-500" /> Light Mode
                      </>
                    ) : (
                      <>
                        <Moon size={15} className="mr-2.5 text-primary" /> Dark Mode
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Cart */}
            <Link
              to="/cart"
              className="flex items-center gap-2 text-sm font-semibold text-text hover:text-primary transition-colors relative py-1.5 px-2.5 rounded-xl hover:bg-background"
            >
              <div className="relative">
                <ShoppingCart size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-amber-500 text-slate-950 text-[10px] font-extrabold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </div>
              <span>Cart</span>
            </Link>
          </div>

          {/* Mobile Actions */}
          <div className="md:hidden flex items-center gap-3">
            <button
              onClick={toggleDarkMode}
              className="p-1.5 text-text hover:text-primary rounded-full"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <Link to="/cart" className="text-text hover:text-primary transition-colors relative">
              <ShoppingCart size={22} />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-amber-500 text-slate-950 text-[10px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-text hover:text-primary focus:outline-none"
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden pb-2.5">
          <SearchBar placeholder="Search for Products, Brands and More" />
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-surface border-t border-border absolute w-full shadow-xl z-50">
          <div className="px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-1">
              <Link to="/products" onClick={() => setIsMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                Shop All Products
              </Link>
              <Link to="/products?category=mens" onClick={() => setIsMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                Mens Fashion
              </Link>
              <Link to="/products?category=womens" onClick={() => setIsMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                Womens Fashion
              </Link>
              <Link to="/products?category=kids" onClick={() => setIsMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                Kids
              </Link>
              <Link to="/price-comparison" onClick={() => setIsMenuOpen(false)} className="px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                Price Compare
              </Link>
            </div>

            <div className="border-t border-border pt-3">
              {user ? (
                <div className="space-y-1">
                  <div className="px-3 py-2">
                    <p className="text-sm font-bold text-text">{user.name}</p>
                    <p className="text-xs text-text-muted">{user.email}</p>
                  </div>
                  <Link to="/profile" onClick={() => setIsMenuOpen(false)} className="flex items-center px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                    <User size={18} className="mr-3 text-primary" /> My Profile
                  </Link>
                  <Link to="/wishlist" onClick={() => setIsMenuOpen(false)} className="flex items-center px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                    <Heart size={18} className="mr-3 text-primary" /> Wishlist ({wishlist?.length || 0})
                  </Link>
                  <Link to="/orders" onClick={() => setIsMenuOpen(false)} className="flex items-center px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                    <Package size={18} className="mr-3 text-primary" /> My Orders
                  </Link>
                  {user.role === 'admin' && (
                    <Link to="/admin" onClick={() => setIsMenuOpen(false)} className="flex items-center px-3 py-2.5 text-sm font-medium text-text rounded-lg hover:bg-background">
                      <Settings size={18} className="mr-3 text-primary" /> Admin Panel
                    </Link>
                  )}
                  <button onClick={handleLogout} className="w-full flex items-center px-3 py-2.5 text-sm font-medium text-red-600 rounded-lg hover:bg-red-50 text-left">
                    <LogOut size={18} className="mr-3" /> Logout
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link to="/login" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center px-4 py-2.5 border border-border text-text text-sm font-medium rounded-xl">
                    Login
                  </Link>
                  <Link to="/register" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-xl">
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
