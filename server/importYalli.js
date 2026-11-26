import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import Product from './models/productModel.js';
import Category from './models/categoryModel.js';

dotenv.config();

const BASE_URL = 'https://yalli.in';

const CATEGORY_SOURCES = [
  { name: 'Electronics & Gadgets', slug: 'electronics-gadgets', url: `${BASE_URL}/en-gb/catalog/desktops` },
  { name: 'Home Accessories', slug: 'home-accessories', url: `${BASE_URL}/en-gb/catalog/laptop-notebook` },
  { name: 'Kitchen and Dining', slug: 'kitchen-and-dining', url: `${BASE_URL}/en-gb/catalog/component` },
  { name: 'Combo', slug: 'combo', url: `${BASE_URL}/en-gb/catalog/tablet` },
  { name: 'Outdoor and Travel', slug: 'outdoor-and-travel', url: `${BASE_URL}/en-gb/catalog/cameras` },
  { name: 'Health & Wellness', slug: 'health-and-wellness', url: `${BASE_URL}/en-gb/catalog/mp3-players` },
  { name: 'Personal Care', slug: 'personal-care', url: `${BASE_URL}/en-gb/catalog/mp3-players/personal-care` },
  { name: 'Yalli Products', slug: 'yalli-products', url: `${BASE_URL}/en-gb/catalog/smartphone` },
];

