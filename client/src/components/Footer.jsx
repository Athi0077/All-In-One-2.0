import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-[#0F172A] text-white pt-12 pb-6 mt-auto border-t border-slate-800">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 font-extrabold text-lg mb-3">
              <span className="w-6 h-6 rounded-lg bg-amber-400 text-slate-900 flex items-center justify-center">
                <ShoppingBag size={14} />
              </span>
              <span>
                AllinOne<span className="text-amber-400">.</span>
              </span>
            </Link>
            <ul className="space-y-2 text-xs text-slate-300 mt-2">
              <li>
                <Link to="/about" className="hover:text-amber-300 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-amber-300 transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/blog" className="hover:text-amber-300 transition-colors">
                  AllinOne Stories
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-amber-300 transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3.5">
              Categories
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link to="/products?category=mens" className="hover:text-amber-300 transition-colors">
                  Men's Fashion
                </Link>
              </li>
              <li>
                <Link to="/products?category=womens" className="hover:text-amber-300 transition-colors">
                  Women's Fashion
                </Link>
              </li>
              <li>
                <Link to="/products?category=kids" className="hover:text-amber-300 transition-colors">
                  Kids
                </Link>
              </li>
              <li>
                <Link to="/products?category=home-appliance" className="hover:text-amber-300 transition-colors">
                  Home & Appliances
                </Link>
              </li>
              <li>
                <Link to="/products?category=gift" className="hover:text-amber-300 transition-colors">
                  Gifts
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3.5">
              Help
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link to="/orders" className="hover:text-amber-300 transition-colors">
                  Track Orders
                </Link>
              </li>
              <li>
                <Link to="/shipping" className="hover:text-amber-300 transition-colors">
                  Shipping Info
                </Link>
              </li>
              <li>
                <Link to="/returns" className="hover:text-amber-300 transition-colors">
                  Cancellation & Returns
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-amber-300 transition-colors">
                  Help Center
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3.5">
              Consumer Policy
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link to="/terms" className="hover:text-amber-300 transition-colors">
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-amber-300 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/price-comparison" className="hover:text-amber-300 transition-colors">
                  Price Comparison
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-400 gap-3">
          <p>© {new Date().getFullYear()} AllinOne Store. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span className="text-amber-400 font-semibold">100% Secure Payments</span>
            <span>•</span>
            <span>Fast Delivery</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
