# Shopify Wishlist App — Starter Blueprint (2025)

This blueprint gives you a production-ready plan (architecture + code patterns) to build a Shopify **Wishlist** app that works for both **guest** and **logged-in** customers, supports **variants**, adds **shareable wishlists**, and integrates natively via **Theme App Extension**, **App Proxy**, and **Customer Accounts UI**.

---

## 1) Feature set & UX

**Core**
- Add/remove current **variant** to wishlist from product page & quick view.
- Persist wishlist for **guests** (localStorage + anonymous cookie) and **logged-in customers** (server DB).
- Merge guest → account on login.
- Wishlist page with images, options, price, availability, and **Add to cart**.
- **Shareable** public URL (tokenized) with optional privacy toggle.

**Nice-to-have**
- Multiple lists per user (e.g., “Gifts”, “Workouts”).
- Back‑in‑stock & price‑drop email for wishlisted variants.
- CSV export for merchants.

---

## 2) High-level architecture

```
+------------------------------+               +-------------------------+
| Shopify Online Store (OS 2.0)|               | Customer Accounts (New) |
|  - Theme App Extension       |               |  - Accounts UI Extension |
|  - App Embed (button, JS)    |               |  - "Wishlist" nav item   |
+--------------+---------------+               +------------+------------+
               | App Proxy (HTTPS @ /apps/wishlist/*)                    
               v                                                        
+-----------------------------------------------------------------------+
| Your App (Next.js/Remix)                                              |
|  - Auth (OAuth)                                                       |
|  - API routes (proxy-safe)                                            |
|  - HMAC verification for proxy                                        |
|  - Prisma/Drizzle ORM -> Postgres                                     |
|  - Job queue (BullMQ/Cloud task)                                      |
+--------------------+-------------------------+------------------------+
                     |                         |                        
                     v                         v                        
           Shopify Admin API           Shopify Storefront API      Email/Webhooks
           (products, customers)      (product data by IDs)        (GDPR, price-drop)
```

**Why this split?**
- Storefront API is perfect to hydrate wishlist items (images, price, availableForSale) in one call.
- Server DB avoids metafield size/limits and makes multi-list + sharing trivial.
- App Proxy keeps storefront UX fast without exposing secrets.

---

## 3) Data model (Postgres)

```sql
-- users are keyed by Shopify customer id when known
create table app_user (
  id uuid primary key default gen_random_uuid(),
  shop text not null,
  customer_gid text unique, -- e.g. gid://shopify/Customer/123
  email text,               -- nullable for guests
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table wishlist (
  id uuid primary key default gen_random_uuid(),
  shop text not null,
  owner_id uuid not null references app_user(id) on delete cascade,
  title text not null default 'My Wishlist',
  is_public boolean not null default true,
  share_token text not null unique, -- random 24+ chars
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table wishlist_item (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references wishlist(id) on delete cascade,
  variant_gid text not null,        -- gid://shopify/ProductVariant/xxx
  product_gid text not null,        -- gid://shopify/Product/xxx
  notes text,
  created_at timestamptz default now(),
  unique (wishlist_id, variant_gid)
);

create index idx_wishlist_shop on wishlist (shop);
create index idx_item_variant on wishlist_item (variant_gid);
```

> Store **variant_gid** to be precise about what was favorited; store **product_gid** to simplify joins.

---

## 4) Required Shopify scopes (OAuth)

- `read_products` (hydrate server-side fallbacks, product titles for emails)
- `read_customers` (map customer id when merging guest → logged-in)
- *(Optional)* `read_metaobjects` / `write_metaobjects` if you want a metaobject mirror (not needed in this design)

For Storefront API usage on the storefront, create a **Headless channel** Public Access Token; use it ONLY client → Storefront queries that do not require secrets (inventory, pricing, media). For private enrichment or batch jobs, use server-side Admin API.

---

## 5) App Proxy routes (server)

All proxy endpoints must verify Shopify HMAC and the `shop` query param.

```
GET  /apps/wishlist
GET  /apps/wishlist/public/:token
POST /apps/wishlist/items        { variantGid, productGid, wishlistId? }
DELETE /apps/wishlist/items/:id
POST /apps/wishlist/merge        { guestKey }  -> merges into customer account
```

