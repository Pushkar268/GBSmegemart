import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { createTestProduct, setUpShop, staffHeaders } from "../helpers"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ getContainer, api }) => {
    describe("staff catalogue routes", () => {
      let shop: Awaited<ReturnType<typeof setUpShop>>
      let staff: Awaited<ReturnType<typeof staffHeaders>>
      let product: Awaited<ReturnType<typeof createTestProduct>>

      beforeEach(async () => {
        shop = await setUpShop(getContainer())
        staff = await staffHeaders(getContainer())
        product = await createTestProduct(getContainer(), {
          title: "Soap",
          price: 90,
          salesChannelId: shop.salesChannelId,
        })
      })

      const failed = (request: Promise<any>) =>
        request.then(
          () => {
            throw new Error("Expected the request to be refused")
          },
          (error) => error.response
        )
      const url = (part: string) => `/admin/products/${product.productId}/${part}`
      const banner = { image_url: "/static/a.jpg", alt: "Festival offers", link: "/in/store" }
      const addBanner = async (values = {}) =>
        (await api.post("/admin/banners", { ...banner, ...values }, staff)).data.banner
      const shown = async () =>
        (await api.get("/store/banners", shop.storeHeaders)).data.banners

      it("saves and returns retail details", async () => {
        const empty = await api.get(url("retail"), staff)
        expect(empty.data.retail).toMatchObject({
          brand: null, hsn_code: null, gst_rate: 0, is_loose: false,
          variants: [{ variant_id: product.variantId, title: "1 pc", price: 90, mrp: null }],
        })
        const saved = await api.post(
          url("retail"),
          {
            brand: "Acme", hsn_code: "3401", gst_rate: 18,
            variants: [{ variant_id: product.variantId, mrp: 100 }],
          },
          staff
        )
        expect(saved.data.retail).toMatchObject({
          brand: "Acme", hsn_code: "3401", gst_rate: 18, variants: [{ mrp: 100 }],
        })
        expect((await api.get(url("retail"), staff)).data).toEqual(saved.data)
      })

      it("saves and returns loose weights", async () => {
        const saved = await api.post(
          url("loose"),
          { base_sku: "TOM", price_per_kg: 40, mrp_per_kg: 50, weights_g: [500, 250], stock_g: 1500 },
          staff
        )
        expect(saved.data.retail).toMatchObject({
          is_loose: true, price_per_kg: 40, mrp_per_kg: 50, base_sku: "TOM", stock_g: 1500,
          variants: [
            { title: "250 g", grams: 250, price: 10, mrp: 12.5 },
            { title: "500 g", grams: 500, price: 20, mrp: 25 },
          ],
        })
      })

      it("explains what is wrong", async () => {
        const tooLow = await failed(
          api.post(url("retail"), { variants: [{ variant_id: product.variantId, mrp: 80 }] }, staff)
        )
        expect(tooLow.status).toBe(400)
        expect(tooLow.data.message).toContain("MRP must be at least the selling price")
        expect((await failed(api.post(url("loose"), { base_sku: "TOM" }, staff))).status).toBe(400)
        expect((await failed(api.get("/admin/products/prod_none/retail", staff))).status).toBe(404)
      })

      it("shows banners in order until they are stopped", async () => {
        const second = await addBanner({ alt: "Second", position: 2 })
        const first = await addBanner({ alt: "First", position: 1, link: null })
        expect(await shown()).toEqual([
          { id: first.id, image_url: "/static/a.jpg", alt: "First", link: null },
          { id: second.id, image_url: "/static/a.jpg", alt: "Second", link: "/in/store" },
        ])
        const stopped = await api.post(`/admin/banners/${first.id}`, { is_active: false }, staff)
        expect(stopped.data.banner).toMatchObject({ id: first.id, is_active: false, alt: "First" })
        expect((await shown()).map((b: any) => b.alt)).toEqual(["Second"])
        const all = await api.get("/admin/banners", staff)
        expect(all.data.banners.map((b: any) => b.alt)).toEqual(["First", "Second"])
      })

      it("puts a new banner last and deletes one for good", async () => {
        const first = await addBanner({ alt: "First" })
        const second = await addBanner({ alt: "Second" })
        expect(second.position).toBeGreaterThan(first.position)
        await api.delete(`/admin/banners/${first.id}`, staff)
        expect((await shown()).map((b: any) => b.alt)).toEqual(["Second"])
        expect((await failed(api.post(`/admin/banners/${first.id}`, { alt: "x" }, staff))).status).toBe(404)
      })

      it.each([
        ["no description", { alt: "  " }],
        ["a script link", { link: "javascript:alert(1)" }],
        ["a link that leaves the site in disguise", { link: "//example.com" }],
        ["an insecure link", { link: "http://example.com" }],
        ["a script picture", { image_url: "javascript:alert(1)" }],
      ])("refuses a banner with %s", async (_, values) => {
        const response = await failed(api.post("/admin/banners", { ...banner, ...values }, staff))
        expect(response.status).toBe(400)
        expect(await shown()).toEqual([])
      })

      it("needs a staff login everywhere", async () => {
        const requests = [
          api.get(url("retail")),
          api.post(url("retail"), {}),
          api.post(url("loose"), {}),
          api.get("/admin/banners"),
          api.post("/admin/banners", banner),
          api.post("/admin/banners/ban_1", {}),
          api.delete("/admin/banners/ban_1"),
        ]
        for (const response of await Promise.all(requests.map(failed))) {
          expect(response.status).toBe(401)
        }
      })
    })
  },
})
