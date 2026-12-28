/** Cart, checkout and accounts stay closed until this is switched on. */
export const ORDERING_ENABLED =
  process.env.NEXT_PUBLIC_ORDERING_ENABLED === "true"

const ORDERING_PAGES = /^\/[a-z]{2}\/(cart|checkout|account|order|verify-account)(\/|$)/i

export const isOrderingPage = (pathname: string) => ORDERING_PAGES.test(pathname)