**HMAC verify (Next.js/Remix pseudo):**
```ts
import crypto from 'crypto';

export function verifyProxy(req: Request, secret: string) {
  const url = new URL(req.url);
  const hmac = url.searchParams.get('hmac');
  const params = new URLSearchParams(url.searchParams);
  params.delete('signature');
  params.delete('hmac');
  const digest = crypto
    .createHmac('sha256', secret)
    .update(params.toString())
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac ?? ''));
}
```

---

## 6) Theme App Extension (storefront integration)

**Blocks**
1. **Add to wishlist** (Product Information section) — button bound to current variant.
2. **Wishlist Icon** (App embed) — header icon with mini-drawer & count.
3. **Wishlist Page Template** — renders via proxy iframe or client SPA.

**Liquid (product block) minimal markup**
```liquid
{% schema %}
{
  "name": "Wishlist — Add Button",
  "target": "section"
}
{% endschema %}

<button
  id="wishlist-add"
  type="button"
  data-product-gid="{{ product.admin_graphql_api_id }}"
  data-variant-gid="{{ product.selected_or_first_available_variant.admin_graphql_api_id }}"
  class="wishlist-button"
>
  <span>Add to wishlist</span>
</button>

<script>
  (function(){
    const btn = document.currentScript.previousElementSibling;
    btn.addEventListener('click', async () => {
      const productGid = btn.dataset.productGid;
      const variantGid = btn.dataset.variantGid;
      const res = await fetch('/apps/wishlist/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productGid, variantGid })
      });
      const json = await res.json();
      // update UI, show toast
      document.dispatchEvent(new CustomEvent('wishlist:changed', { detail: json }));
    });
  })();
</script>
```

> Because this hits `/apps/wishlist/*`, Shopify injects `shop`, `timestamp`, `hmac` into the query and forwards to your app.

---

## 7) Storefront hydration via Storefront API

**Batch fetch wishlist variants (client)**
```graphql
query WishlistVariants($ids: [ID!]!) {
  nodes(ids: $ids) {
    ... on ProductVariant {
      id
      title
      availableForSale
      price: priceV2 { amount currencyCode }
      image { url altText width height }
      product { id title handle }
    }
  }
}
```

> Use `nodes(ids: ...)` (up to 250 IDs). De-duplicate client-side and request in chunks.

**Client fetch (with Storefront public token):**
```ts
async function fetchVariants(ids: string[]) {
  const query = `#graphql
  query WishlistVariants($ids: [ID!]!) { nodes(ids: $ids) { ... on ProductVariant { id title availableForSale price: priceV2 { amount currencyCode } image { url altText width height } product { id title handle } } } }`;
  const res = await fetch('/api/storefront', { // your lightweight proxy to Storefront API
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { ids } })
  });
  return (await res.json()).data.nodes.filter(Boolean);
}
```

> Prefer calling your own **light proxy** that injects the Storefront token server-side rather than exposing it in the page.

---

## 8) Guest persistence & merge

- Store a `guestKey` (UUID) in `localStorage` + cookie.
- Server keeps a `guest_user` row (no `customer_gid`).
- On login, client POSTs `/apps/wishlist/merge { guestKey }` → server finds/creates `app_user` by `customer_gid` and migrates wishlists.

---

## 9) Shareable wishlists

- Each wishlist has a unique `share_token`.
- Public page: `/apps/wishlist/public/:token` (no auth) renders read-only list; include **Add all to cart**.

**Server token generator**
```ts
import { randomBytes } from 'crypto';
export const makeToken = () => randomBytes(18).toString('base64url'); // 24+ chars URL safe
```

---

## 10) Customer Accounts UI Extension (optional but great)

Add a **Wishlist** entry in the new Customer Account area that loads your app proxy view inside the Accounts shell.

**accounts-ui-extension/extension.config.yml**
```yml
name: wishlist
type: customer_accounts_ui_extension
targets:
  - customer-account.profile.block.render
```

**Render gist (React, Polaris)**
```tsx
import { BlockStack, Button, Text } from '@shopify/ui-extensions-react/customer-account';
export default function WishlistBlock() {
  return (
    <BlockStack>
      <Text size="large" emphasis>My Wishlist</Text>
      <Button to="/apps/wishlist" kind="primary">Open wishlist</Button>
    </BlockStack>
  );
}
```

