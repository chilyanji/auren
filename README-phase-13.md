# Phase 13 — Deployment

Makes the project deployable as **one service**: the backend now also serves
the built shop and admin, so everything runs at one address. Adds the Render
Blueprint, GitHub Actions CI, production setup scripts, and the full guide in
`docs/DEPLOYMENT.md`.

Also fixes a bug found while testing the production build: **saving a
product in the admin set it back to "draft"**, taking it off the shop (the
admin API never sent the product's status, so the form fell back to its
default).

## Apply

Extract the zip into `D:\Guddu\perfume-store` and overwrite. It contains
whole files only; nothing in `frontend\` changes. Your `.env`,
`node_modules`, `uploads` and lockfiles are untouched.

Then run the test (about 2-3 minutes):

```powershell
cd D:\Guddu\perfume-store
.\test-phase13.ps1
```

Then follow `docs/DEPLOYMENT.md` from step 1.

## What changed

### New at the project root

| File | Purpose |
|---|---|
| `render.yaml` | Render Blueprint: one free web service, Singapore, deploys after CI passes |
| `.github/workflows/ci.yml` | Backend tests + production-dependency audit + frontend build, on every push and pull request |
| `.gitignore` | Replaced: every `.env*` except `.env.example`, `backend/_backup/`, zips, uploads, builds |
| `.gitattributes` | LF in the repository, CRLF on Windows checkout, `.ps1` always CRLF |
| `README.md` | Project overview for GitHub and the client |
| `docs/DEPLOYMENT.md` | Step-by-step: GitHub, Atlas, Render, checks, custom domain, Razorpay, handover |
| `test-phase13.ps1` | This phase's test; also checks a deployed shop with `-DeployedUrl` |

### Backend (20 files)

| File | Change |
|---|---|
| `src/middleware/frontend.js` | **New.** Serves `frontend/dist`: hashed assets cached a year, index.html never cached, React routes answered with the app, a missing build file is a 404 (not HTML). Pages get their own Content-Security-Policy, a referrer policy that keeps the CSRF check's Referer fallback working, and an absolute share image |
| `src/middleware/clientIp.js` | **New.** Takes the visitor IP from `CLIENT_IP_HEADER`. Render keeps a visitor-supplied `X-Forwarded-For`, so no `TRUST_PROXY` value is correct there; Cloudflare's `CF-Connecting-IP` is |
| `src/services/uploadStorage.js` | **New.** Product photos on disk or in MongoDB GridFS (`UPLOAD_STORAGE`). Same `/uploads/...` URLs, caching and 304s either way |
| `src/models/all.js` | **New.** Registers every model for the scripts |
| `src/scripts/createAdmin.js` | **New.** Create or reset the owner's admin account with a hidden password prompt; `--remove-seed-users` deletes the demo accounts |
| `src/scripts/ensureIndexes.js` | **New.** Builds missing indexes on any database |
| `src/config/env.js` | New settings: `CLIENT_IP_HEADER`, `UPLOAD_STORAGE`, `SERVE_FRONTEND`, `FRONTEND_DIST`, `CSP_MODE`, `ENSURE_INDEXES_ON_START`. `CLIENT_URL`/`SITE_URL` default to Render's `RENDER_EXTERNAL_URL`; a warning in production when no shop address is known |
| `src/config/db.js` | `ensureIndexes()`: production has `autoIndex` off, so a new database had **no** indexes: no unique email/SKU/order number, and search failed |
| `src/server.js` | Builds missing indexes on start; logs the shop address and storage |
| `src/app.js` | Wires the above; health checks are no longer rate limited (the host's checks every few seconds could have reached 429 and triggered restarts) |
| `src/services/image.service.js`, `src/controllers/admin/image.controller.js`, `src/scripts/cleanUploads.js` | Use the storage driver |
| `src/scripts/seed.js` | Refuses a database that already has orders unless `--force`, so a forgotten live `MONGO_URI` in the terminal cannot wipe the shop. Builds indexes first |
| `src/serializers/product.serializer.js`, `src/controllers/admin/product.controller.js` | **Bug fix**: admin responses include `status` |
| `tests/suites/deploy.test.js` | **New.** 43 tests |
| `tests/suites/admin-products.test.js` | **New.** 3 tests for the status bug |
| `package.json` | Scripts `create-admin`, `ensure-indexes`; `engines.node >= 22.12` |
| `.env.example` | The new settings, documented |

**One behaviour change for development:** if your development database has
orders, re-seeding now needs `node src/scripts/seed.js --force`.

## Verified here (Linux container, Node 22; your machine runs Node 24)

- Backend: **11 test files, 167 tests pass** (121 before + 46 new). Five
  deliberate bugs were planted in the new code (headers, rate-limit skip,
  client IP, seed guard, asset 404) and each was caught by the tests.
- Real Chrome against the **production build served by the backend**: all
  19 shop pages, register, COD checkout through the UI, admin sign-in and all
  8 admin pages, photo upload stored in MongoDB and shown on the product page,
  product still published after saving. **Zero CSP violations**, 40/40 checks.
- **Render rehearsal**: a fresh clone of the repository as Git would commit
  it, built with the exact `buildCommand` from `render.yaml` under
  `NODE_ENV=production`, started with `startCommand` and only the variables
  the Blueprint provides (no URL typed): 40/40 Chrome checks again.
- **CI rehearsal** on a fresh clone: every step of `ci.yml` passes; 0
  vulnerabilities in production dependencies (backend and frontend).
- Your **Windows lockfile** builds on Linux (it contains Vite's Linux
  binary). Without `--include=dev` the Render build fails with
  `vite: not found`, which is why the flag is there.
- `.gitignore` tested with Git: `.env`, `.env.production`, `.env.local`,
  uploads, `_backup`, dist, node_modules and zips are excluded;
  `.env.example` is kept.
- `create-admin`'s hidden prompt tested in a real terminal (Linux):
  nothing echoed, Backspace works, password confirmed.
- One assumption corrected by testing: I expected Chrome to send
  `Origin: null` under the old `no-referrer` policy. It sends the real
  origin. The new policy stays, for the Referer fallback and other browsers.

## Not verified

- **`test-phase13.ps1` has not been run.** No PowerShell was available in
  my workspace. Every server response it checks was confirmed with curl, but
  the script itself runs for the first time on your PC.
- **Render, GitHub Actions and Atlas themselves.** Rehearsed locally with
  the same commands, but the first real deploy is the first real test.
- **Razorpay under the new CSP.** `*.razorpay.com` is allowed; the live
  checkout could not be reached from here. Payment is still off by default.
- The hidden password prompt on the **Windows console**. If it misbehaves,
  set `$env:ADMIN_PASSWORD` for that one command instead.
- Render's handling of `CF-Connecting-IP` comes from Render and Cloudflare
  documentation. The remote test (`-DeployedUrl`) checks that forged headers
  are ignored on the live service.

## Test script

```powershell
.\test-phase13.ps1                                   # local: tests, build, production rehearsal, Git hygiene
.\test-phase13.ps1 -SkipInstall                      # same, without npm install
.\test-phase13.ps1 -DeployedUrl https://sillage.onrender.com -SkipLocal   # the live shop only
```

The local production rehearsal starts the backend on port 5055 in
production mode against the `MONGO_URI` in `backend\.env`, makes only GET
requests (plus one sign-in attempt with a wrong password), and stops it.
