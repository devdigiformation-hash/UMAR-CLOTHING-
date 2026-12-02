import { RunwaySpringCarousel } from './spring-carousel.js';
import { ShoppingBagStore, formatPKR } from './cart.js';

const INFO_TABS = {
  about: {
    title: 'About Umar Clothing',
    html: `
      <h3>Curated Pakistani Men's Winter Runway</h3>
      <p>Umar Clothing is an independent Pakistani men's winter fashion curation storefront presenting six coordinated cold-weather outfits built from verified 2026–27 seasonal listings across <strong>Outfitters, Breakout, Cougar, Diners, Cambridge,</strong> and <strong>Levi's (via AK Galleria)</strong>.</p>
      <p>Every garment price, fabric composition, size range, and product link is researched directly from official Pakistani retail storefronts in <strong>PKR</strong> so shoppers can compare complete layered outfits in one editorial runway.</p>
      <ul>
        <li><strong>Independent Curator Disclaimer:</strong> Umar Clothing is not an official outlet, subsidiary, or authorised partner of any listed supplier unless explicitly documented.</li>
        <li><strong>Asset Transparency:</strong> Model visuals and garment studio previews are generated or open-licensed editorial representations aligned to verified product colors and cuts, rather than unauthorised hotlinks of brand studio photography.</li>
      </ul>
    `,
  },
  shipping: {
    title: 'Shipping & Delivery (Pakistan)',
    html: `
      <h3>Nationwide Courier Coverage</h3>
      <p>When merchant checkout integration is enabled, standard courier delivery across Islamabad, Lahore, Karachi, Rawalpindi, Faisalabad, Multan, and Peshawar operates on a flat <strong>PKR 250</strong> shipping rate, with <strong>free delivery on curated orders of PKR 15,000 or more</strong>.</p>
      <ul>
        <li><strong>Major Cities (Lahore, Islamabad, Karachi):</strong> 2–4 working days</li>
        <li><strong>Regional &amp; Northern Routes (Murree, Abbottabad, Gilgit, Quetta):</strong> 4–7 working days</li>
        <li><strong>Direct Brand Purchases:</strong> Clicking <em>Buy from Brand</em> opens the official retailer's product page where that retailer's own dispatch schedule and Cash-on-Delivery / card options apply.</li>
      </ul>
    `,
  },
  returns: {
    title: 'Returns & Exchanges',
    html: `
      <h3>Hassle-Free Size Exchanges</h3>
      <p>Because Umar Clothing curates garments across six independent Pakistani menswear houses, sizing conventions (S–XL, 30–38 waist, EU 40–45 footwear) follow each brand's published fit chart.</p>
      <ul>
        <li><strong>Unworn Garments with Tags:</strong> Standard 7 to 14-day exchange/return policy on eligible outerwear, knitwear, hoodies, and bottoms purchased through participating retailers.</li>
        <li><strong>Care &amp; Material Accuracy:</strong> Faux-leather, suede-look polyester, lamb-wool blends, and padded puffers carry explicit fabric and care notes before you add to bag.</li>
      </ul>
    `,
  },
  faq: {
    title: 'Sizing & Layering FAQ',
    html: `
      <h3>How the Winter Runway Works</h3>
      <p><strong>How do I inspect individual garments on a model?</strong><br>Click the centered model or the <em>Explore Outfit</em> pill to open numbered garment hotspots mapped to each worn layer.</p>
      <p><strong>Why does checkout say "Demo Checkout Unavailable"?</strong><br>Umar Clothing is currently deployed in transparent <em>Curated Demo Cart</em> mode without merchant API or payment gateway credentials attached. You can assemble looks, adjust sizes, calculate PKR totals, or follow verified <em>Buy from Brand</em> links directly to each Pakistani retailer.</p>
      <p><strong>Are bundle discounts applied automatically?</strong><br>No synthetic bundle markdowns are invented. Subtotals reflect the exact sum of verified PKR retail prices.</p>
    `,
  },
  privacy: {
    title: 'Privacy Policy',
    html: `
      <h3>Local-First Bag Persistence</h3>
      <p>Your shopping bag state is stored strictly inside your own browser's <code>localStorage</code> under <code>umar_clothing_bag_v1</code> so your selected sizes and quantities persist across page refreshes.</p>
      <p>Umar Clothing does not collect personal payment card details, CNIC numbers, or third-party tracking profiles in Demo Cart mode.</p>
    `,
  },
  terms: {
    title: 'Terms & Brand Attribution',
    html: `
      <h3>Truthful Brand Identification</h3>
      <p>All third-party brand names—Outfitters, Breakout, Cougar, Diners, Cambridge (The Cambridge Shop), and Levi's (retailed in Pakistan via AK Galleria)—belong to their respective owners and are referenced strictly for truthful product identification.</p>
      <p>Listing data and PKR prices were verified against public storefront records on <strong>2026-12-02</strong> and remain subject to retailer stock changes.</p>
    `,
  },
  contact: {
    title: 'Contact Umar Clothing',
    html: `
      <h3>Curation &amp; Merchant Partnerships</h3>
      <p>Umar Clothing is seeking official storefront API &amp; brand media licensing partnerships across Pakistan.</p>
      <ul>
        <li><strong>Studio Desk:</strong> Gulberg III, Lahore, Pakistan</li>
        <li><strong>Support Hours:</strong> Monday – Saturday, 10:00 AM – 7:00 PM PKT</li>
        <li><strong>Merchant Integration:</strong> Shopify Storefront API / Cash-on-Delivery &amp; PayFast gateway adapters ready in <code>scripts/cart.js</code></li>
      </ul>
    `,
  },
};

