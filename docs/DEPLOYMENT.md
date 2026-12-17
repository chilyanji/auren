# Deploying Sillage

This guide puts the whole platform (shop, admin and API) online as **one
service on Render**, with the data in **MongoDB Atlas** and the code on
**GitHub**. Every push to `main` is tested by GitHub Actions, and Render
deploys it only when the tests pass.

```
 visitor ──https──> Render (Cloudflare edge) ──> one Node process ──> MongoDB Atlas
                                                  ├─ /            the shop (React build)
                                                  ├─ /admin       the admin (same build)
                                                  ├─ /api/*       the API
                                                  └─ /uploads/*   product photos (stored in MongoDB)

 git push ──> GitHub ──> Actions: tests + build ──pass──> Render deploys
```

Commands are for **PowerShell on Windows**, run from the project folder
`D:\Guddu\perfume-store` unless a step says otherwise.

---

## What the free setup gives you, and its limits

| | Free (this guide) | What to tell a paying client |
|---|---|---|
| Address | `https://<name>.onrender.com` | Custom domain any time (step 8) |
| Sleep | Sleeps after **15 minutes** idle; the next visit waits **about one minute** | A paid Render instance never sleeps |
| Disk | Wiped on every restart and deploy, so photos are kept in MongoDB | Same code works with a disk (`UPLOAD_STORAGE=disk`) |
| Database | Atlas free cluster: **512 MB** in total, photos included | A paid Atlas tier for real traffic and backups |
| SEO | While asleep, Render itself answers `/robots.txt` with "disallow all" | Paid instance: always your real robots.txt |
| Shell | No shell on the free instance: admin scripts run from your PC (step 4) | Same |

Render's own documentation says free instances are not for production
applications. The free setup is right for showing the shop to a client and
for testing. Move to paid plans before real customers arrive.

---

## Step 1: Clean the folder

1. Delete `backend\_backup\` (an old copy of the code; it must not reach GitHub).
2. Make sure `backend\.env` exists for local work, and that you have **never**
   committed it anywhere. It holds your Atlas password and JWT secret.
3. Run the Phase 13 test: `.\test-phase13.ps1` (see `README-phase-13.md`).

## Step 2: Put the code on GitHub

1. On github.com: **New repository** → name `sillage` (or anything) →
   **Private** → do **not** add a README, .gitignore or licence → Create.
2. In PowerShell:

```powershell
cd D:\Guddu\perfume-store
git init -b main
git add .
git status          # read the list: no .env, no node_modules, no uploads, no dist
git commit -m "Sillage: complete store, ready to deploy"
git remote add origin https://github.com/<your-user>/sillage.git
git push -u origin main
```

3. Check that `.env` is not in the repository. This should print nothing:

```powershell
git ls-files | Select-String "\.env$"
```

If it prints `backend/.env`, stop: run `git rm --cached backend/.env`,
commit, push, and **change the Atlas password and JWT secret**. Anything that
was pushed should be treated as public.

4. On GitHub, open the **Actions** tab. The **CI** workflow runs the backend
   tests and the frontend build. Wait for the green tick.

## Step 3: Prepare MongoDB Atlas

Use a **separate database** for the live shop, so testing never touches real
orders. One free cluster can hold both.

1. **Database user** (Atlas → Database Access → Add New Database User):
   - Username `sillage_app`, password: use **Autogenerate** (letters and
     digits only, so it needs no escaping in the connection string). Save it
     in a password manager.
   - Privileges: under **Specific Privileges**, give `readWrite` on the
     database `sillage_prod` only.
2. **Connection string** (Atlas → your cluster → Connect → Drivers): copy it
   and put the database name before the `?`:

```
mongodb+srv://sillage_app:<password>@cluster0.xxxxx.mongodb.net/sillage_prod?retryWrites=true&w=majority
```

3. **Network access**: Render's outbound addresses are only shown after the
   service exists (step 5). Two ways to proceed:
   - Simplest: add `0.0.0.0/0` now, and replace it with Render's addresses in
     step 7.
   - Stricter: create the Render service first (its first deploy will fail
     to reach the database), add its addresses, then redeploy.

Your own PC's address must also be in the list for step 4 (it already is if
you develop against this cluster).

## Step 4: Fill the live database from your PC

The free Render instance has no shell, so the setup scripts run on your PC
against the live database. `Read-Host` keeps the connection string out of
your PowerShell history.

```powershell
cd D:\Guddu\perfume-store\backend
$env:MONGO_URI = Read-Host "Paste the LIVE connection string (sillage_prod)"

# 1. Demo catalogue: brands, categories, 10 perfumes, sample coupons.
#    Refuses to run if the database already has orders.
node src/scripts/seed.js

# 2. The shop owner's admin account (you type the password, hidden).
#    --remove-seed-users deletes admin@sillage.in and buyer@sillage.in, whose
#    passwords are published in the source code.
node src/scripts/createAdmin.js --email owner@yourshop.in --name "Shop Owner" --remove-seed-users

# 3. Back to your development database.
Remove-Item Env:MONGO_URI
```

A real catalogue can then be entered in the admin instead (delete the demo
products there).

## Step 5: Create the Render service

1. Sign up at render.com with your GitHub account.
2. **New → Blueprint** → choose the `sillage` repository. Render reads
   `render.yaml`.
3. It asks for one value: **MONGO_URI**. Paste the live connection string
   from step 3.
4. Create. The first build takes a few minutes. The service address is
   shown at the top of its page: `https://sillage.onrender.com`, or with a
   suffix if that name was taken. The app picks this address up by itself
   (Render provides it as `RENDER_EXTERNAL_URL`), so nothing else needs
   setting.

