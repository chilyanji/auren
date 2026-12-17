# Sillage — perfume e-commerce platform

A complete online perfume shop for the Indian market: storefront, customer
accounts, cart and checkout (cash on delivery and Razorpay), order tracking,
and an admin panel for products, stock, orders, customers, brands and coupons.

| | |
|---|---|
| Frontend | React 19, Vite 8, React Router 7 |
| Backend | Node.js 24, Express 5, Mongoose 9 |
| Database | MongoDB (Atlas) |
| Payments | Razorpay + cash on delivery |
| Hosting | One Render web service (see `docs/DEPLOYMENT.md`) |
| CI | GitHub Actions: backend tests and frontend build on every push |

## Features

- **Catalogue**: brands, categories, fragrance families, notes, sizes and
  sample vials; filters with live counts; full-text search.
- **Checkout**: guest cart merged at sign-in, coupons, pincode delivery
  check, COD fee, Razorpay with server-side signature verification and
  webhooks; atomic stock reservation.
- **Accounts**: addresses, order history, cancellation, wishlist.
- **Admin** (`/admin`): dashboard, products with photo upload, stock
  adjustments with audit trail, orders and status changes, customers, brands,
  coupons.
- **Security**: httpOnly JWT cookie, CSRF origin check, rate limits per IP
  and per account, NoSQL-injection guards, Content-Security-Policy, Helmet.
- **SEO and accessibility**: per-page titles, canonical URLs, JSON-LD,
  sitemap.xml, robots.txt; skip link, focus management, keyboard-safe
  drawers, contrast-checked colours.
- **India compliance helpers**: policy pages driven by one settings file,
  grievance-officer details, product compliance fields (country of origin,
  manufacturer, batch).

## Project layout

```
backend/            Express API; also serves the built shop in production
  src/              app, routes, controllers, services, models, scripts
  tests/            Vitest + Supertest + in-memory MongoDB
frontend/           React storefront and admin (Vite)
docs/DEPLOYMENT.md  GitHub, Atlas, Render, custom domain, Razorpay, handover
render.yaml         Render Blueprint (one web service)
.github/workflows/  CI
```

## Run it locally (Windows)

Needs Node.js 22.12 or newer and a MongoDB connection string.

```powershell
cd backend
copy .env.example .env      # then edit MONGO_URI and JWT_SECRET
npm install
node src/scripts/seed.js    # demo catalogue + demo accounts
npm run dev                 # API on http://localhost:5000

# second terminal
cd frontend
npm install
npm run dev                 # shop on http://localhost:5173, admin at /admin
```

Demo accounts created by the seed (development only; the deployment guide
removes them from the live database): `admin@sillage.in` / `Admin12345`,
`buyer@sillage.in` / `Buyer12345`.

## Backend scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm start` | Development server with reload / production server |
| `npm test` | All backend tests |
| `node src/scripts/seed.js` | Demo data. Refuses a database that has orders unless `--force` |
| `node src/scripts/createAdmin.js --email <e> [--name <n>] [--remove-seed-users]` | Create or reset an admin; password typed hidden |
| `node src/scripts/ensureIndexes.js` | Build missing MongoDB indexes (the server also does this on start) |
| `node src/scripts/cleanUploads.js [--apply]` | Remove product photos no product uses |
| `node src/scripts/expireOrders.js` | Cancel unpaid online orders past their window |

## Configuration

All settings are environment variables, documented in
`backend/.env.example`. The ones that matter in production:

| Variable | Purpose |
|---|---|
| `MONGO_URI` | Database connection string |
| `JWT_SECRET` | Session signing key, 32+ random characters (production refuses weaker) |
| `SITE_URL`, `CLIENT_URL` | Public shop address(es). On Render they default to the service's own URL |
| `UPLOAD_STORAGE` | `disk` or `mongo` (hosts without a persistent disk) |
| `CLIENT_IP_HEADER` | Edge header with the visitor's IP (`cf-connecting-ip` on Render) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payment; COD works without them |

## Deploy

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.
