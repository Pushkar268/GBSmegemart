import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  LooseProductInput,
  setLooseProductWorkflow,
} from "../../src/workflows/set-loose-product"
import { createTestProduct, setUpShop } from "../helpers"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ getContainer, api }) => {
    describe("loose products", () => {
      let shop: Awaited<ReturnType<typeof setUpShop>>
      let productId: string

      beforeEach(async () => {
        shop = await setUpShop(getContainer())
        // Starts as an ordinary product, so every test also covers switching it to loose.
        productId = (
          await createTestProduct(getContainer(), {
            title: "Tomato",
            price: 40,
            salesChannelId: shop.salesChannelId,
          })
        ).productId
      })

      const save = (input: Partial<LooseProductInput> = {}) =>
        setLooseProductWorkflow(getContainer()).run({
          input: {
            product_id: productId,
            base_sku: "TOM",
            price_per_kg: 40,
            weights_g: [250, 500, 1000],
            ...input,
          },
        })

      const variants = async (): Promise<any[]> => {
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "product",
            fields: [
              "retail_product.*",
              "options.title",
              "options.values.value",
              "variants.id",
              "variants.sku",
              "variants.title",
              "variants.prices.amount",
              "variants.retail_variant.*",
              "variants.inventory_items.required_quantity",
              "variants.inventory_items.inventory.id",
              "variants.inventory_items.inventory.sku",
              "variants.inventory_items.inventory.location_levels.stocked_quantity",
            ],
            filters: { id: productId },
          })
        product = data[0]
        return [...product.variants].sort(
          (a, b) => a.retail_variant.grams - b.retail_variant.grams
        )
      }
      let product: any
      const stockOf = (variant: any) => variant.inventory_items[0].inventory

      it("creates one variant per weight on one stock figure", async () => {
        await save({ mrp_per_kg: 50, stock_g: 5000 })
        const found = await variants()
        expect(found.map((v) => v.sku)).toEqual(["TOM-250G", "TOM-500G", "TOM-1000G"])
        expect(found.map((v) => v.title)).toEqual(["250 g", "500 g", "1 kg"])
        expect(found.map((v) => v.inventory_items[0].required_quantity)).toEqual([250, 500, 1000])
        expect(new Set(found.map((v) => stockOf(v).id)).size).toBe(1)
        expect(stockOf(found[0]).sku).toBe("TOM")
        expect(stockOf(found[0]).location_levels[0].stocked_quantity).toBe(5000)
        expect(found.map((v) => v.prices[0].amount)).toEqual([10, 20, 40])
        expect(found.map((v) => v.retail_variant.mrp)).toEqual([12.5, 25, 50])
        expect(product.retail_product).toMatchObject({
          is_loose: true,
          price_per_kg: 40,
          mrp_per_kg: 50,
        })
        expect(product.options.map((o: any) => o.title)).toEqual(["Weight"])
      })

      it("shares the last stock", async () => {
        await save({ stock_g: 300 })
        const { data } = await api.get(
          `/store/products/${productId}?fields=*variants,+variants.inventory_quantity`,
          shop.storeHeaders
        )
        const left = Object.fromEntries(
          data.product.variants.map((v: any) => [v.sku, v.inventory_quantity])
        )
        expect(left).toEqual({ "TOM-250G": 1, "TOM-500G": 0, "TOM-1000G": 0 })
      })

      it("reprices every weight", async () => {
        await save({ stock_g: 2000 })
        const before = await variants()
        await save({ price_per_kg: 60 })
        const after = await variants()
        expect(after.map((v) => v.id)).toEqual(before.map((v) => v.id))
        expect(after.map((v) => v.prices.map((p: any) => p.amount))).toEqual([[15], [30], [60]])
        // Stock left out of the input stays as it was.
        expect(stockOf(after[0]).location_levels[0].stocked_quantity).toBe(2000)
      })

      it("removes a dropped weight", async () => {
        await save({ stock_g: 2000 })
        const [, half] = await variants()
        await save({ weights_g: [500] })
        const after = await variants()
        expect(after.map((v) => v.id)).toEqual([half.id])
        expect(stockOf(after[0]).location_levels[0].stocked_quantity).toBe(2000)
        expect(product.options[0].values.map((v: any) => v.value)).toEqual(["500 g"])
      })

      it("adds a weight, and replaces them all without losing stock", async () => {
        await save({ stock_g: 2000 })
        await save({ weights_g: [100, 2000] })
        const after = await variants()
        expect(after.map((v) => v.sku)).toEqual(["TOM-100G", "TOM-2000G"])
        expect(stockOf(after[0]).location_levels[0].stocked_quantity).toBe(2000)
      })

      it.each([
        ["no weights", { weights_g: [] }, /at least one weight/],
        ["a zero weight", { weights_g: [0] }, /whole number of grams/],
        ["a zero price", { price_per_kg: 0 }, /Price per kg must be above 0/],
        ["an MRP below the price", { mrp_per_kg: 30 }, /MRP must be at least/],
        ["negative stock", { stock_g: -1 }, /Stock must be/],
      ])("rejects %s and changes nothing", async (_, input, message) => {
        await expect(save(input)).rejects.toMatchObject({
          type: MedusaError.Types.INVALID_DATA,
          message: expect.stringMatching(message),
        })
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "product",
            fields: ["options.title", "variants.title"],
            filters: { id: productId },
          })
        expect(data[0].options!.map((o: any) => o.title)).toEqual(["Pack"])
        expect(data[0].variants!.map((v: any) => v.title)).toEqual(["1 pc"])
      })

      it("rejects a stock code used by another product", async () => {
        await save({ stock_g: 1000 })
        productId = (
          await createTestProduct(getContainer(), {
            title: "Onion",
            price: 30,
            salesChannelId: shop.salesChannelId,
          })
        ).productId
        await expect(save()).rejects.toMatchObject({
          message: expect.stringContaining("TOM is already used by another product"),
        })
      })

      it("refuses to change the stock code of a loose product", async () => {
        await save({ stock_g: 1000 })
        await expect(save({ base_sku: "TOMATO" })).rejects.toMatchObject({
          message: expect.stringContaining("stock code cannot be changed"),
        })
      })
    })
  },
})
