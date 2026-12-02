import { getMetadata } from '../../scripts/aem.js';

const WISHLIST_KEY = 'plant-wishlist';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function showMessage(block, message, error) {
  if (error) {
    // eslint-disable-next-line no-console
    console.error(message, error);
  }
  const status = createElement('p', 'product-details-message', message);
  status.setAttribute('role', error ? 'alert' : 'status');
  block.replaceChildren(status);
}

function normalizeKey(value) {
  return value.trim().toLowerCase().replace(/[_\s]+/g, '-');
}

function getCellValue(cell) {
  const media = cell.querySelector('img, picture img');
  if (media?.src) return media.src;
  const link = cell.querySelector('a[href]');
  if (link) return link.href;
  return cell.textContent.trim();
}

function readAuthoredFields(block) {
  const fields = {};
  [...block.children].forEach((row) => {
    const cells = [...row.children].filter((cell) => (
      ['DIV', 'TD', 'TH'].includes(cell.tagName)
    ));
    if (cells.length < 2) return;

    const key = normalizeKey(cells[0].textContent);
    if (!key || key === 'property' || key === 'product-details') return;
    fields[key] = getCellValue(cells[1]);
  });
  return fields;
}

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(price);
}

function makeImage(src, title) {
  const frame = createElement('div', 'product-details-image');
  if (!src) return frame;

  const image = document.createElement('img');
  image.src = new URL(src, window.location.origin).href;
  image.alt = title;
  image.addEventListener('error', () => frame.classList.add('product-details-image-empty'));
  frame.append(image);
  return frame;
}

function makeBreadcrumb(title, category) {
  const breadcrumb = createElement('nav', 'product-details-breadcrumb');
  breadcrumb.setAttribute('aria-label', 'Breadcrumb');

  const separator = () => createElement('span', 'product-details-breadcrumb-separator', '›');
  const home = createElement('a', '', 'Home');
  home.href = '/';
  breadcrumb.append(home, separator());

  if (category) {
    const categorySlug = window.location.pathname.split('/').filter(Boolean)[1];
    const categoryLink = createElement('a', '', category);
    categoryLink.href = `/categories/${categorySlug || encodeURIComponent(category.toLowerCase().replace(/\s+/g, '-'))}`;
    breadcrumb.append(categoryLink, separator());
  }

  const currentPage = createElement('span', '', title);
  currentPage.setAttribute('aria-current', 'page');
  breadcrumb.append(currentPage);
  return breadcrumb;
}

function makeAccordion(title, content) {
  const details = document.createElement('details');
  details.className = 'product-details-accordion';
  details.append(
    createElement('summary', '', title),
    createElement('p', '', content),
  );
  return details;
}

function readCart() {
  const saved = window.localStorage.getItem('plant-cart');
  if (!saved) return [];
  const cart = JSON.parse(saved);
  if (!Array.isArray(cart)) throw new Error('Saved cart data is invalid.');
  return cart;
}

function readWishlist() {
  const saved = window.localStorage.getItem(WISHLIST_KEY);
  if (!saved) return [];
  const wishlist = JSON.parse(saved);
  if (!Array.isArray(wishlist)) throw new Error('Saved wishlist data is invalid.');
  return wishlist;
}

