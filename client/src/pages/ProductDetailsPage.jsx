import React, { useEffect, useState, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { getProductById, createProductReview, getProductReviews, getProductAiSummary } from '../services/productService';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { WishlistContext } from '../context/WishlistContext';
import { ShieldCheck, Truck, RotateCcw, Heart, Share2, Star, Minus, Plus, MessageSquare, Sparkles, ThumbsUp, Bell, CheckCircle2, HelpCircle } from 'lucide-react';
import api from '../services/api';
import Input from '../components/Input';
import Button from '../components/Button';
import toast from 'react-hot-toast';
import { getImageUrl } from '../utils/getImageUrl';
import RelatedProducts from '../components/RelatedProducts';
import { Helmet } from 'react-helmet-async';

const ProductDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);

  const { addToCart } = useContext(CartContext);
  const { isInWishlist, toggleWishlist } = useContext(WishlistContext);
  const { user } = useContext(AuthContext);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifying, setNotifying] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [askingQuestion, setAskingQuestion] = useState(false);
  const [answerDrafts, setAnswerDrafts] = useState({});

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      try {
        const [productData, reviewsData] = await Promise.all([
          getProductById(id),
          getProductReviews(id)
        ]);
        setProduct(productData);
        setReviews(reviewsData);
        document.title = `${productData.name} | All-in-One Store`;

        // Track Recently Viewed in localStorage
        try {
          const prev = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
          const entry = {
            _id: productData._id,
            name: productData.name,
            price: productData.price,
            discountPrice: productData.discountPrice,
            images: productData.images,
            rating: productData.rating,
            numReviews: productData.numReviews,
            stock: productData.stock,
          };
          const updated = [entry, ...prev.filter((p) => p._id !== productData._id)].slice(0, 8);
          localStorage.setItem('recentlyViewed', JSON.stringify(updated));
        } catch {}
      } catch (error) {
        toast.error('Product not found');
        navigate('/products');
      }
      setLoading(false);
    };

    fetchProduct();
    window.scrollTo(0, 0);
  }, [id, navigate]);

  const handleAddToCart = () => {
    if (product.sizes && product.sizes.length > 0 && !selectedSize) {
      toast.error('Please select a size first');
      return;
    }
    addToCart(product, qty, selectedSize, selectedColor, activeImage);
    toast.success('Added to cart');
  };

  const submitReviewHandler = async (e) => {
    e.preventDefault();
    if (!rating || !comment) {
      toast.error('Please provide both rating and comment');
      return;
    }
    setSubmittingReview(true);
    try {
      await createProductReview(id, { rating, comment });
      toast.success('Review submitted successfully!');
      setRating(5);
      setComment('');
      // Refresh product to get updated stats
      const [productData, reviewsData] = await Promise.all([
        getProductById(id),
        getProductReviews(id)
      ]);
      setProduct(productData);
      setReviews(reviewsData);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit review');
    }
    setSubmittingReview(false);
  };

  const handleAskAi = async () => {
    if (aiSummary) return; // Already fetched
    setLoadingAi(true);
    try {
      const data = await getProductAiSummary(id);
      setAiSummary(data.summary);
    } catch (error) {
      console.error('AI Summary Error:', error);
      toast.error(error.response?.data?.message || error.message || 'Failed to get AI summary');
    }
    setLoadingAi(false);
  };

  const handleShare = async () => {
    const shareData = {
      title: product.name,
      text: `Check out ${product.name} on AllinOne Store!`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Link copied to clipboard!');
      }
    } catch (err) {
      console.error('Error sharing:', err);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row gap-12">
          <div className="w-full md:w-1/2 h-[500px] bg-gray-200 animate-pulse rounded-2xl"></div>
          <div className="w-full md:w-1/2 space-y-6">
            <div className="h-10 bg-gray-200 animate-pulse rounded-md w-3/4"></div>
            <div className="h-6 bg-gray-200 animate-pulse rounded-md w-1/4"></div>
            <div className="h-32 bg-gray-200 animate-pulse rounded-md w-full"></div>
            <div className="h-12 bg-gray-200 animate-pulse rounded-md w-1/3"></div>
            <div className="h-12 bg-gray-200 animate-pulse rounded-md w-full"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const isWished = isInWishlist(product._id);
  const currentPrice = product.discountPrice || product.price;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Helmet>
        <title>{product.name} - AllinOne Store</title>
        <meta name="description" content={product.description?.substring(0, 150)} />
      </Helmet>
      {/* Breadcrumbs */}
      <nav className="text-sm mb-8" aria-label="Breadcrumb">
        <ol className="list-none p-0 inline-flex">
          <li className="flex items-center">
            <Link to="/" className="text-gray-500 hover:text-primary transition-colors">Home</Link>
            <span className="mx-2 text-gray-400">/</span>
          </li>
          <li className="flex items-center">
            <Link to="/products" className="text-gray-500 hover:text-primary transition-colors">Products</Link>
            <span className="mx-2 text-gray-400">/</span>
          </li>
          {product.category && (
            <li className="flex items-center">
              <Link to={`/products?category=${product.category.slug}`} className="text-gray-500 hover:text-primary transition-colors">{product.category.name}</Link>
              <span className="mx-2 text-gray-400">/</span>
            </li>
          )}
          <li className="text-gray-900 font-medium truncate max-w-[200px] sm:max-w-md">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
        {/* Product Images */}
        <div className="w-full lg:w-1/2">
          <div className="bg-gray-100 rounded-3xl overflow-hidden mb-4 relative aspect-square">
            <img 
              src={getImageUrl(product.images[activeImage])} 
              alt={product.name} 
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-4 overflow-x-auto pb-2">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(idx)}
                  className={`relative flex-shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 ${activeImage === idx ? 'border-primary' : 'border-transparent'}`}
                >
                  <img src={getImageUrl(img)} alt="" className="absolute inset-0 w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="w-full lg:w-1/2 flex flex-col">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-bold text-primary tracking-wider uppercase">{product.brand}</span>
            <div className="flex gap-2">
              <button onClick={handleShare} className="text-gray-400 hover:text-gray-900 p-2"><Share2 size={20} /></button>
              <button 
                className="text-gray-400 hover:text-red-500 p-2"
                onClick={() => toggleWishlist(product)}
              >
                <Heart size={20} className={isWished ? "fill-red-500 text-red-500" : ""} />
              </button>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 tracking-tight leading-tight mb-4">
            {product.name}
          </h1>

          <div className="flex items-center gap-4 mb-6">
            <div className="flex items-center text-yellow-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={18} className={i < Math.floor(product.rating) ? 'fill-current' : 'text-gray-300 fill-current'} />
              ))}
            </div>
            <span className="text-sm text-gray-500">({product.numReviews} Reviews)</span>
            <span className="text-gray-300">|</span>
            <span className={`text-sm font-semibold ${product.stock > 0 ? 'text-green-600' : 'text-red-500'}`}>
              {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>

          <div className="mb-8">
            <span className="text-4xl font-black text-gray-900">₹{currentPrice.toFixed(2)}</span>
            {product.discountPrice > 0 && (
              <span className="ml-3 text-xl text-gray-500 line-through">₹{product.price.toFixed(2)}</span>
            )}
          </div>

          <p className="text-gray-600 text-lg leading-relaxed mb-6">
            {product.description}
          </p>

          {/* AI Summary Section */}
          <div className="mb-8">
            {!aiSummary ? (
              <Button 
                type="button"
                variant="outline" 
                className="rounded-xl flex items-center gap-2 border-primary text-primary hover:bg-primary/5"
                onClick={handleAskAi}
                isLoading={loadingAi}
              >
                <Sparkles size={18} /> Ask AI about this product
              </Button>
            ) : (
              <div className="bg-primary/5 border border-primary/20 p-4 rounded-2xl flex gap-3 items-start">
                <Sparkles size={24} className="text-primary shrink-0 mt-1" />
                <p className="text-gray-700 italic leading-relaxed text-sm">
                  "{aiSummary}"
                </p>
              </div>
            )}
          </div>


          {/* Size Selector */}
          {product.sizes && product.sizes.length > 0 && (
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-gray-900">Select Size</h3>
              </div>
              <div className="flex flex-wrap gap-3">
                {product.sizes.map(size => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`h-12 min-w-[3rem] px-4 rounded-xl border-2 font-bold text-sm transition-all ${selectedSize === size ? 'border-primary bg-primary text-white shadow-md' : 'border-gray-200 text-gray-700 hover:border-primary'}`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-b border-gray-100 py-6 mb-8 flex flex-col sm:flex-row gap-6">
            {/* Quantity Selector */}
            <div className="flex items-center">
              <span className="mr-4 font-semibold text-gray-900">Quantity</span>
              <div className="flex items-center border border-gray-300 rounded-full">
                <button 
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  className="p-3 text-gray-500 hover:text-gray-900 transition-colors"
                >
                  <Minus size={16} />
                </button>
                <span className="w-10 text-center font-semibold">{qty}</span>
                <button 
                  onClick={() => setQty(q => Math.min(product.stock, q + 1))}
                  className="p-3 text-gray-500 hover:text-gray-900 transition-colors"
                  disabled={qty >= product.stock}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Add to Cart Button */}
            <Button 
              size="lg" 
              className="flex-1 rounded-full text-lg font-bold"
              disabled={product.stock === 0}
              onClick={handleAddToCart}
            >
              {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
            </Button>
          </div>

          {product.stock === 0 && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const emailToUse = notifyEmail || user?.email;
                if (!emailToUse) {
                  toast.error('Please enter your email');
                  return;
                }
                setNotifying(true);
                try {
                  const { data } = await api.post(`/products/${id}/notify`, { email: emailToUse });
                  toast.success(data.message || 'Subscribed to back-in-stock alert!');
                  setNotifyEmail('');
                } catch (err) {
                  toast.error(err.response?.data?.message || 'Failed to subscribe');
                }
                setNotifying(false);
              }}
              className="mb-8 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row gap-3 items-center"
            >
              <div className="flex items-center gap-2 text-amber-900 text-sm font-semibold">
                <Bell size={18} className="text-amber-600" />
                <span>Notify me when back in stock:</span>
              </div>
              <input
                type="email"
                placeholder={user?.email || 'Enter your email'}
                value={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.value)}
                className="flex-1 bg-white border border-amber-200 rounded-xl px-3 py-2 text-sm outline-none"
              />
              <Button type="submit" isLoading={notifying} className="rounded-xl text-xs px-4 py-2">
                Notify Me
              </Button>
            </form>
          )}

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-auto">
            <div className="flex items-center gap-3 text-gray-600">
              <div className="p-2 bg-gray-50 rounded-full text-gray-900"><Truck size={20} /></div>
              <div>
                <p className="font-semibold text-sm">Free Delivery</p>
                <p className="text-xs">On orders over $50</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-gray-600">
              <div className="p-2 bg-gray-50 rounded-full text-gray-900"><RotateCcw size={20} /></div>
              <div>
                <p className="font-semibold text-sm">30 Days Return</p>
                <p className="text-xs">No questions asked</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-gray-600">
              <div className="p-2 bg-gray-50 rounded-full text-gray-900"><ShieldCheck size={20} /></div>
              <div>
                <p className="font-semibold text-sm">Secure Payment</p>
                <p className="text-xs">100% secure checkout</p>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Reviews Section */}
      <div className="mt-16 border-t border-gray-200 pt-16" id="reviews">
        <div className="flex flex-col md:flex-row gap-12">
           <div className="w-full md:w-1/3">
             <h2 className="text-2xl font-black text-gray-900 mb-6">Customer Reviews</h2>
             <div className="bg-gray-50 rounded-2xl p-8 text-center mb-8">
               <div className="text-5xl font-black text-gray-900 mb-4">{product.rating.toFixed(1)}</div>
               <div className="flex justify-center items-center text-yellow-400 mb-2">
                 {[...Array(5)].map((_, i) => (
                   <Star key={i} size={24} className={i < Math.floor(product.rating) ? 'fill-current' : 'text-gray-300 fill-current'} />
                 ))}
               </div>
               <p className="text-gray-500">Based on {product.numReviews} reviews</p>
             </div>
             
             {user ? (
               <div className="bg-white border border-gray-200 p-6 rounded-2xl shadow-sm">
                 <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                   <MessageSquare size={20} className="text-primary"/> Write a Review
                 </h3>
                 <form onSubmit={submitReviewHandler} className="space-y-4">
                   <div>
                     <label className="block text-sm font-semibold text-gray-700 mb-1">Rating</label>
                     <select 
                       value={rating} 
                       onChange={(e) => setRating(Number(e.target.value))}
                       className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                     >
                       <option value="5">5 - Excellent</option>
                       <option value="4">4 - Very Good</option>
                       <option value="3">3 - Good</option>
                       <option value="2">2 - Fair</option>
                       <option value="1">1 - Poor</option>
                     </select>
                   </div>
                   <div>
                     <label className="block text-sm font-semibold text-gray-700 mb-1">Comment</label>
                     <textarea 
                       rows="4" 
                       value={comment}
                       onChange={(e) => setComment(e.target.value)}
                       placeholder="What did you like or dislike?"
                       className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none resize-none"
                       required
                     ></textarea>
                   </div>
                   <Button type="submit" isLoading={submittingReview} className="w-full rounded-xl">Submit Review</Button>
                 </form>
               </div>
             ) : (
               <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100 text-center">
                 <p className="text-blue-800 mb-4 font-medium">Please login to write a review</p>
                 <Link to={`/login?redirect=/products/${id}`}>
                   <Button variant="outline" className="w-full rounded-xl border-blue-200 text-blue-700 hover:bg-blue-100">Login Now</Button>
                 </Link>
               </div>
             )}
           </div>
           
           <div className="w-full md:w-2/3">
             <h3 className="text-xl font-bold text-gray-900 mb-6">Recent Reviews</h3>
             <div className="space-y-6">
                {reviews.length === 0 ? (
                  <p className="text-gray-500">No reviews yet. Be the first to review this product!</p>
                ) : (
                  reviews.map((review) => (
                    <div key={review._id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-gray-900">{review.name}</h4>
                            {review.isVerifiedPurchase && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[10px] font-bold">
                                <CheckCircle2 size={10} /> Verified Purchase
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-1">{new Date(review.createdAt).toLocaleDateString()}</p>
                        </div>
                        <div className="flex text-yellow-400">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} size={16} className={i < review.rating ? 'fill-current' : 'text-gray-200 fill-current'} />
                          ))}
                        </div>
                      </div>
                      <p className="text-gray-600 leading-relaxed text-sm">{review.comment}</p>
                      <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!user) {
                              toast.error('Please login to vote');
                              return;
                            }
                            try {
                              const { data } = await api.put(`/products/${id}/reviews/${review._id}/helpful`);
                              setReviews((prev) =>
                                prev.map((r) =>
                                  r._id === review._id ? { ...r, helpfulVotes: data.helpfulVotes } : r
                                )
                              );
                            } catch {
                              toast.error('Failed to update vote');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-primary transition-colors"
                        >
                          <ThumbsUp size={14} /> Helpful ({review.helpfulVotes?.length || 0})
                        </button>
                      </div>
                    </div>
                  ))
                )}
             </div>
           </div>
        </div>
      </div>

      {/* Customer Questions & Answers */}
      <div className="mt-16 border-t border-gray-200 pt-12">
        <h2 className="text-2xl font-black text-gray-900 mb-6 flex items-center gap-2">
          <HelpCircle size={24} className="text-primary" /> Customer Questions & Answers
        </h2>

        {user && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!questionText.trim()) return;
              setAskingQuestion(true);
              try {
                const { data } = await api.post(`/products/${id}/questions`, { question: questionText });
                setProduct((prev) => ({ ...prev, questions: data.questions }));
                setQuestionText('');
                toast.success('Question posted!');
              } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to post question');
              }
              setAskingQuestion(false);
            }}
            className="flex flex-col sm:flex-row gap-3 mb-8"
          >
            <input
              type="text"
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Ask a question about this product..."
              className="flex-1 px-4 py-3 rounded-xl border border-gray-300 outline-none focus:border-primary text-sm"
            />
            <Button type="submit" isLoading={askingQuestion} className="rounded-xl px-6">
              Ask Question
            </Button>
          </form>
        )}

        <div className="space-y-4">
          {(!product.questions || product.questions.length === 0) ? (
            <p className="text-sm text-gray-500">No questions yet. Ask something about this product!</p>
          ) : (
            product.questions.map((q) => (
              <div key={q._id} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-2">
                <p className="font-bold text-gray-900 text-sm">Q: {q.question}</p>
                <p className="text-xs text-gray-400">Asked by {q.name} on {new Date(q.createdAt).toLocaleDateString()}</p>
                {q.answer ? (
                  <div className="mt-2 p-3 rounded-xl bg-gray-50 text-sm text-gray-700">
                    <span className="font-bold text-primary">A ({q.answeredBy}): </span>
                    {q.answer}
                  </div>
                ) : user ? (
                  <div className="flex gap-2 mt-2">
                    <input
                      type="text"
                      placeholder="Write an answer..."
                      value={answerDrafts[q._id] || ''}
                      onChange={(e) => setAnswerDrafts((prev) => ({ ...prev, [q._id]: e.target.value }))}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const ans = answerDrafts[q._id];
                        if (!ans?.trim()) return;
                        try {
                          const { data } = await api.put(`/products/${id}/questions/${q._id}/answer`, { answer: ans });
                          setProduct((prev) => ({ ...prev, questions: data.questions }));
                          setAnswerDrafts((prev) => ({ ...prev, [q._id]: '' }));
                          toast.success('Answer posted!');
                        } catch {
                          toast.error('Failed to post answer');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold"
                    >
                      Answer
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Related Products Section */}
      <RelatedProducts productId={product._id} />
    </div>
  );
};

export default ProductDetailsPage;
