const backend = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL

const OWN_HOSTS = [
  /\.s3(\.[a-z0-9-]+)?\.amazonaws\.com$/,
  ...(backend && URL.canParse(backend)
    ? [new RegExp(`^${new URL(backend).hostname.replace(/\./g, "\\.")}$`)]
    : []),
]

/**
 * Whether the website may shrink this photo. It does so for the shop's own
 * photos only. One linked from another website is shown as it is, because the
 * hosts in next.config.js are a safety list and any other would be an error.
 */
export const canResize = (src: string) =>
  src.startsWith("/") ||
  (URL.canParse(src) && OWN_HOSTS.some((host) => host.test(new URL(src).hostname)))
