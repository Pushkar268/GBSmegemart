import AxeBuilder from "@axe-core/playwright"
import { expect, Page, test } from "@playwright/test"

const DEPARTMENTS = [
  "Grocery", "Beauty", "Baby Care", "Toys", "Footwear", "Home", "Electronics", "Fashion", "Laundry",
]
const LONG_NAME =
  "Sample Stainless Steel Kitchen Storage Container Set of Twelve with Airtight Lids and Stackable Design for Dry Groceries"

const card = (page: Page, name: string) =>
  page.getByTestId("product-card").filter({ hasText: name }).first()

/** Opens a product the way a customer does. */
const openProduct = async (page: Page, name: string) => {
  await page.goto(`/in/store?product[query]=${encodeURIComponent(name)}`)
  await card(page, name).getByRole("link").click()
  // The list's own heading also holds the name, so check the address first.
  await expect(page).toHaveURL(/\/in\/products\//)
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test("home shows departments, banner and product rows", async ({ page }) => {
  await page.goto("/in")
  const departments = page.getByRole("navigation", { name: "Departments" }).first()
  await expect(departments.getByRole("link")).toHaveText(DEPARTMENTS)

  const banners = page.getByRole("region", { name: "Offers" })
  await expect(banners.getByRole("img", { name: /sunflower oil/ })).toBeInViewport()
  await banners.getByRole("button", { name: "Next offer" }).click()
  await expect(banners.getByRole("img", { name: /kurtas/ })).toBeInViewport({ ratio: 0.9 })

  const row = page.getByRole("region", { name: "Daily needs" })
  await expect(row.getByTestId("product-card").first()).toBeVisible()
  await expect(row.getByRole("link", { name: "View all" })).toHaveAttribute("href", "/in/collections/daily-needs")
  await expect(page.getByText(/medusa|next\.js/i)).toHaveCount(0)
})

test("the banner stays put until someone moves it", async ({ page }) => {
  await page.goto("/in")
  const banners = page.getByRole("region", { name: "Offers" })
  await page.waitForTimeout(3000)
  await expect(banners.getByRole("img", { name: /sunflower oil/ })).toBeInViewport({ ratio: 0.9 })
})

test("price block", async ({ page }) => {
  await openProduct(page, "Sample Sunflower Oil")
  const price = page.getByTestId("price-block").first()
  await expect(price).toContainText("₹90")
  await expect(price.locator("s")).toHaveText("MRP ₹100")
  await expect(price).toContainText("₹10 off")

  await openProduct(page, "Sample Iodised Salt")
  const equal = page.getByTestId("price-block").first()
  await expect(equal).toContainText("₹28")
  await expect(equal).not.toContainText("off")
})

test("loose item", async ({ page }) => {
  await openProduct(page, "Sample Rice")
  const price = page.getByTestId("price-block").first()
  await expect(price).toContainText("₹12")
  await page.getByText("500 g", { exact: true }).click()
  await expect(price).toContainText("₹24")
  await expect(price).toContainText("₹48 per kg")
})

test("out of stock", async ({ page }) => {
  await page.goto("/in/categories/toys")
  await expect(card(page, "Sample Building Blocks")).toContainText("Out of stock")
  await openProduct(page, "Sample Building Blocks")
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled()

  // One size left: the product is available, the missing size is not.
  await openProduct(page, "Sample Sandals")
  await page.getByText("8", { exact: true }).click()
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled()
})

test("nothing can be ordered before ordering opens", async ({ page }) => {
  await openProduct(page, "Sample Sunflower Oil")
  await expect(page.getByRole("button", { name: "Online ordering opens soon" })).toBeDisabled()
  await expect(page.getByRole("button", { name: "Add to cart" })).toHaveCount(0)
})

test("awkward products", async ({ page }) => {
  await page.goto("/in/categories/home")
  const long = card(page, LONG_NAME)
  await expect(long.getByText("Photo coming soon")).toBeVisible()
  const title = long.getByTestId("product-title")
  const { height, lineHeight } = await title.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    lineHeight: parseFloat(getComputedStyle(element).lineHeight),
  }))
  expect(Math.round(height / lineHeight)).toBe(2)

  await openProduct(page, LONG_NAME)
  for (const path of ["/in", "/in/store", "/in/categories/home", new URL(page.url()).pathname]) {
    await page.goto(path)
    expect(await sidewaysScroll(page), path).toBe(0)
  }
})

