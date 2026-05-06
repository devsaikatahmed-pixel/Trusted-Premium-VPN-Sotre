const SELLER_WHATSAPP_E164 = "8801308308015"; // WhatsApp number (no +, no spaces)

const PAYMENT_NUMBERS = {
  bKash: "01308308015",
  Nagad: "01308308015",
};

const PRODUCTS = [
  {
    id: "expressvpn_1m",
    name: "ExpressVPN",
    duration: "1 Month",
    price: "৳100",
    icon: "./assets/icons/expressvpn.png",
  note: ".",
  },
  {
    id: "hmavpn_1m",
    name: "HmaVPN",
    duration: "1 Month",
    price: "৳100",
    icon: "./assets/icons/Hma.png",
    note: ".",
  },
  {
    id: "avgvpn_9d",
    name: "AvgVPN",
    duration: "9 Days",
    price: "৳30",
    icon: "./assets/icons/avg.png",
    note: ".",
  },
  {
    id: "usa_telegram",
    name: "USA Telegram",
    duration: "(+1)",
    price: "৳150",
    icon: "./assets/icons/telegram.svg",
    note: ".",
  },
];

const els = {
  grid: document.getElementById("productGrid"),
  cartSummary: document.getElementById("cartSummary"),
  cartTotal: document.getElementById("cartTotal"),
  orderForm: document.getElementById("orderForm"),
  paymentMethod: document.getElementById("paymentMethod"),
  payNumber: document.getElementById("payNumber"),
  trxId: document.getElementById("trxId"),
  customerName: document.getElementById("customerName"),
  customerWhatsapp: document.getElementById("customerWhatsapp"),
  sendWhatsapp: document.getElementById("sendWhatsapp"),
  formError: document.getElementById("formError"),
  year: document.getElementById("year"),
};

/** @type {Map<string, number>} */
const cart = new Map();

function escapeForMessage(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function parseTaka(priceText) {
  const m = String(priceText || "").match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

function buildWhatsappUrl(message) {
  const phone = String(SELLER_WHATSAPP_E164 || "").trim();
  if (!/^\d{8,15}$/.test(phone)) return null;

  const text = encodeURIComponent(message);
  // wa.me works on mobile apps and on desktop via WhatsApp Web.
  return `https://wa.me/${phone}?text=${text}`;
}

function setupScrollReveal() {
  const targets = document.querySelectorAll(
    ".section__head, .grid, .hero__copy, .hero__card, .checkout, .footer"
  );
  for (const el of targets) el.classList.add("reveal");

  if (!("IntersectionObserver" in window)) {
    for (const el of targets) el.classList.add("reveal--visible");
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("reveal--visible");
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.12, rootMargin: "60px 0px -10px 0px" }
  );

  for (const el of targets) io.observe(el);
}

function getCartItems() {
  const items = [];
  for (const [id, qty] of cart.entries()) {
    if (!qty) continue;
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) continue;
    items.push({ product: p, qty });
  }
  return items;
}

function calcTotal(items) {
  return items.reduce((sum, it) => sum + parseTaka(it.product.price) * it.qty, 0);
}

function renderProducts() {
  els.grid.innerHTML = "";

  for (const p of PRODUCTS) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.dataset.productId = p.id;
    card.setAttribute("aria-pressed", cart.get(p.id) ? "true" : "false");

    const qty = cart.get(p.id) || 0;
    card.innerHTML = `
      <div class="card__media" aria-hidden="true">
        <img class="card__logo" src="${p.icon}" alt="" loading="lazy" />
      </div>
      <div class="card__content">
        <div class="card__titleRow">
          <div class="card__title">${p.name}</div>
          <div class="pill">${p.duration}</div>
        </div>
        <div class="card__price">${p.price}</div>
        <div class="card__meta">${p.note}</div>
        <div class="card__footer">
          <div class="card__selected">${qty ? `In cart: ${qty}` : "Not added"}</div>
          <div class="qty" aria-label="Quantity">
            <button class="qty__btn" type="button" data-action="dec" aria-label="Decrease">−</button>
            <div class="qty__num" aria-label="Quantity number">${qty}</div>
            <button class="qty__btn" type="button" data-action="inc" aria-label="Increase">+</button>
          </div>
        </div>
      </div>
    `;

    card.addEventListener("click", () => addToCart(p.id, 1, { scrollToCheckout: true }));
    card.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      const btn = t.closest("button[data-action]");
      if (!btn) return;
      e.stopPropagation();
      const action = btn.getAttribute("data-action");
      if (action === "inc") addToCart(p.id, 1, { scrollToCheckout: true });
      if (action === "dec") addToCart(p.id, -1, { scrollToCheckout: false });
    });
    els.grid.appendChild(card);
  }

  syncCardSelectedState();
}

function syncCardSelectedState() {
  for (const node of els.grid.querySelectorAll(".card")) {
    const id = node.dataset.productId;
    const qty = id ? cart.get(id) || 0 : 0;
    node.classList.toggle("card--selected", qty > 0);
    node.setAttribute("aria-pressed", qty > 0 ? "true" : "false");
  }
}

