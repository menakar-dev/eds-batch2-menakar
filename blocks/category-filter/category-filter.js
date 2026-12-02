import { fetchCategoryIndex, readIndexedCategories } from '../../scripts/category-index.js';

function showError(block, message, error) {
  // eslint-disable-next-line no-console
  console.error(message, error);
  const status = document.createElement('p');
  status.className = 'category-filter-message';
  status.setAttribute('role', 'alert');
  status.textContent = message;
  block.replaceChildren(status);
}

export default async function decorate(block) {
  let categories;
  try {
    categories = readIndexedCategories(await fetchCategoryIndex());
  } catch (error) {
    showError(block, 'Could not load categories from the category index.', error);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'category-filter-list';
  list.setAttribute('aria-label', 'Plant categories');

  categories.forEach((category) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'category-filter-card';
    link.href = category.path;
    link.setAttribute('aria-label', `View ${category.title}`);

    if (category.image) {
      const image = document.createElement('span');
      image.className = 'category-filter-image';
      const img = document.createElement('img');
      img.src = category.image;
      img.alt = category.title;
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        image.classList.add('category-filter-image-empty');
      });
      image.append(img);
      link.append(image);
    }

    const label = document.createElement('span');
    label.className = 'category-filter-label';
    label.textContent = category.title;
    link.append(label);

    item.append(link);
    list.append(item);
  });

  if (categories.length === 0) {
    showError(block, 'No categories were found in the category index.');
    return;
  }

  block.setAttribute('role', 'region');
  block.setAttribute('aria-label', 'Filter plants by category');
  block.replaceChildren(list);
}
