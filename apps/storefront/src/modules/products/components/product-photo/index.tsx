import Image from "next/image"

import { canResize } from "@lib/util/photo"
import { clx } from "@modules/common/components/ui"
import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ProductPhotoProps = {
  src?: string | null
  /** Empty when the product's name is next to the photo. */
  alt?: string
  sizes: string
  priority?: boolean
  isFaded?: boolean
}

/** A square photo showing the whole product, whatever shape the file is. */
const ProductPhoto = ({ src, alt = "", sizes, priority, isFaded }: ProductPhotoProps) => (
  <div
    className="relative aspect-square w-full overflow-hidden rounded-large bg-leaf-tint"
  >
    {src ? (
      <Image
        src={src}
        unoptimized={!canResize(src)}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        className={clx("object-contain mix-blend-multiply", { "opacity-50": isFaded })}
      />
    ) : (
      <div className="flex h-full flex-col items-center justify-center gap-y-2 text-ink-soft">
        <PlaceholderImage size={28} />
        <span className="text-xs">Photo coming soon</span>
      </div>
    )}
  </div>
)

export default ProductPhoto
