const INDEX_PAGE_SIZE = 100;
const productIndexRequests = new Map();

function normalizeKey(key) {
  return key.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

export function getIndexValue(row, ...names) {
  if (!row || typeof row !== 'object') return '';
  const keys = new Set(names.map(normalizeKey));
  const key = Object.keys(row).find((field) => keys.has(normalizeKey(field)));
  return key ? row[key] : '';
}

function loadProductIndex(indexUrl, offset = 0, entries = []) {
  const url = new URL(indexUrl);
  url.searchParams.set('offset', String(offset));
  url.searchParams.set('limit', String(INDEX_PAGE_SIZE));

  return fetch(url.href)
    .then((response) => {
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      return response.json();
    })
    .then((payload) => {
      if (!payload || !Array.isArray(payload.data)) {
        throw new Error('The query index must contain a data array.');
      }

      const allEntries = entries.concat(payload.data);
      const total = Number.isFinite(Number(payload.total)) ? Number(payload.total) : null;
      const pageLimit = Number(payload.limit || INDEX_PAGE_SIZE);
      if (
        !payload.data.length
        || (total !== null && allEntries.length >= total)
        || (total === null && payload.data.length < pageLimit)
      ) return allEntries;

      return loadProductIndex(indexUrl, offset + payload.data.length, allEntries);
    });
}

export function fetchProductIndex(indexPath = '/query-index.json') {
  const indexUrl = new URL(indexPath, window.location.origin);
  indexUrl.searchParams.delete('offset');
  indexUrl.searchParams.delete('limit');
  const requestUrl = indexUrl.href;

  if (!productIndexRequests.has(requestUrl)) {
    const request = loadProductIndex(requestUrl).catch((error) => {
      productIndexRequests.delete(requestUrl);
      throw error;
    });
    productIndexRequests.set(requestUrl, request);
  }
  return productIndexRequests.get(requestUrl);
}

export function readIndexedProduct(row, index = 0) {
  if (!row || typeof row !== 'object') return null;
  const path = String(getIndexValue(row, 'path') || '').trim();
  const titleValue = String(getIndexValue(row, 'title') || '').trim();
  if (!path.startsWith('/products/') || !titleValue) return null;

  const title = titleValue.replace(/\s*\|\s*Plant Shop$/i, '').trim();
  const productId = String(getIndexValue(row, 'product-id', 'id') || '').trim();
  const priceValue = String(getIndexValue(row, 'product-price', 'price')).replace(/[^\d.-]/g, '');
  if (!productId && !priceValue) return null;
  const imagePaths = Object.entries(row)
    .filter(([key]) => /^(?:images?|gallery|image(?:\s+(?:url|variation|variant))?(?:\s+\d+)?(?:\s+(?:url|variation|variant))?)$/i.test(normalizeKey(key)))
    .flatMap(([, value]) => (
      Array.isArray(value) ? value : String(value || '').split(/[,\n;|]/)
    ))
    .map((value) => String(value).trim())
    .filter(Boolean);
  const images = imagePaths.map((image) => new URL(image, window.location.origin).href);
  const parsedPrice = Number.parseFloat(priceValue);
  const category = String(getIndexValue(row, 'category') || '').trim();
  const description = String(getIndexValue(row, 'description') || '').trim();
  const size = String(getIndexValue(row, 'product-size', 'size') || '').trim();
  const care = String(getIndexValue(row, 'care-instructions', 'care instructions') || '').trim();
  const bestSelling = String(getIndexValue(row, 'best-selling', 'best-selling-product', 'best selling product'))
    .trim()
    .toLowerCase() === 'yes';
  const fields = {
    ...row,
    Title: title,
    Category: category,
    Description: description,
    Size: size,
    'Care Instructions': care,
    'Best Selling Product': bestSelling ? 'yes' : '',
  };
  imagePaths.forEach((image, imageIndex) => {
    fields[`Image URL ${imageIndex + 1}`] = image;
  });

  return {
    id: productId || String(index + 1),
    detailId: String(index + 1),
    productId,
    path,
    title,
    category,
    description,
    price: Number.isFinite(parsedPrice) ? parsedPrice : null,
    images,
    image: images[0] || '',
    sizes: [...new Set(size.split(/[,;|\n]/).map((value) => value.trim()).filter(Boolean))],
    features: Object.entries(row)
      .filter(([key]) => /^feature(?:\s*\d+)?$/i.test(normalizeKey(key)))
      .map(([, value]) => String(value || '').trim())
      .filter(Boolean),
    isBestSelling: bestSelling,
    fields,
  };
}

export function readIndexedProducts(entries) {
  return entries.map((row, index) => readIndexedProduct(row, index)).filter(Boolean);
}
