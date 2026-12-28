# Step 1: Catalogue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customers can browse, search and filter the shop's products on a phone, including loose items by weight, and staff can manage them by hand or by spreadsheet.

**Architecture:** Start from Medusa's official starter (`medusajs/dtc-starter`, MIT, commit `2d111f3161e210a6d2fa807044d1ec0200cf665e`): a Medusa backend and a Next.js storefront in one workspace. One custom module, `retail`, holds what Medusa lacks (MRP, brand, HSN, GST rate, loose weights, banners) and links to Medusa's products and variants. Loose items use one inventory item counted in grams, shared by every weight variant through Medusa's `required_quantity`.

**Tech Stack:** Medusa 2.25.x, Next.js 16, React 19, TypeScript, PostgreSQL 16, Redis, pnpm 10.11.1, Jest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-online-store-design.md`

**Covers:** build step 1 only. Steps 2 to 6 each get their own plan. Moved to step 3 because they need accounts, addresses or a cart: wishlist, PIN code bar, cart and checkout.

## Global Constraints

- Node `>=22.23.4` (starter's floor). Use pnpm only.
- Never install or enable `@medusajs/rbac`, `@medusajs/auth-oidc` or `@medusajs/audit`: they need a paid licence.
- The repository is public. Never commit customer data, supplier or cost prices, passwords, keys or `.env` files. Test data is invented.
- Currency is `inr`, region is India, country code is `in`. Displayed prices include GST. Medusa amounts are in rupees, so `90` means ₹90.
- Times are Asia/Kolkata.
- MRP must be at least the selling price. The saving shown is MRP minus selling price.
- The nine departments, in order: Grocery, Beauty, Baby Care, Toys, Footwear, Home, Electronics, Fashion, Laundry.
- Out-of-stock items stay visible but cannot be added.
- The storefront holds no price or stock rules; it shows what the backend returns.
- Before using a Medusa package, read its `node_modules/@medusajs/<pkg>/AGENTS.md`.

## Review Focus

1. A CSV saved by Excel, with a byte-order mark, commas inside quotes and Hindi names, imports correctly. (Task 4)
2. A CSV with one bad row changes nothing and names the row and the problem. (Task 5)
3. Importing the same CSV twice creates no duplicates. (Task 5)
4. With 300 g left, 250 g can be bought and 500 g cannot. (Task 3)
5. A product with no photo, or a very long name, still shows a tidy card. (Task 8)

## File Structure

```
apps/backend/src/
  modules/retail/            models, service, migrations, index.ts
  links/                     product-retail.ts, variant-retail.ts
  lib/loose-pricing.ts       price and label for a weight (pure)
  lib/catalog-csv.ts         CSV text -> validated products (pure)
  workflows/                 set-retail-details.ts, set-loose-product.ts, import-catalog.ts
  api/admin/                 catalog-import, banners, products/[id]/retail, products/[id]/loose
  api/store/banners/         active banners
  admin/                     widgets/product-retail.tsx, routes/{catalog-import,banners}/page.tsx
  search/                    product.ts and helpers/pricing.ts (modified), helpers/retail.ts
  jobs/refresh-search.ts
