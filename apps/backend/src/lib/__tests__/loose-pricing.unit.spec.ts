import { priceForWeight, weightLabel } from "../loose-pricing"

describe("loose item pricing", () => {
  it("prices a weight to the nearest paisa", () => {
    expect(priceForWeight(48, 250)).toBe(12)
    expect(priceForWeight(33.33, 250)).toBe(8.33)
    // 1.005 is 1.00499… in binary; the paisa must still round up.
    expect(priceForWeight(2.01, 500)).toBe(1.01)
  })

  it("labels weights the way the shop writes them", () => {
    expect(weightLabel(250)).toBe("250 g")
    expect(weightLabel(1000)).toBe("1 kg")
    expect(weightLabel(1500)).toBe("1.5 kg")
  })

  it.each([0, -250, 2.5, NaN])("refuses a weight of %s", (grams) => {
    expect(() => priceForWeight(48, grams)).toThrow(
      "Weight must be a whole number of grams above 0"
    )
  })
})
