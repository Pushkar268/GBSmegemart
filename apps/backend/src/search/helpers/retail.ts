import type { SearchTypes } from "@medusajs/framework/types";
import { search } from "@medusajs/framework/utils";

import type { ProductPricingRows } from "./pricing";

const RETAIL_GRAPH_FIELDS = [
  "id",
  "retail_product.brand",
  "retail_product.is_loose",
  "retail_product.price_per_kg",
  "variants.id",
  "variants.manage_inventory",
  "variants.allow_backorder",
  "variants.retail_variant.mrp",
  "variants.retail_variant.grams",
  "variants.inventory_items.required_quantity",
  "variants.inventory_items.inventory.location_levels.stocked_quantity",
  "variants.inventory_items.inventory.location_levels.reserved_quantity",
];

type StockLevel = { stocked_quantity?: number; reserved_quantity?: number };

type RetailVariantRow = {
  id: string;
  manage_inventory?: boolean;
  allow_backorder?: boolean;
  retail_variant?: { mrp?: number | null; grams?: number | null } | null;
  inventory_items?:
    | ({
        required_quantity?: number;
        inventory?: { location_levels?: (StockLevel | null)[] | null } | null;
      } | null)[]
    | null;
};

export type RetailRow = {
  id: string;
  retail_product?: {
    brand?: string | null;
    is_loose?: boolean | null;
    price_per_kg?: number | null;
  } | null;
  variants?: (RetailVariantRow | null)[] | null;
};

/** What a shop customer looks for, to spread into the index schema. */
export const retailFields = {
  brand: search
    .keyword()
    .searchable({ weight: 2 })
    .filterable()
    .facetable()
    .retrievable(),
  in_stock: search.boolean().filterable().facetable().retrievable(),
  mrp_inr: search.float().retrievable(),
  price_per_kg_inr: search.float().filterable().retrievable(),
};

function canBuy(variant: RetailVariantRow | null): boolean {
  if (!variant) {
    return false;
  }
  if (!variant.manage_inventory || variant.allow_backorder) {
    return true;
  }
  const items = variant.inventory_items ?? [];
  return (
    items.length > 0 &&
    items.every((item) => {
      const available = (item?.inventory?.location_levels ?? []).reduce(
        (sum, level) =>
          sum + (level?.stocked_quantity ?? 0) - (level?.reserved_quantity ?? 0),
        0,
      );
      return available >= (item?.required_quantity ?? 1);
    })
  );
}

const amountOf = (value: number | null | undefined) => value ?? Infinity;

export function toRetailFields(
  row: RetailRow | undefined,
  pricing: ProductPricingRows | undefined,
) {
  const variants = row?.variants ?? [];
  // The variant whose price the listing shows, so the MRP belongs to it.
  const cheapest = [...(pricing?.inr ?? [])]
    .filter((priced) => priced?.calculated_price?.calculated_amount != null)
    .sort(
      (a, b) =>
        amountOf(a!.calculated_price!.calculated_amount) -
        amountOf(b!.calculated_price!.calculated_amount),
    )[0];
  const shown = variants.find((variant) => variant?.id === cheapest?.id);
  const price = cheapest?.calculated_price;
  const onSale = amountOf(price?.original_amount) > amountOf(price?.calculated_amount)
    && price?.original_amount != null;
  const grams = shown?.retail_variant?.grams;

  let pricePerKg: number | null = null;
  if (row?.retail_product?.is_loose) {
    pricePerKg =
      onSale && grams
        ? Math.round((price!.calculated_amount! * 100_000) / grams) / 100
        : (row.retail_product.price_per_kg ?? null);
  }

  return {
    brand: row?.retail_product?.brand?.trim() || null,
    in_stock: variants.some(canBuy),
    mrp_inr: shown?.retail_variant?.mrp ?? null,
    price_per_kg_inr: pricePerKg,
  };
}

/** Brand, MRP and stock of the given products, in one read. */
export async function loadRetail(
  ids: string[],
  { container }: SearchTypes.SearchIngestionContext,
): Promise<Map<string, RetailRow>> {
  if (!ids.length) {
    return new Map();
  }
  const { data } = await container.query.graph({
    entity: "product",
    fields: RETAIL_GRAPH_FIELDS,
    filters: { id: ids },
  });
  return new Map((data as unknown as RetailRow[]).map((row) => [row.id, row]));
}