apps/storefront/src/modules/ home, products, store (modified)
apps/storefront/e2e/         Playwright tests
.github/workflows/ci.yml
```

---

### Task 1: Running shop with Indian settings

**Files:**
- Create: the starter's tree at the repository root (keep `docs/`), `.github/workflows/ci.yml`, `README.md`
- Modify: `apps/backend/src/migration-scripts/initial-data-seed.ts`, `apps/backend/src/lib/region-store-policies.ts`, `apps/backend/src/search/helpers/pricing.ts`, `apps/storefront/src/lib/search-client.ts`, `apps/storefront/.env.template`
- Delete: `apps/storefront/src/app/ucp`, `apps/storefront/src/app/.well-known/ucp`, `apps/storefront/src/app/buy`, `apps/storefront/src/lib/ucp`, `apps/backend/src/scripts/seed-demo-products.ts`, and every import of them
- Test: `apps/backend/integration-tests/http/seed.spec.ts`

**Interfaces:**
- Produces: seeded sales channel `GBS Mega Mart Online`, stock location `GBS Mega Mart`, region `India`, nine active categories; `PRICE_CURRENCIES = ["inr"]`; storefront flag `NEXT_PUBLIC_ORDERING_ENABLED` (default `false`).

- [ ] **Step 1:** Copy the starter in at the pinned commit without its `.git`. Keep its `LICENSE` as `LICENSE-starter`. Rename the packages `@gbs/backend` and `@gbs/storefront`. Run `pnpm install`; expect exit 0.
- [ ] **Step 2: Write the failing test** `seed.spec.ts`, which runs `initial_data_seed` against the test container, then asserts:

```ts
expect(regions).toEqual([expect.objectContaining({ name: "India", currency_code: "inr" })])
expect(categories.map((c) => c.name)).toEqual([
  "Grocery", "Beauty", "Baby Care", "Toys", "Footwear", "Home", "Electronics", "Fashion", "Laundry",
]) // ordered by rank
expect(inrPreference.is_tax_inclusive).toBe(true)
expect(products).toHaveLength(0)
```

- [ ] **Step 3:** Run `cd apps/backend && pnpm test:integration:http -- seed`. Expect FAIL: region is `Europe`.
- [ ] **Step 4:** Change the seed: India only, `inr` only, tax-inclusive price preference for `inr`, the nine categories with `rank` 0 to 8, no demo products, no shipping options (step 3 adds delivery). Set `return_window_days: 7`. Set both currency lists to `["inr"]`.
- [ ] **Step 5:** Hide the cart, checkout and login links, and return 404 for those pages, while `NEXT_PUBLIC_ORDERING_ENABLED` is not `true`. Set the default region to `in`.
- [ ] **Step 6:** Run the test again; expect PASS. Run `pnpm build` and `pnpm lint`; expect exit 0.
- [ ] **Step 7:** Add `ci.yml`: on pull request and push to `main`, with PostgreSQL 16 and Redis services, run install, lint, unit, module and HTTP tests, and build. Write the README's setup steps from the commands that worked.
- [ ] **Step 8:** Commit: `feat: start the shop from the Medusa starter with Indian settings`

### Task 2: Retail details on products

**Files:**
- Create: `modules/retail/{index.ts,service.ts,models/retail-product.ts,models/retail-variant.ts,models/banner.ts}`, its generated migration, `links/product-retail.ts`, `links/variant-retail.ts`, `workflows/set-retail-details.ts`
- Modify: `medusa-config.ts`
- Test: `modules/retail/__tests__/service.spec.ts`, `integration-tests/http/retail-details.spec.ts`

**Interfaces:**
- Produces: `RETAIL_MODULE = "retail"`, and these models:

| Model | Fields |
|---|---|
| `retail_product` | `product_id` unique, `brand?`, `hsn_code?`, `gst_rate` number default 0, `is_loose` default false, `price_per_kg?`, `mrp_per_kg?` |
| `retail_variant` | `variant_id` unique, `mrp?`, `grams?` |
| `banner` | `image_url`, `alt`, `link?`, `position` default 0, `is_active` default true |

```ts
type RetailDetailsInput = {
  product_id: string
  brand?: string | null
  hsn_code?: string | null
  gst_rate?: number
  variants?: { variant_id: string; mrp: number | null }[]
}
setRetailDetailsWorkflow(container).run({ input: RetailDetailsInput })
// upserts rows and links, then emits "retail.product.changed" with { id: product_id }
```

- [ ] **Step 1: Write failing tests**
  - `saves and updates one row per product`: calling twice with brands `"A"` then `"B"` leaves one row with brand `"B"`.
  - `rejects an MRP below the price`: price 90, MRP 80 throws `INVALID_DATA` with `MRP must be at least the selling price`.
  - `rejects an unknown GST rate`: only `0, 0.25, 3, 5, 12, 18, 28, 40` are accepted. The list is one exported constant, `GST_RATES`, because rates change by law; the owner's accountant confirms it.
  - `is readable from the store API`: `GET /store/products?fields=*retail_product,*variants.retail_variant` returns the brand and MRP.
- [ ] **Step 2:** Run both suites; expect FAIL: module not found.
- [ ] **Step 3:** Implement the module, links and workflow, with a compensation step that restores the previous rows. Generate the migration with `pnpm exec medusa db:generate retail`.
- [ ] **Step 4:** Run both suites; expect PASS.
- [ ] **Step 5:** Commit: `feat: store MRP, brand, HSN and GST rate for products`

### Task 3: Loose items by weight

**Files:**
- Create: `lib/loose-pricing.ts`, `workflows/set-loose-product.ts`
- Test: `lib/__tests__/loose-pricing.unit.spec.ts`, `integration-tests/http/loose-products.spec.ts`

**Interfaces:**
- Consumes: Task 2's module and event.
- Produces:

```ts
priceForWeight(pricePerKg: number, grams: number): number  // rupees, rounded to the nearest paisa
weightLabel(grams: number): string
type LooseProductInput = {
  product_id: string
  base_sku: string
  price_per_kg: number
  mrp_per_kg?: number | null
  weights_g: number[]
  stock_g?: number          // omitted: leave stock as it is
}
setLooseProductWorkflow(container).run({ input: LooseProductInput })
```

- [ ] **Step 1: Write failing unit tests**

```ts
expect(priceForWeight(48, 250)).toBe(12)
expect(priceForWeight(33.33, 250)).toBe(8.33)
expect(weightLabel(250)).toBe("250 g")
expect(weightLabel(1000)).toBe("1 kg")
expect(weightLabel(1500)).toBe("1.5 kg")
expect(() => priceForWeight(48, 0)).toThrow("Weight must be a whole number of grams above 0")
```

- [ ] **Step 2: Write failing integration tests**
  - `creates one variant per weight on one stock figure`: weights `[250, 500, 1000]` with base SKU `TOM` give SKUs `TOM-250G`, `TOM-500G`, `TOM-1000G`, all on inventory item `TOM` with `required_quantity` 250, 500 and 1000.
  - `shares the last stock` (Review Focus 4): with `stock_g: 300`, the store API gives `inventory_quantity` 1 for 250 g and 0 for 500 g.
  - `reprices every weight`: changing `price_per_kg` from 40 to 60 makes 500 g cost 30, with variant IDs unchanged.
  - `removes a dropped weight`: re-running with `[500]` leaves one variant and the same stock.
- [ ] **Step 3:** Run both suites; expect FAIL.
- [ ] **Step 4:** Implement. The option is named `Weight`. The workflow sets `is_loose`, the per-kg prices, and each variant's `grams` and `mrp`.
- [ ] **Step 5:** Run both suites; expect PASS. Commit: `feat: sell loose items by weight from one stock figure`

### Task 4: Read the product spreadsheet

**Files:**
- Create: `lib/catalog-csv.ts`, `docs/catalog-template.csv`
- Test: `lib/__tests__/catalog-csv.unit.spec.ts`

**Interfaces:**
- Produces:

```ts
type CatalogRowError = { row: number; column: string; message: string }  // row 2 is the first data row
type CatalogProduct = {
  code: string; name: string; department: string; publish: boolean
  brand?: string; description?: string; image_url?: string; hsn_code?: string; gst_rate?: number
  loose?: { sku: string; price_per_kg: number; mrp_per_kg?: number; weights_g: number[]; stock_g?: number }
  variants?: { sku: string; barcode?: string; size?: string; color?: string; price: number; mrp?: number; stock?: number }[]
}
parseCatalogCsv(text: string): { products: CatalogProduct[]; errors: CatalogRowError[] }
```

**Columns:** `product_code, name, department, brand, description, size, color, sku, barcode, price, mrp, stock, safety_buffer, loose_weights_g, hsn_code, gst_rate, image_url, publish`

**Rules:**
- Required: `product_code`, `name`, `department`, `sku`, `price`.
- Rows sharing a `product_code` are one product with several variants, and must agree on name and department.
- `loose_weights_g`, such as `250|500|1000`, makes the row loose: `price` and `mrp` are then per kg, and `stock` and `safety_buffer` are in kg.
- Stock kept is `max(0, stock - safety_buffer)`. A blank optional cell means "leave as it is".
- `publish` is `yes` or `no`; blank means `no` for a new product and no change for an existing one.

- [ ] **Step 1: Write failing tests**
  - `reads an Excel file` (Review Focus 1): a leading `\uFEFF`, Windows line endings, `"Rice, Basmati"` and `टमाटर` parse exactly.
  - `groups sizes and colours into one product`: two rows, one product, two variants.
  - `converts loose stock to grams`: stock `12.5`, buffer `0.5` gives `stock_g: 12000`.
  - `reports every problem`: unknown department, `price` `abc`, MRP below price, a repeated SKU and a missing name give five errors with the right row and column.
  - `rejects a missing column`: one error on row 1 naming it.
- [ ] **Step 2:** Run `pnpm test:unit`; expect FAIL.
- [ ] **Step 3:** Implement with `papaparse` for CSV reading. Add the template: header plus one packed, one sized and one loose example.
- [ ] **Step 4:** Run; expect PASS. Commit: `feat: read and check the product spreadsheet`

### Task 5: Import the spreadsheet

**Files:**
- Create: `workflows/import-catalog.ts`, `api/admin/catalog-import/route.ts`
- Modify: `api/middlewares.ts` (body limit `10mb` for this route)
- Test: `integration-tests/http/catalog-import.spec.ts`

**Interfaces:**
- Consumes: `parseCatalogCsv`, `setRetailDetailsWorkflow`, `setLooseProductWorkflow`.
- Produces: `POST /admin/catalog-import` with `{ csv: string, dry_run: boolean }`. Returns 200 `{ created: number, updated: number }`, or 422 `{ errors: CatalogRowError[] }`. `product_code` is stored as the product's `external_id`; variants match by SKU.

- [ ] **Step 1: Write failing tests**
  - `imports packed, sized and loose products`: the template gives `{ created: 3, updated: 0 }`, with correct prices, MRP and stock.
  - `can be repeated safely` (Review Focus 3): the second run gives `{ created: 0, updated: 3 }` and the same product and variant counts.
  - `changes nothing if any row is wrong` (Review Focus 2): one bad row in three gives 422 and zero products.
  - `dry run changes nothing`: returns the counts, creates nothing.
  - `keeps staff edits`: a description edited by staff survives an import whose description cell is blank.
  - `leaves missing products alone`: products absent from the file are untouched.
  - `needs a staff login`: without one, 401.
- [ ] **Step 2:** Run; expect FAIL with 404.
- [ ] **Step 3:** Implement. Validate the whole file, including clashes with SKUs belonging to other products, before writing. Write in batches of 50 products inside one workflow, so a failure rolls back every batch.
- [ ] **Step 4:** Run; expect PASS. Commit: `feat: import products from a spreadsheet`

### Task 6: Staff pages

**Files:**
- Create: `admin/widgets/product-retail.tsx`, `admin/routes/catalog-import/page.tsx`, `admin/routes/banners/page.tsx`, `api/admin/products/[id]/retail/route.ts`, `api/admin/products/[id]/loose/route.ts`, `api/admin/banners/route.ts`, `api/admin/banners/[id]/route.ts`, `api/store/banners/route.ts`
- Test: `integration-tests/http/staff-catalogue.spec.ts`

**Interfaces:**
- Produces:
  - `GET` and `POST /admin/products/:id/retail`, body `RetailDetailsInput` without `product_id`
  - `POST /admin/products/:id/loose`, body `LooseProductInput` without `product_id`
  - `GET` and `POST /admin/banners`, `POST` and `DELETE /admin/banners/:id`
  - `GET /store/banners` returns `{ banners: { id, image_url, alt, link }[] }`, active only, by `position`

- [ ] **Step 1: Write failing tests:** each route saves and returns its data; a stopped banner disappears from the store route; a banner without `alt` gets 400; a banner `link` must start with `/` or `https://`; every admin route gives 401 without a login.
- [ ] **Step 2:** Run; expect FAIL with 404.
- [ ] **Step 3:** Implement the routes with Zod body validation, then the pages with `@medusajs/ui`:
  - Product page panel: brand, HSN, GST rate and MRP per variant; for loose items, price per kg, weights and stock in kg.
  - Import page: download template, choose file, **Check file** (dry run) with errors in a table, then **Import**, enabled only after a clean check.
  - Banners page: add with image upload, reorder, switch on or off, delete with confirmation.
