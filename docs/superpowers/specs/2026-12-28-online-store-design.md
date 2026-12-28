# Online Store: Design

**Status:** Ready for owner approval. Nothing is built. The counter connection is provisional until its database details arrive.

Items marked **(owner)** were stated by the shop owner. Everything else is a proposal they can change.

## Intent

The owner wants a new online store to replace gbsmegamart.com, their own current site **(owner)**, for their own shop, which makes its own deliveries **(owner)**.

Only the top of the current home page has been seen, with its images not loaded. Its product, checkout and account pages have not. Those parts of this design are proposals, not observations. Its name, logo, text and photos may be reused where the shop holds the rights to them.

## Goals

- A customer in a served PIN code can find products, order, pay and follow the order from a phone.
- Staff can run products, stock, offers, orders and deliveries without a developer.
- An accepted order holds stock: two customers cannot both buy the last unit online.
- The store can later connect to the owner's separate warehouse management system (WMS) without rewriting the store.

## Non-goals for the first version

Mobile app, loyalty points, multiple sellers, multiple shops, courier shipping, live map tracking, store pickup, languages other than English, and the WMS connection.

## Anti-goals

- Showing one price and charging another.
- Taking payment for an order that cannot be delivered, without a prompt refund.
- WMS code depending on the store, or the reverse.

## Constraints

- This is not part of the WMS. It lives in this repository **(owner)** and does not alter the WMS's own technology decisions.
- This repository is public. Customer data, supplier prices, passwords and keys must never be committed.
- Prices shown are in INR and include GST. If the counter stores prices before tax, the connection converts them. All times are Asia/Kolkata.
- The owner needs a payment provider account, an SMS sender (Indian SMS rules require sender and template registration), a domain, and product data with photos.

## Approaches

| | Trade-off |
|---|---|
| **A. Custom storefront on an open-source engine (Medusa). Chosen (owner)** | Own look, no platform subscription, open to a later WMS connection. Needs hosting and upkeep. |
| B. Shopify | Quickest to open and least upkeep. Monthly fee; PIN codes, slots and delivery list would probably need paid apps. |
| C. From scratch | Total control. Slowest and riskiest; rebuilds the cart, order and payment logic A provides. |

## Engine facts checked on 2026-12-28

- `@medusajs/medusa` 2.25.6 is MIT licensed, and needs Node 22.22 or later and PostgreSQL.
- Role-based permissions, single sign-on and audit logs are Enterprise features that need a paid agreement (`ENTERPRISE-LICENSE.md`). This design does not use them.
- **Consequence:** everyone with a staff-area login has full access. Delivery people therefore never get one; they use a separate login. If the owner needs limited staff accounts, that is a paid licence or extra custom work.
- Community Razorpay plugins exist but are not made by Medusa. `medusa-plugin-razorpay-v2` 0.3.0 (MIT) requires Medusa 2.23 or later. It has not been tested.

## Parts

1. **Storefront:** Next.js and TypeScript, mobile first. Holds no price, stock or delivery rules.
2. **Shop engine:** Medusa with PostgreSQL. Owns products, carts, orders, payments and stock.
3. **Local delivery module:** our addition inside the engine, covering areas, slots, delivery people and delivery status.
4. **Staff area:** Medusa's admin dashboard, extended with delivery pages.
5. **Delivery page:** a small phone web page for delivery people.
6. **Providers:** payment, SMS and image storage each sit behind the engine's provider interface so they can be replaced.

## Customer experience

**Home**

```
[menu]  LOGO  [ Search products...        ]  [cart 2]
Deliver to: 560001 (change)
(Grocery) (Beauty) (Baby) (Toys) (Footwear) (Home) ...
[            sliding offer banner            ]
Daily Needs                              View all
[ -Rs 10 photo ] [ -Rs 8 photo ] [ -Rs 5 photo ]
  Name, size       Name, size      Name, size
  Rs 90  MRP 100   Rs 42  MRP 50   Rs 60  MRP 65
  [ Add ]          [ Add ]         [ Add ]
```

- **Departments:** starts with the nine on the current site: Grocery, Beauty, Baby Care, Toys, Footwear, Home, Electronics, Fashion, Laundry. Staff can edit them.
- **Browse and search:** filter by brand, price, size and in stock. Out-of-stock items stay visible but cannot be added.
- **Product:** photos, pack size, or size and colour, MRP, selling price, saving, availability, description.
- **Wishlist:** for signed-in customers.
- **Browsing** needs no login. **Ordering** needs a mobile number confirmed by a one-time code, which also creates the account.
- **Checkout:** address, slot, payment, review. An unserved PIN code is flagged when entered and blocks checkout.
- **Account:** orders and status, reorder, saved addresses, cancel, request a return.

## Loose items sold by weight

The shop sells loose items by weight **(owner)**. Proposal:

- Staff mark a product as loose and choose its weights, such as 250 g, 500 g, 1 kg and 2 kg. Customers pick a weight and a quantity; they cannot type a weight.
- Each weight has a fixed price, worked out from the price per kg. The price per kg is also shown.
- Staff pack at least the weight ordered. Slightly over is free to the customer, so **the price never changes after ordering**.
- If staff cannot reach the ordered weight, rule 7 applies: the customer is called, the line is reduced to a smaller listed weight or removed, and any difference is refunded.
- All weights of one product draw on a single stock figure held in grams.
- Loose items cannot be returned unless damaged, spoiled or wrong, reported within 24 hours of delivery.

## Order lifecycle

```
Placed -> Packed -> Out for delivery -> Delivered
   \         \              \-> Delivery failed -> Out for delivery | Cancelled
    \-> Cancelled -> (refund if paid online)
Delivered -> Return requested -> Returned and refunded | Return declined
```

