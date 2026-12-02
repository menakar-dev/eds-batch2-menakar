const CART_KEY = 'plant-cart';
const COUPON_KEY = 'plant-cart-coupon';
const CURRENCY = 'INR';
const COUPON_CODE = 'naturenest';
const COUPON_DISCOUNT = 0.10;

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

  return cart.map((item) => {
    if (
      !item
      || typeof item.id !== 'string'
      || typeof item.title !== 'string'
      || !Number.isFinite(Number(item.price))
      || !Number.isFinite(Number(item.quantity))
      || Number(item.quantity) < 1
    ) {
      throw new Error('A saved cart item is invalid.');
    }

    return {
      ...item,
      price: Number(item.price),
      quantity: Math.floor(Number(item.quantity)),
      size: typeof item.size === 'string' ? item.size : '',
      image: typeof item.image === 'string' ? item.image : '',
    };
  });
}

function writeCart(cart) {
  window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event('plant-cart-updated'));
}

function makeItem(item, index, onChange) {
  const row = createElement('article', 'cart-item');
  const image = createElement('div', 'cart-item-image');
  if (item.image) {
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.title;
    img.loading = 'lazy';
    img.addEventListener('error', () => image.classList.add('cart-item-image-empty'));
    image.append(img);
  }

  const details = createElement('div', 'cart-item-details');
  details.append(createElement('h2', '', item.title));
  if (item.size) details.append(createElement('p', 'cart-item-size', item.size));
  details.append(createElement('p', 'cart-item-unit-price', formatPrice(item.price)));

  const controls = createElement('div', 'cart-item-controls');
  const quantity = createElement('div', 'cart-quantity');
  const decrease = document.createElement('button');
  decrease.type = 'button';
  decrease.setAttribute('aria-label', `Decrease ${item.title} quantity`);
  decrease.textContent = '−';
  decrease.disabled = item.quantity <= 1;
  decrease.addEventListener('click', () => onChange(index, item.quantity - 1));
  const quantityValue = createElement('span', '', String(item.quantity));
  quantityValue.setAttribute('aria-label', `Quantity ${item.quantity}`);
  const increase = document.createElement('button');
  increase.type = 'button';
  increase.setAttribute('aria-label', `Increase ${item.title} quantity`);
  increase.textContent = '+';
  increase.addEventListener('click', () => onChange(index, item.quantity + 1));
  quantity.append(decrease, quantityValue, increase);

  const lineTotal = createElement('strong', 'cart-item-total', formatPrice(item.price * item.quantity));
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'cart-item-remove';
  remove.setAttribute('aria-label', `Remove ${item.title} from cart`);
  remove.textContent = '×';
  remove.addEventListener('click', () => onChange(index, 0));
  controls.append(quantity, lineTotal, remove);
  row.append(image, details, controls);
  return row;
}

function makeCartItemStatus(block, message, error) {
  if (error) {
    // eslint-disable-next-line no-console
    console.error(message, error);
  }
  const status = createElement('p', 'cart-message', message);
  status.setAttribute('role', 'alert');
  block.replaceChildren(status);
}

