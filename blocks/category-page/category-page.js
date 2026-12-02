import { getMetadata } from '../../scripts/aem.js';
import { fetchCategoryIndex, readIndexedCategories } from '../../scripts/category-index.js';
import { fetchProductIndex, readIndexedProducts } from '../../scripts/product-index.js';

function showError(block, message, error) {
  if (error) {
    // eslint-disable-next-line no-console
    console.error(message, error);
  }
  const status = document.createElement('p');
  status.className = 'category-page-message';
  status.setAttribute('role', 'alert');
  status.textContent = message;
  block.replaceChildren(status);
}

function getFacetKey(products, matcher) {
  return Object.keys(products[0]?.fields || {}).find((key) => matcher.test(key));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function createBreadcrumb(selectedCategories, currentCategory) {
  const isEnabled = getMetadata('breadcrumbs')
    .split(',')
    .some((value) => value.trim().toLowerCase() === 'true');
  if (!isEnabled) return null;

  const breadcrumb = createElement('nav', 'category-page-breadcrumb');
  breadcrumb.setAttribute('aria-label', 'Breadcrumb');

  const pathSegments = window.location.pathname.split('/').filter(Boolean);
  const items = [{ label: 'Home', href: '/' }];
  const segment = pathSegments[pathSegments.length - 1];
  if (segment) {
    let decodedSegment = segment;
    try {
      decodedSegment = decodeURIComponent(segment);
    } catch {
      decodedSegment = segment;
    }

    const label = currentCategory?.title || (segment.toLowerCase() === 'category'
      ? 'Shop'
      : decodedSegment.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()));
    items.push({ label, href: `/${pathSegments.join('/')}` });
  }

  if (pathSegments[pathSegments.length - 1]?.toLowerCase() === 'category') {
    [...selectedCategories].forEach((category) => items.push({ label: category }));
  }

  items.forEach((item, index) => {
    if (index > 0) breadcrumb.append(createElement('span', 'category-page-breadcrumb-separator', '›'));

    if (index === items.length - 1) {
      const current = createElement('span', '', item.label);
      current.setAttribute('aria-current', 'page');
      breadcrumb.append(current);
    } else if (item.href) {
      const link = createElement('a', '', item.label);
      link.href = item.href;
      breadcrumb.append(link);
    } else {
      breadcrumb.append(createElement('span', '', item.label));
    }
  });

  return breadcrumb;
}

function createCheckboxFilter(title, values, selected, onChange) {
  const group = createElement('fieldset', 'category-page-filter-group');
  group.append(createElement('legend', '', title));

  values.forEach((value) => {
    const label = createElement('label', 'category-page-checkbox');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = value;
    input.checked = selected.has(value);
    input.addEventListener('change', () => onChange(value, input.checked));
    label.append(input, createElement('span', '', value));
    group.append(label);
  });

  return group;
}

