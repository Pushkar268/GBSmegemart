import { Suspense } from "react"

import { listDepartments } from "@lib/data/categories"
import { ORDERING_ENABLED } from "@lib/util/ordering"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import DepartmentRow from "@modules/layout/components/department-row"
import SearchForm from "@modules/layout/components/search-form"
import SideMenu from "@modules/layout/components/side-menu"

export default async function Nav({ countryCode }: { countryCode: string }) {
  const departments = await listDepartments()

  return (
    <>
      <header className="sticky inset-x-0 top-0 z-50 bg-white">
        <div className="content-container flex flex-wrap items-center gap-x-4 gap-y-2 py-2 small:gap-x-8 small:py-3">
          <SideMenu
            departments={departments.map(({ name, handle }) => ({
              label: name,
              href: `/categories/${handle}`,
            }))}
          />
          <LocalizedClientLink
            href="/"
            className="text-2xl font-extrabold leading-8 text-leaf"
            data-testid="nav-store-link"
          >
            GBS Mega Mart
          </LocalizedClientLink>
          <SearchForm
            countryCode={countryCode}
            className="order-last w-full small:order-none small:w-auto small:max-w-2xl small:flex-1"
          />
          {ORDERING_ENABLED && (
            <div className="ml-auto flex h-11 items-center gap-x-6 text-base text-ink">
              <LocalizedClientLink
                className="hidden hover:underline small:block"
                href="/account"
                data-testid="nav-account-link"
              >
                Account
              </LocalizedClientLink>
              <Suspense
                fallback={
                  <LocalizedClientLink href="/cart" data-testid="nav-cart-link">
                    Cart (0)
                  </LocalizedClientLink>
                }
              >
                <CartButton />
              </Suspense>
            </div>
          )}
        </div>
      </header>
      <DepartmentRow departments={departments} />
    </>
  )
}
