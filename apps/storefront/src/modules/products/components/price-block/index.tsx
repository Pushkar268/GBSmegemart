import { clx } from "@modules/common/components/ui"
import { formatRupees, ShelfPrice } from "@lib/util/shelf-price"

/** The shop's price label. Every price a customer sees while browsing is drawn here. */
const PriceBlock = ({
  price,
  mrp,
  usualPrice,
  pricePerKg,
  isFrom,
  size = "small",
}: ShelfPrice & { size?: "small" | "large" }) => {
  const compareTo = mrp ?? usualPrice
  const saving = compareTo ? Math.round((compareTo - price) * 100) / 100 : 0
  const isLarge = size === "large"

  return (
    <div data-testid="price-block">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className={clx(
            "font-bold text-ink tabular-nums",
            isLarge ? "text-4xl" : "text-xl leading-7"
          )}
        >
          {isFrom && <span className="mr-1 text-sm font-normal">From</span>}
          {formatRupees(price)}
        </span>
        {saving > 0 && (
          <span
            className={clx(
              "rounded-soft bg-ticket px-1.5 font-semibold text-ink tabular-nums",
              isLarge ? "text-base leading-7" : "text-xs leading-5"
            )}
          >
            {formatRupees(saving)} off
          </span>
        )}
      </div>
      <div
        className={clx(
          "flex flex-wrap gap-x-3 text-ink-soft tabular-nums",
          isLarge ? "text-base" : "text-xs leading-5"
        )}
      >
        {saving > 0 && (
          <s>
            {mrp ? "MRP " : ""}
            {formatRupees(compareTo!)}
          </s>
        )}
        {pricePerKg != null && <span>{formatRupees(pricePerKg)} per kg</span>}
      </div>
    </div>
  )
}

export default PriceBlock