function formatPrice(price) {
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(price)}`;
}

function updateCategoryQuery(categories) {
  const url = new URL(window.location.href);
  url.searchParams.delete('category');
  categories.forEach((category) => url.searchParams.append('category', category));
  window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
}

function createProductCard(product) {
  const card = createElement('article', 'category-page-product');
  const imageFrame = createElement('div', 'category-page-product-image');

  if (product.isBestSelling) {
    imageFrame.append(createElement('span', 'category-page-best-seller', '🌱 Best Selling Plant'));
  }

  if (product.image) {
    const image = document.createElement('img');
    image.src = product.image;
    image.alt = product.title;
    image.loading = 'lazy';
    image.addEventListener('error', () => imageFrame.classList.add('category-page-image-empty'));
    imageFrame.append(image);
  }

  const details = createElement('div', 'category-page-product-details');
  details.append(createElement('h2', '', product.title));
  if (product.price !== null) details.append(createElement('p', 'category-page-product-price', formatPrice(product.price)));

  const addButton = document.createElement('button');
  addButton.type = 'button';
  addButton.className = 'category-page-add-button';
  addButton.textContent = 'View Details';
  addButton.addEventListener('click', () => {
    window.location.assign(product.path);
  });
  details.append(addButton);

  card.append(imageFrame, details);
  return card;
}

export default async function decorate(block) {
  let payload;
  let categoryPayload;
  const isCategoryRoute = /^\/categories\/[^/]+\/?$/.test(window.location.pathname);
  const queryIndexLink = [...block.querySelectorAll('a[href]')].find((link) => (
    new URL(link.href, window.location.href).pathname.endsWith('/query-index.json')
  ));
  try {
    if (isCategoryRoute && !queryIndexLink) {
      throw new Error('Add a query-index.json link to the category-page block.');
    }

    [payload, categoryPayload] = await Promise.all([
      fetchProductIndex(queryIndexLink?.href),
      fetchCategoryIndex(),
    ]);
  } catch (error) {
    showError(block, 'Could not load plants or categories. Check the index links in this block.', error);
    return;
  }

  const products = readIndexedProducts(payload);

  if (!products.length) {
    showError(block, 'No product pages were found in the query index.');
    return;
  }

  const indexedCategories = readIndexedCategories(categoryPayload);
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const currentCategory = indexedCategories.find((category) => (
    category.path.replace(/\/+$/, '') === currentPath
  ));
  if (isCategoryRoute && !currentCategory) {
    showError(block, 'This category was not found in the category index.');
    return;
  }

  const categories = indexedCategories.map((category) => category.title);
  const sizeKey = getFacetKey(products, /^size$/i);
  const careKey = getFacetKey(products, /care|maintenance/i);
  const sizeValues = sizeKey ? ['Small', 'Medium', 'Large'] : [];
  const careValues = careKey
    ? [...new Set(products.map((product) => String(product.fields[careKey] || '').trim()).filter(Boolean))]
    : [];
  const prices = products.map((product) => product.price).filter((price) => price !== null);
  const maximumPrice = Math.max(0, ...prices);
  const categoryParam = new URLSearchParams(window.location.search).getAll('category');
  const selectedCategories = new Set(categories.filter((category) => (
    categoryParam.some((selected) => selected.toLocaleLowerCase() === category.toLocaleLowerCase())
  )));
  if (currentCategory) selectedCategories.add(currentCategory.title);
  const selectedSizes = new Set();
  const selectedCare = new Set();
  let minPrice = 0;
  let maxPrice = maximumPrice;
  let sortOrder = 'featured';
  let currentPage = 1;
  const pageSize = 12;

  const page = createElement('div', 'category-page-layout');
  const sidebar = createElement('aside', 'category-page-sidebar');
  sidebar.setAttribute('aria-label', 'Product filters');
  const content = createElement('div', 'category-page-content');
  const heading = createElement('header', 'category-page-heading');
  if (currentCategory) heading.append(createElement('h1', '', currentCategory.title));

  const toolbar = createElement('div', 'category-page-toolbar');
  const count = createElement('p', 'category-page-count');
  const sortLabel = createElement('label', 'category-page-sort', 'Sort by:');
  const sortSelect = document.createElement('select');
  sortSelect.setAttribute('aria-label', 'Sort products');
  [
    ['featured', 'Featured'],
    ['price-low', 'Price: Low to High'],
    ['price-high', 'Price: High to Low'],
    ['name', 'Name'],
  ].forEach(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    sortSelect.append(option);
  });
  sortLabel.append(sortSelect);
  toolbar.append(count, sortLabel);

  const productGrid = createElement('div', 'category-page-grid');
  productGrid.setAttribute('aria-live', 'polite');
  const pagination = createElement('nav', 'category-page-pagination');
  pagination.setAttribute('aria-label', 'Product pages');

  function renderProducts() {
    let filtered = products.filter((product) => {
      if (
        selectedCategories.size
        && ![...selectedCategories].some((category) => (
          category.toLocaleLowerCase() === product.category.toLocaleLowerCase()
        ))
      ) return false;
      if (
        product.price !== null
        && (product.price < minPrice || product.price > maxPrice)
      ) return false;
      if (
        sizeKey
        && selectedSizes.size
        && !String(product.fields[sizeKey] || '')
          .split(',')
          .some((size) => [...selectedSizes].some((selected) => (
            size.trim().toLowerCase() === selected.toLowerCase()
          )))
      ) return false;
      if (
        careKey
        && selectedCare.size
        && !selectedCare.has(String(product.fields[careKey] || '').trim())
      ) return false;
      return true;
    });

    if (sortOrder === 'price-low') filtered = filtered.slice().sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (sortOrder === 'price-high') filtered = filtered.slice().sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    if (sortOrder === 'name') filtered = filtered.slice().sort((a, b) => a.title.localeCompare(b.title));

    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    currentPage = Math.min(currentPage, pageCount);
    const pageProducts = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    count.textContent = `Showing ${filtered.length} of ${products.length} products`;
    productGrid.replaceChildren(...pageProducts.map(createProductCard));
    if (!pageProducts.length) {
      productGrid.append(createElement('p', 'category-page-empty', 'No plants match these filters.'));
    }

    pagination.replaceChildren();
    if (pageCount > 1) {
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.textContent = '‹';
      previous.setAttribute('aria-label', 'Previous page');
      previous.disabled = currentPage === 1;
      previous.addEventListener('click', () => {
        currentPage -= 1;
        renderProducts();
      });
      pagination.append(previous);

      const goToPage = (event) => {
        currentPage = Number(event.currentTarget.dataset.page);
        renderProducts();
      };
      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        const pageButton = document.createElement('button');
        pageButton.type = 'button';
        pageButton.textContent = String(pageNumber);
        pageButton.dataset.page = String(pageNumber);
        pageButton.setAttribute('aria-label', `Page ${pageNumber}`);
        pageButton.setAttribute('aria-current', pageNumber === currentPage ? 'page' : 'false');
        pageButton.addEventListener('click', goToPage);
        pagination.append(pageButton);
      }

      const next = document.createElement('button');
      next.type = 'button';
      next.textContent = '›';
      next.setAttribute('aria-label', 'Next page');
      next.disabled = currentPage === pageCount;
      next.addEventListener('click', () => {
        currentPage += 1;
        renderProducts();
      });
      pagination.append(next);
    }
  }

  sortSelect.addEventListener('change', () => {
    sortOrder = sortSelect.value;
    currentPage = 1;
    renderProducts();
  });

  function render() {
    heading.querySelector('.category-page-breadcrumb')?.remove();
    const breadcrumb = createBreadcrumb(selectedCategories, currentCategory);
    if (breadcrumb) heading.append(breadcrumb);

    sidebar.replaceChildren(createElement('h2', '', 'Filters'));
    sidebar.append(createCheckboxFilter('Category', categories, selectedCategories, (value, checked) => {
      if (checked) selectedCategories.add(value);
      else selectedCategories.delete(value);
      updateCategoryQuery(selectedCategories);
      currentPage = 1;
      render();
    }));

    if (prices.length) {
      const priceGroup = createElement('fieldset', 'category-page-filter-group category-page-price-filter');
      priceGroup.append(createElement('legend', '', 'Price Range'));
      const range = createElement('div', 'category-page-range');
      const lower = document.createElement('input');
      lower.type = 'range';
      lower.min = 0;
      lower.max = maximumPrice || 1;
      lower.value = minPrice;
      lower.setAttribute('aria-label', 'Minimum price');
      const upper = document.createElement('input');
      upper.type = 'range';
      upper.min = 0;
      upper.max = maximumPrice || 1;
      upper.value = maxPrice;
      upper.setAttribute('aria-label', 'Maximum price');
      const priceText = createElement('p', 'category-page-price-label', `${formatPrice(minPrice)} – ${formatPrice(maxPrice)}`);
      const updatePrice = (changed) => {
        if (changed === lower) {
          minPrice = Math.min(Number(lower.value), maxPrice);
          lower.value = minPrice;
        } else {
          maxPrice = Math.max(Number(upper.value), minPrice);
          upper.value = maxPrice;
        }
        priceText.textContent = `${formatPrice(minPrice)} – ${formatPrice(maxPrice)}`;
        currentPage = 1;
        renderProducts();
      };
      lower.addEventListener('input', () => updatePrice(lower));
      upper.addEventListener('input', () => updatePrice(upper));
      range.append(lower, upper);
      priceGroup.append(range, priceText);
      sidebar.append(priceGroup);
    }

    if (sizeValues.length) {
      sidebar.append(createCheckboxFilter('Size', sizeValues, selectedSizes, (value, checked) => {
        if (checked) selectedSizes.add(value);
        else selectedSizes.delete(value);
        currentPage = 1;
        render();
      }));
    }

    if (careValues.length) {
      sidebar.append(createCheckboxFilter('Plant Care', careValues, selectedCare, (value, checked) => {
        if (checked) selectedCare.add(value);
        else selectedCare.delete(value);
        currentPage = 1;
        render();
      }));
    }

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'category-page-clear';
    clear.textContent = 'Clear Filters';
    clear.addEventListener('click', () => {
      selectedCategories.clear();
      selectedSizes.clear();
      selectedCare.clear();
      minPrice = 0;
      maxPrice = maximumPrice;
      updateCategoryQuery(selectedCategories);
      currentPage = 1;
      render();
    });
    sidebar.append(clear);
    renderProducts();
  }

  content.append(toolbar, productGrid, pagination);
  page.append(sidebar, content);
  block.replaceChildren(heading, page);
  render();
}
