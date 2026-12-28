/**
 * Policy values kept in the region's `metadata`. Delivery cost and times are
 * left out on purpose: the storefront publishes them to search engines, so they
 * are added only when delivery is set up.
 */
export const DEFAULT_REGION_STORE_POLICIES = {
  return_window_days: 7,
  free_returns: false,
};
