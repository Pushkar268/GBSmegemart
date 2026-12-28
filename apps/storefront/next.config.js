const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

const BACKEND = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
  ? new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL)
  : undefined

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    // Photos on other hosts are shown unresized: see src/lib/util/photo.ts.
    dangerouslyAllowLocalIP: BACKEND?.hostname === "localhost",
    remotePatterns: [
      ...(BACKEND
        ? [{ protocol: BACKEND.protocol.slice(0, -1), hostname: BACKEND.hostname }]
        : []),
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

module.exports = nextConfig