`render.yaml` already sets: Node 24, production mode, Singapore region,
deploy only after CI passes, health check `/api/health`, photos in MongoDB,
the client-IP header for rate limits, and a random `JWT_SECRET`.

## Step 6: Check the live shop

```powershell
cd D:\Guddu\perfume-store
.\test-phase13.ps1 -DeployedUrl https://sillage.onrender.com -SkipLocal
```

It waits for the service to wake up, then checks health, pages, security
headers, search, robots.txt, that sign-in is accepted from the shop's own
address, and that a forged IP header does not bypass rate limiting.

Then by hand, in a browser: sign in as the owner, open `/admin`, upload a
photo to a product, save, and see it on the product page. Place a COD test
order, then cancel it from its page under **My orders**.

## Step 7: Lock down Atlas

Render service page → **Connect** → **Outbound**: copy the IP ranges. Add
each to Atlas → Network Access, then delete `0.0.0.0/0` if you added it.
These ranges are shared by every Render service in the region, so the
database password remains the main protection: keep it long and unique.

## Step 8: Custom domain (later)

1. Buy the domain (e.g. `yourshop.in`).
2. In the Render service's settings, add the custom domain
   `www.yourshop.in` (and the bare `yourshop.in` if wanted). Render shows the DNS records to create
   at your registrar and issues the HTTPS certificate itself.
3. When the domain opens the shop, set two variables in Render →
   Environment, then save (the service restarts with them):

```
SITE_URL   = https://www.yourshop.in
CLIENT_URL = https://www.yourshop.in,https://sillage.onrender.com
```

`CLIENT_URL` is the list of addresses allowed to send sign-in, cart and
order requests. If the domain is missing from it, sign-in fails with
"untrusted origin". `SITE_URL` goes into the sitemap and share previews.

4. Re-run step 6 with the new address.

## Step 9: Online payment (later)

When the client's Razorpay account is approved:

1. Razorpay Dashboard → API Keys → generate keys. Use **test mode** first.
2. Razorpay Dashboard → Webhooks → add
   `https://<shop address>/api/payments/webhook` with its own secret, and
   the events the shop handles: `payment.captured`, `payment.failed`,
   `refund.processed`.
3. Render → Environment: add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
   `RAZORPAY_WEBHOOK_SECRET`. The checkout shows "Pay online" once all three
   are present.

The shop's Content-Security-Policy already allows Razorpay's checkout
(`*.razorpay.com`). That allowance has not been tested against the live
Razorpay service yet. If the payment window is blocked, the browser console
says what was refused. Set `CSP_MODE=report-only` while you investigate.

---

## Everyday work

- **Change something**: commit and push to `main`. CI runs; when it passes,
  Render deploys. Pages update immediately (index.html is never cached;
  build files have new names on every build).
- **Logs**: Render service → Logs. Useful lines: `[db] indexes checked`,
  `[client-ip] using the cf-connecting-ip header`.
- **Undo a bad deploy**: in the service's deploy history on Render, roll
  back to the previous successful deploy. Or revert the commit on GitHub
  and push; CI and the deploy follow as usual.
- **Remove unused photos**: from your PC, with the live `MONGO_URI` set as
  in step 4, plus `$env:UPLOAD_STORAGE = "mongo"`:
  `node src/scripts/cleanUploads.js` (dry run), then add `--apply`.

## Handing the shop over to a client

The cleanest arrangement is that the client **owns the accounts**: their
GitHub organisation, Render workspace and Atlas project. Either create them
together and deploy into them with this guide, or move what you built:
transfer the repository on GitHub, and invite the client to your Render
workspace and Atlas project with owner rights before removing yourself.

Before the handover:

- Fill in the legal placeholders in `frontend/src/config/site.js` (business
  name, grievance officer, address) and have a lawyer read the policy pages.
- Create the client's own admin with `createAdmin.js`; never share yours.
- Agree on paid plans (Render instance, Atlas tier) and a backup routine.
- Rotate every secret you have seen: database password, `JWT_SECRET` (all
  sessions end), Razorpay keys.

## Troubleshooting

| What you see | Cause | Fix |
|---|---|---|
| Render build: `vite: not found` | devDependencies skipped | Keep `--include=dev` in `render.yaml`'s build command |
| Deploy fails its health check; logs show `MongoServerSelectionError` | Atlas does not allow Render's addresses | Step 3/7: Network Access |
| Logs: `bad auth : authentication failed` | Wrong user/password in `MONGO_URI` | Copy the string again; autogenerated passwords avoid escaping problems |
| Sign-in fails: "Request blocked: untrusted origin" | The address in the browser is not in `CLIENT_URL` | Step 8.3 |
| Photos vanish after a while | `UPLOAD_STORAGE` is not `mongo` on Render | Set it to `mongo` (`render.yaml` does) |
| Search answers with an error | Indexes missing | Logs show `[db] index build failed ...`; run `node src/scripts/ensureIndexes.js` with the live `MONGO_URI` |
| First visit takes about a minute | Free instance was asleep | Expected on free; paid instance for production |
| Logs: `[client-ip] ... header is missing` | Requests are not arriving through Render's edge | Rate limits fall back to the proxy address; report it, the remote test shows whether forged headers are ignored |
| Something new is blocked (console: "Refused to load ...") | Content-Security-Policy | Add the domain in `backend/src/middleware/frontend.js` (`shopCsp`); `CSP_MODE=report-only` meanwhile |
