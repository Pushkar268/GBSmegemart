const { MetadataStorage } = require("@medusajs/framework/mikro-orm/core")

MetadataStorage.clear()

// Local defaults; CI sets its own values.
process.env.DB_HOST ??= "localhost"
process.env.DB_USERNAME ??= "postgres"
process.env.DB_PASSWORD ??= "postgres"
process.env.JWT_SECRET ??= "test-jwt"
process.env.COOKIE_SECRET ??= "test-cookie"
process.env.STORE_CORS ??= "http://localhost:8000"
process.env.ADMIN_CORS ??= "http://localhost:9000"
process.env.AUTH_CORS ??= "http://localhost:9000"
process.env.MEDUSA_DISABLE_TELEMETRY ??= "true"
