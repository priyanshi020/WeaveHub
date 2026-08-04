# WeaveHub — B2B Textile Marketplace

A working prototype of a two-sided textile sourcing marketplace. Buyers discover fabrics with
real specifications, live stock and volume pricing; suppliers manage a storefront, inventory and
an order pipeline. An AI sourcing assistant runs across the buyer journey and is grounded in the
actual catalogue — it can only quote fabrics, prices and stock levels that exist in the database.

Built with the MERN stack: **MongoDB · Express · React · Node**.

---

- **[DEPLOYMENT.md](DEPLOYMENT.md)** — step-by-step guide to putting this live for free
- **[VIDEO_SCRIPT.md](VIDEO_SCRIPT.md)** — demo walkthrough script and recording notes

---

## Quick start

Requires Node 18+ and a running MongoDB (local `mongod` on 27017, or a MongoDB Atlas URI).

```bash
npm run setup                      # installs both workspaces
cp server/.env.example server/.env
npm run seed:fresh                 # 8 suppliers, 72 fabrics, 9 orders
```

Then two terminals:

```bash
npm run dev:server                 # http://localhost:5000
npm run dev:client                 # http://localhost:5173
```

The API listens on `http://localhost:5000`, the app on `http://localhost:5173`. The client proxies
`/api` to the server in development, so the browser only ever talks to one origin.

### Demo accounts

Seeded by `npm run seed:fresh`. The password for every account is `Password123`.

| Role | Email | What it shows |
| --- | --- | --- |
| Buyer | `buyer@weavehub.test` | Fully onboarded, order history across five suppliers, items in cart |
| Buyer | `newbuyer@weavehub.test` | Fresh account — lands in the conversational AI onboarding |
| Supplier | `supplier@weavehub.test` | Meridian Mills — 12 fabrics, live orders, inventory alerts |
| Supplier | `kanchi@weavehub.test` | Kanchipuram Silk House — premium silks, an order ready for dispatch |

The sign-in page has one-tap buttons for the two primary demo accounts.

---

## What's implemented

### Buyer experience

- **Landing page** — hero with natural-language search, category tiles with live counts, featured
  and trending rails, supplier directory, personalised picks once signed in.
- **Marketplace** — faceted filtering (category, price band, GSM weight band, fabric type, colour,
  certification, MOQ ceiling, stock), six sort orders, pagination, grid/list layouts. All state
  lives in the URL, so any view is a shareable link. Facet counts are computed against the *other*
  active filters so a buyer can always see what widening a choice would return.
- **Search** — keyword typeahead over names, fabric types and tags, plus voice dictation.
- **Product detail** — image gallery, full specification table, colour selection with per-shade
  availability, MOQ-aware quantity stepper, live bulk-tier pricing that highlights the active tier,
  stock and lead-time readouts, supplier card with operating hours, and scored "similar fabrics".
- **AI assistant** — floating panel available across the buyer journey (⌘K / Ctrl+K).
- **Cart** — grouped by supplier to mirror how checkout splits, per-line issue warnings (stock
  moved, price changed, below MOQ), GST and per-supplier freight.
- **Checkout** — two-step shipping → review, prefilled from the buyer's saved address, splitting a
  multi-supplier cart into one order per supplier. No payment step (out of scope).
- **Buyer dashboard** — spend and order stats, in-progress orders with a fulfilment tracker,
  order history, order detail with timeline, cancel and one-click reorder, profile and preference
  editing, password change.

### Supplier experience

- **Onboarding** — conversational or form, writing to the same profile record either way.
- **Dashboard** — product and order counts, revenue, inventory value, a clickable order pipeline by
  status, a 30-day revenue chart, recent orders, and low-stock alerts driven by each product's own
  threshold.
- **Inventory** — searchable, filterable catalogue with **inline stock editing** (the field
  suppliers touch most), availability toggles, and delete with a guard against removing a fabric an
  open order still references.
- **Product form** — full specification, drag-and-drop or URL images with reorder and a designated
  main image, colour builder with hex picker, certifications, tags, bulk pricing tiers, stock terms,
  and a live commercial preview.
