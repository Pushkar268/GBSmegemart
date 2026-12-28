import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import seed from "../../src/migration-scripts/initial-data-seed"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("first-run shop settings", () => {
      it("sets up an Indian shop with nine departments and no products", async () => {
        const container = getContainer()
        await seed({ container })
        const query = container.resolve(ContainerRegistrationKeys.QUERY)

        const { data: regions } = await query.graph({
          entity: "region",
          fields: ["name", "currency_code", "countries.iso_2", "metadata"],
        })
        expect(regions).toEqual([
          expect.objectContaining({ name: "India", currency_code: "inr" }),
        ])
        expect(regions[0].countries!.map((c: any) => c.iso_2)).toEqual(["in"])
        expect(regions[0].metadata).toMatchObject({ return_window_days: 7 })

        const { data: categories } = await query.graph({
          entity: "product_category",
          fields: ["name", "rank", "is_active"],
        })
        const ordered = [...categories].sort((a, b) => a.rank! - b.rank!)
        expect(ordered.map((c) => c.name)).toEqual([
          "Grocery", "Beauty", "Baby Care", "Toys", "Footwear",
          "Home", "Electronics", "Fashion", "Laundry",
        ])
        expect(ordered.every((c) => c.is_active)).toBe(true)

        const [preference] = await container
          .resolve(Modules.PRICING)
          .listPricePreferences({ attribute: "currency_code", value: "inr" })
        expect(preference.is_tax_inclusive).toBe(true)

        const { data: channels } = await query.graph({
          entity: "sales_channel",
          fields: ["name"],
        })
        expect(channels.map((c) => c.name)).toContain("GBS Mega Mart Online")
        const { data: locations } = await query.graph({
          entity: "stock_location",
          fields: ["name"],
        })
        expect(locations.map((l) => l.name)).toEqual(["GBS Mega Mart"])

        const { data: products } = await query.graph({
          entity: "product",
          fields: ["id"],
        })
        expect(products).toHaveLength(0)
      })
    })
  },
})
