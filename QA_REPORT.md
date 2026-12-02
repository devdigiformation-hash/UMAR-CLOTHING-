# QA_REPORT.md — Umar Clothing (Winter Runway '26)

**Verification Date:** 2026-12-02  
**Test Environment:** Headless Chromium via Playwright against local static server (`python -m http.server --bind 127.0.0.1`), plus asset integrity audit over `data/catalog.json`.

---

## 1. Automated Asset & Integrity Checks

| Check | Outcome | Details |
| :--- | :---: | :--- |
| **Local Asset Completeness** | PASS | Verified **90 / 90** asset paths referenced in `data/catalog.json` (`18` runway model files at `1440×2160` RGBA / `848×1264` originals + `72` product card files at `800×1000`), `0` missing files. |
| **Zero Hotlinked Brand Photos** | PASS | `data/catalog.json` contains `0` third-party manufacturer image URLs; all visuals load from `./assets/...`. |
| **Console / Page Errors** | PASS | `0` runtime console errors and `0` uncaught `pageerror` exceptions across all 5 viewports and interactive scenarios. |
| **Broken Image Check (`<img>`)** | PASS | `0` broken images across the runway stage, right rail / mobile bottom sheet, and all `24` cards inside Shop Winter catalog modal. |
| **Broken-Asset Fallback Test** | PASS | Blocking `look-01-cold-morning*` network requests cleanly fell back through `.png` to the inline SVG garment silhouette (`data:image/svg+xml`) with `0` page errors. |

---

## 2. Multi-Viewport Layout & Visual Verification

| Viewport | Size | Horizontal Overflow | Key Visual Check |
| :--- | :---: | :---: | :--- |
| **Desktop Standard** | `1440×900` | `false` (0 px) | Above-the-fold header, display title, 7-slot circular depth-ring runway, `< || > 01–06` controls, sticky right-rail look summary, and `Complete This Look` CTA fit cleanly with no clipping. |
| **Large Desktop** | `1920×1080` | `false` (0 px) | Balanced runway framing, depth blur & scale hierarchy across all 7 slots, catalog preview band below fold. |
| **Tablet** | `768×1024` | `false` (0 px) | Diagonal perspective line carousel, single-row header with search/bag/menu controls, fixed bottom look summary bar. |
| **Mobile Standard** | `390×844` | `false` (0 px) | Clean header spacing, single-line `Explore Outfit · 4 Pins` pill, diagonal receding queue (`Look 01–04`), expandable bottom sheet, and cleanly wrapped mobile cart item controls. |
| **Mobile Compact** | `360×800` | `false` (0 px) | Compact wordmark (`UMAR / CLOTHING`), 0 header overlaps, legible runway controls (`<`, `||`, `>`, `01–06`) above the fixed bottom bar. |

---

## 3. End-to-End Interactive Matrix (`1440×900` & `390×844`)

| Scenario | Desktop `1440×900` | Mobile `390×844` | Observed Result |
| :--- | :---: | :---: | :--- |
| **Next Arrow (`Look 01 -> 02`)** | PASS | PASS | Active look updated cleanly to `City Commute`; spring settled to hero overlay. |
| **Adjacent Background Look Click (`Look 02 -> 03`)** | PASS | PASS | Clicking adjacent slot `+1` advanced to `Weekend Layers`. |
| **Explore Outfit Modal & Pins (`#1–#4`)** | PASS | PASS | `4` garment pins rendered inside `2:3` stage; clicking pin `#2` updated active panel to `Mock Neck Zip Sweater`. |
| **Direct Tick Jump (`05`) & Prev Arrow (`-> 04`)** | PASS | PASS | Jumped to `Mountain Air` (`05`), reversed to `After Hours` (`04`). |
| **Pointer Drag Gesture (`-> 05`)** | PASS | PASS | Stage horizontal drag snapped to `Mountain Air` (`05`). |
| **Pause Autoplay Toggle** | PASS | PASS | `#btn-toggle-play` switched `aria-pressed="true"` cleanly. |
| **Complete This Look + Bag Persistence** | PASS | PASS | Added all 4 pieces of `Mountain Air` (`bag_count = 4`, `Estimated Total = PKR 28,077`, Free Pakistan delivery applied `>= PKR 15,000`); persisted `4` items across full page reload. |
| **Shop Winter Search + Product Detail Modal** | PASS | PASS | `24` catalog cards verified; typing `Levi` filtered to `3` hits; clicking `Details` immediately opened `#product-modal`. |
| **Customer Care / Info Dialogs** | PASS | — | Footer `Shipping & Delivery` opened `Shipping & Delivery (Pakistan)` tab cleanly. |
| **Reduced Motion (`prefers-reduced-motion: reduce`)** | PASS | — | Clicking Next transitioned cleanly to `City Commute`. |

