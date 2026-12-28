"use client"

import { ChevronLeft, ChevronRight } from "@medusajs/icons"
import Image from "next/image"
import Link from "next/link"
import { useRef, useState } from "react"

import type { Banner } from "@lib/data/banners"
import { canResize } from "@lib/util/photo"

const buttonClass =
  "flex h-11 w-11 items-center justify-center rounded-circle bg-white text-ink shadow-elevation-card-rest disabled:opacity-40"

/** Offers staff put up. Moves only when someone swipes or presses a button. */
const BannerSlider = ({ banners }: { banners: Banner[] }) => {
  const track = useRef<HTMLUListElement>(null)
  const [current, setCurrent] = useState(0)

  if (!banners.length) {
    return null
  }

  const show = (index: number) =>
    track.current?.scrollTo({ left: index * track.current.clientWidth })

  return (
    <section aria-label="Offers" className="content-container relative">
      <ul
        ref={track}
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) =>
          setCurrent(Math.round(scrollLeft / clientWidth))
        }
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-large motion-safe:scroll-smooth"
      >
        {banners.map((banner, index) => {
          const picture = (
            <Image
              src={banner.image_url}
              unoptimized={!canResize(banner.image_url)}
              alt={banner.alt}
              fill
              priority={index === 0}
              sizes="(max-width: 1440px) 100vw, 1392px"
              className="object-cover"
            />
          )
          return (
            <li
              key={banner.id}
              className="relative aspect-[8/3] w-full shrink-0 snap-center bg-leaf-tint"
            >
              {banner.link ? (
                <Link
                  href={banner.link}
                  className="absolute inset-0 -outline-offset-4"
                  // Off-screen offers are reached with the buttons.
                  tabIndex={index === current ? undefined : -1}
                >
                  {picture}
                </Link>
              ) : (
                picture
              )}
            </li>
          )
        })}
      </ul>
      {banners.length > 1 && (
        <div className="mt-3 flex items-center justify-end gap-x-3 text-sm text-ink-soft">
          <span aria-live="polite">
            Offer {current + 1} of {banners.length}
          </span>
          <button
            type="button"
            aria-label="Previous offer"
            disabled={current === 0}
            onClick={() => show(current - 1)}
            className={buttonClass}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            aria-label="Next offer"
            disabled={current === banners.length - 1}
            onClick={() => show(current + 1)}
            className={buttonClass}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  )
}

export default BannerSlider
