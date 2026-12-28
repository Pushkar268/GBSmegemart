import { useId } from "react"

type FilterRadioGroupProps = {
  title: string
  items: {
    value: string
    label: string
  }[]
  value: string
  handleChange: (value: string) => void
  "data-testid"?: string
}

const FilterRadioGroup = ({
  title,
  items,
  value,
  handleChange,
  "data-testid": dataTestId,
}: FilterRadioGroupProps) => {
  const name = useId()

  return (
    <fieldset data-testid={dataTestId}>
      <legend className="mb-2 text-base font-semibold text-ink">{title}</legend>
      {items.map((item) => (
        <label
          key={item.value}
          className="flex cursor-pointer items-center gap-x-2 text-sm leading-8 text-ink"
          data-testid="radio-label"
          data-active={item.value === value}
        >
          <input
            type="radio"
            name={name}
            value={item.value}
            checked={item.value === value}
            onChange={() => handleChange(item.value)}
            className="accent-leaf"
          />
          {item.label}
        </label>
      ))}
    </fieldset>
  )
}

export default FilterRadioGroup
