# Wishlist Scaffold

This archive contains a minimal, production-ready starting point for your Wishlist app.

## Drop-in steps

1) Extract into your repo root (C:\Dev\Shopify\Wishlist).
2) Ensure you have a Prisma client setup at `src/lib/prisma.ts` or alias `@/lib/prisma` to your Prisma client export.
3) Env vars:
   - SHOPIFY_API_SECRET=...
   - SHOP_DOMAIN=<your-shop>.myshopify.com
   - STOREFRONT_TOKEN=<public storefront token>
   - DATABASE_URL=postgresql://...
4) `npx prisma migrate dev`
5) Add the **App Proxy** in Shopify admin to route `/apps/wishlist` to your app.
6) Use Shopify CLI to register the **Theme App Extension** in `extensions/wishlist-theme`.
7) Visit a product page and add the block "Wishlist — Add Button".
8) Create a page with the "Wishlist — Page" section to view the list.

Notes:
- Minimal auth/tenancy checks included; harden as needed.
- Replace `@/lib/prisma` import to match your project layout.
