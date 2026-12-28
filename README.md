# GBS Mega Mart online store

The shop's website and staff area, built on [Medusa](https://medusajs.com).

- `apps/backend`: products, prices, stock and the staff area
- `apps/storefront`: the website customers see
- `docs/superpowers`: the approved design and the build plans

This repository is public. Never commit customer data, supplier or cost prices, passwords, keys or `.env` files.

## Run it on your computer

You need Node 22.23.4 or later, pnpm 10.11.1, PostgreSQL 16 and Redis.

```bash
pnpm install
cp apps/backend/.env.template apps/backend/.env
cp apps/storefront/.env.template apps/storefront/.env.local
```

Set `DATABASE_URL` in `apps/backend/.env`, then create the database and a staff login:

```bash
cd apps/backend
pnpm exec medusa db:setup --db gbs-dev --no-interactive
pnpm exec medusa user -e you@example.com -p choose-a-password
pnpm dev
```

The staff area is at http://localhost:9000/app. Copy the key named "Storefront" from Settings, Publishable API Keys, into `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `apps/storefront/.env.local`, then in a second terminal:

```bash
cd apps/storefront
pnpm dev
```

The website is at http://localhost:8000.

To fill an empty shop with made-up products, collections and banners, run this in `apps/backend`. It refuses to run in production.

```bash
pnpm exec medusa exec ./src/scripts/load-sample-shop.ts
```

## What staff control

- Home page rows are Medusa collections, oldest first. Add a product to a collection to show it in that row.
- Home page banners are in the staff area under Banners. Use pictures about 1600 × 600.
- The product list and department pages read the search index, which refreshes when a product is saved and every 15 minutes for stock. Prices and stock on home, collection and product pages are always current. Banners, collection names and departments follow a change about a minute later, from the second visit on.
- Photos uploaded in the staff area are resized for each screen. A photo linked from another website is shown at its original size, so upload photos where possible.

## Tests

Run these in `apps/backend`, with PostgreSQL running:

```bash
pnpm test:unit
pnpm test:integration:modules
pnpm test:integration:http
```

The website's browser tests need the sample shop loaded, the backend running, and a production build of the website running on port 8000. Run them in `apps/storefront`:

```bash
pnpm build && pnpm start
pnpm exec playwright test --trace off
```

## Speed

On 28 December 2026 the home page's largest contentful paint was 0.9 s with Lighthouse's phone settings, against a target of 2.5 s. That was a production build on a development machine with sample products and no photos, so measure again once the shop is hosted and has real photos.

## Ordering is closed

Cart, checkout and accounts return "Not found" until `NEXT_PUBLIC_ORDERING_ENABLED` is `true`. Keep it off until delivery and payment are built.

## Licences

The project started from Medusa's [dtc-starter](https://github.com/medusajs/dtc-starter) (MIT, see `LICENSE-starter`). Do not add `@medusajs/rbac`, `@medusajs/auth-oidc` or `@medusajs/audit`: they need a paid licence.
