const CART_KEY = 'plant-cart';
const ORDERS_KEY = 'plant-orders';
const COUPON_KEY = 'plant-cart-coupon';
const COUPON_CODE = 'naturnest';
const COUPON_DISCOUNT = 0.10;
const CURRENCY = 'INR';
const STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Other / International',
];

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: CURRENCY,
    maximumFractionDigits: 2,
  }).format(price);
}

function readCart() {
  const value = window.localStorage.getItem(CART_KEY);
  if (!value) return [];
  const cart = JSON.parse(value);
  if (!Array.isArray(cart)) throw new Error('Saved cart data is invalid.');
  return cart;
}

function showError(block, message, error) {
  if (error) {
    // eslint-disable-next-line no-console
    console.error(message, error);
  }
  const status = createElement('p', 'checkout-message', message);
  status.setAttribute('role', 'alert');
  block.replaceChildren(status);
}

function makeField(labelText, name, type, placeholder, autocomplete) {
  const wrapper = createElement('div', 'checkout-field');
  const label = document.createElement('label');
  label.htmlFor = `checkout-${name}`;
  label.textContent = `${labelText} *`;
  const input = document.createElement('input');
  input.id = `checkout-${name}`;
  input.name = name;
  input.type = type;
  input.placeholder = placeholder;
  input.autocomplete = autocomplete;
  input.required = true;
  wrapper.append(label, input);
  return wrapper;
}

function makeOrderSummary(cart) {
  const summary = createElement('aside', 'checkout-summary');
  summary.setAttribute('aria-label', 'Order summary');
  summary.append(createElement('h2', '', 'Order Summary'));

  const products = createElement('div', 'checkout-products');
  cart.forEach((item) => {
    const row = createElement('div', 'checkout-product');
    const imageFrame = createElement('div', 'checkout-product-image');
    if (item.image) {
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = item.title;
      image.loading = 'lazy';
      image.addEventListener('error', () => imageFrame.classList.add('checkout-image-empty'));
      imageFrame.append(image);
    }

    const detail = createElement('div', 'checkout-product-detail');
    detail.append(createElement('strong', '', item.title));
    if (item.size) detail.append(createElement('span', '', item.size));
    detail.append(createElement('span', '', `${formatPrice(item.price)} × ${item.quantity}`));
    row.append(
      imageFrame,
      detail,
      createElement('strong', 'checkout-product-total', formatPrice(item.price * item.quantity)),
    );
    products.append(row);
  });
  summary.append(products);

  const subtotalAmount = cart.reduce(
    (total, item) => total + (Number(item.price) * Number(item.quantity)),
    0,
  );
  const subtotalRow = createElement('div', 'checkout-summary-row');
  subtotalRow.append(
    createElement('span', '', 'Subtotal'),
    createElement('strong', '', formatPrice(subtotalAmount)),
  );
  const couponApplied = window.localStorage.getItem(COUPON_KEY) === COUPON_CODE;
  const discountAmount = couponApplied ? subtotalAmount * COUPON_DISCOUNT : 0;
  if (couponApplied) {
    const discountRow = createElement('div', 'checkout-summary-row');
    discountRow.append(
      createElement('span', '', 'Coupon Discount (10%)'),
      createElement('strong', '', `-${formatPrice(discountAmount)}`),
    );
    summary.append(subtotalRow, discountRow);
  } else {
    summary.append(subtotalRow);
  }
  const shippingRow = createElement('div', 'checkout-summary-row');
  shippingRow.append(createElement('span', '', 'Shipping'), createElement('span', '', 'Free'));
  const totalRow = createElement('div', 'checkout-summary-total');
  totalRow.append(
    createElement('strong', '', 'Total'),
    createElement('strong', '', formatPrice(subtotalAmount - discountAmount)),
  );
  summary.append(shippingRow, totalRow);

  const secure = createElement('div', 'checkout-secure');
  const firstItem = cart[0];
  if (firstItem && firstItem.image) {
    const image = document.createElement('img');
    image.src = firstItem.image;
    image.alt = '';
    image.loading = 'lazy';
    secure.append(image);
  }
  const secureNote = createElement('div', 'checkout-secure-note');
  secureNote.append(
    createElement('strong', '', 'Secure Checkout'),
    createElement('span', '', 'Your information is safe with us.'),
  );
  secure.append(secureNote);
  summary.append(secure);

  return {
    summary,
    subtotalAmount,
    discountAmount,
    totalAmount: subtotalAmount - discountAmount,
  };
}