function decodeHtml(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTags(html = '') {
  return decodeHtml(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|li|div|h[1-6]|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function parsePrice(str = '') {
  const cleaned = str.replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function cleanProductUrl(rawUrl) {
  return decodeHtml(rawUrl).split('?')[0].trim();
}

async function fetchText(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
}

async function getProductUrlsFromListing(baseUrl) {
  const urls = [];
  let page = 1;
  while (true) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    const html = await fetchText(`${baseUrl}${sep}limit=100&page=${page}`);
    const cards = html.split('<div class="product-thumb').slice(1);
    if (cards.length === 0) break;
    for (const card of cards) {
      const m = card.match(/<h4>\s*<a href="([^"]+)"/);
      if (m) urls.push(cleanProductUrl(m[1]));
    }
    if (cards.length < 100) break;
    page++;
  }
  return urls;
}

function getSlugFromUrl(rawUrl) {
  const clean = cleanProductUrl(rawUrl);
  return new URL(clean).pathname.split('/').filter(Boolean).pop() || clean;
}

async function buildCategoryMap() {
  const slugToCategory = new Map();
  const categoryFirstImage = new Map();

  // Also grab Personal Care exact URL from sitemap in case slug differs
  const sitemapHtml = await fetchText(`${BASE_URL}/en-gb?route=information/sitemap`);
  const personalCareMatch = sitemapHtml.match(/href="([^"]+)"[^>]*>\s*Personal Care\s*<\/a>/i);
  if (personalCareMatch) {
    const pc = CATEGORY_SOURCES.find((c) => c.slug === 'personal-care');
    if (pc) pc.url = decodeHtml(personalCareMatch[1]);
  }

  for (const cat of CATEGORY_SOURCES) {
    try {
      const html = await fetchText(`${cat.url}?limit=100&page=1`);
      const firstImgMatch = html.match(/<div class="product-thumb[\s\S]*?<img src="([^"]+)"/);
      if (firstImgMatch) categoryFirstImage.set(cat.name, firstImgMatch[1]);

      const urls = await getProductUrlsFromListing(cat.url);
      console.log(`Category "${cat.name}": ${urls.length} products`);
      for (const u of urls) {
        const s = getSlugFromUrl(u);
        if (!slugToCategory.has(s)) {
          slugToCategory.set(s, cat.name);
        }
      }
    } catch (err) {
      console.warn(`Warning fetching category ${cat.name}: ${err.message}`);
    }
  }

  return { slugToCategory, categoryFirstImage };
}

async function scrapeProductPage(url, categoryName) {
  const html = await fetchText(url);

  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const name = titleMatch ? stripTags(titleMatch[1]) : 'Yalli Product';

  // Extract slug from URL path
  const urlPath = new URL(url).pathname;
  const rawSlug = urlPath.split('/').filter(Boolean).pop() || 'product';
  const slug = rawSlug.toLowerCase().replace(/[^a-z0-9-_]/g, '-');

  // Price & discountPrice
  const priceNewMatch = html.match(/<span class="price-new">([\s\S]*?)<\/span>/);
  const priceOldMatch = html.match(/<span class="price-old">([\s\S]*?)<\/span>/);
  const newPrice = priceNewMatch ? parsePrice(stripTags(priceNewMatch[1])) : 0;
  const oldPrice = priceOldMatch ? parsePrice(stripTags(priceOldMatch[1])) : 0;

  let originalPrice = newPrice;
  let price = newPrice + 50;
  let discountPrice = 0;
  if (oldPrice > 0 && oldPrice > newPrice) {
    originalPrice = oldPrice;
    price = oldPrice + 50;
    discountPrice = newPrice + 50;
  }

  // Description from #tab-description
  let description = '';
  const descStart = html.indexOf('id="tab-description"');
  if (descStart !== -1) {
    const afterStart = html.indexOf('>', descStart) + 1;
    const nextTab = html.indexOf('<div id="tab-', afterStart);
    const endIdx = nextTab !== -1 ? nextTab : html.indexOf('</div>\n      </div>', afterStart);
    const descHtml = html.slice(afterStart, endIdx !== -1 ? endIdx : afterStart + 6000);
    description = stripTags(descHtml);
  }
  if (!description) description = name;

  // Images (prefer 800x800 gallery links, fallback to 500x500 or any product image)
  const galleryImgs = [...html.matchAll(/href="(https:\/\/yalli\.in\/image\/cache\/[^"]+)"/g)].map((m) => m[1]);
  const mainImgs = [...html.matchAll(/src="(https:\/\/yalli\.in\/image\/cache\/[^"]+)"/g)].map((m) => m[1]);
  let images = [...new Set(galleryImgs)].filter((u) => !u.includes('favicon'));
  if (images.length === 0) {
    images = [...new Set(mainImgs)].filter((u) => !u.includes('yalli-logo') && !u.includes('74x74'));
  }

  // Availability / Stock
  const isOutOfStock = /Availability:\s*Out Of Stock/i.test(html);
  const stock = isOutOfStock ? 0 : 50;

  // Product Code / Brand
  const skuMatch = html.match(/Product Code:\s*([^<\n]+)/i);
  const sku = skuMatch ? stripTags(skuMatch[1]) : '';
  const brandMatch = html.match(/Brand:\s*<a[^>]*>([^<]+)<\/a>/i);
  const brand = brandMatch ? stripTags(brandMatch[1]) : 'Yalli';

  return {
    name,
    slug,
    description,
    originalPrice,
    price,
    discountPrice,
    images,
    brand,
    sku,
    stock,
    productLink: url,
    rating: 0,
    numReviews: 0,
    isFeatured: false,
    isActive: true,
    categoryName: categoryName || 'General',
  };
}

async function run() {
  try {
    console.log('1. Collecting category mappings from yalli.in...');
    const { slugToCategory, categoryFirstImage } = await buildCategoryMap();

    console.log('2. Collecting all product URLs via wildcard search...');
    const allUrls = [...new Set(await getProductUrlsFromListing(`${BASE_URL}/en-gb?route=product/search&search=%25`))];
    console.log(`Found ${allUrls.length} unique product URLs.`);

    console.log('3. Scraping individual product pages (batches of 15)...');
    const scrapedProducts = [];
    const batchSize = 15;
    for (let i = 0; i < allUrls.length; i += batchSize) {
      const batch = allUrls.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map((url) => scrapeProductPage(url, slugToCategory.get(getSlugFromUrl(url)) || 'General'))
      );
      scrapedProducts.push(...results);
      console.log(`Scraped ${Math.min(i + batchSize, allUrls.length)} / ${allUrls.length}`);
    }

    // Ensure unique slugs
    const usedSlugs = new Set();
    for (const p of scrapedProducts) {
      let candidate = p.slug;
      let counter = 2;
      while (usedSlugs.has(candidate)) {
        candidate = `${p.slug}-${counter++}`;
      }
      p.slug = candidate;
      usedSlugs.add(candidate);
    }

    // Mark first 12 in-stock products as featured
    let featuredCount = 0;
    for (const p of scrapedProducts) {
      if (p.stock > 0 && p.images.length > 0 && featuredCount < 12) {
        p.isFeatured = true;
        featuredCount++;
      }
    }

    console.log('4. Connecting to MongoDB...');
    await connectDB();

    // Remove existing products and categories (keep Users, Orders, etc.)
    const deletedProducts = await Product.deleteMany({});
    const deletedCategories = await Category.deleteMany({});
    console.log(`Removed ${deletedProducts.deletedCount} existing products and ${deletedCategories.deletedCount} existing categories.`);

    // Build categories list (only categories that actually have products)
    const usedCategoryNames = [...new Set(scrapedProducts.map((p) => p.categoryName))];
    const categoriesToInsert = usedCategoryNames.map((catName) => {
      const src = CATEGORY_SOURCES.find((c) => c.name === catName);
      const fallbackImg = scrapedProducts.find((p) => p.categoryName === catName && p.images.length > 0)?.images[0] || '';
      return {
        name: catName,
        slug: src ? src.slug : catName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: `${catName} products`,
        image: categoryFirstImage.get(catName) || fallbackImg,
        isActive: true,
      };
    });

    const createdCategories = await Category.insertMany(categoriesToInsert);
    const categoryIdMap = new Map(createdCategories.map((c) => [c.name, c._id]));

    const productsToInsert = scrapedProducts.map(({ categoryName, ...rest }) => ({
      ...rest,
      category: categoryIdMap.get(categoryName),
    }));

    const insertedProducts = await Product.insertMany(productsToInsert);
    console.log(`Successfully imported ${insertedProducts.length} products across ${createdCategories.length} categories!`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Import failed:', err);
    process.exit(1);
  }
}

run();
