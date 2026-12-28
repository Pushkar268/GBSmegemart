import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaError } from "@medusajs/framework/utils"
import { RETAIL_MODULE } from "../../src/modules/retail"
import type RetailModuleService from "../../src/modules/retail/service"
import { setRetailDetailsWorkflow } from "../../src/workflows/set-retail-details"
import { createTestProduct, setUpShop } from "../helpers"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ getContainer, api }) => {
    describe("retail details", () => {
      let shop: Awaited<ReturnType<typeof setUpShop>>
      let product: Awaited<ReturnType<typeof createTestProduct>>
      const retail = () =>
        getContainer().resolve(RETAIL_MODULE) as RetailModuleService

      beforeEach(async () => {
        shop = await setUpShop(getContainer())
        product = await createTestProduct(getContainer(), {
          title: "Test Soap",
          price: 90,
          salesChannelId: shop.salesChannelId,
        })
      })

      const save = (input: Record<string, unknown>) =>
        setRetailDetailsWorkflow(getContainer()).run({
          input: { product_id: product.productId, ...input },
        })

      it("saves and updates one row per product", async () => {
        await save({ brand: "A", hsn_code: "3401" })
        await save({ brand: "B" })
        const rows = await retail().listRetailProducts({})
        expect(rows).toHaveLength(1)
        // Fields left out keep their value.
        expect(rows[0]).toMatchObject({ brand: "B", hsn_code: "3401" })
      })

      it("rejects an MRP below the price", async () => {
        await expect(
          save({ variants: [{ variant_id: product.variantId, mrp: 80 }] })
        ).rejects.toMatchObject({
          type: MedusaError.Types.INVALID_DATA,
          message: expect.stringContaining(
            "MRP must be at least the selling price"
          ),
        })
        expect(await retail().listRetailVariants({})).toHaveLength(0)
      })

      it("rejects an unknown GST rate", async () => {
        await expect(save({ gst_rate: 7 })).rejects.toMatchObject({
          type: MedusaError.Types.INVALID_DATA,
        })
        for (const gst_rate of [0, 0.25, 3, 5, 12, 18, 28, 40]) {
          await save({ gst_rate })
        }
        expect((await retail().listRetailProducts({}))[0].gst_rate).toBe(40)
      })

      it("rejects an HSN code of the wrong length", async () => {
        await expect(save({ hsn_code: "702" })).rejects.toMatchObject({
          type: MedusaError.Types.INVALID_DATA,
        })
      })

      it("rejects a variant of another product", async () => {
        const other = await createTestProduct(getContainer(), {
          title: "Other",
          price: 10,
          salesChannelId: shop.salesChannelId,
        })
        await expect(
          save({ variants: [{ variant_id: other.variantId, mrp: 100 }] })
        ).rejects.toMatchObject({ type: MedusaError.Types.INVALID_DATA })
      })

      it("is readable from the store API", async () => {
        await save({
          brand: "A",
          hsn_code: "3401",
          variants: [{ variant_id: product.variantId, mrp: 100 }],
        })
        const fields =
          "retail_product.brand,retail_product.hsn_code,*variants,variants.retail_variant.mrp"
        const list = await api.get(
          `/store/products?fields=${fields}`,
          shop.storeHeaders
        )
        const one = await api.get(
          `/store/products/${product.productId}?fields=${fields}`,
          shop.storeHeaders
        )
        for (const found of [list.data.products[0], one.data.product]) {
          expect(found.retail_product.brand).toBe("A")
          expect(found.retail_product).not.toHaveProperty("hsn_code")
          expect(found.variants[0].retail_variant.mrp).toBe(100)
        }
      })
    })
  },
})