export default function decorate(block) {
  let cart;
  try {
    cart = readCart();
  } catch (error) {
    showError(block, 'Could not load your cart. The saved cart data is invalid.', error);
    return;
  }

  if (!cart.length) {
    const empty = createElement('div', 'checkout-empty');
    empty.append(
      createElement('h1', '', 'Your cart is empty'),
      createElement('p', '', 'Add plants to your cart before checking out.'),
    );
    const cartLink = createElement('a', 'checkout-return', 'Return to Cart');
    cartLink.href = '/pages/cart';
    empty.append(cartLink);
    block.replaceChildren(empty);
    return;
  }

  const page = createElement('div', 'checkout-page');
  const showBreadcrumbs = document.querySelector('meta[name="breadcrumbs"]')
    ?.content.trim().toLowerCase() === 'true';
  let heading;
  if (showBreadcrumbs) {
    heading = createElement('header', 'checkout-heading');
    const breadcrumb = createElement('nav', 'checkout-breadcrumb');
    breadcrumb.setAttribute('aria-label', 'Breadcrumb');
    [
      ['Home', '/'],
      ['Cart', '/pages/cart'],
    ].forEach(([label, href]) => {
      const link = createElement('a', '', label);
      link.href = href;
      breadcrumb.append(link, createElement('span', '', '›'));
    });
    breadcrumb.append(createElement('span', '', 'Checkout'));
    heading.append(breadcrumb);
  }

  const form = document.createElement('form');
  form.className = 'checkout-layout';
  const billing = createElement('section', 'checkout-billing');
  billing.append(createElement('h2', '', 'Billing Information'));
  const fields = createElement('div', 'checkout-fields');
  fields.append(
    makeField('Full Name', 'name', 'text', 'Enter your name', 'name'),
    makeField('Email Address', 'email', 'email', 'Enter your email', 'email'),
    makeField('Phone Number', 'phone', 'tel', 'Enter your phone number', 'tel'),
    makeField('Address', 'address', 'text', 'Enter your address', 'street-address'),
    makeField('City', 'city', 'text', 'Enter city', 'address-level2'),
  );

  const stateField = createElement('div', 'checkout-field');
  const stateLabel = document.createElement('label');
  stateLabel.htmlFor = 'checkout-state';
  stateLabel.textContent = 'State *';
  const state = document.createElement('select');
  state.id = 'checkout-state';
  state.name = 'state';
  state.autocomplete = 'address-level1';
  state.required = true;
  const statePlaceholder = document.createElement('option');
  statePlaceholder.value = '';
  statePlaceholder.textContent = 'Select state';
  statePlaceholder.disabled = true;
  statePlaceholder.selected = true;
  state.append(statePlaceholder);
  STATES.forEach((stateName) => {
    const option = document.createElement('option');
    option.value = stateName;
    option.textContent = stateName;
    state.append(option);
  });
  stateField.append(stateLabel, state);

  fields.append(stateField, makeField('PIN Code', 'postalCode', 'text', 'Enter PIN code', 'postal-code'));
  billing.append(fields);

  const payment = createElement('fieldset', 'checkout-payment');
  payment.append(createElement('legend', '', 'Payment Method'));
  [
    ['card', 'Credit / Debit Card'],
    ['upi', 'UPI'],
    ['net-banking', 'Net Banking'],
    ['cod', 'Cash on Delivery'],
  ].forEach(([value, labelText], index) => {
    const label = createElement('label', 'checkout-payment-option');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'paymentMethod';
    input.value = value;
    input.required = true;
    input.checked = index === 0;
    label.append(input, createElement('span', '', labelText));
    payment.append(label);
  });
  billing.append(payment);

  const {
    summary,
    subtotalAmount,
    discountAmount,
    totalAmount,
  } = makeOrderSummary(cart);
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'checkout-submit';
  submit.textContent = 'Place Order';
  const status = createElement('p', 'checkout-status');
  status.setAttribute('role', 'alert');
  billing.append(submit, status);

  const successDialog = document.createElement('dialog');
  successDialog.className = 'checkout-success-dialog';
  const successContent = createElement('div', 'checkout-success-content');
  successContent.append(
    createElement('span', 'checkout-success-icon', '✓'),
    createElement('h2', '', 'Order Placed'),
    createElement('p', '', 'Your order has been placed successfully.'),
  );
  const orderNumber = createElement('p', 'checkout-order-number');
  successContent.append(orderNumber);
  const closeDialog = document.createElement('button');
  closeDialog.type = 'button';
  closeDialog.textContent = 'Continue Shopping';
  closeDialog.addEventListener('click', () => {
    successDialog.close();
    window.location.assign('/pages/product');
  });
  successContent.append(closeDialog);
  successDialog.append(successContent);

  form.append(billing, summary);
  page.append(...(heading ? [heading] : []), form, successDialog);
  block.replaceChildren(page);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    status.textContent = '';
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const orderId = `ORD-${Date.now()}`;
    const order = {
      id: orderId,
      placedAt: new Date().toISOString(),
      customer: {
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        address: formData.get('address'),
        city: formData.get('city'),
        state: formData.get('state'),
        postalCode: formData.get('postalCode'),
      },
      paymentMethod: formData.get('paymentMethod'),
      items: cart,
      subtotal: subtotalAmount,
      discountCode: window.localStorage.getItem(COUPON_KEY) === COUPON_CODE ? COUPON_CODE : '',
      discount: discountAmount,
      shipping: 0,
      total: totalAmount,
    };

    try {
      const savedOrders = window.localStorage.getItem(ORDERS_KEY);
      const orders = savedOrders ? JSON.parse(savedOrders) : [];
      if (!Array.isArray(orders)) throw new Error('Saved order data is invalid.');
      window.localStorage.setItem(ORDERS_KEY, JSON.stringify([...orders, order]));
      window.localStorage.setItem(CART_KEY, JSON.stringify([]));
      window.localStorage.removeItem(COUPON_KEY);
      window.dispatchEvent(new Event('plant-cart-updated'));
      orderNumber.textContent = `Order number: ${orderId}`;
      successDialog.showModal();
    } catch (error) {
      status.textContent = 'Could not save your order. Please try again.';
      // eslint-disable-next-line no-console
      console.error('Could not save the order.', error);
    }
  });
}