test("search", async ({ page }) => {
  await page.goto("/in")
  const box = page.getByRole("searchbox", { name: "Search products" }).first()
  await box.fill("tomatoo")
  await box.press("Enter")
  await expect(card(page, "Example Tomato")).toBeVisible()
  await expect(page.getByRole("heading", { level: 1 })).toContainText("tomatoo")

  const again = page.getByRole("searchbox", { name: "Search products" }).first()
  await again.fill("zzzzqqqq")
  await again.press("Enter")
  await expect(page.getByText("No products found")).toBeVisible()
})

test("filters are kept in the address", async ({ page }) => {
  await page.goto("/in/store")
  if (await page.getByRole("button", { name: "Filter and sort" }).isVisible()) {
    await page.getByRole("button", { name: "Filter and sort" }).click()
  }
  await page.getByRole("checkbox", { name: /Sample Baby/ }).check()
  await expect(page).toHaveURL(/Sample(%20|\+)Baby/)
  await page.reload()
  await expect(page.getByTestId("product-card")).toHaveCount(1)
})

test("a stray % in the address does not break the list", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto("/in/store?product[query]=soap%")
  await expect(page.getByTestId("product-card").first()).toBeVisible()
  expect(errors).toEqual([])
})

test("a department lists only its own products and can be filtered", async ({ page, isMobile }) => {
  await page.goto("/in/categories/grocery")
  await expect(page.getByRole("heading", { level: 1, name: "Grocery" })).toBeVisible()
  await expect(page.getByTestId("product-card")).toHaveCount(5)
  if (isMobile) {
    await page.getByRole("button", { name: "Filter and sort" }).click()
  }
  await page.getByRole("checkbox", { name: /Sample Kitchen/ }).check()
  await expect(page.getByTestId("product-card")).toHaveCount(2)
  await expect(card(page, "Sample Sunflower Oil")).toBeVisible()
})

test("the menu reaches every department", async ({ page }) => {
  await page.goto("/in")
  await page.getByRole("button", { name: "Menu" }).click()
  const menu = page.getByRole("dialog", { name: "Menu" })
  await menu.getByRole("link", { name: "Laundry" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Laundry" })).toBeVisible()
  await expect(menu).toHaveCount(0)
})

test("prices are never shown from a saved copy of the page", async ({ page }) => {
  for (const path of ["/in", "/in/products/sample-sunflower-oil-1-l-sm-oil"]) {
    const response = await page.goto(path)
    expect(response!.status()).toBe(200)
    expect(response!.headers()["cache-control"]).toContain("no-store")
  }
})

test("photos are sent in the size the screen needs", async ({ page }) => {
  const loaded = async (name: string) => {
    await page.goto(`/in/store?product[query]=${encodeURIComponent(name)}`)
    const photo = card(page, name).locator("img")
    // Real pixels in the file that arrived; the originals are 2400 wide.
    const pixels = () =>
      photo.evaluate(async (img: HTMLImageElement) => {
        const bitmap = await createImageBitmap(await (await fetch(img.currentSrc)).blob())
        return bitmap.width
      })
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    return pixels()
  }
  expect(await loaded("Sample Sunflower Oil")).toBeLessThan(1000)
})

test("a photo linked from another website still shows", async ({ page }) => {
  await page.goto("/in/store?product[query]=Sample LED Bulb")
  const photo = card(page, "Sample LED Bulb").locator("img")
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
})

test("accessibility", async ({ page }) => {
  await openProduct(page, "Sample Rice")
  const product = new URL(page.url()).pathname
  for (const path of ["/in", "/in/store", product]) {
    await page.goto(path)
    await expect(page.getByTestId("price-block").first()).toBeVisible()
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    const serious = violations
      .filter(({ impact }) => impact === "serious" || impact === "critical")
      .map(({ id, nodes }) => `${path} ${id}: ${nodes.map((node) => node.target).join(" ")}`)
    expect(serious).toEqual([])
  }
})
