import { MedusaError } from "@medusajs/framework/utils"

/** GST percentages in use. Rates change by law: the shop's accountant confirms this list. */
export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28, 40] as const

export function assertGstRate(rate: number) {
  if (!(GST_RATES as readonly number[]).includes(rate)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `GST rate must be one of ${GST_RATES.join(", ")}`
    )
  }
}

export function assertMrp(mrp: number, price: number) {
  if (!Number.isFinite(mrp) || mrp < price) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `MRP must be at least the selling price (MRP ₹${mrp}, price ₹${price})`
    )
  }
}
