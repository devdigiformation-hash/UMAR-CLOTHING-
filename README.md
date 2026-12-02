# Umar Clothing — Winter Runway '26

An independent, curated Pakistani men's winter fashion storefront presenting six coordinated layered winter outfits (`Cold Morning`, `City Commute`, `Weekend Layers`, `After Hours`, `Mountain Air`, `Everyday Winter`) with verified Pakistani retail catalog items in **PKR** across **Outfitters, Breakout, Cougar, Diners, Cambridge (`thecambridgeshop.com`),** and **Levi's (retailed in Pakistan via `akgalleria.com`)**.

> **Important Disclosure:** Umar Clothing is an independent menswear curation storefront and is **not** an official outlet, subsidiary, or authorised partner of any listed brand unless written authorisation is documented. All shopping bag checkout flows operate transparently in **Curated Demo Cart** mode alongside external **Buy from Brand** links to official Pakistani listings.

## Key Features Implemented
- **Desktop Circular Depth-Ring Runway (`>= 1024px`):**
  - 7 seamless circular depth-ring slots wrapping 6 looks with proportional z-ordering, perspective scaling, receding horizon elevation, background depth blur, grounded shadows, and crisp unblurred active hero handoff upon settle.
  - Independently authored critically damped spring physics (`stiffness = 95`, `damping = 19.5`, 4 substeps/frame) with `requestAnimationFrame` auto-suspending when off-screen (`IntersectionObserver`) or hidden (`visibilitychange`).
  - Smooth 5000 ms autoplay progress fill across `01–06` ticks, Pause/Play, Prev/Next, direct tick jump, drag/throw snapping, background-figure selection, keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Space`), and directional light sweep + custom `Drag`/`Explore` pointer affordance.
- **Mobile & Tablet Classic Perspective Line (`< 1024px`):**
  - Diagonal receding look queue with touch swipe navigation, 44px+ touch targets, expandable bottom-docked **Shop This Look** sheet, and responsive size-picker sheet.
- **Interactive Explore Outfit Popup:**
  - Responsive `2:3` aspect-locked model stage with numbered clickable garment pins (`#1–#4`) synchronized to garment tabs, material/fit/care specs, variant selection, individual **Add to Bag**, **Complete This Look**, and **Buy from Brand** external links.
- **Persistent Shopping Bag (PKR):**
  - `localStorage` persistence (`umar_clothing_bag_v1`), variant-level stock checks, atomic **Complete This Look** bundle add, editable quantity & size right inside the drawer, Pakistan delivery calculation (`PKR 250` flat, free over `PKR 15,000`), and explicit **Demo Checkout Unavailable** notice without synthetic orders or fake payments.
- **Full Catalog Discovery:**
  - Working brand chips, category tabs, keyword search, PKR price sorting, Product Detail dialog, and About/Shipping/Returns/FAQ/Privacy/Terms/Contact dialogs.

## Project Structure
```
UMAR CLOTHING/
├── index.html                  # Semantic storefront markup, Open Graph, JSON-LD
├── styles/
│   ├── tokens.css              # Editorial color, font, radius & spacing tokens
│   ├── main.css                # Header, 3D runway, rail, catalog band, footer, responsive
│   └── modals.css              # Explore Outfit pins, product modal, bag drawer, sheets
├── scripts/
│   ├── spring-carousel.js      # Critically damped spring physics & 3D/mobile runway
│   ├── cart.js                 # Variant validation, atomic look add, localStorage bag
│   └── app.js                  # Storefront controller & interactive dialogs
├── data/
│   └── catalog.json            # Verified 6 looks & 24 Pakistani menswear products
├── assets/
│   ├── models/                 # 1440x2160 transparent RGBA WebP & PNG look visuals
│   └── products/               # 800x1000 studio product cards (WebP, PNG, originals)
├── ASSET_PROVENANCE.md         # Image origin, dimensions, license & quota notes
├── RESEARCH_SOURCES.md         # Official Pakistani store URLs, SKUs & 2026-12-02 audit
└── QA_REPORT.md                # Multi-viewport browser & functional QA report
```

## Local Development & Verification
This storefront uses zero-build static ES Modules + HTML/CSS so it deploys identically to any static host or Vercel CDN:

```bash
# Serve locally on port 4173
python -m http.server 4173

# Or using Node
npx serve -l 4173 .
```

Open `http://127.0.0.1:4173/` in any modern browser.

## Merchant API Integration Points
Live inventory reservation and payment settlement are separated cleanly inside `scripts/cart.js`:
- Replace `ShoppingBagStore` persistence/validation with authenticated Shopify Storefront API (`cartCreate`, `cartLinesAdd`) or retailer inventory endpoints.
- Wire `#btn-demo-checkout` to an authenticated Pakistani payment gateway (e.g., PayFast PK, JazzCash, Easypaisa) and server-side order creation webhook.
