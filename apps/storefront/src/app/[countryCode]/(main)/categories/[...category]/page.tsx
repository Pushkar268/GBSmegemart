import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import { getRegion } from "@lib/data/regions"
import StoreTemplate from "@modules/store/templates"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  try {
    const productCategory = await getCategoryByHandle(params.category)

    const title = productCategory.name

    const description = productCategory.description || `${title} at GBS Mega Mart.`

    return {
      title: title,
      description,
      alternates: {
        canonical: `${params.category.join("/")}`,
      },
    }
  } catch {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const { category, countryCode } = await props.params
  const [department, region] = await Promise.all([
    getCategoryByHandle(category),
    getRegion(countryCode),
  ])

  if (!department || !region) {
    notFound()
  }

  return (
    <StoreTemplate
      title={department.name}
      currencyCode={region.currency_code}
      departments={[
        department.name,
        ...(department.category_children ?? []).map(({ name }) => name),
      ]}
    />
  )
}
