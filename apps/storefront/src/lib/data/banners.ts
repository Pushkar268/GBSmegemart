import { sdk } from "@lib/config"
import { getCacheOptions } from "./cookies"

export type Banner = {
  id: string
  image_url: string
  alt: string
  link: string | null
}

export const listBanners = async () =>
  sdk.client
    .fetch<{ banners: Banner[] }>("/store/banners", {
      next: await getCacheOptions("banners"),
      cache: "force-cache",
    })
    .then(({ banners }) => banners)