- **Order management** — queue defaulting to "needs action", forward-only status workflow
  (Pending → Accepted → Preparing → Ready for Dispatch → Completed) with an optional note the buyer
  sees on their timeline, plus cancellation that returns reserved stock to inventory.
- **Business profile** — identity, contact, address, per-day operating hours, capabilities and
  default commercial terms.

### The AI assistant

Every turn runs the same three-stage pipeline:

1. **NLU** parses the utterance into structured constraints — deterministic, no model involved.
2. **Retrieval** pulls and ranks real products from MongoDB — deterministic, no model involved.
3. **A writer** turns those retrieved facts into prose — the only stage a language model touches.

Because steps 1 and 2 never involve the model, **the products, prices, GSM and stock levels shown
to a buyer are always true**. The writer is given the retrieved records and told not to go beyond
them.

Capabilities: conversational chat, voice input and spoken replies (Web Speech API), natural-language
search that hands its inferred constraints back as editable filters, fabric recommendations from the
buyer's profile, side-by-side comparison with per-axis winners, grounded product Q&A on the fabric
currently being viewed, similar-product suggestions, and order-status lookup.

**Traditional browsing, search and filtering work fully without the assistant.** It is an addition,
never a dependency — and when a query returns nothing it says so and suggests which constraint to
relax rather than inventing alternatives.

#### Using a Hugging Face model

The assistant ships with a built-in local writer and needs no API key. Supplying a Hugging Face
token upgrades only stage 3 — the phrasing — while retrieval stays deterministic:

```bash
# server/.env
AI_PROVIDER=auto
HUGGINGFACE_API_KEY=hf_your_token_here
HUGGINGFACE_MODEL=meta-llama/Llama-3.1-8B-Instruct
```

If the key is absent, the request times out, or the provider errors, the local writer answers
instead with no loss of function. `GET /api/meta` reports which writer is active, and the footer
shows it.

---

## Architecture

```
server/
  src/
    config/        env loading, database connection, marketplace taxonomy
    models/        User, Supplier, Product, Cart, Order, Conversation
    controllers/   one per resource, thin — no business logic
    services/
      catalog.service.js   query building, faceting, similarity scoring
      ai/
        nlu.js             utterance → structured constraints
        retrieval.js       constraints → ranked real products
        onboarding.js      conversational setup flow + free-text extractors
        providers/         local writer, Hugging Face writer
    middleware/    auth (JWT), role gates, tenant scoping, validation, uploads, errors
    validators/    Zod schemas — every request body and query is validated
    seed/          demo dataset (8 suppliers, 72 fabrics, 9 orders)

client/
  src/
    lib/           API client with token refresh, formatting, speech hooks
    context/       auth, cart, taxonomy, assistant
    components/    ui primitives, product, ai, supplier, layout
    pages/         route components, lazily loaded
```

### Notable engineering decisions

**Tenant isolation is middleware, not convention.** Every supplier route passes through
`withSupplierProfile`, which loads the signed-in user's own supplier document; all queries then
filter by it. One supplier cannot read or mutate another's inventory or orders even by guessing an id.

**Orders are split per supplier at checkout.** A cart spanning three mills becomes three orders, each
a self-contained fulfilment record its supplier owns. Stock decrements inside a transaction where the
deployment supports one, falling back to sequential writes on a standalone `mongod`.

**Orders are historical records.** Line items store a denormalised copy of the product at purchase
time, so a supplier repricing or renaming a fabric never rewrites what a buyer agreed to.

**Status transitions live in the taxonomy.** `allowedNextStatuses()` encodes the forward-only
workflow in one place; the API rejects anything else and the client renders its buttons from the
allowed list the API returns, so the UI cannot offer an invalid transition.

**Access tokens are short-lived and held in memory.** Refresh tokens are httpOnly cookies scoped to
`/api/auth`. The API client refreshes transparently on a 401 and replays the request once,
collapsing concurrent refreshes into a single call.

