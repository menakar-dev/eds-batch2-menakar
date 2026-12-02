import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { fetchProductIndex, readIndexedProducts } from '../../scripts/product-index.js';

// media query match that indicates mobile/tablet width
const isDesktop = window.matchMedia('(min-width: 900px)');

/**
 * Closes the open nav dropdown (desktop) or the nav menu (mobile) on Escape
 * @param {KeyboardEvent} e keydown event
 */
function closeOnEscape(e) {
  if (e.code === 'Escape') {
    const nav = document.getElementById('nav');
    const navSections = nav.querySelector('.nav-sections');
    if (!navSections) return;
    const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
    if (navSectionExpanded && isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleAllNavSections(navSections);
      navSectionExpanded.focus();
    } else if (!isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleMenu(nav, navSections);
      nav.querySelector('button').focus();
    }
  }
}

/**
 * Closes the open nav dropdown (desktop) or the nav menu (mobile) when focus leaves the nav
 * @param {FocusEvent} e focusout event
 */
function closeOnFocusLost(e) {
  const nav = e.currentTarget;
  if (!nav.contains(e.relatedTarget)) {
    const navSections = nav.querySelector('.nav-sections');
    if (!navSections) return;
    const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
    if (navSectionExpanded && isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleAllNavSections(navSections, false);
    } else if (!isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleMenu(nav, navSections, false);
    }
  }
}

/**
 * Toggles all nav sections
 * @param {Element} sections The container element
 * @param {Boolean|string} expanded Whether the element should be expanded or collapsed
 */
function toggleAllNavSections(sections, expanded = false) {
  if (!sections) return;
  sections.querySelectorAll('.nav-drop > button').forEach((button) => {
    button.setAttribute('aria-expanded', expanded);
  });
}

/**
 * Toggles the entire nav
 * @param {Element} nav The container element
 * @param {Element} navSections The nav sections within the container element
 * @param {*} forceExpanded Optional param to force nav expand behavior when not null
 */
function toggleMenu(nav, navSections, forceExpanded = null) {
  const expanded = forceExpanded !== null ? !forceExpanded : nav.getAttribute('aria-expanded') === 'true';
  const button = nav.querySelector('.nav-hamburger button');
  document.body.style.overflowY = (expanded || isDesktop.matches) ? '' : 'hidden';
  // the desktop nav is always expanded, so aria-expanded only applies to the mobile menu
  if (isDesktop.matches) nav.removeAttribute('aria-expanded');
  else nav.setAttribute('aria-expanded', expanded ? 'false' : 'true');
  toggleAllNavSections(navSections, expanded || isDesktop.matches ? 'false' : 'true');
  button.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');

  // enable menu collapse on escape keypress
  if (!expanded || isDesktop.matches) {
    // collapse menu on escape press
    window.addEventListener('keydown', closeOnEscape);
    // collapse menu on focus lost
    nav.addEventListener('focusout', closeOnFocusLost);
  } else {
    window.removeEventListener('keydown', closeOnEscape);
    nav.removeEventListener('focusout', closeOnFocusLost);
  }
}

function updateCartCount(badge, link) {
  try {
    const savedCart = window.localStorage.getItem('plant-cart');
    const cart = savedCart ? JSON.parse(savedCart) : [];
    if (!Array.isArray(cart)) throw new Error('Saved cart data is invalid.');

    const count = cart.reduce((total, item) => {
      const quantity = Number(item?.quantity);
      if (!Number.isFinite(quantity) || quantity < 0) throw new Error('A saved cart item has an invalid quantity.');
      return total + quantity;
    }, 0);

    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
    link.setAttribute('aria-label', `View cart, ${count} ${count === 1 ? 'item' : 'items'}`);
  } catch (error) {
    badge.hidden = true;
    // eslint-disable-next-line no-console
    console.error('Could not update the header cart count.', error);
  }
}

