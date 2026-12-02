const PROFILE_KEY = 'plant-profile';
const ORDERS_KEY = 'plant-orders';
const WISHLIST_KEY = 'plant-wishlist';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function readStored(key, fallback) {
  const value = window.localStorage.getItem(key);
  return value ? JSON.parse(value) : fallback;
}

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price) || 0);
}

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '')
    .join('')
    .toUpperCase() || 'U';
}

function getProfileFromLatestOrder(orders) {
  const latest = orders[orders.length - 1];
  if (!latest || !latest.customer) return {};
  return {
    fullName: latest.customer.name || '',
    email: latest.customer.email || '',
    phone: latest.customer.phone || '',
    address: latest.customer.address || '',
    city: latest.customer.city || '',
    state: latest.customer.state || '',
    postalCode: latest.customer.postalCode || '',
  };
}

function makeEmptyMessage(message) {
  return createElement('p', 'account-empty', message);
}

function makeProfilePanel(profile, orders, onSave, onPhoto) {
  const panel = createElement('section', 'account-panel-content');
  panel.setAttribute('aria-labelledby', 'account-tab-profile');
  panel.append(createElement('h2', '', 'Profile Information'));

  const form = document.createElement('form');
  form.className = 'account-profile-form';
  const status = createElement('p', 'account-status');
  status.setAttribute('role', 'status');
  const photoRow = createElement('div', 'account-photo-row');
  const avatar = createElement('div', 'account-avatar');
  const photo = document.createElement('img');
  photo.alt = 'Profile photo';
  if (profile.photo) {
    photo.src = profile.photo;
    avatar.append(photo);
  } else {
    avatar.textContent = getInitials(profile.fullName || '');
  }
  const photoLabel = createElement('label', 'account-photo-button', 'Change Photo');
  const photoInput = document.createElement('input');
  photoInput.type = 'file';
  photoInput.accept = 'image/*';
  photoInput.setAttribute('aria-label', 'Change profile photo');
  photoLabel.append(photoInput);
  photoInput.addEventListener('change', () => {
    const [file] = photoInput.files || [];
    if (file) onPhoto(file, avatar, profile, status);
  });
  photoRow.append(avatar, photoLabel);
  form.append(photoRow);

  const latestProfile = getProfileFromLatestOrder(orders);
  const values = {
    fullName: profile.fullName || latestProfile.fullName || '',
    email: profile.email || latestProfile.email || '',
    phone: profile.phone || latestProfile.phone || '',
  };

  [
    ['Full Name', 'fullName', 'text', 'name'],
    ['Email', 'email', 'email', 'email'],
    ['Phone', 'phone', 'tel', 'tel'],
  ].forEach(([labelText, name, type, autocomplete]) => {
    const field = createElement('div', 'account-field');
    const label = document.createElement('label');
    label.htmlFor = `account-${name}`;
    label.textContent = labelText;
    const input = document.createElement('input');
    input.id = `account-${name}`;
    input.name = name;
    input.type = type;
    input.autocomplete = autocomplete;
    input.required = true;
    input.value = values[name];
    field.append(label, input);
    form.append(field);
  });

  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'account-save-button';
  save.textContent = 'Save Changes';
  form.append(save, status);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    onSave({
      ...profile,
      fullName: String(data.get('fullName') || '').trim(),
      email: String(data.get('email') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
    }, status, avatar);
  });

  panel.append(form);
  return panel;
}

function makeOrdersPanel(orders) {
  const panel = createElement('section', 'account-panel-content');
  panel.append(createElement('h2', '', 'Orders'));
  if (!orders.length) {
    panel.append(makeEmptyMessage('Your orders will appear here after you place an order.'));
    return panel;
  }

  const list = createElement('div', 'account-order-list');
  [...orders].reverse().forEach((order) => {
    const card = createElement('article', 'account-order-card');
    const orderHeader = createElement('div', 'account-order-header');
    const orderDate = order.placedAt ? new Date(order.placedAt) : null;
    const validDate = orderDate && !Number.isNaN(orderDate.getTime());
    orderHeader.append(
      createElement('strong', '', order.id || 'Order'),
      createElement('span', '', validDate ? orderDate.toLocaleDateString() : 'Order placed'),
    );
    const orderItems = createElement('ul', 'account-order-items');
    (Array.isArray(order.items) ? order.items : []).forEach((item) => {
      const description = [item.title, item.size, `× ${Number(item.quantity) || 1}`]
        .filter(Boolean)
        .join(' · ');
      const line = document.createElement('li');
      line.append(
        createElement('span', '', description),
        createElement('strong', '', formatPrice(Number(item.price) * (Number(item.quantity) || 1))),
      );
      orderItems.append(line);
    });
    const orderTotal = createElement('div', 'account-order-total');
    orderTotal.append(
      createElement('span', '', 'Total'),
      createElement('strong', '', formatPrice(order.total)),
    );
    card.append(orderHeader, orderItems, orderTotal);
    list.append(card);
  });
  panel.append(list);
  return panel;
}

