"use client"

import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react"
import { BarsThree, XMark } from "@medusajs/icons"
import { useState } from "react"

import { HELP_LINKS } from "@lib/util/help-links"
import { ORDERING_ENABLED } from "@lib/util/ordering"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type MenuLink = { label: string; href: string }

const MAIN_LINKS: MenuLink[] = [
  { label: "Home", href: "/" },
  { label: "All products", href: "/store" },
  ...(ORDERING_ENABLED
    ? [
        { label: "Account", href: "/account" },
        { label: "Cart", href: "/cart" },
      ]
    : []),
]

const SideMenu = ({ departments }: { departments: MenuLink[] }) => {
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)

  const renderLinks = (links: MenuLink[], className: string) => (
    <ul className="px-6 py-4">
      {links.map(({ label, href }) => (
        <li key={href}>
          <LocalizedClientLink href={href} onClick={close} className={className}>
            {label}
          </LocalizedClientLink>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="-ml-2 flex h-11 items-center gap-x-2 px-2 text-base font-medium text-ink"
        data-testid="nav-menu-button"
      >
        <BarsThree />
        <span className="sr-only small:not-sr-only">Menu</span>
      </button>
      <Dialog open={isOpen} onClose={close} className="relative z-[75]">
        <div className="fixed inset-0 bg-black/50" aria-hidden />
        <DialogPanel className="fixed inset-y-0 left-0 w-80 max-w-[85vw] divide-y divide-leaf-line overflow-y-auto bg-white">
          <div className="flex items-center justify-between py-3 pl-6 pr-3">
            <DialogTitle className="text-lg font-bold text-ink">Menu</DialogTitle>
            <button
              type="button"
              onClick={close}
              aria-label="Close menu"
              className="flex h-11 w-11 items-center justify-center text-ink"
            >
              <XMark />
            </button>
          </div>
          {renderLinks(MAIN_LINKS, "block text-lg leading-[44px] text-ink hover:underline")}
          {renderLinks(departments, "block text-lg leading-[44px] text-leaf hover:underline")}
          {renderLinks(HELP_LINKS, "block text-base leading-10 text-ink-soft hover:underline")}
        </DialogPanel>
      </Dialog>
    </>
  )
}

export default SideMenu
