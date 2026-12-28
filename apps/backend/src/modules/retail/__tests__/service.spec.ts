import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { RETAIL_MODULE } from ".."
import RetailProduct from "../models/retail-product"
import RetailVariant from "../models/retail-variant"
import Banner from "../models/banner"
import RetailModuleService from "../service"

jest.setTimeout(60 * 1000)

moduleIntegrationTestRunner<RetailModuleService>({
  moduleName: RETAIL_MODULE,
  moduleModels: [RetailProduct, RetailVariant, Banner],
  resolve: "./src/modules/retail",
  testSuite: ({ service }) => {
    it("saves paise exactly and applies the defaults", async () => {
      const row = await service.createRetailProducts({
        product_id: "prod_1",
        mrp_per_kg: 1234567.89,
      })
      expect(row).toMatchObject({
        gst_rate: 0,
        is_loose: false,
        mrp_per_kg: 1234567.89,
      })
      expect(
        await service.createBanners({ image_url: "/a.jpg", alt: "Offers" })
      ).toMatchObject({ position: 0, is_active: true })
    })

    it("refuses a second row for the same product or variant", async () => {
      await service.createRetailProducts({ product_id: "prod_1" })
      await expect(
        service.createRetailProducts({ product_id: "prod_1" })
      ).rejects.toThrow(/already exists/)
      await service.createRetailVariants({ variant_id: "variant_1" })
      await expect(
        service.createRetailVariants({ variant_id: "variant_1" })
      ).rejects.toThrow(/already exists/)
    })
  },
})
