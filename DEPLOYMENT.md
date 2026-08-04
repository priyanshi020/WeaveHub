# Going live

The app deploys as **one service**: Express serves the API *and* the built React
app, so there is no separate frontend host, no CORS setup and no cookie-domain
problem to solve.

Two free accounts are needed — **MongoDB Atlas** (database) and **Render** (hosting).
Neither asks for a card. Total time: about 20 minutes.

Everything on the engineering side is already done and verified in production mode
locally: the SPA is served, deep links resolve, the API responds, and the refresh
cookie round-trips correctly.

---

## Step 1 — Push the repo to GitHub (3 min)

Render deploys from a Git repository.

1. Go to **github.com/new**, name it `weavehub`, keep it **Public**, and create it
   *without* a README or `.gitignore` (the repo already has both).
2. Copy the commands GitHub shows under "…or push an existing repository", or run:

```bash
git remote add origin https://github.com/YOUR_USERNAME/weavehub.git
git branch -M main
git push -u origin main
```

`.env`, `node_modules/` and `client/dist/` are already gitignored, so no secrets
or build output get published.

---

## Step 2 — Create the database (7 min)

1. Sign up at **mongodb.com/cloud/atlas/register**.
2. Create a **free M0 cluster**. Any provider; pick a region near you
   (Mumbai `ap-south-1` if you're in India).
3. **Database Access** → *Add New Database User*
   - Username: `weavehub`
   - Password: click **Autogenerate**, then **copy it somewhere safe** — you cannot
     view it again later.
   - Role: *Read and write to any database*.
4. **Network Access** → *Add IP Address* → **Allow Access from Anywhere**
   (`0.0.0.0/0`).

   > This matters: Render's free tier uses rotating outbound IPs, so an IP
   > allow-list of specific addresses will make the app fail to connect.

5. **Clusters → Connect → Drivers** and copy the connection string. It looks like:

   ```
   mongodb+srv://weavehub:<db_password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

6. Fix it up — replace `<db_password>` with your real password, and **add the
   database name** `weavehub` before the `?`:

   ```
   mongodb+srv://weavehub:YOURPASSWORD@cluster0.xxxxx.mongodb.net/weavehub?retryWrites=true&w=majority
   ```

   Missing that database name is the single most common mistake here — without it
   Mongo writes to a database called `test` and your seeded data appears to vanish.

   If your password contains `@ : / ? # [ ] %`, percent-encode those characters
   (`@` → `%40`, `#` → `%23`) or just regenerate a simpler password.

---

## Step 3 — Load the demo data into Atlas (2 min)

Run the seed from your own machine, pointed at Atlas. This is easier than needing
shell access on the host.

Open `server/.env` and set:

```bash
MONGODB_URI=mongodb+srv://weavehub:YOURPASSWORD@cluster0.xxxxx.mongodb.net/weavehub?retryWrites=true&w=majority
```

Then:

```bash
npm run seed:fresh
```

You should see `Products 72 (68 available to buy)` and the demo logins printed. In
Atlas → *Browse Collections* you'll now see the `weavehub` database with
`users`, `suppliers`, `products`, `orders` and `carts`.

> Afterwards you can point `server/.env` back to
> `mongodb://127.0.0.1:27017/weavehub` for local work — the live site reads Atlas
> regardless, because Render has its own copy of the variable.

---

## Step 4 — Deploy on Render (6 min)

1. Sign up at **render.com** and connect your GitHub account.
2. **New → Web Service** → pick your `weavehub` repo.
3. Render reads `render.yaml` from the repo, so most settings are pre-filled.
   Confirm they read:

   | Setting | Value |
   | --- | --- |
   | Runtime | Node |
   | Build command | `npm run build` |
   | Start command | `npm start` |
   | Instance type | Free |
   | Health check path | `/api/health` |

4. Under **Environment Variables**, Render will prompt for the ones marked
   secret. Set:

   | Key | Value |
   | --- | --- |
   | `MONGODB_URI` | your Atlas string from Step 2 |
   | `CLIENT_URL` | leave blank for now — you'll fill it in Step 5 |
   | `HUGGINGFACE_API_KEY` | leave blank, or paste a token (see below) |

   `JWT_SECRET` and `JWT_REFRESH_SECRET` are generated automatically by the
   blueprint. `NODE_ENV`, `TRUST_PROXY` and the AI defaults are already set.

5. **Create Web Service.** The first build takes 3–5 minutes (it installs both
   workspaces and builds the React bundle). Watch the log until you see:

   ```
   MongoDB connected → cluster0-shard-00-01.xxxxx.mongodb.net/weavehub
   WeaveHub API listening on http://localhost:10000
   ```

---

## Step 5 — Point CLIENT_URL at your live URL (1 min)

Render gives you a URL like `https://weavehub.onrender.com`.

Go to **Environment** → set `CLIENT_URL` to that exact URL (no trailing slash) →
**Save**. Render redeploys automatically.

Then open the URL and check:

- The landing page loads with fabric imagery and live category counts.
- `https://YOUR-URL/api/health` returns `{"success":true,...}`.
- Sign in with the demo buyer button — you should land on the personalised home.
- Reload a deep link like `https://YOUR-URL/marketplace?category=silk` directly.
  It must render the marketplace, not a 404.

---

## Before you record: avoid the cold start

Render's free tier **spins the service down after 15 minutes of inactivity**, and
the next request takes 30–60 seconds to wake it. Nothing looks worse in a demo
than a blank page.

Two fixes:

1. **Open the site 2–3 minutes before you record or share it.** Once warm, it
   stays warm while in use.
2. **Better — keep it awake.** Sign up free at **cron-job.org**, add a job hitting
   `https://YOUR-URL/api/health` every 10 minutes. The service then never sleeps.

Do #2 before you submit. Judges will click your link at an unpredictable time.

---

## Optional — enable the Hugging Face writer

The assistant already works with no key, using its built-in local writer. A token
upgrades only the phrasing stage; retrieval stays deterministic either way.

1. **huggingface.co** → sign up → *Settings → Access Tokens → Create new token*
   with the **Read** role. Also accept the model licence on the
   `meta-llama/Llama-3.1-8B-Instruct` model page, or the API returns 403.
2. In Render → **Environment**, set `HUGGINGFACE_API_KEY` to the token and save.
3. Confirm at `https://YOUR-URL/api/meta` — you should see
   `"ai":{"enabled":true,"provider":"huggingface","llm":true}`. The footer also
   shows which writer is active.

If the key is missing, invalid, rate-limited or slow, the app falls back to the
local writer automatically — so this can never break the demo.

---

## If something goes wrong

| Symptom | Cause | Fix |
| --- | --- | --- |
| Build fails on `npm ci` | Lockfile out of sync with `package.json` | Run `npm install` in `client/` and `server/`, commit both lockfiles, push |
| `MongoDB connection failed` in logs | Atlas IP allow-list, or a bad password | Confirm Network Access is `0.0.0.0/0`; re-check the password and percent-encoding |
| Site loads but has no products | Seed went to the wrong database | Confirm `/weavehub` sits before the `?` in the URI, then re-run `npm run seed:fresh` |
| Login succeeds then immediately signs out | `TRUST_PROXY` not set, so secure cookies are dropped | Confirm `TRUST_PROXY=true` in Render's environment |
| Deep links 404 | `NODE_ENV` isn't `production`, so the SPA isn't served | Confirm `NODE_ENV=production` |
| First load takes ~50 seconds | Free-tier cold start | Set up the cron-job.org pinger above |

---

## Alternative hosts

**Railway** (`railway.app`) — no cold starts, which makes for a smoother demo, but
it asks for a card after the trial credit. Same setup: connect the repo, set the
same environment variables, build `npm run build`, start `npm start`.

**Fly.io** — also no idling, needs a card, and requires a `fly.toml` plus a
Dockerfile. More work than it's worth here.

Avoid **Vercel** and **Netlify** for this: both are serverless, and the product
image upload writes to local disk with Multer, which a read-only serverless
filesystem doesn't support.
