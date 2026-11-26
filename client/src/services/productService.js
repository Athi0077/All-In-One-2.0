import api from './api';

export const getProducts = async (
  keyword = '',
  pageNumber = 1,
  category = '',
  minPrice = '',
  maxPrice = '',
  color = '',
  sort = '',
  extraFilters = {}
) => {
  const params = new URLSearchParams();
  if (keyword) params.set('keyword', keyword);
  params.set('page', String(pageNumber || 1));
  if (category) params.set('category', category);
  if (minPrice !== '' && minPrice !== null && minPrice !== undefined) params.set('minPrice', String(minPrice));
  if (maxPrice !== '' && maxPrice !== null && maxPrice !== undefined) params.set('maxPrice', String(maxPrice));
  if (color) params.set('color', color);
  if (sort) params.set('sort', sort);

  const { rating, inStock, deals, freeShipping, brand, size } = extraFilters;
  if (rating) params.set('rating', String(rating));
  if (inStock) params.set('inStock', 'true');
  if (deals) params.set('deals', 'true');
  if (freeShipping) params.set('freeShipping', 'true');
  if (brand) params.set('brand', brand);
  if (size) params.set('size', size);

  const response = await api.get(`/products?${params.toString()}`);
  return response.data;
};

export const getProductFacets = async () => {
  const response = await api.get('/products/facets');
  return response.data;
};

export const getFeaturedProducts = async () => {
  const response = await api.get('/products/featured');
  return response.data;
};

export const getProductById = async (id) => {
  const response = await api.get(`/products/${id}`);
  return response.data;
};

export const getProductsByCategory = async (slug) => {
  const response = await api.get(`/products/category/${slug}`);
  return response.data;
};

export const createProductReview = async (id, review) => {
  const response = await api.post(`/products/${id}/reviews`, review);
  return response.data;
};

export const getProductReviews = async (id) => {
  const response = await api.get(`/products/${id}/reviews`);
  return response.data;
};

export const getProductAiSummary = async (id) => {
  const response = await api.get(`/products/${id}/ai-summary`);
  return response.data;
};

export const getRelatedProducts = async (id) => {
  const response = await api.get(`/products/${id}/related`);
  return response.data;
};
