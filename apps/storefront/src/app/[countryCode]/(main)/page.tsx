import { Metadata } from "next"

import BannerSlider from "@modules/home/components/banner-slider"
import ProductRow from "@modules/home/components/product-row"
import { listBanners } from "@lib/data/banners"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getRegion, listRegions } from "@lib/data/regions"
import { toJsonLd } from "@lib/util/product-structured-data"
import { getSiteOrigin, listCountryCodes, STORE_NAME } from "@lib/util/site"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])

  return {
    title: { absolute: "GBS Mega Mart: groceries, home, fashion and more" },
    description:
      "Shop groceries, beauty, baby care, footwear, electronics and more at GBS Mega Mart.",
    alternates: {
      canonical: `${origin}/${countryCode}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": origin,
      },
    },
  }
}

const ROW_SIZE = 8

const listRow = async (
  countryCode: string,
  filter: { order: string } | { collection_id: string[] }
) => {
  const { response } = await listProducts({
    countryCode,
    queryParams: { ...filter, limit: ROW_SIZE },
  })
  return response.products
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  const { collections } = await listCollections({
    fields: "id, handle, title",
    // Oldest first, so a new collection joins the end instead of moving the rest.
    order: "created_at",
  })

  if (!collections || !region) {
    return null
  }

  const [banners, newest, ...rows] = await Promise.all([
    listBanners(),
    listRow(countryCode, { order: "-created_at" }),
    ...collections.map(({ id }) => listRow(countryCode, { collection_id: [id] })),
  ])

  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const homeUrl = `${origin}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_NAME,
      url: origin,
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <h1 className="sr-only">{STORE_NAME}</h1>
      <div className="flex flex-col gap-y-12 py-6">
        <BannerSlider banners={banners} />
        {collections.map(({ id, title, handle }, index) => (
          <ProductRow
            key={id}
            title={title}
            href={`/collections/${handle}`}
            products={rows[index]}
          />
        ))}
        <ProductRow title="Just added" href="/store" products={newest} />
      </div>
    </>
  )
}
