import { MedusaError } from "@medusajs/framework/utils"

export function assertWeight(grams: number) {
  if (!Number.isInteger(grams) || grams <= 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Weight must be a whole number of grams above 0"
    )
  }
}

/** Price of a weight in rupees, rounded to the nearest paisa. */
export function priceForWeight(pricePerKg: number, grams: number): number {
  assertWeight(grams)
  // Work in whole paise so rounding is exact.
  const paisePerKg = Math.round(pricePerKg * 100)
  return Math.round((paisePerKg * grams) / 1000) / 100
}

export function weightLabel(grams: number): string {
  return grams < 1000 ? `${grams} g` : `${grams / 1000} kg`
}