**Facets are computed against sibling filters.** Each facet dimension is aggregated with its own
filter removed, so counts show what widening a choice would return rather than what is already selected.

**Prices are snapshotted into the cart.** Bulk tiers re-resolve when a quantity crosses a volume
break, but a supplier repricing mid-session cannot silently change what is in a buyer's cart.

**Validation is schema-first.** Zod schemas coerce, trim and bound every input before a controller
runs, and field-level errors are returned in a shape the client maps straight onto form fields.

**Routes are code-split.** The landing page ships without the supplier console, the charting library
or the checkout flow.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18, Vite, React Router 6, TanStack Query 5, Tailwind CSS 3, Recharts, Lucide |
| Backend | Node, Express 4, Mongoose 8, Zod, JWT, bcrypt, Multer, Helmet, rate limiting |
| Database | MongoDB — text index for search, compound indexes on the hot query paths |
| Voice | Web Speech API (recognition and synthesis), no external service |
| AI | Deterministic retrieval + local writer, optionally upgraded with a Hugging Face LLM |

---

## Accessibility and performance

- Skip-to-content link, visible focus rings throughout, `aria-*` on every custom control.
- Dialogs trap focus, close on Escape, lock background scroll and restore focus on close.
- `prefers-reduced-motion` disables all animation.
- Every image has a loading state and a graceful fallback; none are load-blocking.
- Skeletons match the shape of the content they replace, so grids don't reflow.
- Lists keep the previous page visible while the next loads instead of flashing a full skeleton.
- Layouts verified free of horizontal overflow from 375 px upward.

---

## API surface

```
GET    /api/health
GET    /api/meta | /meta/categories | /meta/facets | /meta/suppliers | /meta/suppliers/:key

POST   /api/auth/register | login | refresh | logout | change-password
GET    /api/auth/me            PATCH /api/auth/profile

GET    /api/products | /featured | /trending | /suggest | /:key | /:key/similar

POST   /api/onboarding/buyer | /supplier | /skip

POST   /api/ai/chat | /search | /compare      GET /api/ai/recommendations | /history/:sessionId
GET    /api/ai/onboarding                     POST /api/ai/onboarding

GET    /api/cart                POST /api/cart/items
PATCH  /api/cart/items/:itemId  DELETE /api/cart/items/:itemId | /api/cart

POST   /api/orders              GET /api/orders | /stats | /:id      POST /api/orders/:id/cancel

GET    /api/supplier/dashboard | /profile | /products | /products/:id | /orders | /orders/:id
POST   /api/supplier/products | /products/bulk-stock | /uploads
PATCH  /api/supplier/profile | /products/:id | /products/:id/stock | /products/:id/status
       /orders/:id/status
DELETE /api/supplier/products/:id
```

Buyer routes require a buyer role, supplier routes a supplier role. Marketplace browsing needs no
account; the assistant works signed out and personalises once signed in.

---

## Deployment

The app deploys as **one service** — with `NODE_ENV=production` the Express app serves the built SPA
and hands every non-API path to the client router, so there is no separate frontend host, no CORS
configuration and no cookie-domain problem.

```bash
npm run build      # installs both workspaces and builds client/dist
npm start          # serves API + SPA on one port
```

`render.yaml` in the repo root is a ready Render blueprint. See **[DEPLOYMENT.md](DEPLOYMENT.md)** for
the full walkthrough, including MongoDB Atlas setup and the free-tier cold-start workaround.

Set `MONGODB_URI`, `JWT_SECRET` and `JWT_REFRESH_SECRET` to real values before any deployment, and
`TRUST_PROXY=true` behind a TLS-terminating proxy so secure cookies and rate limiting see the real
client. Product images are written to local disk by Multer; swapping in S3 or Cloudinary means
changing the storage engine only — the upload contract stays the same.

---

## Out of scope

Per the brief: payment processing, escrow, logistics and delivery integration, and platform
administration. Orders are raised on invoice terms and the fulfilment workflow is simulated through
supplier-driven status changes.
