import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createPriceListsWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import refreshSearch from "../../src/jobs/refresh-search"
import { CATALOG_COLUMNS } from "../../src/lib/catalog-csv"
import { setRetailDetailsWorkflow } from "../../src/workflows/set-retail-details"
import { setUpShop, staffHeaders } from "../helpers"

jest.setTimeout(120 * 1000)

const cell = (row: Record<string, unknown>) =>
  CATALOG_COLUMNS.map((column) => row[column] ?? "").join(",")

const FILE = [
  CATALOG_COLUMNS.join(","),
  ...[
    { product_code: "TOM", name: "Tomato", department: "Grocery", sku: "TOM", price: 40, mrp: 50, stock: 5, loose_weights_g: "250|500", publish: "yes" },
    { product_code: "SOAP", name: "Bath Soap", department: "Beauty", brand: "Acme", sku: "SOAP", price: 90, mrp: 100, stock: 3, publish: "yes" },
    { product_code: "KUR", name: "Cotton Kurta", department: "Fashion", brand: "Weave", sku: "KUR-S", size: "S", price: 499, mrp: 700, stock: 0, publish: "yes" },
    { product_code: "KUR", name: "Cotton Kurta", department: "Fashion", brand: "Weave", sku: "KUR-M", size: "M", price: 450, mrp: 650, stock: 2, publish: "yes" },
    { product_code: "HID", name: "Hidden Tomato", department: "Grocery", sku: "HID", price: 10, stock: 9, publish: "no" },
  ].map(cell),
].join("\n")

medusaIntegrationTestRunner({
  testSuite: ({ getContainer, api }) => {
    describe("search", () => {
      let shop: Awaited<ReturnType<typeof setUpShop>>

      const find = async (filters: Record<string, unknown>) => {
        const { data } = await api.post(
          "/store/search",
          {
            entity: "product",
            filters,
            // The same options the storefront's search client sends.
            search_options: { match_strategy: "last", typo_tolerance: true },
          },
          shop.storeHeaders
        )
        return data.results[0].hits as any[]
      }
      const titles = async (filters: Record<string, unknown>) =>
        (await find(filters)).map((hit) => (hit.document ?? hit).title).sort()

      /** The index catches up in the background, shortly after a save. */
      const eventually = async (check: () => Promise<void>) => {
        for (let attempt = 0; ; attempt++) {
          try {
            return await check()
          } catch (error) {
            if (attempt >= 30) {
              throw error
            }
            await new Promise((resolve) => setTimeout(resolve, 100))
          }
        }
      }
      const variant = async (sku: string) => {
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "product_variant",
            fields: ["id", "product_id", "inventory_items.inventory_item_id"],
            filters: { sku },
          })
        return data[0] as any
      }

      beforeEach(async () => {
        shop = await setUpShop(getContainer())
        // The runner empties the database between tests, index included. Do what
        // `medusa db:migrate` and the first start do for a real one.
        const search = getContainer().resolve(Modules.SEARCH)
        await search.executeIndexMigrationPlan(await search.createIndexMigrationPlan())
        await search.reindex({ index: "product" })
        const staff = await staffHeaders(getContainer())
        await api.post("/admin/catalog-import", { csv: FILE, dry_run: false }, staff)
        await eventually(async () => {
          expect(await titles({})).toEqual(["Bath Soap", "Cotton Kurta", "Tomato"])
          expect(await titles({ brand: "Acme" })).toEqual(["Bath Soap"])
          expect(await titles({ price_per_kg_inr: 40 })).toEqual(["Tomato"])
        })
      })

      it("finds by name with a typo", async () => {
        expect(await titles({ q: "tomatoo" })).toEqual(["Tomato"])
      })

      it("finds by brand", async () => {
        expect(await titles({ q: "acme" })).toEqual(["Bath Soap"])
      })

      it("filters by brand, price range, size and in stock", async () => {
        expect(await titles({ brand: ["Weave", "Acme"] })).toEqual(["Bath Soap", "Cotton Kurta"])
        expect(await titles({ min_price_inr: { $gte: 50, $lte: 100 } })).toEqual(["Bath Soap"])
        expect(await titles({ option_values: "Size:M" })).toEqual(["Cotton Kurta"])
        expect(await titles({ in_stock: true })).toEqual(["Bath Soap", "Cotton Kurta", "Tomato"])
      })

      it("carries the MRP of the cheapest variant", async () => {
        const [kurta] = await find({ q: "kurta" })
        expect(kurta.document ?? kurta).toMatchObject({ min_price_inr: 450, mrp_inr: 650 })
        const [tomato] = await find({ q: "tomato" })
        expect(tomato.document ?? tomato).toMatchObject({
          min_price_inr: 10, mrp_inr: 12.5, price_per_kg_inr: 40,
        })
      })

      it("hides unpublished products", async () => {
        expect(await titles({ q: "hidden" })).toEqual([])
        const { product_id } = await variant("SOAP")
        await updateProductsWorkflow(getContainer()).run({
          input: { products: [{ id: product_id, status: "draft" }] },
        })
        await eventually(async () => expect(await titles({ q: "soap" })).toEqual([]))
      })

      it("notices a changed brand by itself", async () => {
        const { product_id } = await variant("SOAP")
        await setRetailDetailsWorkflow(getContainer()).run({
          input: { product_id, brand: "Sandal" },
        })
        await eventually(async () =>
          expect(await titles({ brand: "Sandal" })).toEqual(["Bath Soap"])
        )
      })

      it("shows a new sale price after the refresh job runs", async () => {
        const { id } = await variant("SOAP")
        await createPriceListsWorkflow(getContainer()).run({
          input: {
            price_lists_data: [
              {
                title: "Sale",
                description: "Sale",
                type: "sale",
                status: "active",
                prices: [{ variant_id: id, amount: 70, currency_code: "inr" }],
              } as any,
            ],
          },
        })
        await refreshSearch(getContainer())
        const [soap] = await find({ q: "soap" })
        expect(soap.document ?? soap).toMatchObject({
          min_price_inr: 70, original_price_inr: 90, on_sale_inr: true,
        })
      })

      it("marks a product out of stock only when every variant is out", async () => {
        expect(await titles({ in_stock: true })).toContain("Cotton Kurta")
        const { inventory_items } = await variant("KUR-M")
        const [level] = await getContainer()
          .resolve(Modules.INVENTORY)
          .listInventoryLevels({ inventory_item_id: inventory_items[0].inventory_item_id })
        await updateInventoryLevelsWorkflow(getContainer()).run({
          input: {
            updates: [
              {
                inventory_item_id: level.inventory_item_id,
                location_id: level.location_id,
                stocked_quantity: 0,
              },
            ],
          },
        })
        await refreshSearch(getContainer())
        expect(await titles({ in_stock: true })).toEqual(["Bath Soap", "Tomato"])
        expect(await titles({ in_stock: false })).toEqual(["Cotton Kurta"])
      })
    })
  },
})