function makeWishlistPanel(wishlist, onRemove) {
  const panel = createElement('section', 'account-panel-content');
  panel.append(createElement('h2', '', 'Wishlist'));
  if (!wishlist.length) {
    panel.append(makeEmptyMessage('Your wishlist is empty. Save plants you like to find them here.'));
    return panel;
  }

  const status = createElement('p', 'account-status');
  status.setAttribute('role', 'status');
  const grid = createElement('div', 'account-wishlist-grid');
  wishlist.forEach((product) => {
    const card = createElement('article', 'account-wishlist-card');
    const link = createElement('a', 'account-wishlist-image');
    link.href = `/pages/product-detail?id=${encodeURIComponent(product.detailId || product.id)}`;
    link.setAttribute('aria-label', `View ${product.title}`);
    if (product.image) {
      const image = document.createElement('img');
      image.src = product.image;
      image.alt = product.title || '';
      image.loading = 'lazy';
      link.append(image);
    }

    const title = createElement('a', 'account-wishlist-title', product.title || 'Plant');
    title.href = link.href;
    card.append(link, title);
    if (product.price !== null && product.price !== undefined) {
      card.append(createElement('p', 'account-wishlist-price', formatPrice(product.price)));
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'account-remove-button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${product.title || 'plant'} from wishlist`);
    remove.addEventListener('click', () => onRemove(product.id, status));
    card.append(remove);
    grid.append(card);
  });
  panel.append(grid, status);
  return panel;
}

function makeAddressesPanel(profile, orders) {
  const panel = createElement('section', 'account-panel-content');
  panel.append(createElement('h2', '', 'Addresses'));
  const addresses = [];
  const addAddress = (address) => {
    if (!address.address) return;
    const key = [address.address, address.city, address.state, address.postalCode].join('|');
    if (!addresses.some((savedAddress) => savedAddress.key === key)) {
      addresses.push({ ...address, key });
    }
  };
  const savedProfile = profile.address ? profile : getProfileFromLatestOrder(orders);
  addAddress(savedProfile);
  [...orders].reverse().forEach((order) => {
    if (!order.customer || !order.customer.address) return;
    const { customer } = order;
    addAddress({
      fullName: customer.name,
      address: customer.address,
      city: customer.city,
      state: customer.state,
      postalCode: customer.postalCode,
    });
  });
  if (!addresses.length) {
    panel.append(makeEmptyMessage('Saved delivery addresses will appear here.'));
    return panel;
  }

  const list = createElement('div', 'account-address-list');
  addresses.forEach((address) => {
    const card = createElement('article', 'account-address-card');
    if (address.fullName) card.append(createElement('strong', '', address.fullName));
    card.append(createElement('span', 'account-address-detail', address.address));
    card.append(createElement(
      'span',
      'account-address-detail',
      [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    ));
    list.append(card);
  });
  panel.append(list);
  return panel;
}

function makePaymentsPanel(orders) {
  const panel = createElement('section', 'account-panel-content');
  panel.append(createElement('h2', '', 'Payment Methods'));
  const methods = [...new Set(orders.map((order) => order.paymentMethod).filter(Boolean))];
  if (!methods.length) {
    panel.append(makeEmptyMessage('Payment methods used for your orders will appear here.'));
    return panel;
  }

  const labels = {
    card: 'Credit / Debit Card',
    upi: 'UPI',
    'net-banking': 'Net Banking',
    cod: 'Cash on Delivery',
  };
  const list = createElement('ul', 'account-payment-list');
  methods.forEach((method) => list.append(createElement('li', '', labels[method] || method)));
  panel.append(list);
  return panel;
}

function makeSettingsPanel(profile, onSave) {
  const panel = createElement('section', 'account-panel-content');
  panel.append(createElement('h2', '', 'Settings'));
  const form = document.createElement('form');
  form.className = 'account-settings-form';
  const label = createElement('label', 'account-setting-option');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'account-setting-checkbox';
  checkbox.name = 'emailUpdates';
  checkbox.checked = Boolean(profile.emailUpdates);
  label.append(checkbox, createElement('span', '', 'Receive updates by email'));
  const status = createElement('p', 'account-status');
  status.setAttribute('role', 'status');
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'account-save-button';
  save.textContent = 'Save Settings';
  form.append(label, save, status);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onSave({ ...profile, emailUpdates: checkbox.checked }, status);
  });
  panel.append(form);
  return panel;
}

