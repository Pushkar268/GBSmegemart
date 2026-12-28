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

## Tests

Run these in `apps/backend`, with PostgreSQL running:

```bash
pnpm test:unit
pnpm test:integration:modules
pnpm test:integration:http
```

## Ordering is closed

Cart, checkout and accounts return "Not found" until `NEXT_PUBLIC_ORDERING_ENABLED` is `true`. Keep it off until delivery and payment are built.

## Licences

The project started from Medusa's [dtc-starter](https://github.com/medusajs/dtc-starter) (MIT, see `LICENSE-starter`). Do not add `@medusajs/rbac`, `@medusajs/auth-oidc` or `@medusajs/audit`: they need a paid licence.