class UmarClothingApp {
  constructor() {
    this.catalog = null;
    this.bag = null;
    this.carousel = null;
    this.activeLookIdx = 0;
    this.selectedVariants = {}; // productId -> variantId
    this.bandFilters = { brand: 'all', category: 'all' };
    this.activePinNumber = 1;
    this.lastFocusedEl = null;
    this.toastTimer = null;
  }

  async init() {
    try {
      const resp = await fetch('data/catalog.json', { cache: 'no-cache' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      this.catalog = await resp.json();
    } catch (err) {
      document.getElementById('rail-products').innerHTML =
        `<p class="cart-empty">Unable to load winter catalog (${err.message}). Please serve over HTTP/HTTPS.</p>`;
      return;
    }

    // Initialize default variant selections per product
    this.catalog.products.forEach((p) => {
      this.selectedVariants[p.id] = p.defaultVariantId;
    });

    this.bag = new ShoppingBagStore(this.catalog);
    this.bag.subscribe((summary) => this.renderBagUI(summary));

    this.carousel = new RunwaySpringCarousel({
      stageEl: document.getElementById('runway-stage'),
      bodiesEl: document.getElementById('runway-bodies'),
      heroSettledEl: document.getElementById('runway-hero-settled'),
      heroImgEl: document.getElementById('runway-hero-img'),
      lightSweepEl: document.getElementById('runway-light-sweep'),
      ticksEl: document.getElementById('runway-ticks'),
      cursorEl: document.getElementById('runway-cursor'),
      looks: this.catalog.looks,
      onLookChange: (idx) => this.handleLookChange(idx),
      onInspectLook: (idx) => this.openExploreModal(idx, 1),
    });

    this.bindControls();
    this.renderRail(0, false);
    this.renderCatalogBand();
    this.renderBagUI(this.bag.getSummary());
  }

  getProduct(productId) {
    return this.catalog.products.find((p) => p.id === productId);
  }

  getLookSubtotal(look) {
    return look.productIds.reduce((sum, pid) => {
      const p = this.getProduct(pid);
      if (!p) return sum;
      const vid = this.selectedVariants[pid];
      const v = p.variants.find((x) => x.variantId === vid) || p.variants[0];
      return sum + (v?.pricePkr ?? p.pricePkr);
    }, 0);
  }

  announce(msg) {
    const el = document.getElementById('live-announcer');
    if (el) el.textContent = msg;
  }

  showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  handleLookChange(idx) {
    this.activeLookIdx = idx;
    const look = this.catalog.looks[idx];
    this.renderRail(idx, true);
    this.announce(`Active look ${look.index} of 06: ${look.name}`);
  }

  renderRail(idx, animateStagger = true) {
    const look = this.catalog.looks[idx];
    if (!look) return;

    document.getElementById('hero-active-counter').textContent = `Look ${look.index} / 06`;
    document.getElementById('hero-active-climate').textContent = look.tempBand;
    document.getElementById('inspect-pin-count').textContent = `${look.pins.length} Pins`;

    document.getElementById('rail-look-index').textContent = `LOOK ${look.index} / 06`;
    document.getElementById('rail-look-name').textContent = look.name;
    document.getElementById('rail-look-tagline').textContent = look.tagline;

    const subtotal = this.getLookSubtotal(look);
    document.getElementById('rail-subtotal').textContent = formatPKR(subtotal);
    document.getElementById('rail-items-count').textContent = `${look.productIds.length} verified pieces`;
    document.getElementById('btn-complete-look-sub').textContent = `Add ${look.productIds.length} Pieces`;

    document.getElementById('mobile-rail-kicker').textContent = `LOOK ${look.index} · ${look.name.toUpperCase()}`;
    document.getElementById('mobile-rail-summary').textContent = `${look.productIds.length} Pieces · ${formatPKR(subtotal)}`;

    const container = document.getElementById('rail-products');
    container.innerHTML = '';

    look.productIds.forEach((pid, i) => {
      const prod = this.getProduct(pid);
      if (!prod) return;
      const selectedVid = this.selectedVariants[pid];
      const activeVar = prod.variants.find((v) => v.variantId === selectedVid) || prod.variants[0];

      // Show distinct sizes for the active color
      const activeColor = activeVar?.color || prod.primaryColor;
      const colorVariants = prod.variants.filter(
        (v) => v.color.toLowerCase() === activeColor.toLowerCase()
      );
      const sizeList = colorVariants.length ? colorVariants : prod.variants;

      const card = document.createElement('article');
      card.className = 'rail-card' + (animateStagger ? ' is-entering' : '');
      card.style.setProperty('--stagger', String(i));

      card.innerHTML = `
        <button type="button" class="rail-card__thumb" data-open-product="${prod.id}" aria-label="View details for ${prod.title}">
          <img src="${prod.image}" onerror="this.onerror=null;this.src='${prod.imageFallback}'" alt="${prod.title} studio preview" loading="eager">
        </button>
        <div class="rail-card__info">
          <div class="rail-card__top">
            <span class="brand-pill">${prod.brand}</span>
            <span class="rail-card__price">${formatPKR(activeVar?.pricePkr ?? prod.pricePkr)}</span>
          </div>
          <button type="button" class="rail-card__title" data-open-product="${prod.id}">${prod.title}</button>
          <div class="rail-card__meta">${prod.role} · ${activeColor}</div>
          <div class="rail-card__variants" role="group" aria-label="Select size for ${prod.title}">
            ${sizeList.slice(0, 5).map((v) => `
              <button type="button" class="size-pill ${v.variantId === selectedVid ? 'is-selected' : ''}"
                data-pick-variant="${prod.id}" data-vid="${v.variantId}"
                aria-pressed="${v.variantId === selectedVid ? 'true' : 'false'}">${v.size}</button>
            `).join('')}
          </div>
          <div class="rail-card__actions">
            <button type="button" class="btn-add-sm" data-add-one="${prod.id}">+ Add to Bag</button>
            <a class="ext-brand-link" href="${prod.officialUrl}" target="_blank" rel="noopener noreferrer">Buy from Brand ↗</a>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  }

  renderCatalogBand() {
    const grid = document.getElementById('catalog-grid');
    const items = this.catalog.products.filter((p) => {
      const brandOk = this.bandFilters.brand === 'all' || p.brand === this.bandFilters.brand;
      const catOk = this.bandFilters.category === 'all' || p.category === this.bandFilters.category;
      return brandOk && catOk;
    });

    if (!items.length) {
      grid.innerHTML = `<p class="cart-empty">No winter pieces match that brand + category combination.</p>`;
      return;
    }

    grid.innerHTML = items.map((p) => `
      <article class="catalog-card">
        <div class="catalog-card__media">
          <img src="${p.image}" onerror="this.onerror=null;this.src='${p.imageFallback}'" alt="${p.title} (${p.brand})" loading="lazy">
          <span class="catalog-card__look-tag">${p.lookName}</span>
        </div>
        <div class="catalog-card__body">
          <div class="rail-card__top">
            <span class="brand-pill">${p.brand}</span>
            <span class="rail-card__price">${formatPKR(p.pricePkr)}</span>
          </div>
          <h3 class="catalog-card__title">${p.title}</h3>
          <p class="catalog-card__material">${p.material}</p>
          <div class="catalog-card__foot">
            <button type="button" class="btn-add-sm" data-open-product="${p.id}">Inspect &amp; Size</button>
            <button type="button" class="btn-add-sm" data-quick-sheet="${p.id}">+ Add</button>
          </div>
        </div>
      </article>
    `).join('');
  }

  renderBagUI(summary) {
    document.getElementById('header-cart-count').textContent = String(summary.totalCount);
    const listEl = document.getElementById('cart-items-list');
    const footEl = document.getElementById('cart-footer');

    if (!summary.lines.length) {
      listEl.innerHTML = `
        <div class="cart-empty">
          <p><strong>Your winter bag is empty.</strong></p>
          <p>Explore looks 01–06 on the runway and add individual pieces or complete a full layered look.</p>
        </div>
      `;
      footEl.style.display = 'none';
      return;
    }

    footEl.style.display = 'block';
    listEl.innerHTML = summary.lines.map((line) => {
      const p = line.product;
      const sizeOpts = p.variants.filter((v) => v.inStock).map((v) =>
        `<option value="${v.variantId}" ${v.variantId === line.variant.variantId ? 'selected' : ''}>${v.size} · ${v.color}</option>`
      ).join('');
      return `
        <article class="cart-item">
          <img src="${p.image}" onerror="this.onerror=null;this.src='${p.imageFallback}'" alt="${p.title}">
          <div>
            <div class="rail-card__top">
              <span class="brand-pill">${p.brand}</span>
              <strong class="rail-card__price">${formatPKR(line.lineTotalPkr)}</strong>
            </div>
            <div class="rail-card__title" style="margin: 4px 0 2px;">${p.title}</div>
            <div class="rail-card__meta">SKU: ${line.variant.sku || p.officialProductId} · ${formatPKR(line.unitPricePkr)} each</div>
            <div class="cart-item__controls">
              <select class="cart-size-select" data-cart-variant="${line.index}" aria-label="Change size for ${p.title}">
                ${sizeOpts}
              </select>
              <div class="qty-stepper" aria-label="Quantity for ${p.title}">
                <button type="button" data-cart-qty="${line.index}" data-delta="-1" aria-label="Decrease quantity">-</button>
                <span>${line.qty}</span>
                <button type="button" data-cart-qty="${line.index}" data-delta="1" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="btn-remove-item" data-cart-remove="${line.index}">Remove</button>
            </div>
            <div style="margin-top: 6px;">
              <a class="ext-brand-link" href="${p.officialUrl}" target="_blank" rel="noopener noreferrer">Buy from Brand (${p.retailer}) ↗</a>
            </div>
          </div>
        </article>
      `;
    }).join('');

    document.getElementById('cart-subtotal-val').textContent = formatPKR(summary.subtotalPkr);
    document.getElementById('cart-delivery-val').textContent =
      summary.deliveryPkr === 0 ? 'FREE (Orders PKR 15,000+)' : formatPKR(summary.deliveryPkr);
    document.getElementById('cart-total-val').textContent = formatPKR(summary.totalPkr);
  }

  openModal(modalEl, focusSelector) {
    const modalIds = ['explore-modal', 'product-modal', 'catalog-modal', 'info-modal', 'cart-drawer', 'size-sheet', 'mobile-nav-drawer'];
    const anyOpen = modalIds.some((id) => {
      const el = document.getElementById(id);
      return el && !el.hidden;
    });
    if (!anyOpen) {
      this.lastFocusedEl = document.activeElement;
    }
    modalIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el && el !== modalEl) el.hidden = true;
    });
    modalEl.hidden = false;
    this.carousel.setModalBlocked(true);
    document.body.style.overflow = 'hidden';
    const focusEl = focusSelector ? modalEl.querySelector(focusSelector) : modalEl.querySelector('button, input, select');
    requestAnimationFrame(() => focusEl?.focus());
  }

  closeAllModals() {
    ['explore-modal', 'product-modal', 'catalog-modal', 'info-modal', 'cart-drawer', 'size-sheet', 'mobile-nav-drawer'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    });
    document.body.style.overflow = '';
    this.carousel.setModalBlocked(false);
    this.lastFocusedEl?.focus?.();
  }

  openExploreModal(lookIdx, pinNumber = 1) {
    const look = this.catalog.looks[lookIdx] || this.catalog.looks[this.activeLookIdx];
    this.activePinNumber = pinNumber;

    document.getElementById('explore-look-kicker').textContent = `LOOK ${look.index} · ${look.name.toUpperCase()}`;
    const imgEl = document.getElementById('explore-model-img');
    imgEl.src = look.model.imageCutout || look.model.imageFallback;
    imgEl.alt = look.model.alt;

    const pinsEl = document.getElementById('explore-pins');
    pinsEl.innerHTML = look.pins.map((pin) => `
      <button type="button" class="hotspot-pin ${pin.pinNumber === pinNumber ? 'is-active' : ''}"
        style="left: ${pin.xPct}%; top: ${pin.yPct}%;"
        data-select-pin="${pin.pinNumber}" data-look-idx="${lookIdx}"
        aria-label="Pin ${pin.pinNumber}: ${pin.label} by ${pin.brand}">
        ${pin.pinNumber}
      </button>
    `).join('');

    const tabsEl = document.getElementById('explore-pin-tabs');
    tabsEl.innerHTML = look.pins.map((pin) => `
      <button type="button" class="pin-tab ${pin.pinNumber === pinNumber ? 'is-active' : ''}"
        data-select-pin="${pin.pinNumber}" data-look-idx="${lookIdx}">
        #${pin.pinNumber} ${pin.label}
      </button>
    `).join('');

    document.getElementById('btn-explore-add-all').dataset.lookId = look.id;
    document.getElementById('btn-explore-add-all').innerHTML =
      `<span>Complete This Look</span><span class="btn-complete-look__sub">${formatPKR(this.getLookSubtotal(look))}</span>`;

    this.renderExplorePinProduct(look, pinNumber);
    this.openModal(document.getElementById('explore-modal'), '.modal-close');
  }

  renderExplorePinProduct(look, pinNumber) {
    const pin = look.pins.find((p) => p.pinNumber === pinNumber) || look.pins[0];
    const prod = this.getProduct(pin.productId);
    if (!prod) return;
    const selectedVid = this.selectedVariants[prod.id];
    const activeVar = prod.variants.find((v) => v.variantId === selectedVid) || prod.variants[0];

    document.querySelectorAll('#explore-pins .hotspot-pin').forEach((el) => {
      el.classList.toggle('is-active', Number(el.dataset.selectPin) === pin.pinNumber);
    });
    document.querySelectorAll('#explore-pin-tabs .pin-tab').forEach((el) => {
      el.classList.toggle('is-active', Number(el.dataset.selectPin) === pin.pinNumber);
    });

    const box = document.getElementById('explore-active-product');
    box.innerHTML = `
      <div class="explore-product-box">
        <div class="explore-product-box__media">
          <img src="${prod.image}" onerror="this.onerror=null;this.src='${prod.imageFallback}'" alt="${prod.title}">
          <div>
            <div class="rail-card__top">
              <span class="brand-pill">${prod.brand}</span>
              <strong class="rail-card__price">${formatPKR(activeVar?.pricePkr ?? prod.pricePkr)}</strong>
            </div>
            <h3 style="margin: 6px 0 4px; font-size: 16px;">${prod.title}</h3>
            <p style="margin: 0; font-size: 12px; color: var(--ink-muted);">Official listing: ${prod.officialTitle} · Verified ${prod.verifiedDate}</p>
          </div>
        </div>
        <ul class="spec-list">
          <li><strong>Color:</strong> ${activeVar?.color || prod.primaryColor}</li>
          <li><strong>Material:</strong> ${prod.material}</li>
          <li><strong>Fit:</strong> ${prod.fit}</li>
          <li><strong>Care:</strong> ${prod.care}</li>
        </ul>
        <div class="rail-card__variants" role="group" aria-label="Select size">
          ${prod.variants.slice(0, 8).map((v) => `
            <button type="button" class="size-pill ${v.variantId === selectedVid ? 'is-selected' : ''}"
              data-explore-vid="${v.variantId}" data-prod-id="${prod.id}">${v.size}${v.color !== prod.primaryColor ? ` (${v.color})` : ''}</button>
          `).join('')}
        </div>
        <div class="rail-card__actions">
          <button type="button" class="btn-add-sm" data-add-one="${prod.id}" style="min-height: 38px; padding: 0 16px;">Add Piece to Bag</button>
          <a class="ext-brand-link" href="${prod.officialUrl}" target="_blank" rel="noopener noreferrer">Buy from Brand (${prod.retailer}) ↗</a>
        </div>
      </div>
    `;
  }

  openProductDetailModal(productId) {
    const prod = this.getProduct(productId);
    if (!prod) return;
    const selectedVid = this.selectedVariants[prod.id];
    const activeVar = prod.variants.find((v) => v.variantId === selectedVid) || prod.variants[0];

    const body = document.getElementById('product-modal-body');
    body.innerHTML = `
      <div class="product-detail-grid">
        <div class="product-detail-media">
          <img src="${prod.image}" onerror="this.onerror=null;this.src='${prod.imageFallback}'" alt="${prod.title}">
          <div class="product-detail-note">${prod.imageDisclaimer}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div class="rail-card__top">
            <span class="brand-pill">${prod.brand}</span>
            <span class="meta-chip">Verified ${prod.verifiedDate}</span>
          </div>
          <h2 class="modal-heading" id="product-modal-title">${prod.title}</h2>
          <div style="font-family:var(--font-mono); font-size:20px; font-weight:700;">${formatPKR(activeVar?.pricePkr ?? prod.pricePkr)}</div>
          <p style="margin:0; font-size:13.5px; color:var(--ink-charcoal);">${prod.description || prod.material}</p>
          <ul class="spec-list">
            <li><strong>Official Retailer Title:</strong> ${prod.officialTitle}</li>
            <li><strong>SKU / Reference:</strong> ${activeVar?.sku || prod.officialProductId}</li>
            <li><strong>Material:</strong> ${prod.material}</li>
            <li><strong>Fit:</strong> ${prod.fit}</li>
            <li><strong>Care:</strong> ${prod.care}</li>
            <li><strong>Featured In:</strong> Look ${prod.lookId.replace('look-','')} (${prod.lookName})</li>
          </ul>
          <div>
            <div style="font-size:12px; font-weight:600; margin-bottom:6px;">Available Verified Variants (${prod.variants.length}):</div>
            <div class="rail-card__variants">
              ${prod.variants.map((v) => `
                <button type="button" class="size-pill ${v.variantId === selectedVid ? 'is-selected' : ''}"
                  data-detail-vid="${v.variantId}" data-prod-id="${prod.id}">${v.size} · ${v.color}</button>
              `).join('')}
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:8px;">
            <button type="button" class="btn-complete-look" style="flex:1; min-width:190px;" data-add-one="${prod.id}">
              <span>Add to Winter Bag</span>
              <span class="btn-complete-look__sub">${activeVar?.size || ''}</span>
            </button>
            <a class="icon-action" style="text-decoration:none; min-height:48px; padding:0 16px;" href="${prod.officialUrl}" target="_blank" rel="noopener noreferrer">
              Buy from Brand ↗
            </a>
          </div>
        </div>
      </div>
    `;
    this.openModal(document.getElementById('product-modal'), '.modal-close');
  }

  openCatalogModal(categoryFilter = 'all', focusSearch = false) {
    const catSelect = document.getElementById('catalog-category-select');
    const brandSelect = document.getElementById('catalog-brand-select');
    const searchInput = document.getElementById('catalog-search-input');
    catSelect.value = categoryFilter;
    brandSelect.value = 'all';
    if (!focusSearch) searchInput.value = '';
    this.renderCatalogModalGrid();
    this.openModal(
      document.getElementById('catalog-modal'),
      focusSearch ? '#catalog-search-input' : '#catalog-category-select'
    );
  }

  renderCatalogModalGrid() {
    const q = document.getElementById('catalog-search-input').value.trim().toLowerCase();
    const cat = document.getElementById('catalog-category-select').value;
    const brand = document.getElementById('catalog-brand-select').value;
    const sort = document.getElementById('catalog-sort-select').value;

    let items = this.catalog.products.filter((p) => {
      const catOk = cat === 'all' || p.category === cat;
      const brandOk = brand === 'all' || p.brand === brand;
      const qOk = !q || [p.title, p.officialTitle, p.brand, p.material, p.primaryColor, p.lookName].join(' ').toLowerCase().includes(q);
      return catOk && brandOk && qOk;
    });

    if (sort === 'price-asc') items.sort((a, b) => a.pricePkr - b.pricePkr);
    else if (sort === 'price-desc') items.sort((a, b) => b.pricePkr - a.pricePkr);

    const grid = document.getElementById('catalog-modal-grid');
    if (!items.length) {
      grid.innerHTML = `<p class="cart-empty">No winter pieces matched "${q}". Try searching "puffer", "hoodie", "Levi's", or "Breakout".</p>`;
      return;
    }

    grid.innerHTML = items.map((p) => `
      <article class="catalog-card">
        <div class="catalog-card__media">
          <img src="${p.image}" onerror="this.onerror=null;this.src='${p.imageFallback}'" alt="${p.title}" loading="lazy">
          <span class="catalog-card__look-tag">${p.lookName}</span>
        </div>
        <div class="catalog-card__body">
          <div class="rail-card__top">
            <span class="brand-pill">${p.brand}</span>
            <span class="rail-card__price">${formatPKR(p.pricePkr)}</span>
          </div>
          <h3 class="catalog-card__title">${p.title}</h3>
          <p class="catalog-card__material">${p.material}</p>
          <div class="catalog-card__foot">
            <button type="button" class="btn-add-sm" data-open-product="${p.id}">Details</button>
            <button type="button" class="btn-add-sm" data-quick-sheet="${p.id}">+ Size &amp; Add</button>
          </div>
        </div>
      </article>
    `).join('');
  }

  openSizeSheet(productId) {
    const prod = this.getProduct(productId);
    if (!prod) return;
    document.getElementById('size-sheet-brand').textContent = `${prod.brand} · ${formatPKR(prod.pricePkr)}`;
    document.getElementById('size-sheet-title').textContent = prod.title;
    const selectedVid = this.selectedVariants[prod.id];

    document.getElementById('size-sheet-body').innerHTML = `
      <div class="size-sheet__grid">
        ${prod.variants.map((v) => `
          <button type="button" class="size-sheet__opt ${v.variantId === selectedVid ? 'is-selected' : ''}"
            data-sheet-add="${prod.id}" data-vid="${v.variantId}">
            ${v.size}<br><small style="font-weight:400;opacity:0.75;">${v.color}</small>
          </button>
        `).join('')}
      </div>
    `;
    this.openModal(document.getElementById('size-sheet'), '.size-sheet__opt');
  }

  openInfoModal(tab = 'about') {
    const data = INFO_TABS[tab] || INFO_TABS.about;
    document.getElementById('info-modal-title').textContent = data.title;
    document.getElementById('info-body').innerHTML = data.html;
    document.querySelectorAll('#info-tabs .info-tab').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.tab === tab);
    });
    this.openModal(document.getElementById('info-modal'), '.modal-close');
  }

  bindControls() {
    // Stage Prev/Next/Pause
    document.getElementById('btn-prev-look').addEventListener('click', () => this.carousel.prev());
    document.getElementById('btn-next-look').addEventListener('click', () => this.carousel.next());

    const playBtn = document.getElementById('btn-toggle-play');
    playBtn.addEventListener('click', () => {
      const paused = this.carousel.togglePause();
      playBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      playBtn.setAttribute('aria-label', paused ? 'Resume autoplay' : 'Pause autoplay');
      document.getElementById('icon-pause').hidden = paused;
      document.getElementById('icon-play').hidden = !paused;
    });

    // Explore Outfit Triggers
    document.getElementById('btn-explore-outfit').addEventListener('click', () => this.openExploreModal(this.activeLookIdx, 1));
    document.getElementById('btn-rail-explore').addEventListener('click', () => this.openExploreModal(this.activeLookIdx, 1));

    // Complete This Look CTA
    document.getElementById('btn-complete-look').addEventListener('click', () => {
      const look = this.catalog.looks[this.activeLookIdx];
      const res = this.bag.addCompleteLook(look.id, this.selectedVariants);
      if (res.ok) {
        this.showToast(res.message);
        this.openModal(document.getElementById('cart-drawer'), '#btn-cart-close');
      } else {
        this.showToast(res.reason);
      }
    });

    // Header & Footer Nav Actions
    document.addEventListener('click', (e) => {
      const navTrigger = e.target.closest('[data-action]');
      if (navTrigger) {
        const act = navTrigger.dataset.action;
        document.getElementById('mobile-nav-drawer').hidden = true;
        if (act === 'open-catalog') this.openCatalogModal(navTrigger.dataset.filter || 'all', false);
        else if (act === 'explore-active') this.openExploreModal(this.activeLookIdx, 1);
        else if (act === 'open-info') this.openInfoModal(navTrigger.dataset.tab || 'about');
        return;
      }

      const pickVar = e.target.closest('[data-pick-variant]');
      if (pickVar) {
        this.selectedVariants[pickVar.dataset.pickVariant] = pickVar.dataset.vid;
        this.renderRail(this.activeLookIdx, false);
        return;
      }

      const addOne = e.target.closest('[data-add-one]');
      if (addOne) {
        const pid = addOne.dataset.addOne;
        const res = this.bag.addItem(pid, this.selectedVariants[pid], 1);
        this.showToast(res.ok ? res.message : res.reason);
        return;
      }

      const openProd = e.target.closest('[data-open-product]');
      if (openProd) {
        this.openProductDetailModal(openProd.dataset.openProduct);
        return;
      }

      const quickSheet = e.target.closest('[data-quick-sheet]');
      if (quickSheet) {
        this.openSizeSheet(quickSheet.dataset.quickSheet);
        return;
      }

      const sheetAdd = e.target.closest('[data-sheet-add]');
      if (sheetAdd) {
        const pid = sheetAdd.dataset.sheetAdd;
        const vid = sheetAdd.dataset.vid;
        this.selectedVariants[pid] = vid;
        const res = this.bag.addItem(pid, vid, 1);
        this.closeAllModals();
        this.renderRail(this.activeLookIdx, false);
        this.showToast(res.ok ? res.message : res.reason);
        return;
      }

      const selectPin = e.target.closest('[data-select-pin]');
      if (selectPin) {
        const lIdx = Number(selectPin.dataset.lookIdx);
        const pNum = Number(selectPin.dataset.selectPin);
        this.renderExplorePinProduct(this.catalog.looks[lIdx], pNum);
        return;
      }

      const expVid = e.target.closest('[data-explore-vid]');
      if (expVid) {
        const pid = expVid.dataset.prodId;
        this.selectedVariants[pid] = expVid.dataset.exploreVid;
        this.renderExplorePinProduct(this.catalog.looks[this.activeLookIdx], this.activePinNumber);
        this.renderRail(this.activeLookIdx, false);
        return;
      }

      const detVid = e.target.closest('[data-detail-vid]');
      if (detVid) {
        const pid = detVid.dataset.prodId;
        this.selectedVariants[pid] = detVid.dataset.detailVid;
        this.openProductDetailModal(pid);
        this.renderRail(this.activeLookIdx, false);
        return;
      }

      const cartQty = e.target.closest('[data-cart-qty]');
      if (cartQty) {
        this.bag.updateQty(Number(cartQty.dataset.cartQty), Number(cartQty.dataset.delta));
        return;
      }

      const cartRem = e.target.closest('[data-cart-remove]');
      if (cartRem) {
        this.bag.removeItem(Number(cartRem.dataset.cartRemove));
        return;
      }

      const infoTab = e.target.closest('#info-tabs .info-tab');
      if (infoTab) {
        this.openInfoModal(infoTab.dataset.tab);
      }
    });

    document.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-cart-variant]');
      if (sel) {
        this.bag.updateVariant(Number(sel.dataset.cartVariant), sel.value);
      }
    });

    document.getElementById('btn-explore-add-all').addEventListener('click', (e) => {
      const lookId = e.currentTarget.dataset.lookId;
      const res = this.bag.addCompleteLook(lookId, this.selectedVariants);
      this.closeAllModals();
      if (res.ok) {
        this.showToast(res.message);
        this.openModal(document.getElementById('cart-drawer'), '#btn-cart-close');
      } else {
        this.showToast(res.reason);
      }
    });

    // Search & Cart Drawers
    document.getElementById('btn-search-open').addEventListener('click', () => this.openCatalogModal('all', true));
    document.getElementById('btn-cart-open').addEventListener('click', () => this.openModal(document.getElementById('cart-drawer'), '#btn-cart-close'));

    // Mobile Menu & Expandable Rail
    document.getElementById('btn-mobile-menu').addEventListener('click', () => {
      document.getElementById('mobile-nav-drawer').hidden = false;
    });
    document.getElementById('btn-mobile-menu-close').addEventListener('click', () => this.closeAllModals());

    const mobileRailToggle = document.getElementById('mobile-rail-toggle');
    const lookRail = document.getElementById('look-rail');
    const toggleRailSheet = () => {
      const expanded = lookRail.classList.toggle('is-expanded');
      mobileRailToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      document.getElementById('mobile-rail-cta-label').textContent = expanded ? 'Hide ↓' : 'Shop Look ↑';
    };
    mobileRailToggle.addEventListener('click', toggleRailSheet);
    mobileRailToggle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleRailSheet(); }
    });

    // Band filters
    document.querySelectorAll('.brand-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.brand-chip').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.bandFilters.brand = btn.dataset.brand;
        this.renderCatalogBand();
      });
    });
    document.querySelectorAll('#band-category-tabs .cat-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#band-category-tabs .cat-tab').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.bandFilters.category = btn.dataset.cat;
        this.renderCatalogBand();
      });
    });

    // Modal Catalog Live Filter Inputs
    document.getElementById('catalog-search-input').addEventListener('input', () => this.renderCatalogModalGrid());
    document.getElementById('catalog-search-input').addEventListener('search', () => this.renderCatalogModalGrid());
    ['catalog-category-select', 'catalog-brand-select', 'catalog-sort-select'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => this.renderCatalogModalGrid());
    });

    // Modal Close Buttons & Backdrop Clicks & Escape
    ['btn-explore-close', 'btn-product-close', 'btn-catalog-close', 'btn-info-close', 'btn-cart-close', 'btn-size-sheet-close'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => this.closeAllModals());
    });

    document.querySelectorAll('.modal-backdrop, .drawer-backdrop, .sheet-backdrop, .mobile-nav-drawer').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) this.closeAllModals();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeAllModals();
    });

    document.getElementById('btn-demo-checkout').addEventListener('click', () => {
      this.showToast('Demo Checkout Unavailable — connect merchant API credentials or use Buy from Brand links.');
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new UmarClothingApp();
  app.init();
});