Rules:

1. Price, stock, PIN code, minimum order and slot space are rechecked on the server when the order is placed. If a price changed, the customer sees the new total and must confirm again.
2. Placing an order reserves stock. Cancelling before dispatch releases it. Cancelled after dispatch, stock returns only when staff confirm the goods are back.
3. A slot has a maximum number of orders and a cut-off time. The last place cannot be taken twice, even by simultaneous orders.
4. Online orders are placed only after the payment provider confirms payment to our server, never on the browser's word. Repeated confirmations have no extra effect.
5. If payment succeeds but the order cannot be placed, it is refunded automatically and flagged to staff.
6. Customers can cancel until Packed. After that, only staff can.
7. If an item is missing at packing, staff call the customer, remove it, and the total falls. The difference is refunded if already paid. No automatic substitutions.
8. Every status change records who, when and, for cancellations, why. The delivery module stores this itself, because the engine's audit log is a paid feature.
9. Returns: within 7 days of delivery and unused. Food, beauty and baby products only when damaged or wrong. Staff approve each return, and collect it on a delivery run.

## Delivery

- Staff set PIN codes, weekly slots, slot limits, cut-offs, delivery fee, free-delivery threshold, minimum order and maximum cash-on-delivery amount.
- Staff assign packed orders to a delivery person.
- Delivery people sign in with a mobile number and one-time code. They see only their own assigned orders: address, call button, items and cash due.
- They mark delivered, with cash collected, or failed, with a reason. Staff see cash due per person per day.

## Payments, tax and messages

- Cash on delivery, plus UPI and cards through Razorpay. The builder tests the community plugin first and writes a small provider if it falls short. Card details never touch our servers.
- Each delivered order has a downloadable GST invoice with the shop's GSTIN and the product's HSN code and rate. The owner's accountant must approve the format before launch.
- SMS: login code, order placed, out for delivery, delivered, cancelled or refunded.

## Stock

The counter uses a custom application the shop developed itself **(owner)**. Its code is not on GitHub, and the owner will share the database details later **(owner)**. Until then this section is provisional, and step 2 of the build order cannot be planned in detail. Proposal:

- The counter software is the main record of shop stock. Connecting to it is part of the first version.
- It also owns the normal price and MRP. Online-only offers, photos, descriptions and loose weights are managed in the store's staff area.
- Until the connection exists, products, prices and stock load by CSV, so other work is not held up.
- Stock levels flow from it to the store. How online orders flow back is decided once the details are known.
- If the store reads the counter database directly, it uses a read-only login limited to the tables it needs. It never writes stock directly: changes go through the counter application, so its own rules and records stay correct.
- The connection is a separate adapter, so changing the counter software does not change the store.
- A safety buffer per product covers the delay between updates. The hold on online orders does not stop a counter sale of the same item in that gap, so rule 7 covers what happens then.
- If updates stop arriving, staff are alerted, and CSV import is the fallback.

Future WMS connection: the store sends orders and receives stock levels through an adapter and the WMS's canonical models (`docs/architecture/integration-contracts.md` in that repository). The store needs stock held at order acceptance, which bears on the WMS's still-open decision 0005 on reservation versus allocation.

## Replacing the current site

- The current site stays live until the new one passes its launch checks.
- The new store must be able to launch without any code, export or account from the current site. Anything recovered from it is a bonus.
- Products and prices load from the counter application. Descriptions and photos are added by staff, or reused where available.
- Customers create an account with their mobile number when they first order. If a customer list is available, it is imported only after checking what customers agreed to.
- Orders still open at the switch are finished before or alongside it. Order history moves only if it can be exported.
- The owner controls the gbsmegamart.com domain **(owner)**. At the switch it points to the new store, and old page addresses redirect to the matching new pages.
- The new store can be undone to its own previous version. It does not rely on the old site as a fallback.
- Domain, hosting, payment, SMS and code accounts are all held in the business's name, with at least two trusted people able to sign in.

## Security and reliability

- Login codes expire in 5 minutes, allow 5 attempts, and are rate limited by number and address.
- Customers can read only their own orders and addresses; delivery people only assigned orders. Enforced on the server.
- Secrets live in environment configuration, never in code.
- Daily database backups with a tested restore, error alerts and a health check.
- If SMS fails after an order is placed, the order stands and the message is retried.

## Quality bar

- Home page main content visible within 2.5 seconds on a mid-range phone over 4G. Images are resized and compressed automatically.
- Usable by keyboard and screen reader (WCAG 2.1 AA).
- Automated tests cover: last unit bought twice at once, last slot place taken twice at once, repeated payment confirmation, payment without an order, price change at checkout, unserved PIN code, two weights of one loose item competing for the last stock, one customer or delivery person reading another's order, and the full order flow for both payment types.

## Build order

1. Catalogue with loose items, search, staff product management and CSV import
2. Connection to the counter software (moves later if its details are not ready; steps 3 to 5 do not wait for it)
3. Cart, login, delivery areas and slots, cash-on-delivery orders
4. Delivery page and order tracking
5. Online payment, refunds, returns, invoices
6. Launch checks: speed, backups, monitoring, real product data, then the switch from the current site

The shop could open with cash on delivery after step 4, provided invoices are brought forward from step 5 and the counter connection and launch checks are done.

## Still needed from the owner

Counter database, to be shared later: type and version, where it runs, whether it can be reached from the internet, and the structure of the product, price, stock and sales tables, including whether prices include tax and how weighed stock is stored. No passwords or customer records.

## Left to the builder

Visual design within the existing brand, hosting provider, SMS provider, search implementation, exact data model, and folder layout.