function setupProductSearch(nav) {
  const tools = nav.querySelector('.nav-tools .default-content-wrapper');
  if (!tools) return;

  const placeholder = tools.querySelector('.icon-search')?.closest('p');
  const searchIcon = placeholder?.querySelector('.icon-search')?.cloneNode(true);
  const form = document.createElement('form');
  form.className = 'nav-search';
  form.setAttribute('role', 'search');

  const input = document.createElement('input');
  input.className = 'nav-search-input';
  input.type = 'search';
  input.name = 'q';
  input.placeholder = 'Search products';
  input.setAttribute('aria-label', 'Search products');
  input.autocomplete = 'off';
  input.required = true;

  const suggestions = document.createElement('datalist');
  suggestions.id = 'nav-product-search-suggestions';
  input.setAttribute('list', suggestions.id);

  const submit = document.createElement('button');
  submit.className = 'nav-search-submit';
  submit.type = 'submit';
  submit.setAttribute('aria-label', 'Search');
  if (searchIcon) {
    submit.append(searchIcon);
  } else {
    const icon = document.createElement('img');
    icon.src = '/icons/search.svg';
    icon.alt = '';
    submit.append(icon);
  }
  form.append(input, suggestions, submit);
  if (placeholder) placeholder.replaceWith(form);
  else tools.prepend(form);

  let catalogRequest;
  input.addEventListener('input', async () => {
    const query = input.value.trim().toLowerCase();
    suggestions.replaceChildren();
    if (!query) return;

    try {
      if (!catalogRequest) {
        catalogRequest = fetchProductIndex()
          .then(readIndexedProducts)
          .catch((error) => {
            catalogRequest = null;
            throw error;
          });
      }

      const products = await catalogRequest;
      if (input.value.trim().toLowerCase() !== query) return;
      products
        .filter((product) => (
          product
          && product.title.toLowerCase().includes(query)
        ))
        .slice(0, 8)
        .forEach((product) => {
          const option = document.createElement('option');
          option.value = product.title;
          suggestions.append(option);
        });
    } catch (error) {
      // Product suggestions are optional; search still works if they cannot load.
    }
  });

  const dialog = document.createElement('dialog');
  dialog.className = 'nav-search-dialog';
  dialog.setAttribute('aria-labelledby', 'nav-search-title');

  const dialogHeader = document.createElement('div');
  dialogHeader.className = 'nav-search-dialog-header';
  const heading = document.createElement('h2');
  heading.id = 'nav-search-title';
  heading.textContent = 'Search results';
  const close = document.createElement('button');
  close.className = 'nav-search-close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Close search results');
  close.textContent = '×';
  close.addEventListener('click', () => dialog.close());
  dialogHeader.append(heading, close);

  const status = document.createElement('p');
  status.className = 'nav-search-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const results = document.createElement('ul');
  results.className = 'nav-search-results';
  dialog.append(dialogHeader, status, results);
  document.body.append(dialog);
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') dialog.close();
  });
  dialog.addEventListener('close', () => input.focus());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = input.value.trim().toLowerCase();
    if (!query) return;

    results.replaceChildren();
    status.textContent = 'Searching products…';
    dialog.showModal();

    try {
      const products = readIndexedProducts(await fetchProductIndex());
      const matches = products.filter((product) => product.title.toLowerCase().includes(query));

      if (!matches.length) {
        status.textContent = `No products found for "${input.value.trim()}".`;
        return;
      }

      status.textContent = `${matches.length} ${matches.length === 1 ? 'product' : 'products'} found.`;
      matches.forEach((product) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'nav-search-result';
        link.href = product.path;

        if (product.image) {
          try {
            const image = document.createElement('img');
            image.src = product.image;
            image.alt = '';
            image.loading = 'lazy';
            link.append(image);
          } catch (error) {
            // eslint-disable-next-line no-console
            console.error(`Could not load the search result image for "${product.title}".`, error);
          }
        }

        const details = document.createElement('span');
        details.className = 'nav-search-result-details';
        const title = document.createElement('span');
        title.className = 'nav-search-result-title';
        title.textContent = product.title;
        details.append(title);
        if (product.category) {
          const category = document.createElement('span');
          category.className = 'nav-search-result-category';
          category.textContent = product.category;
          details.append(category);
        }
        link.append(details);
        item.append(link);
        results.append(item);
      });
    } catch (error) {
      status.textContent = 'Search is unavailable right now. Please try again.';
      // eslint-disable-next-line no-console
      console.error('Could not search the product catalog.', error);
    }
  });
}