export default function decorate(block) {
  let cart;
  try {
    cart = readCart();
  } catch (error) {
    makeCartItemStatus(block, 'Could not load your cart. The saved cart data is invalid.', error);
    return;
  }

  const page = createElement('div', 'cart-page');
  const heading = createElement('div', 'cart-heading');
  const main = block.closest('main');
  const authoredTitle = main && main.querySelector('h1');
  const count = createElement('p', 'cart-count');
  const continueLink = createElement('a', 'cart-continue', 'Continue Shopping');
  continueLink.href = '/pages/product';
  if (authoredTitle) {
    const titleWrapper = authoredTitle.parentElement;
    heading.append(authoredTitle);
    if (
      titleWrapper
      && titleWrapper.classList.contains('default-content-wrapper')
      && titleWrapper.children.length === 0
      && !titleWrapper.textContent.trim()
    ) {
      titleWrapper.remove();
    }
  }
  heading.append(count, continueLink);

  const columns = createElement('div', 'cart-columns');
  const items = createElement('section', 'cart-items');
  items.setAttribute('aria-label', 'Cart items');
  const summary = createElement('aside', 'cart-summary');
  summary.setAttribute('aria-label', 'Order summary');

  const couponForm = document.createElement('form');
  couponForm.className = 'cart-coupon';
  const couponLabel = createElement('label', '', 'Coupon Code');
  const couponControls = createElement('div', 'cart-coupon-controls');
  const couponInput = document.createElement('input');
  couponInput.type = 'text';
  couponInput.name = 'coupon';
  couponInput.autocomplete = 'off';
  couponInput.placeholder = 'Enter coupon code';
  couponInput.setAttribute('aria-label', 'Coupon code');
  const couponButton = document.createElement('button');
  couponButton.type = 'submit';
  couponButton.textContent = 'Apply';
  couponControls.append(couponInput, couponButton);
  const couponStatus = createElement('p', 'cart-coupon-status');
  couponStatus.setAttribute('role', 'status');
  couponForm.append(couponLabel, couponControls, couponStatus);
  let couponApplied = window.localStorage.getItem(COUPON_KEY) === COUPON_CODE;
  if (couponApplied) {
    couponInput.value = COUPON_CODE;
    couponStatus.textContent = 'Coupon naturnest applied: 10% off.';
  }
  let render = () => {};
  couponForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const code = couponInput.value.trim().toLowerCase();
    if (!code) {
      couponApplied = false;
      window.localStorage.removeItem(COUPON_KEY);
      couponStatus.textContent = 'Enter a coupon code to apply.';
      render();
      return;
    }
    if (code === COUPON_CODE) {
      couponApplied = true;
      window.localStorage.setItem(COUPON_KEY, COUPON_CODE);
      couponStatus.textContent = 'Coupon naturnest applied: 10% off.';
    } else {
      couponApplied = false;
      window.localStorage.removeItem(COUPON_KEY);
      couponStatus.textContent = 'Invalid coupon code.';
    }
    render();
  });

  const summaryTitle = createElement('h2', '', 'Order Summary');
  const subtotalRow = createElement('div', 'cart-summary-row');
  subtotalRow.append(createElement('span', '', 'Subtotal'));
  const subtotal = createElement('strong', '', formatPrice(0));
  subtotalRow.append(subtotal);
  const discountRow = createElement('div', 'cart-summary-row cart-summary-discount');
  discountRow.append(createElement('span', '', 'Coupon Discount (10%)'));
  const discount = createElement('strong', '', formatPrice(0));
  discountRow.append(discount);
  discountRow.hidden = true;
  const shippingRow = createElement('div', 'cart-summary-row');
  shippingRow.append(createElement('span', '', 'Shipping'), createElement('span', '', 'Free'));
  const totalRow = createElement('div', 'cart-summary-total');
  totalRow.append(createElement('strong', '', 'Total'));
  const total = createElement('strong', '', formatPrice(0));
  totalRow.append(total);
  const checkoutButton = document.createElement('button');
  checkoutButton.type = 'button';
  checkoutButton.className = 'cart-checkout';
  checkoutButton.textContent = 'Proceed to Checkout';
  const checkoutStatus = createElement('p', 'cart-checkout-status');
  checkoutStatus.setAttribute('role', 'status');
  checkoutButton.addEventListener('click', () => {
    window.location.assign('/pages/checkout');
  });
  summary.append(
    couponForm,
    summaryTitle,
    subtotalRow,
    discountRow,
    shippingRow,
    totalRow,
    checkoutButton,
    checkoutStatus,
  );

  render = () => {
    const itemCount = cart.reduce((totalCount, item) => totalCount + item.quantity, 0);
    const subtotalAmount = cart.reduce((amount, item) => amount + (item.price * item.quantity), 0);
    const discountAmount = couponApplied ? subtotalAmount * COUPON_DISCOUNT : 0;
    count.textContent = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
    subtotal.textContent = formatPrice(subtotalAmount);
    discount.textContent = `-${formatPrice(discountAmount)}`;
    discountRow.hidden = !couponApplied;
    total.textContent = formatPrice(subtotalAmount - discountAmount);
    items.replaceChildren();

    if (!cart.length) {
      const empty = createElement('div', 'cart-empty');
      empty.append(
        createElement('h2', '', 'Your cart is empty'),
        createElement('p', '', 'Browse the plants and add your favorites to the cart.'),
      );
      const shopLink = createElement('a', 'cart-shop-link', 'Shop Plants');
      shopLink.href = '/pages/product';
      empty.append(shopLink);
      items.append(empty);
      checkoutButton.disabled = true;
      return;
    }

    checkoutButton.disabled = false;
    cart.forEach((item, index) => {
      const onChange = (itemIndex, quantity) => {
        const nextCart = cart.slice();
        if (quantity <= 0) nextCart.splice(itemIndex, 1);
        else nextCart[itemIndex] = { ...nextCart[itemIndex], quantity };

        try {
          writeCart(nextCart);
          cart = nextCart;
          render();
        } catch (error) {
          couponStatus.textContent = 'Could not update your cart. Please try again.';
          // eslint-disable-next-line no-console
          console.error('Could not save cart changes.', error);
        }
      };
      items.append(makeItem(item, index, onChange));
    });
  };

  columns.append(items, summary);
  page.append(heading, columns);
  block.replaceChildren(page);
  render();
}
