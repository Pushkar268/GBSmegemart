import { HttpTypes } from "@medusajs/types"
import ProductPhoto from "../product-photo"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  title: string
}

const ImageGallery = ({ images, title }: ImageGalleryProps) => {
  const [first, ...others] = images

  return (
    <div className="flex flex-col gap-y-4">
      <ProductPhoto
        src={first?.url}
        alt={title}
        priority
        sizes="(max-width: 1024px) 100vw, 50vw"
      />
      {others.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {others.map((image, index) => (
            <ProductPhoto
              key={image.id}
              src={image.url}
              alt={`${title}, photo ${index + 2}`}
              sizes="(max-width: 1024px) 33vw, 17vw"
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ImageGallery
