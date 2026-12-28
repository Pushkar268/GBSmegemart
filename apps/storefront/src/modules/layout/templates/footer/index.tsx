import { listDepartments } from "@lib/data/categories"
import { HELP_LINKS } from "@lib/util/help-links"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const FooterLinks = ({
  title,
  links,
  className,
}: {
  title: string
  links: { label: string; href: string }[]
  className?: string
}) => (
  <nav aria-label={title}>
    <h2 className="mb-2 text-base font-bold text-ink">{title}</h2>
    <ul className={className}>
      {links.map(({ label, href }) => (
        <li key={href}>
          <LocalizedClientLink
            href={href}
            className="block text-base leading-9 text-ink hover:underline"
          >
            {label}
          </LocalizedClientLink>
        </li>
      ))}
    </ul>
  </nav>
)

export default async function Footer() {
  const departments = await listDepartments()

  return (
    <footer className="mt-16 bg-leaf-tint">
      <div className="content-container grid grid-cols-1 gap-10 py-12 xsmall:grid-cols-2 small:grid-cols-[2fr_2fr_1fr]">
        <p className="text-2xl font-extrabold text-leaf xsmall:col-span-2 small:col-span-1">
          GBS Mega Mart
        </p>
        <FooterLinks
          title="Shop by department"
          links={departments.map(({ name, handle }) => ({
            label: name,
            href: `/categories/${handle}`,
          }))}
          className="grid grid-cols-2 gap-x-6"
        />
        <FooterLinks title="Help" links={HELP_LINKS} />
        <p className="text-sm text-ink-soft xsmall:col-span-2 small:col-span-3">
          © {new Date().getFullYear()} GBS Mega Mart. All prices include GST.
        </p>
      </div>
    </footer>
  )
}