export default function decorate(block) {
  const fields = readAuthoredFields(block);
  const title = fields.title || '';
  const description = fields.description || '';
  const image = fields.image || '';
  const priceValue = String(fields['product-price'] || fields.price || '').replace(/[^\d.-]/g, '');
  const price = Number.parseFloat(priceValue);

  if (!title || !Number.isFinite(price)) {
    showMessage(
      block,
      'Add title, product-price, and the other product fields in the Product-details table.',
    );
    return;
  }

  try {
    const category = fields.category
      || window.location.pathname.split('/').filter(Boolean)[1]?.replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
      || '';
    const sizes = String(fields['product-size'] || fields.size || '')
      .split(/[,;|\n]/)
      .map((size) => size.trim())
      .filter(Boolean);
    const bestSelling = /^yes$/i.test(fields['best-selling'] || fields['best-selling-product'] || '');
    const breadcrumbsEnabled = getMetadata('breadcrumbs')
      .split(',')
      .some((value) => value.trim().toLowerCase() === 'true');
    const productId = window.location.pathname.replace(/\/+$/, '') || title;
    let selectedSize = sizes[0] || '';

    const page = createElement('div', 'product-details-page');
    if (breadcrumbsEnabled) page.append(makeBreadcrumb(title, category));
    const layout = createElement('div', 'product-details-layout');
    layout.append(makeImage(image, title));

    const info = createElement('section', 'product-details-info');
    info.setAttribute('aria-label', `${title} details`);
    if (category) info.append(createElement('p', 'product-details-category', category));
    const titleRow = createElement('div', 'product-details-title-row');
    titleRow.append(createElement('h1', '', title));
    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = 'product-details-favorite';
    const favoriteStatus = createElement('p', 'product-details-status');
    favoriteStatus.setAttribute('role', 'status');
    const renderFavorite = (saved) => {
      favorite.setAttribute('aria-label', `${saved ? 'Remove' : 'Add'} ${title} ${saved ? 'from' : 'to'} wishlist`);
      favorite.setAttribute('aria-pressed', String(saved));
      favorite.textContent = saved ? '♥' : '♡';
    };
    try {
      renderFavorite(readWishlist().some((item) => item && item.id === productId));
    } catch (error) {
      favoriteStatus.textContent = 'Could not load your wishlist.';
      // eslint-disable-next-line no-console
      console.error('Could not load the wishlist.', error);
      renderFavorite(false);
    }
    favorite.addEventListener('click', () => {
      try {
        const wishlist = readWishlist();
        const saved = wishlist.some((item) => item && item.id === productId);
        const updatedWishlist = saved
          ? wishlist.filter((item) => !item || item.id !== productId)
          : [...wishlist, {
            id: productId,
            path: window.location.pathname,
            title,
            category,
            price,
            image: image ? new URL(image, window.location.origin).href : '',
          }];
        window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(updatedWishlist));
        renderFavorite(!saved);
        favoriteStatus.textContent = !saved
          ? `${title} added to your wishlist.`
          : `${title} removed from your wishlist.`;
      } catch (error) {
        favoriteStatus.textContent = 'Could not update your wishlist.';
        // eslint-disable-next-line no-console
        console.error('Could not update the wishlist.', error);
      }
    });
    titleRow.append(favorite);
    if (bestSelling) {
      titleRow.append(createElement('span', 'product-details-badge', 'Best Selling'));
    }
    info.append(titleRow, favoriteStatus, createElement('p', 'product-details-price', formatPrice(price)));
    if (description) info.append(createElement('p', 'product-details-description', description));

    if (sizes.length) {
      const sizeGroup = createElement('fieldset', 'product-details-size');
      sizeGroup.append(createElement('legend', '', 'Size'));
      sizes.forEach((size, index) => {
        const label = createElement('label', 'product-details-size-option');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'product-size';
        input.value = size;
        input.checked = index === 0;
        input.addEventListener('change', () => {
          selectedSize = size;
        });
        label.append(input, createElement('span', '', size));
        sizeGroup.append(label);
      });
      info.append(sizeGroup);
    }

    const quantityGroup = createElement('div', 'product-details-quantity');
    quantityGroup.append(createElement('label', '', 'Quantity'));
    const quantity = document.createElement('input');
    quantity.type = 'number';
    quantity.min = '1';
    quantity.value = '1';
    quantity.setAttribute('aria-label', 'Quantity');
    quantityGroup.append(quantity);

    const status = createElement('p', 'product-details-status');
    status.setAttribute('role', 'status');
    const addToCart = document.createElement('button');
    addToCart.type = 'button';
    addToCart.className = 'product-details-add-button';
    addToCart.textContent = 'Add to Cart';
    addToCart.addEventListener('click', () => {
      try {
        const cart = readCart();
        const amount = Math.max(1, Math.floor(Number(quantity.value) || 1));
        const existing = cart.find((item) => item.id === productId && item.size === selectedSize);
        if (existing) existing.quantity = Number(existing.quantity) + amount;
        else {
          cart.push({
            id: productId,
            title,
            price,
            image: image ? new URL(image, window.location.origin).href : '',
            size: selectedSize,
            quantity: amount,
          });
        }
        window.localStorage.setItem('plant-cart', JSON.stringify(cart));
        window.dispatchEvent(new Event('plant-cart-updated'));
        window.location.assign('/pages/cart');
      } catch (error) {
        status.textContent = 'Could not save your cart. Please try again.';
        // eslint-disable-next-line no-console
        console.error('Could not update the shopping cart.', error);
      }
    });
    info.append(quantityGroup, addToCart, status);

    info.append(makeAccordion('Product Details', description || 'Product details are not available.'));
    info.append(makeAccordion(
      'Care Instructions',
      fields['care-instructions'] || 'Care information has not been provided for this plant.',
    ));
    info.append(makeAccordion(
      'Shipping & Returns',
      fields['shipping-returns'] || 'Shipping and return information is available at checkout.',
    ));
    layout.append(info);
    page.append(layout);
    block.replaceChildren(page);
  } catch (error) {
    showMessage(block, 'Could not render the authored product details.', error);
  }
}