function addToCart(productId, delta, opts = {}) {
  const next = Math.max(0, (cart.get(productId) || 0) + delta);
  if (next === 0) cart.delete(productId);
  else cart.set(productId, next);

  renderCartSummary();
  renderProducts();
  validateForm();

  if (opts.scrollToCheckout) {
    const checkout = document.getElementById("checkout");
    if (checkout) checkout.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function renderCartSummary() {
  const items = getCartItems();
  if (!els.cartSummary || !els.cartTotal) return;

  if (items.length === 0) {
    els.cartSummary.innerHTML = `<div class="hint">No products added yet. Add items from the Products section.</div>`;
    els.cartTotal.textContent = "৳0";
    return;
  }

  const total = calcTotal(items);
  els.cartTotal.textContent = `৳${total}`;

  els.cartSummary.innerHTML = items
    .map(({ product: p, qty }) => {
      const lineTotal = parseTaka(p.price) * qty;
      return `
        <div class="cartItem">
          <div class="cartItem__left">
            <img class="cartItem__icon" src="${p.icon}" alt="" />
            <div class="cartItem__text">
              <div class="cartItem__title">${p.name} <span class="pill" style="margin-left:8px">${p.duration}</span></div>
              <div class="cartItem__sub">${p.price} × ${qty} = ৳${lineTotal}</div>
            </div>
          </div>
          <div class="cartItem__right">
            <div class="qty" aria-label="Quantity">
              <button class="qty__btn" type="button" data-cart-dec="${p.id}" aria-label="Decrease">−</button>
              <div class="qty__num" aria-label="Quantity number">${qty}</div>
              <button class="qty__btn" type="button" data-cart-inc="${p.id}" aria-label="Increase">+</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  // wire cart +/- buttons
  for (const btn of els.cartSummary.querySelectorAll("button[data-cart-inc]")) {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const id = btn.getAttribute("data-cart-inc");
      if (id) addToCart(id, 1);
    });
  }
  for (const btn of els.cartSummary.querySelectorAll("button[data-cart-dec]")) {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const id = btn.getAttribute("data-cart-dec");
      if (id) addToCart(id, -1);
    });
  }
}

function validateForm() {
  els.formError.textContent = "";

  const paymentMethod = els.paymentMethod.value;
  const last4 = escapeForMessage(els.trxId.value);
  const last4DigitsOnly = last4.replace(/\D/g, "");
  const payNo = PAYMENT_NUMBERS[paymentMethod] || "";
  const items = getCartItems();

  const ok =
    items.length > 0 &&
    Boolean(paymentMethod) &&
    Boolean(payNo) &&
    last4DigitsOnly.length === 4;

  els.sendWhatsapp.disabled = !ok;
  return ok;
}

function buildOrderMessage() {
  const items = getCartItems();
  const paymentMethod = escapeForMessage(els.paymentMethod.value);
  const last4 = escapeForMessage(els.trxId.value).replace(/\D/g, "").slice(0, 4);
  const customerName = escapeForMessage(els.customerName.value);
  const customerWhatsapp = escapeForMessage(els.customerWhatsapp.value);

  const total = calcTotal(items);
  const itemLines =
    items.length === 0
      ? ["(No items)"]
      : items.map(({ product: p, qty }) => {
          const lineTotal = parseTaka(p.price) * qty;
          return `- ${p.name} (${p.duration}) x${qty} = ৳${lineTotal}`;
        });

  const lines = [
    "NEW ORDER",
    "",
    "Items:",
    ...itemLines,
    "",
    `Total: ৳${total}`,
    `Payment: ${paymentMethod || "—"}`,
    `Last 4 digits: ${last4 || "—"}`,
  ];

  if (customerName) lines.push(`Customer name: ${customerName}`);
  if (customerWhatsapp) lines.push(`Customer WhatsApp: ${customerWhatsapp}`);

  lines.push("", "Please confirm my order. Thanks.");
  return lines.join("\n");
}

function onSubmit(e) {
  e.preventDefault();
  if (!validateForm()) {
    els.formError.textContent =
      "Please select product, payment method, and enter your number’s last 4 digits (numbers only).";
    return;
  }

  const message = buildOrderMessage();
  const url = buildWhatsappUrl(message);
  if (!url) {
    els.formError.textContent =
      "Seller WhatsApp number is not configured. Edit SELLER_WHATSAPP_E164 in app.js.";
    return;
  }

  window.open(url, "_blank", "noopener,noreferrer");
}

function wire() {
  els.year.textContent = String(new Date().getFullYear());
  setupScrollReveal();
  renderProducts();
  renderCartSummary();

  els.orderForm.addEventListener("submit", onSubmit);
  els.paymentMethod.addEventListener("change", () => {
    const method = els.paymentMethod.value;
    const payNo = PAYMENT_NUMBERS[method] || "";
    if (els.payNumber) els.payNumber.textContent = PAYMENT_NUMBERS.bKash || payNo || "01308308015";
    validateForm();
  });
  els.trxId.addEventListener("input", () => {
    const digits = escapeForMessage(els.trxId.value).replace(/\D/g, "").slice(0, 4);
    if (els.trxId.value !== digits) els.trxId.value = digits;
    validateForm();
  });
  els.customerName.addEventListener("input", validateForm);
  els.customerWhatsapp.addEventListener("input", validateForm);

  if (els.payNumber) els.payNumber.textContent = PAYMENT_NUMBERS.bKash || "01308308015";
  validateForm();
}

wire();

