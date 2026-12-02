import { createOptimizedPicture } from '../../scripts/aem.js';
import { fetchCategoryIndex, readIndexedCategories } from '../../scripts/category-index.js';
import { fetchProductIndex, readIndexedProducts } from '../../scripts/product-index.js';

function createCategoryCard(category) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'cards-card-link';
  link.href = category.path;
  link.setAttribute('aria-label', `View ${category.title} category`);

  if (category.image) {
    const image = document.createElement('div');
    image.className = 'cards-card-image';
    image.append(createOptimizedPicture(category.image, category.title, false, [{ width: '750' }]));
    link.append(image);
  }

  const body = document.createElement('div');
  body.className = 'cards-card-body';
  const heading = document.createElement('h3');
  heading.textContent = category.title;
  body.append(heading);
  link.append(body);
  item.append(link);
  return item;
}

function createBestSellingCard(product) {
  const card = document.createElement('div');
  if (product.image) {
    const imageCell = document.createElement('div');
    imageCell.append(createOptimizedPicture(product.image, product.title, false, [{ width: '750' }]));
    card.append(imageCell);
  }

  const body = document.createElement('div');
  if (product.isBestSelling) {
    const badge = document.createElement('span');
    badge.className = 'cards-best-seller';
    badge.textContent = '🌱 Best Selling Plant';
    body.append(badge);
  }

  const heading = document.createElement('h3');
  heading.textContent = product.title;
  body.append(heading);

  if (product.description) {
    const paragraph = document.createElement('p');
    paragraph.textContent = product.description;
    body.append(paragraph);
  }

  if (product.price !== null) {
    const paragraph = document.createElement('p');
    paragraph.textContent = `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(product.price)}`;
    body.append(paragraph);
  }

  const shopNow = document.createElement('a');
  shopNow.className = 'cards-shop-now button primary';
  shopNow.textContent = 'Shop Now';
  shopNow.href = product.path;
  body.append(shopNow);

  card.append(body);
  return card;
}

function showCardsMessage(block, message, error) {
  if (error) {
    // eslint-disable-next-line no-console
    console.error(message, error);
  }
  const status = document.createElement('p');
  status.className = 'cards-message';
  status.setAttribute('role', error ? 'alert' : 'status');
  status.textContent = message;
  block.replaceChildren(status);
}

async function loadBestSellingCards(block) {
  const indexLink = [...block.querySelectorAll('a[href]')].find((link) => (
    /(?:plants-details|query-index)\.json(?:$|\?)/i.test(link.href)
  ));
  const dataSource = Boolean(indexLink);
  const sectionTitle = block.closest('.section')
    ?.querySelector('.default-content-wrapper h1, .default-content-wrapper h2, .default-content-wrapper h3, .default-content-wrapper h4, .default-content-wrapper h5, .default-content-wrapper h6')
    ?.textContent.trim().toLowerCase();
  if (!dataSource && !sectionTitle?.includes('best selling')) return false;

  try {
    const products = readIndexedProducts(await fetchProductIndex(indexLink?.href));
    const bestSelling = products.filter((product) => product.isBestSelling);
    const cards = bestSelling.map(createBestSellingCard);

    if (!cards.length) {
      showCardsMessage(block, 'No best-selling products were found in the query index.');
      return true;
    }

    block.replaceChildren(...cards);
    return true;
  } catch (error) {
    showCardsMessage(block, 'Could not load products from the query index.', error);
    return true;
  }
}

export default async function decorate(block) {
  const loadedBestSellingCards = await loadBestSellingCards(block);
  if (loadedBestSellingCards && block.querySelector('.cards-message')) return;

  /* change to ul, li */
  const sectionTitle = block.closest('.section')
    ?.querySelector('.default-content-wrapper h1, .default-content-wrapper h2, .default-content-wrapper h3, .default-content-wrapper h4, .default-content-wrapper h5, .default-content-wrapper h6')
    ?.textContent.trim().toLowerCase();
  const isCategoryList = sectionTitle?.includes('shop by category');
  if (isCategoryList) block.classList.add('cards-category-list');

  const ul = document.createElement('ul');
  ul.setAttribute('aria-label', 'Cards');

  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      if (div.children.length === 1 && div.querySelector('picture')) div.className = 'cards-card-image';
      else div.className = 'cards-card-body';
    });
    ul.append(li);
  });

  ul.querySelectorAll('picture > img').forEach((img) => img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }])));

  if (isCategoryList) {
    try {
      const categories = readIndexedCategories(await fetchCategoryIndex());
      if (!categories.length) {
        showCardsMessage(block, 'No categories were found in the category index.');
        return;
      }
      ul.replaceChildren(...categories.map(createCategoryCard));
    } catch (error) {
      showCardsMessage(block, 'Could not load categories from the category index.', error);
      return;
    }
  }

  const controls = document.createElement('div');
  controls.className = 'cards-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Card navigation');

  const previous = document.createElement('button');
  previous.type = 'button';
  previous.className = 'cards-previous';
  previous.setAttribute('aria-label', 'Show previous card');
  previous.textContent = '←';

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'cards-next';
  next.setAttribute('aria-label', 'Show next card');
  next.textContent = '→';

  controls.append(previous, next);

  const carousel = document.createElement('div');
  carousel.className = 'cards-carousel';
  carousel.append(ul);

  const updateControls = () => {
    previous.disabled = ul.scrollLeft <= 1;
    next.disabled = ul.scrollLeft + ul.clientWidth >= ul.scrollWidth - 1;
    if (isCategoryList) controls.hidden = ul.scrollWidth <= ul.clientWidth + 1;
  };

  const scrollByCard = (direction) => {
    const firstCard = ul.querySelector('li');
    if (!firstCard) return;

    const gap = parseFloat(window.getComputedStyle(ul).columnGap) || 0;
    ul.scrollBy({
      left: direction * (firstCard.getBoundingClientRect().width + gap),
      behavior: 'smooth',
    });
  };

  previous.addEventListener('click', () => scrollByCard(-1));
  next.addEventListener('click', () => scrollByCard(1));
  ul.addEventListener('scroll', updateControls);
  window.addEventListener('resize', updateControls);
  const resizeObserver = new ResizeObserver(updateControls);
  resizeObserver.observe(ul);

  block.replaceChildren(controls, carousel);
  updateControls();
}
