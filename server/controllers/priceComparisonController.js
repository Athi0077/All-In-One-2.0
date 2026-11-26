import Product from '../models/productModel.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildExternalSearchLinks = (search) => {
  const encoded = encodeURIComponent(search);
  return [
    { store: 'Amazon', url: `https://www.amazon.in/s?k=${encoded}` },
    { store: 'Flipkart', url: `https://www.flipkart.com/search?q=${encoded}` },
    { store: 'Myntra', url: `https://www.myntra.com/${encoded}` },
    { store: 'Ajio', url: `https://www.ajio.com/search/?text=${encoded}` }
  ];
};

/**
 * @desc    Get price comparisons from internal catalog and optional live SerpAPI feed
 * @route   GET /api/price-comparison
 * @access  Public
 */
export const getPriceComparison = async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();

    if (!search) {
      res.status(400);
      throw new Error('Search query is required');
    }

    const safePattern = new RegExp(escapeRegex(search), 'i');

    // 1. Real matching products from our own database
    const dbProducts = await Product.find({
      isActive: true,
      $or: [
        { name: safePattern },
        { brand: safePattern },
        { description: safePattern }
      ]
    })
      .select('name price discountPrice rating images')
      .limit(10)
      .lean();

    const internalResults = dbProducts.map((p) => {
      const hasDiscount = p.discountPrice > 0 && p.discountPrice < p.price;
      const effectivePrice = hasDiscount ? p.discountPrice : p.price;
      const discount = hasDiscount
        ? Math.round(((p.price - p.discountPrice) / p.price) * 100)
        : 0;

      return {
        store: 'AllinOne Store',
        title: p.name,
        image: p.images?.[0] || '',
        price: effectivePrice,
        originalPrice: hasDiscount ? p.price : null,
        discount,
        rating: p.rating || null,
        productUrl: `/products/${p._id}`,
        isInternal: true
      };
    });

    // 2. Optional live external results via SerpAPI when configured
    let externalResults = [];
    if (process.env.SERPAPI_KEY) {
      try {
        const serpUrl = `https://serpapi.com/search.json?engine=google_shopping&q=${encodeURIComponent(search)}&gl=in&hl=en&api_key=${encodeURIComponent(process.env.SERPAPI_KEY)}`;
        const response = await fetch(serpUrl);
        if (response.ok) {
          const payload = await response.json();
          externalResults = (payload.shopping_results || [])
            .filter((item) => typeof item.extracted_price === 'number')
            .slice(0, 8)
            .map((item) => ({
              store: item.source || 'External Store',
              title: item.title,
              image: item.thumbnail || '',
              price: item.extracted_price,
              originalPrice: null,
              discount: 0,
              rating: item.rating || null,
              productUrl: item.link || item.product_link,
              isInternal: false
            }));
        }
      } catch (err) {
        console.error('External price comparison fetch failed:', err.message);
      }
    }

    res.json({
      productName: search,
      results: [...internalResults, ...externalResults],
      externalSearchLinks: buildExternalSearchLinks(search),
      liveExternalEnabled: Boolean(process.env.SERPAPI_KEY)
    });
  } catch (error) {
    next(error);
  }
};
