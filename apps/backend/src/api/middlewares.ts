import {
  allowFields,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
} from '@medusajs/framework/http'
import { CatalogImportSchema } from './admin/catalog-import/validators'

/** What customers may read. HSN and GST rate stay out until invoices need them. */
const allowRetailFields = allowFields(
  'retail_product.brand',
  'retail_product.is_loose',
  'retail_product.price_per_kg',
  'retail_product.mrp_per_kg',
  'variants.retail_variant.mrp',
  'variants.retail_variant.grams',
)

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ['POST'],
      matcher: '/admin/catalog-import',
      bodyParser: { sizeLimit: '10mb' },
      middlewares: [validateAndTransformBody(CatalogImportSchema)],
    },
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      // No `method`: the engine runs method-specific middlewares after its own,
      // which would be too late to allow fields.
      matcher: '/store/products',
      middlewares: [allowRetailFields],
    },
  ],
})
