import { HttpTypes } from "@medusajs/types"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** The shop's aisles, always one tap away. */
const DepartmentRow = ({ departments }: { departments: HttpTypes.StoreProductCategory[] }) => (
  <nav aria-label="Departments" className="bg-leaf">
    <ul className="content-container no-scrollbar flex gap-x-1 overflow-x-auto !px-3 small:!px-4">
      {departments.map(({ id, name, handle }) => (
        <li key={id} className="shrink-0">
          <LocalizedClientLink
            href={`/categories/${handle}`}
            className="block px-3 text-base font-medium leading-[44px] text-white -outline-offset-4 hover:underline hover:underline-offset-4"
          >
            {name}
          </LocalizedClientLink>
        </li>
      ))}
    </ul>
  </nav>
)

export default DepartmentRow