export default function decorate(block) {
  const accountBlocks = [...document.querySelectorAll('.my-account')];
  if (accountBlocks[0] !== block) {
    block.remove();
    return;
  }

  const tabIds = new Map([
    ['my profile', 'profile'],
    ['profile', 'profile'],
    ['orders', 'orders'],
    ['wishlist', 'wishlist'],
    ['address', 'addresses'],
    ['addresses', 'addresses'],
    ['setting', 'settings'],
    ['settings', 'settings'],
    ['payment methods', 'payments'],
  ]);
  const authoredTabs = [...block.children]
    .map((row) => {
      const label = row.children[0]?.textContent.trim() || '';
      const id = tabIds.get(label.toLowerCase());
      return id ? [id, label] : null;
    })
    .filter(Boolean)
    .filter((tab, index, tabs) => tabs.findIndex((candidate) => candidate[0] === tab[0]) === index);

  let profile;
  let orders;
  let wishlist;
  try {
    profile = readStored(PROFILE_KEY, {});
    orders = readStored(ORDERS_KEY, []);
    wishlist = readStored(WISHLIST_KEY, []);
    if (!profile || Array.isArray(profile) || typeof profile !== 'object') {
      throw new Error('Saved profile data is invalid.');
    }
    if (!Array.isArray(orders) || !Array.isArray(wishlist)) {
      throw new Error('Saved account history is invalid.');
    }
  } catch (error) {
    const message = createElement('p', 'account-message', 'Could not load your saved account information.');
    message.setAttribute('role', 'alert');
    // eslint-disable-next-line no-console
    console.error('Could not load account data.', error);
    block.replaceChildren(message);
    return;
  }

  const page = createElement('div', 'account-page');
  if (!block.closest('main')?.querySelector('h1')) {
    page.append(createElement('h1', '', 'My Profile'));
  }
  const tabs = createElement('div', 'account-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Account sections');
  const content = createElement('div', 'account-panel');
  content.setAttribute('role', 'tabpanel');
  const defaultTabs = [
    ['profile', 'My Profile'],
    ['orders', 'Orders'],
    ['wishlist', 'Wishlist'],
    ['addresses', 'Addresses'],
    ['payments', 'Payment Methods'],
    ['settings', 'Settings'],
  ];
  const tabNames = authoredTabs.length ? authoredTabs : defaultTabs;
  let activeTab = 'profile';
  const tabButtons = new Map();

  function persistProfile(nextProfile, status, avatar) {
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
      profile = nextProfile;
      if (avatar && !profile.photo) avatar.textContent = getInitials(profile.fullName || '');
      if (status) status.textContent = 'Your changes have been saved.';
      return true;
    } catch (error) {
      if (status) status.textContent = 'Could not save your profile. Please try again.';
      // eslint-disable-next-line no-console
      console.error('Could not save account profile.', error);
      return false;
    }
  }

  function renderPanel() {
    const renderers = {
      profile: () => makeProfilePanel(
        profile,
        orders,
        persistProfile,
        (file, avatar, currentProfile, status) => {
          if (!file.type.startsWith('image/')) {
            status.textContent = 'Choose an image file for your profile photo.';
            return;
          }
          if (file.size > 1024 * 1024) {
            status.textContent = 'Choose an image smaller than 1 MB.';
            return;
          }
          const reader = new FileReader();
          reader.addEventListener('load', () => {
            if (typeof reader.result !== 'string') return;
            const image = document.createElement('img');
            image.src = reader.result;
            image.alt = 'Profile photo';
            if (persistProfile({ ...currentProfile, photo: reader.result }, status)) {
              avatar.replaceChildren(image);
            }
          });
          reader.addEventListener('error', () => {
            status.textContent = 'Could not load the selected photo. Please try again.';
            // eslint-disable-next-line no-console
            console.error('Could not read the selected profile photo.');
          });
          reader.readAsDataURL(file);
        },
      ),
      orders: () => makeOrdersPanel(orders),
      wishlist: () => makeWishlistPanel(wishlist, (id, status) => {
        const updatedWishlist = wishlist.filter((product) => product.id !== id);
        try {
          window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(updatedWishlist));
          wishlist = updatedWishlist;
          renderPanel();
        } catch (error) {
          status.textContent = 'Could not update your wishlist. Please try again.';
          // eslint-disable-next-line no-console
          console.error('Could not update the wishlist.', error);
        }
      }),
      addresses: () => makeAddressesPanel(profile, orders),
      payments: () => makePaymentsPanel(orders),
      settings: () => makeSettingsPanel(profile, persistProfile),
    };
    content.replaceChildren(renderers[activeTab]());
    content.setAttribute('aria-labelledby', `account-tab-${activeTab}`);
  }

  function selectTab(tabId, focus = false) {
    activeTab = tabId;
    tabButtons.forEach((button, id) => {
      const selected = id === activeTab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus();
    });
    renderPanel();
  }

  tabNames.forEach(([id, label], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = `account-tab-${id}`;
    button.className = 'account-tab';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'account-panel');
    button.setAttribute('aria-selected', String(index === 0));
    button.tabIndex = index === 0 ? 0 : -1;
    button.textContent = label;
    button.addEventListener('click', () => selectTab(id));
    button.addEventListener('keydown', (event) => {
      const currentIndex = tabNames.findIndex(([tabId]) => tabId === id);
      let nextIndex = currentIndex;
      if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabNames.length;
      else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabNames.length) % tabNames.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabNames.length - 1;
      else return;
      event.preventDefault();
      selectTab(tabNames[nextIndex][0], true);
    });
    tabs.append(button);
    tabButtons.set(id, button);
  });

  content.id = 'account-panel';
  page.append(tabs, content);
  block.replaceChildren(page);
  renderPanel();
}
