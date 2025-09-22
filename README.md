# Shopify Wishlist App (Starter)

A production-ready starter for a Shopify **Wishlist** app, including:
- An Admin app (Remix) where merchants can view wishlisted products and export lists.
- A Theme App Extension that injects a **Wishlist button**, mini-wishlist drawer, and a lightweight storefront API.
- A basic **Storefront script** and a small customer account page to manage the wishlist.

> This repo is scaffolded to work with the **Shopify CLI**. You can customize as needed.

## Quick Start

### 1) Prerequisites
- Node 18+ and npm or pnpm
- The [Shopify CLI](https://shopify.dev/docs/apps/tools/cli) (`npm i -g @shopify/cli @shopify/app`)
- A Shopify development store and a Partner account

### 2) Install deps
```bash
cd web
npm i
```

### 3) Link the app & run dev
From the repo root:
```bash
shopify app dev
```
The CLI will prompt you to log in, select your org, and either create or link an app. It will also create `.env` files.

### 4) Theme app extension
During `shopify app dev`, the Theme App Extension under `/extensions/wishlist-theme-extension` will be bootstrapped and watch mode will run. Use the preview theme URL in the CLI output to see the wishlist button.

### 5) Deploy the extension
```bash
shopify app deploy
```

---

## Project structure

```
.
├─ shopify.app.toml                 # App metadata (to be completed by CLI on first dev)
├─ .gitignore
├─ README.md
├─ web/                             # Admin app (Remix)
│  ├─ package.json
│  ├─ tsconfig.json
│  ├─ app/
│  │  ├─ routes/
│  │  │  ├─ _index.tsx
│  │  │  └─ wishlist.tsx
│  │  ├─ components/
│  │  │  └─ DataTable.tsx
│  │  └─ styles.css
│  └─ server.ts
└─ extensions/
   └─ wishlist-theme-extension/     # Theme App Extension
      ├─ blocks/
      │  ├─ wishlist-button.liquid
      │  └─ wishlist-drawer.liquid
      ├─ assets/
      │  ├─ wishlist.js
      │  └─ wishlist.css
      └─ snippets/
         └─ wishlist-helpers.liquid
```

## What’s implemented

### Admin app (Remix)
- `/` dashboard with quick stats
- `/wishlist` table that lists wishlist entries (mocked in dev; replace with your DB)
- Minimal Polaris styling via CDN (swap to npm in production)

### Theme App Extension
- A product **Wishlist button** block (`wishlist-button.liquid`) that adds/removes the product from the wishlist via a storefront fetch to your app-proxy endpoint.
- A **Wishlist drawer** block (`wishlist-drawer.liquid`) that shows current items and links to the product pages.
- `wishlist.js` handles localStorage sync for non-logged-in users and defers to customer account when available.

### Data model (suggested)
You can start with a simple table:
```
wishlist_items (
  id UUID PRIMARY KEY,
  shop VARCHAR(128) NOT NULL,
  customer_id VARCHAR(64) NULL,  -- null means anonymous via localStorage + cookie id
  session_id VARCHAR(64) NULL,
  product_id VARCHAR(64) NOT NULL,
  variant_id VARCHAR(64),
  created_at TIMESTAMP NOT NULL DEFAULT now()
)
```
Use Prisma or another ORM; add a uniqueness index on (shop, customer_id/session_id, product_id, variant_id).

## App proxy
This starter assumes an **app proxy** at `/apps/wishlist/*` for storefront reads/writes. After the first `shopify app dev`, configure an App Proxy in the Partner dashboard to point to your app’s proxy route (see `web/app/routes/api.wishlist.ts` if you add it).

## Environment
`.env` files are created by the Shopify CLI. You’ll need to add DB credentials (e.g., `DATABASE_URL`).

## GitHub remote
After you unzip this into `C:\Dev\Shopify\Wishlist`, run:

```bash
cd C:\Dev\Shopify\Wishlist
git add .
git commit -m "feat: scaffold wishlist app (admin + theme extension)"
git branch -M main
git remote add origin <YOUR_GITHUB_REMOTE_URL>
git push -u origin main
```

## License
MIT