"use client"

import { useToggleRefinement } from "react-instantsearch"

type RefinementToggleProps = {
  attribute: string
  label: string
  "data-testid": string
}

/**
 * A yes-or-no filter. Hides itself when no listed product has the attribute,
 * such as "On sale" while nothing is discounted.
 */
const RefinementToggle = ({
  attribute,
  label,
  "data-testid": testId,
}: RefinementToggleProps) => {
  const { value, refine, canRefine } = useToggleRefinement({
    attribute,
    on: true,
  })

  if (!canRefine) {
    return null
  }

  return (
    <label className="flex cursor-pointer items-center gap-x-2">
      <input
        type="checkbox"
        checked={value.isRefined}
        onChange={() => refine(value)}
        className="shrink-0 accent-ui-fg-interactive"
        data-testid={testId}
      />
      <span className="txt-compact-small-plus text-ui-fg-subtle">
        {label}
      </span>
      {typeof value.count === "number" && (
        <span className="text-small-regular text-ui-fg-muted">
          ({value.count})
        </span>
      )}
    </label>
  )
}

export default RefinementToggle
