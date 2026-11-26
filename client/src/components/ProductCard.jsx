import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Eye, Star } from 'lucide-react';
import { CartContext } from '../context/CartContext';
import { WishlistContext } from '../context/WishlistContext';
import { getImageUrl } from '../utils/getImageUrl';
import toast from 'react-hot-toast';
import QuickViewModal from './QuickViewModal';
import ComparePricesButton from './ComparePricesButton';

const ProductCard = ({ product }) => {
  const { addToCart } = useContext(CartContext);
  const { isInWishlist, toggleWishlist } = useContext(WishlistContext);
  const [showQuickView, setShowQuickView] = React.useState(false);
  const [currentImgIndex, setCurrentImgIndex] = React.useState(0);

  React.useEffect(() => {
    if (product.images && product.images.length > 1) {
      const interval = setInterval(() => {
        setCurrentImgIndex((prev) => (prev === 0 ? 1 : 0));
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [product.images]);

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    toast.success('Added to cart');
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  const isWished = isInWishlist(product._id);
  const discountPercent = product.discountPrice
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;
  const currentPrice = product.discountPrice || product.price;

  return (
    <div className="group bg-surface rounded-2xl border border-border overflow-hidden hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 relative flex flex-col h-full min-w-0">
      {/* Top Badge */}
      <div className="absolute top-3 left-3 flex flex-col gap-1 z-10">
        {product.isFeatured && (
          <span className="bg-primary text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide shadow-xs">
            Featured
          </span>
        )}
      </div>

      {/* Wishlist & Quick View */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-full text-gray-400 hover:text-red-500 transition-colors shadow-xs border border-border/50"
        >
          <Heart size={16} className={isWished ? 'fill-red-500 text-red-500' : ''} />
        </button>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowQuickView(true);
          }}
          className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-full text-gray-400 hover:text-primary transition-colors shadow-xs border border-border/50"
          title="Quick View"
        >
          <Eye size={16} />
        </button>
      </div>

      {/* Product Image */}
      <Link
        to={`/products/${product._id}`}
        className="block relative aspect-square w-full overflow-hidden bg-white p-3"
      >
        <img
          src={getImageUrl(product.images?.[0])}
          alt={product.name}
          className={`absolute inset-0 w-full h-full object-contain p-3 transition-all duration-500 group-hover:scale-105 ${
            currentImgIndex === 0 ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {product.images?.length > 1 && (
          <img
            src={getImageUrl(product.images?.[1])}
            alt={product.name}
            className={`absolute inset-0 w-full h-full object-contain p-3 transition-all duration-500 group-hover:scale-105 ${
              currentImgIndex === 1 ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </Link>

      {/* Content */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-grow border-t border-border/40">
        {product.brand && product.brand.toLowerCase() !== 'yalli' && (
          <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wide mb-0.5 truncate">
            {product.brand}
          </div>
        )}
        <Link
          to={`/products/${product._id}`}
          className="block group-hover:text-primary transition-colors"
        >
          <h3 className="text-sm font-semibold text-text line-clamp-2 mb-1.5 leading-snug">
            {product.name}
          </h3>
        </Link>

        {/* Green Rating Pill */}
        <div className="flex items-center gap-1.5 mb-2.5">
          <span className="inline-flex items-center gap-0.5 bg-green-600 text-white text-[11px] font-bold px-1.5 py-0.5 rounded-md">
            {(product.rating || 4.2).toFixed(1)}
            <Star size={10} className="fill-current" />
          </span>
          <span className="text-xs text-text-muted font-medium">({product.numReviews || 0})</span>
        </div>

        {/* Price & Cart */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div>
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-extrabold text-text">
                ₹{currentPrice.toFixed(2)}
              </span>
              {product.discountPrice > 0 && (
                <span className="text-xs text-text-muted line-through">
                  ₹{product.price.toFixed(2)}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-xs font-bold text-green-600">{discountPercent}% off</span>
              )}
            </div>
            <div className="mt-1">
              <ComparePricesButton productName={product.name} />
            </div>
          </div>

          <button
            onClick={handleAddToCart}
            disabled={product.stock === 0}
            title={product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
            className={`px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-bold flex-shrink-0 transition-colors ${
              product.stock > 0
                ? 'bg-primary hover:bg-primary-hover text-white shadow-xs'
                : 'bg-gray-200 text-gray-500 cursor-not-allowed'
            }`}
          >
            <ShoppingCart size={15} />
            <span className="hidden sm:inline">Add</span>
          </button>
        </div>
      </div>

      {showQuickView && (
        <QuickViewModal product={product} onClose={() => setShowQuickView(false)} />
      )}
    </div>
  );
};

export default ProductCard;