---

## 11) Rate limits & performance

- Storefront `nodes(ids:)` up to **250** per call → chunk your requests (e.g., 100/150).
- Memoize results per page view; wishlist rarely changes during a session.
- Lazy‑load images via `loading="lazy"`.
- Debounce add/remove actions; optimistic UI.

---

## 12) Security & GDPR

- Verify **App Proxy HMAC** on every request.
- CSRF isn’t needed for proxy posts if you only accept JSON and verify HMAC + method.
- Handle **customers/redact**, **shop/redact**, **customers/data_request** webhooks (delete PII, keep anonymous aggregates only).

---

## 13) Minimal server handlers (Next.js app router style)

```ts
// app/api/proxy/wishlist/items/route.ts
import { verifyProxy } from '@/lib/verifyProxy';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  if (!verifyProxy(req, process.env.SHOPIFY_API_SECRET!))
    return new Response('unauthorized', { status: 401 });

  const { variantGid, productGid, wishlistId } = await req.json();
  const { shop, customerId, guestKey } = extractProxyContext(req.url); // from query params

  const user = await upsertUser({ shop, customer_gid: customerId, guestKey });
  const list = await upsertDefaultList(user.id, shop, wishlistId);

  const item = await db.wishlist_item.upsert({
    where: { wishlist_id_variant_gid: { wishlist_id: list.id, variant_gid: variantGid } },
    create: { wishlist_id: list.id, variant_gid: variantGid, product_gid: productGid },
    update: {},
  });

  return Response.json({ ok: true, item, listId: list.id });
}
```

---

## 14) Theme styles & events

Emit a simple event bus so merchants/themes can hook in:
```js
document.addEventListener('wishlist:changed', (e) => {
  // e.detail = { action: 'add'|'remove', item, count }
});
```

Provide a CSS class contract:
- `.wishlist-button` (idle)
- `.wishlist-button.is-active` (when item in wishlist)
- `.wishlist-count-badge`

---

## 15) "Add to cart" from wishlist

Use Storefront cart or native forms. For simple theme integration:
```html
<form method="post" action="/cart/add" data-wishlist-add-form>
  <input type="hidden" name="id" value="{{ variant.id }}">
  <button type="submit">Add to cart</button>
</form>
```
Or call your **`<shopify-cart>`** component if you’re using Storefront Web Components.

---

## 16) Testing checklist

- [ ] Add/remove variant from PDP & collection quick view
- [ ] Persist guest wishlist across sessions
- [ ] Merge guest → customer on login
- [ ] Public share page renders without auth
- [ ] Rate limit safe (chunked nodes queries)
- [ ] GDPR webhooks delete PII
- [ ] App Proxy HMAC verified (positive & negative tests)

---

## 17) Roadmap hooks

- Price‑drop notifications: nightly job compares current price vs stored snapshot; email when threshold met.
- Back‑in‑stock: subscribe to variant back-in-stock and notify wishlisters.
- Multi‑list; rename + reorder.
- Shopify Flow connector: triggers on wishlist add/remove.

---

## 18) Dev environment tips

- Use **Shopify CLI** to scaffold app (Remix or Next.js). Add a **Theme App Extension** and an **Accounts UI Extension** in the same repo.
- Seed a demo shop with 20+ products/variants for stress testing chunked queries.
- Use **Prisma** with `node-postgres` and enable `pgbouncer` in production.
- Turn on **caching** for public share pages (short TTL + revalidation on item change).

---

## 19) Quick tasks to get you shipping

1. Scaffold app + DB + proxy route.
2. Create DB tables and `upsertUser`, `upsertDefaultList` helpers.
3. Ship the Theme block (button) + App embed (icon + count).
4. Implement `/apps/wishlist/items` add/delete.
5. Build Wishlist page (client) → query `nodes(ids:)`.
6. Add share token + public page.
7. Add Accounts UI block linking to `/apps/wishlist`.
8. Add GDPR webhooks.

---

### Need deeper code?
Ask for: *“Generate the Remix/Next.js routes and Prisma schema for steps 1–5”* or *“Create the Theme App Extension files and schema”*, and I’ll drop them in.

