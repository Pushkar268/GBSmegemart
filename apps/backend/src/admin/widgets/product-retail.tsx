import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ReactNode, useState } from "react"
import type { RetailView } from "../../api/admin/products/read-retail"
import { staffApi } from "../lib/api"

const GST_RATES = ["0", "0.25", "3", "5", "12", "18", "28", "40"]

const text = (value: string | number | null) => (value === null ? "" : String(value))
const amount = (value: string) => (value.trim() === "" ? null : Number(value))

const Field = ({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) => (
  <div className="flex flex-col gap-y-1">
    <Label size="small" weight="plus">
      {label}
    </Label>
    {children}
    {hint && (
      <Text size="xsmall" className="text-ui-fg-subtle">
        {hint}
      </Text>
    )}
  </div>
)

const RetailForm = ({ retail }: { retail: RetailView }) => {
  const client = useQueryClient()
  const [brand, setBrand] = useState(text(retail.brand))
  const [hsn, setHsn] = useState(text(retail.hsn_code))
  const [gst, setGst] = useState(text(retail.gst_rate))
  const [mrps, setMrps] = useState<Record<string, string>>(
    Object.fromEntries(retail.variants.map((v) => [v.variant_id, text(v.mrp)]))
  )
  const [loose, setLoose] = useState(retail.is_loose)
  const [stockCode, setStockCode] = useState(
    text(retail.base_sku ?? retail.variants[0]?.sku ?? null)
  )
  const [pricePerKg, setPricePerKg] = useState(text(retail.price_per_kg))
  const [mrpPerKg, setMrpPerKg] = useState(text(retail.mrp_per_kg))
  const [weights, setWeights] = useState(
    retail.is_loose
      ? retail.variants.map((v) => v.grams).join(", ")
      : "250, 500, 1000"
  )
  const startingStock = retail.stock_g === null ? "" : String(retail.stock_g / 1000)
  const [stockKg, setStockKg] = useState(startingStock)

  const save = useMutation({
    mutationFn: async () => {
      // First, because it has the most rules: if it is refused, nothing was saved.
      if (loose) {
        await staffApi(`products/${retail.product_id}/loose`, {
          method: "POST",
          body: {
            base_sku: stockCode,
            price_per_kg: Number(pricePerKg),
            mrp_per_kg: amount(mrpPerKg),
            weights_g: weights.split(/[,|\s]+/).filter(Boolean).map(Number),
            // Sent only when changed, so a sale made meanwhile is not overwritten.
            ...(stockKg !== startingStock && {
              stock_g: Math.round(Number(stockKg) * 1000),
            }),
          },
        })
      }
      await staffApi(`products/${retail.product_id}/retail`, {
        method: "POST",
        body: {
          brand: brand.trim() || null,
          hsn_code: hsn.trim() || null,
          gst_rate: Number(gst),
          variants: loose
            ? undefined
            : retail.variants.map((v) => ({
                variant_id: v.variant_id,
                mrp: amount(mrps[v.variant_id]),
              })),
        },
      })
    },
    onSuccess: () => toast.success("Saved"),
    onError: (error) => toast.error("Not saved", { description: error.message }),
    onSettled: () => client.invalidateQueries(),
  })

  return (
    <form
      className="divide-y"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      <div className="grid grid-cols-1 gap-4 px-6 py-4 md:grid-cols-3">
        <Field label="Brand">
          <Input aria-label="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
        </Field>
        <Field label="HSN code">
          <Input aria-label="HSN code" value={hsn} onChange={(e) => setHsn(e.target.value)} />
        </Field>
        <Field label="GST rate" hint="Already included in the price">
          <Select value={gst} onValueChange={setGst}>
            <Select.Trigger aria-label="GST rate">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {GST_RATES.map((rate) => (
                <Select.Item key={rate} value={rate}>
                  {rate}%
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </Field>
      </div>

      <div className="flex items-center gap-x-3 px-6 py-4">
        <Switch
          id="sold-loose"
          checked={loose}
          onCheckedChange={setLoose}
          disabled={retail.is_loose}
        />
        <div>
          <Label htmlFor="sold-loose" size="small" weight="plus">
            Sold loose by weight
          </Label>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {!retail.is_loose && loose
              ? "Saving replaces this product's current variants with the weights below."
              : "All weights share one stock figure."}
          </Text>
        </div>
      </div>

      {loose ? (
        <div className="grid grid-cols-1 gap-4 px-6 py-4 md:grid-cols-3">
          <Field label="Price per kg (₹)">
            <Input
              aria-label="Price per kg"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
            />
          </Field>
          <Field label="MRP per kg (₹)" hint="Leave empty if there is none">
            <Input
              aria-label="MRP per kg"
              type="number"
              step="0.01"
              min="0.01"
              value={mrpPerKg}
              onChange={(e) => setMrpPerKg(e.target.value)}
            />
          </Field>
          <Field label="Stock (kg)">
            <Input
              aria-label="Stock in kg"
              type="number"
              step="0.001"
              min="0"
              value={stockKg}
              onChange={(e) => setStockKg(e.target.value)}
            />
          </Field>
          <Field label="Weights to sell (grams)" hint="For example 250, 500, 1000">
            <Input
              aria-label="Weights to sell"
              required
              value={weights}
              onChange={(e) => setWeights(e.target.value)}
            />
          </Field>
          <Field label="Stock code">
            <Input
              aria-label="Stock code"
              required
              disabled={retail.is_loose}
              value={stockCode}
              onChange={(e) => setStockCode(e.target.value)}
            />
          </Field>
        </div>
      ) : (
        <div className="flex flex-col gap-y-3 px-6 py-4">
          <Label size="small" weight="plus">
            MRP for each variant (₹)
          </Label>
          {retail.variants.map((variant) => (
            <div key={variant.variant_id} className="grid grid-cols-3 items-center gap-4">
              <Text size="small">{variant.title}</Text>
              <Text size="small" className="text-ui-fg-subtle">
                Price: {variant.price === null ? "not set" : `₹${variant.price}`}
              </Text>
              <Input
                aria-label={`MRP for ${variant.title}`}
                type="number"
                step="0.01"
                min="0.01"
                placeholder="No MRP"
                value={mrps[variant.variant_id]}
                onChange={(e) =>
                  setMrps({ ...mrps, [variant.variant_id]: e.target.value })
                }
              />
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end px-6 py-4">
        <Button size="small" type="submit" isLoading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  )
}

const ProductRetailWidget = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const { data: result, error, dataUpdatedAt } = useQuery({
    queryKey: ["retail", data.id],
    queryFn: () => staffApi<{ retail: RetailView }>(`products/${data.id}/retail`),
    // A background refresh must not wipe what someone is typing.
    refetchOnWindowFocus: false,
  })

  return (
    <Container className="divide-y p-0">
      <Heading level="h2" className="px-6 py-4">
        MRP, brand and GST
      </Heading>
      {error && (
        <Text size="small" className="text-ui-fg-error px-6 py-4">
          {error.message}
        </Text>
      )}
      {result && <RetailForm key={dataUpdatedAt} retail={result.retail} />}
    </Container>
  )
}

export const config = defineWidgetConfig({
  id: "gbs-product-retail",
  zone: "product.details",
})

export default ProductRetailWidget