---

## 4. Defects Found & Resolved During QA

1. **Explore CTA Click Blocking (Fixed in `styles/main.css`):** Raised `#btn-explore-outfit` (`z-index: 50`) cleanly above `.runway-bodies` / `.runway-hero-settled` (`z-index: 28`).
2. **Dual Play/Pause SVG Icons Rendering Simultaneously (Fixed in `styles/main.css`):** Added `[hidden] { display: none !important; }` rule so toggled `<svg hidden>` icons hide properly.
3. **Adjacent Runway Silhouette Click Swallowing & Hitbox Overlap (Fixed in `scripts/spring-carousel.js` & `styles/main.css`):** Deferred `setPointerCapture` until horizontal pointer travel exceeds `6px`, read latest `IntersectionObserver` entry (`entries[entries.length - 1]`), and tuned `.runway-body` / `.runway-hero-settled` width (`clamp(170px, 16.5vw, 240px)`) so background silhouettes do not sit under transparent center padding.
4. **Search Result First-Click Loss (Fixed in `scripts/app.js`):** Removed redundant `change` listener from `#catalog-search-input` (keeping `input` + `search`), preventing grid DOM teardown on blur during `mousedown` before `mouseup` fires.
5. **Product Detail Stacking Behind Catalog Modal (Fixed in `scripts/app.js`):** Updated `openModal()` to hide open sibling overlays before revealing the requested modal.
6. **Narrow Mobile Bag Control Clipping & Toast Overlap (Fixed in `styles/modals.css`):** Added `flex-wrap: wrap` on `.cart-item__controls`, `max-width: 100%` on `.cart-size-select`, and positioned mobile `.toast` near top (`72px`).

---

## 5. Honest Feature Boundary & Remaining Limitations

- **Implemented & Verified:** Responsive circular depth-ring desktop runway + mobile diagonal perspective runway, spring physics interaction suite, Explore Outfit garment pin explorer, Shop Winter search/filter/sort catalog, Product Detail & Customer Care modals, persistent PKR Shopping Bag (`localStorage`) with atomic Complete This Look & Pakistan delivery threshold calculation, zero-hotlink 90-file asset bundle, and provenance documentation.
- **Demo-Only Boundaries:** Shopping bag inventory counts reflect `2026-12-02` snapshots from official Pakistani stores; checkout is intentionally non-transactional (**Curated Demo Cart Mode** with **Demo Checkout Unavailable** disclosure and direct **Buy from Brand** external links).
- **Requires Merchant Credentials / Image Quota Reset:**
  - Live checkout, coupon validation, and real-time stock webhooks require official Shopify Storefront API credentials or Pakistani payment gateway keys (PayFast / JazzCash / Easypaisa).
  - Image generation (`generate_image`) reached its rolling `RESOURCE_EXHAUSTED` quota window (~4h 58m cooldown at `10:23Z`) after producing photorealistic human portraits for `Look 02` (`Zain`) and `Look 03` (`Hamza`). `Look 01`, `Look 04`, `Look 05`, and `Look 06` use transparent Chromium studio layered garment compositions; human portraits for those 4 looks can be generated once quota resets or merchant photography licenses are secured.