- [ ] **Step 4:** Run; expect PASS. Open each page in a browser, complete its main action, and keep a screenshot.
- [ ] **Step 5:** Commit: `feat: add staff pages for retail details, import and banners`

### Task 7: Search and filters

**Files:**
- Create: `search/helpers/retail.ts`, `jobs/refresh-search.ts`
- Modify: `search/product.ts`; storefront `lib/search-client.ts`, `modules/store/components/store-refinements/*`
- Test: `integration-tests/http/search.spec.ts`

**Interfaces:**
- Consumes: event `retail.product.changed`.
- Produces: index fields `brand` (searchable weight 2, filterable, facetable), `in_stock` (boolean, filterable, facetable), `mrp_inr` (cheapest variant's MRP), `price_per_kg_inr`.

- [ ] **Step 1: Write failing tests:** `finds by name with a typo` (`tomatoo` finds `Tomato`); `finds by brand`; `filters by brand, price range, size and in stock`; `hides unpublished products`; `shows a new sale price after the refresh job runs`; `marks a product out of stock only when every variant is out`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Add the fields and the event. Medusa sends no event when a price list or stock level changes, so `refresh-search` runs every 15 minutes and re-sends every product in batches of 200. Product pages always read live price and stock.
- [ ] **Step 4:** Add brand and in-stock filters to the storefront list. Run the tests; expect PASS.
- [ ] **Step 5:** Commit: `feat: search and filter by brand, price, size and stock`

### Task 8: Customer pages

**Files:**
- Create: storefront `modules/home/components/{banner-slider,department-row}/index.tsx`, `modules/products/components/{price-block,weight-note}/index.tsx`, `lib/data/banners.ts`, `playwright.config.ts`, `e2e/catalogue.spec.ts`
- Modify: home page, `modules/layout` nav, footer and side menu, product preview, product price, store hits, tailwind theme, page titles
- Test: `e2e/catalogue.spec.ts`, at 390 × 844 and 1280 × 800

**Interfaces:**
- Consumes: `/store/banners`, `retail_product`, `retail_variant` and Task 7's index fields.
- Produces: `PriceBlock({ price, mrp, pricePerKg }: { price: number; mrp?: number | null; pricePerKg?: number | null })`, the only component that renders a price.

- [ ] **Step 1: Write failing tests** against a backend loaded with the template file:
  - `home shows departments, banner and product rows`: nine department links in order.
  - `price block`: price 90 and MRP 100 show `₹90`, a struck-through `MRP ₹100` and `₹10 off`; with equal MRP there is no saving.
  - `loose item`: choosing `500 g` changes the price and shows `₹48 per kg`.
  - `out of stock`: still listed, labelled `Out of stock`, with its button disabled.
  - `awkward products` (Review Focus 5): no photo shows a placeholder; a 120-character name is cut to two lines; the page has no sideways scroll at 390 px.
  - `search`: typing `tomato` and pressing Enter lists Tomato; an unknown word shows `No products found`.
  - `accessibility`: `@axe-core/playwright` reports no serious or critical WCAG 2.1 AA problems on home, list and product pages.
- [ ] **Step 2:** Run `pnpm exec playwright test --trace off`; expect FAIL.
- [ ] **Step 3:** Build the pages from the spec's home sketch: white background, dark green accents, rounded cards, two product columns on phones. The banner slides only on touch or button, never by itself. Product rows come from Medusa collections, so staff choose them. Remove every Medusa name and link. Use a text logo until the shop supplies its file.
- [ ] **Step 4:** Run; expect PASS. Run Lighthouse's mobile preset on the production build; expect home page largest contentful paint of 2.5 s or less. Record the figure in the README.
- [ ] **Step 5:** Commit: `feat: add the shop's home, list and product pages`

---

## Done when

- All suites, lint and build pass locally and in CI.
- A staff member can import the template, add a photo and publish; the product then appears in the shop and in search.
- Screenshots of the home, list, product and staff pages have been shown to the owner.

## Not included

Hosting is not chosen, so step 1 runs locally and in CI only. The owner sees it through screenshots until hosting is agreed.
