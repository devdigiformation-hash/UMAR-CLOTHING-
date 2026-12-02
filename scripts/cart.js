/**
 * Persistent Shopping Bag & Variant Validation Store (PKR)
 * Supports atomic Complete-This-Look validation, multi-brand line items,
 * and clean adapter hook for future authenticated merchant API integration.
 */

const STORAGE_KEY = 'umar_clothing_bag_v1';

export class ShoppingBagStore {
  constructor(catalog) {
    this.catalog = catalog;
    this.productsById = new Map(catalog.products.map((p) => [p.id, p]));
    this.looksById = new Map(catalog.looks.map((l) => [l.id, l]));
    this.deliveryFlatPkr = catalog.store.deliveryFlatPkr ?? 250;
    this.freeThresholdPkr = catalog.store.freeShippingThresholdPkr ?? 15000;
    this.listeners = new Set();
    this.items = this._load();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify() {
    const snapshot = this.getSummary();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      // Re-validate stored items against verified catalog
      return parsed.filter((entry) => {
        const prod = this.productsById.get(entry.productId);
        if (!prod) return false;
        const variant = prod.variants.find((v) => v.variantId === entry.variantId && v.inStock);
        return Boolean(variant && entry.qty > 0);
      }).map((entry) => ({
        productId: entry.productId,
        variantId: entry.variantId,
        qty: Math.max(1, Math.min(10, Number(entry.qty) || 1)),
      }));
    } catch {
      return [];
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }

  validateVariant(productId, variantId) {
    const prod = this.productsById.get(productId);
    if (!prod) return { ok: false, reason: 'Product not found in curated catalog.' };
    const variant = prod.variants.find((v) => v.variantId === variantId);
    if (!variant) return { ok: false, reason: `Please select a valid size for ${prod.title}.` };
    if (!variant.inStock) return { ok: false, reason: `${prod.title} (${variant.size}) is currently out of stock.` };
    return { ok: true, product: prod, variant };
  }

  addItem(productId, variantId, qty = 1) {
    const check = this.validateVariant(productId, variantId);
    if (!check.ok) return check;

    const existing = this.items.find(
      (it) => it.productId === productId && it.variantId === variantId
    );
    if (existing) {
      existing.qty = Math.min(10, existing.qty + qty);
    } else {
      this.items.push({ productId, variantId, qty: Math.min(10, Math.max(1, qty)) });
    }
    this._save();
    this._notify();
    return {
      ok: true,
      product: check.product,
      variant: check.variant,
      message: `Added ${check.product.title} (${check.variant.size}) to your bag.`,
    };
  }

  addCompleteLook(lookId, selectedVariantMap) {
    const look = this.looksById.get(lookId);
    if (!look) return { ok: false, reason: 'Look not found.' };

    // Phase 1: Validate every item atomically before mutating state
    const validated = [];
    const failures = [];
    for (const pid of look.productIds) {
      const prod = this.productsById.get(pid);
      const vid = selectedVariantMap[pid] || prod?.defaultVariantId;
      const check = this.validateVariant(pid, vid);
      if (!check.ok) {
        failures.push(check.reason);
      } else {
        validated.push(check);
      }
    }

    if (failures.length > 0) {
      return {
        ok: false,
        reason: `Could not complete look: ${failures.join(' ')}`,
      };
    }

    // Phase 2: Commit all pieces together
    for (const { product, variant } of validated) {
      const existing = this.items.find(
        (it) => it.productId === product.id && it.variantId === variant.variantId
      );
      if (existing) {
        existing.qty = Math.min(10, existing.qty + 1);
      } else {
        this.items.push({ productId: product.id, variantId: variant.variantId, qty: 1 });
      }
    }
    this._save();
    this._notify();
    return {
      ok: true,
      count: validated.length,
      message: `Added all ${validated.length} pieces of "${look.name}" to your bag.`,
    };
  }

  updateQty(index, delta) {
    const item = this.items[index];
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      this.items.splice(index, 1);
    } else if (item.qty > 10) {
      item.qty = 10;
    }
    this._save();
    this._notify();
  }

  updateVariant(index, newVariantId) {
    const item = this.items[index];
    if (!item) return;
    const check = this.validateVariant(item.productId, newVariantId);
    if (!check.ok) return;
    item.variantId = newVariantId;
    // Merge duplicates if another row already has same productId + newVariantId
    const merged = [];
    for (const row of this.items) {
      const match = merged.find((m) => m.productId === row.productId && m.variantId === row.variantId);
      if (match) {
        match.qty = Math.min(10, match.qty + row.qty);
      } else {
        merged.push({ ...row });
      }
    }
    this.items = merged;
    this._save();
    this._notify();
  }

  removeItem(index) {
    if (index < 0 || index >= this.items.length) return;
    this.items.splice(index, 1);
    this._save();
    this._notify();
  }

  getSummary() {
    let totalCount = 0;
    let subtotalPkr = 0;
    const lines = [];

    this.items.forEach((entry, index) => {
      const product = this.productsById.get(entry.productId);
      if (!product) return;
      const variant = product.variants.find((v) => v.variantId === entry.variantId) || product.variants[0];
      const unitPrice = variant?.pricePkr ?? product.pricePkr;
      const lineTotal = unitPrice * entry.qty;
      totalCount += entry.qty;
      subtotalPkr += lineTotal;
      lines.push({
        index,
        product,
        variant,
        qty: entry.qty,
        unitPricePkr: unitPrice,
        lineTotalPkr: lineTotal,
      });
    });

    const deliveryPkr =
      subtotalPkr === 0 ? 0 : subtotalPkr >= this.freeThresholdPkr ? 0 : this.deliveryFlatPkr;
    const totalPkr = subtotalPkr + deliveryPkr;

    return {
      lines,
      totalCount,
      subtotalPkr,
      deliveryPkr,
      totalPkr,
      freeShippingThresholdPkr: this.freeThresholdPkr,
    };
  }
}

export function formatPKR(amount) {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}