function setupAccountPrompt(nav) {
  const userIcon = nav.querySelector('.nav-tools .icon-user');
  if (!userIcon) return;

  const placeholder = userIcon.closest('p');
  const accountButton = document.createElement('button');
  accountButton.className = 'nav-icon-link nav-user-link';
  accountButton.type = 'button';
  accountButton.setAttribute('aria-label', 'Open account prompt');
  accountButton.setAttribute('aria-haspopup', 'dialog');
  accountButton.setAttribute('aria-controls', 'nav-account-dialog');

  if (placeholder && placeholder.children.length === 1 && !placeholder.textContent.trim()) {
    placeholder.replaceWith(accountButton);
  } else {
    userIcon.replaceWith(accountButton);
  }
  accountButton.append(userIcon);

  const dialog = document.createElement('dialog');
  dialog.className = 'nav-account-dialog';
  dialog.id = 'nav-account-dialog';
  dialog.setAttribute('aria-labelledby', 'nav-account-title');

  const content = document.createElement('div');
  content.className = 'nav-account-dialog-content';
  const heading = document.createElement('h2');
  heading.id = 'nav-account-title';
  heading.textContent = 'Kindly Create a New Account';
  const createAccount = document.createElement('button');
  createAccount.className = 'nav-account-create';
  createAccount.type = 'button';
  createAccount.textContent = 'Create Account';
  content.append(heading, createAccount);
  dialog.append(content);
  document.body.append(dialog);

  accountButton.addEventListener('click', () => dialog.showModal());
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left
      || event.clientX > bounds.right
      || event.clientY < bounds.top
      || event.clientY > bounds.bottom
    ) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => accountButton.focus());
}

/**
 * loads and decorates the header, mainly the nav
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // load nav as fragment
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/nav';
  const fragment = await loadFragment(navPath);

  // decorate nav DOM
  block.textContent = '';
  const nav = document.createElement('nav');
  nav.id = 'nav';
  while (fragment.firstElementChild) nav.append(fragment.firstElementChild);

  const classes = ['brand', 'sections', 'tools'];
  classes.forEach((c, i) => {
    const section = nav.children[i];
    if (section) section.classList.add(`nav-${c}`);
  });

  const navBrand = nav.querySelector('.nav-brand');
  const brandLink = navBrand.querySelector('.button');
  if (brandLink) {
    brandLink.className = '';
    brandLink.closest('.button-container').className = '';
  }

  const navSections = nav.querySelector('.nav-sections');
  if (navSections) {
    navSections.querySelectorAll(':scope .default-content-wrapper > ul > li').forEach((navSection) => {
      const subList = navSection.querySelector(':scope > ul');
      if (!subList) return;
      navSection.classList.add('nav-drop');
      // wrap the dropdown label in a button so it is announced as expandable
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-expanded', false);
      [...navSection.childNodes].forEach((node) => {
        if (node !== subList) button.append(node);
      });
      navSection.prepend(button);
      button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        if (isDesktop.matches) {
          button.focus();
          toggleAllNavSections(navSections);
        }
        button.setAttribute('aria-expanded', !expanded);
      });
    });
  }

  setupProductSearch(nav);
  setupAccountPrompt(nav);

  const cartIcon = nav.querySelector('.nav-tools .icon-cart');
  let cartLink = cartIcon?.closest('a[href]');
  if (cartIcon && !cartLink) {
    cartLink = document.createElement('a');
    cartLink.href = '/pages/cart';
    cartIcon.replaceWith(cartLink);
    cartLink.append(cartIcon);
  }
  if (!cartLink) {
    cartLink = [...nav.querySelectorAll('.nav-tools a[href]')].find((link) => {
      try {
        return new URL(link.href, window.location.href).pathname.replace(/\/+$/, '') === '/pages/cart';
      } catch {
        return false;
      }
    });
  }
  if (cartLink) {
    cartLink.classList.add('nav-icon-link', 'nav-cart-link');
    const cartCount = document.createElement('span');
    cartCount.className = 'nav-cart-count';
    cartCount.setAttribute('aria-hidden', 'true');
    cartLink.append(cartCount);
    updateCartCount(cartCount, cartLink);
    window.addEventListener('storage', (event) => {
      if (event.key === 'plant-cart') updateCartCount(cartCount, cartLink);
    });
    window.addEventListener('plant-cart-updated', () => updateCartCount(cartCount, cartLink));
  }

  // hamburger for mobile
  const hamburger = document.createElement('div');
  hamburger.classList.add('nav-hamburger');
  hamburger.innerHTML = `<button type="button" aria-controls="nav" aria-label="Open navigation">
      <span class="nav-hamburger-icon"></span>
    </button>`;
  hamburger.addEventListener('click', () => toggleMenu(nav, navSections));
  nav.prepend(hamburger);
  nav.setAttribute('aria-expanded', 'false');
  // prevent mobile nav behavior on window resize
  toggleMenu(nav, navSections, isDesktop.matches);
  isDesktop.addEventListener('change', () => toggleMenu(nav, navSections, isDesktop.matches));

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  block.append(navWrapper);
}
